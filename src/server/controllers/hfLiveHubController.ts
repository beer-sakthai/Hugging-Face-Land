import express from "express";
import { z } from "zod";
import {
	mapEcosystemToolToHubQuery,
	normalizeHfDatasetItem,
	normalizeHfModelItem,
	normalizeHfPaperItem,
	normalizeHfSpaceItem,
	type HfHubKind,
	type HfHubSort,
	type HfLiveHubItem,
	type HfLiveHubResponse,
} from "../../lib/hfLiveHubEngine.ts";

const HF_ORIGIN = "https://huggingface.co";
const CACHE_TTL_MS = 60_000;
const MAX_CACHE_ENTRIES = 80;

const HubQuerySchema = z.object({
	kind: z.enum(["models", "datasets", "spaces", "papers"]).default("models"),
	sort: z
		.enum(["trendingScore", "downloads", "likes", "lastModified"])
		.default("trendingScore"),
	search: z
		.string()
		.trim()
		.max(80)
		.regex(/^[a-zA-Z0-9._\-\s/]*$/)
		.optional()
		.default(""),
	filter: z
		.string()
		.trim()
		.max(48)
		.regex(/^[a-zA-Z0-9._:-]*$/)
		.optional()
		.default(""),
	limit: z.coerce.number().int().min(1).max(24).default(12),
	refresh: z.enum(["0", "1"]).optional().default("0"),
});

const ToolParamSchema = z
	.string()
	.trim()
	.min(1)
	.max(48)
	.regex(/^[a-z0-9-]+$/);

interface CacheEntry {
	expiresAt: number;
	payload: HfLiveHubResponse;
}

export interface HfLiveHubControllerDeps {
	fetchImpl: typeof fetch;
	now: () => number;
}

function setCache(
	cache: Map<string, CacheEntry>,
	key: string,
	payload: HfLiveHubResponse,
	now: () => number,
): void {
	if (cache.size >= MAX_CACHE_ENTRIES) {
		const oldestKey = cache.keys().next().value;
		if (oldestKey) cache.delete(oldestKey);
	}
	cache.set(key, {
		expiresAt: now() + CACHE_TTL_MS,
		payload,
	});
}

function buildAllowlistedHfApiUrl(
	kind: HfHubKind,
	sort: HfHubSort,
	search: string,
	filter: string,
	limit: number,
): URL {
	if (kind === "papers") {
		const url = new URL("/api/daily_papers", HF_ORIGIN);
		url.searchParams.set("limit", String(Math.max(limit, search ? 24 : limit)));
		return url;
	}

	const pathMap: Record<Exclude<HfHubKind, "papers">, string> = {
		models: "/api/models",
		datasets: "/api/datasets",
		spaces: "/api/spaces",
	};

	const url = new URL(pathMap[kind], HF_ORIGIN);
	const effectiveSort =
		kind === "spaces" && sort === "downloads" ? "likes" : sort;
	url.searchParams.set("sort", effectiveSort);
	url.searchParams.set("direction", "-1");
	url.searchParams.set("limit", String(limit));
	if (search) url.searchParams.set("search", search);
	if (filter) url.searchParams.set("filter", filter);
	return url;
}

async function fetchLiveFromHuggingFace(
	params: {
		kind: HfHubKind;
		sort: HfHubSort;
		search: string;
		filter: string;
		limit: number;
		bypassCache?: boolean;
	},
	runtime: {
		cache: Map<string, CacheEntry>;
		fetchImpl: typeof fetch;
		now: () => number;
	},
): Promise<HfLiveHubResponse> {
	const cacheKey = `${params.kind}|${params.sort}|${params.search.toLowerCase()}|${params.filter.toLowerCase()}|${params.limit}`;
	if (!params.bypassCache) {
		const cached = runtime.cache.get(cacheKey);
		if (cached && cached.expiresAt > runtime.now()) {
			return { ...cached.payload, cached: true };
		}
	}

	const url = buildAllowlistedHfApiUrl(
		params.kind,
		params.sort,
		params.search,
		params.filter,
		params.limit,
	);

	const headers: Record<string, string> = {
		Accept: "application/json",
		"User-Agent": "HuggingFaceLand-Workspace/1.0",
	};
	const token = process.env.HF_TOKEN?.trim();
	if (token) {
		headers.Authorization = `Bearer ${token}`;
	}

	const upstream = await runtime.fetchImpl(url, {
		method: "GET",
		headers,
		signal: AbortSignal.timeout(7000),
	});

	if (!upstream.ok) {
		throw new Error(`Hugging Face Hub responded with status ${upstream.status}`);
	}

	const rawData: unknown = await upstream.json();
	const rawList = Array.isArray(rawData) ? rawData : [];

	let items: HfLiveHubItem[] = [];
	for (const entry of rawList) {
		if (typeof entry !== "object" || entry === null) continue;
		const rec = entry as Record<string, unknown>;
		let normalized: HfLiveHubItem | null = null;
		if (params.kind === "models") normalized = normalizeHfModelItem(rec);
		else if (params.kind === "datasets") normalized = normalizeHfDatasetItem(rec);
		else if (params.kind === "spaces") normalized = normalizeHfSpaceItem(rec);
		else normalized = normalizeHfPaperItem(rec);

		if (normalized) items.push(normalized);
	}

	if (params.kind === "papers") {
		if (params.search) {
			const q = params.search.toLowerCase();
			items = items.filter(
				(item) =>
					item.title.toLowerCase().includes(q) ||
					item.subtitle.toLowerCase().includes(q) ||
					item.author.toLowerCase().includes(q) ||
					item.id.toLowerCase().includes(q),
			);
		}
		if (params.sort === "likes") {
			items.sort((a, b) => b.likes - a.likes);
		} else if (params.sort === "lastModified") {
			items.sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
		}
		items = items.slice(0, params.limit);
	}

	const payload: HfLiveHubResponse = {
		kind: params.kind,
		sort: params.sort,
		query: params.search,
		filter: params.filter || null,
		fetchedAt: new Date(runtime.now()).toISOString(),
		cached: false,
		items,
	};

	setCache(runtime.cache, cacheKey, payload, runtime.now);
	return payload;
}

export function createHfLiveHubRouter(
	deps: Partial<HfLiveHubControllerDeps> = {},
): express.Router {
	const runtime = {
		cache: new Map<string, CacheEntry>(),
		fetchImpl: deps.fetchImpl ?? fetch,
		now: deps.now ?? Date.now,
	};
	const router = express.Router();

	router.get("/hub", async (req, res) => {
		const parsed = HubQuerySchema.safeParse(req.query);
		if (!parsed.success) {
			res.status(400).json({
				error: {
					code: "INVALID_HUB_QUERY",
					message: "Provide valid Hugging Face Hub query parameters.",
				},
			});
			return;
		}

		try {
			const data = await fetchLiveFromHuggingFace(
				{
					kind: parsed.data.kind,
					sort: parsed.data.sort,
					search: parsed.data.search,
					filter: parsed.data.filter,
					limit: parsed.data.limit,
					bypassCache: parsed.data.refresh === "1",
				},
				runtime,
			);
			res.json(data);
		} catch {
			res.status(502).json({
				error: {
					code: "HF_HUB_UPSTREAM_ERROR",
					message:
						"Unable to reach the Hugging Face Hub API right now. Please retry.",
				},
			});
		}
	});

	router.get("/tool/:toolId", async (req, res) => {
		const parsedId = ToolParamSchema.safeParse(req.params.toolId);
		if (!parsedId.success) {
			res.status(400).json({
				error: {
					code: "INVALID_TOOL_ID",
					message: "Invalid Hugging Face ecosystem tool identifier.",
				},
			});
			return;
		}

		const spec = mapEcosystemToolToHubQuery(parsedId.data);
		try {
			const data = await fetchLiveFromHuggingFace(
				{
					kind: spec.kind,
					sort: spec.sort,
					search: spec.search ?? "",
					filter: spec.filter ?? "",
					limit: 4,
				},
				runtime,
			);
			res.json({
				toolId: parsedId.data,
				label: spec.label,
				...data,
			});
		} catch {
			res.status(502).json({
				error: {
					code: "HF_HUB_UPSTREAM_ERROR",
					message: "Could not load live Hugging Face Hub repos for this tool.",
				},
			});
		}
	});

	return router;
}
