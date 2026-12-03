import { HF_ECOSYSTEM_PRODUCTS } from "./hfEcosystemCatalog";

export type HfHubKind = "models" | "datasets" | "spaces" | "papers";
export type HfHubSort = "trendingScore" | "downloads" | "likes" | "lastModified";

export interface HfLiveHubItem {
	id: string;
	kind: HfHubKind;
	title: string;
	author: string;
	subtitle: string;
	primaryTag: string | null;
	libraryOrSdk: string | null;
	downloads: number | null;
	likes: number;
	trendingScore: number | null;
	updatedAt: string | null;
	createdAt: string | null;
	hubUrl: string;
}

export interface HfLiveHubResponse {
	kind: HfHubKind;
	sort: HfHubSort;
	query: string;
	filter: string | null;
	fetchedAt: string;
	cached: boolean;
	items: HfLiveHubItem[];
}

export interface ToolHubQuerySpec {
	kind: HfHubKind;
	filter?: string;
	search?: string;
	sort: HfHubSort;
	label: string;
}

const SAFE_REPO_ID_RE = /^[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)?$/;
const SAFE_PAPER_ID_RE = /^[a-zA-Z0-9._-]+$/;

export function sanitizeHubUrl(kind: HfHubKind, id: string): string {
	const trimmed = id.trim();
	if (kind === "papers") {
		if (!SAFE_PAPER_ID_RE.test(trimmed)) return "https://huggingface.co/papers";
		return `https://huggingface.co/papers/${encodeURIComponent(trimmed)}`;
	}
	if (!SAFE_REPO_ID_RE.test(trimmed)) {
		return `https://huggingface.co/${kind}`;
	}
	const encodedPath = trimmed
		.split("/")
		.map((part) => encodeURIComponent(part))
		.join("/");
	if (kind === "datasets") return `https://huggingface.co/datasets/${encodedPath}`;
	if (kind === "spaces") return `https://huggingface.co/spaces/${encodedPath}`;
	return `https://huggingface.co/${encodedPath}`;
}

export function splitRepoAuthor(id: string): { author: string; name: string } {
	const idx = id.indexOf("/");
	if (idx === -1) return { author: "huggingface", name: id };
	return { author: id.slice(0, idx), name: id.slice(idx + 1) };
}

function asIsoDate(value: unknown): string | null {
	if (typeof value !== "string" || !value.trim()) return null;
	const parsed = Date.parse(value);
	if (!Number.isFinite(parsed)) return null;
	return new Date(parsed).toISOString();
}

function asNonNegativeInt(value: unknown): number | null {
	if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
		return null;
	}
	return Math.round(value);
}

function extractLicenseTag(tags: unknown): string | null {
	if (!Array.isArray(tags)) return null;
	for (const tag of tags) {
		if (typeof tag === "string" && tag.startsWith("license:")) {
			return tag.slice("license:".length);
		}
	}
	return null;
}

export function normalizeHfModelItem(raw: Record<string, unknown>): HfLiveHubItem | null {
	const id = typeof raw.id === "string" ? raw.id.trim() : typeof raw.modelId === "string" ? raw.modelId.trim() : "";
	if (!id || !SAFE_REPO_ID_RE.test(id)) return null;

	const { author } = splitRepoAuthor(id);
	const pipelineTag =
		typeof raw.pipeline_tag === "string" && raw.pipeline_tag.trim()
			? raw.pipeline_tag.trim()
			: null;
	const libraryName =
		typeof raw.library_name === "string" && raw.library_name.trim()
			? raw.library_name.trim()
			: null;
	const license = extractLicenseTag(raw.tags);
	const createdAt = asIsoDate(raw.createdAt);
	const updatedAt = asIsoDate(raw.lastModified) ?? createdAt;

	const subtitleParts = [
		pipelineTag,
		libraryName,
		license ? `license: ${license}` : null,
	].filter(Boolean);

	return {
		id,
		kind: "models",
		title: id,
		author,
		subtitle: subtitleParts.join(" · ") || "Hugging Face Model Repository",
		primaryTag: pipelineTag,
		libraryOrSdk: libraryName,
		downloads: asNonNegativeInt(raw.downloads) ?? 0,
		likes: asNonNegativeInt(raw.likes) ?? 0,
		trendingScore: asNonNegativeInt(raw.trendingScore),
		updatedAt,
		createdAt,
		hubUrl: sanitizeHubUrl("models", id),
	};
}

export function normalizeHfDatasetItem(raw: Record<string, unknown>): HfLiveHubItem | null {
	const id = typeof raw.id === "string" ? raw.id.trim() : "";
	if (!id || !SAFE_REPO_ID_RE.test(id)) return null;

	const { author } = splitRepoAuthor(id);
	const rawDesc =
		typeof raw.description === "string"
			? raw.description.replace(/\s+/g, " ").trim()
			: "";
	const license = extractLicenseTag(raw.tags);
	const createdAt = asIsoDate(raw.createdAt);
	const updatedAt = asIsoDate(raw.lastModified) ?? createdAt;
	const firstUsefulTag = Array.isArray(raw.tags)
		? raw.tags.find(
				(t): t is string =>
					typeof t === "string" &&
					!t.startsWith("region:") &&
					!t.startsWith("license:") &&
					!t.startsWith("format:") &&
					!t.startsWith("size_categories:") &&
					t.length <= 36,
			) ?? null
		: null;

	return {
		id,
		kind: "datasets",
		title: id,
		author: typeof raw.author === "string" && raw.author.trim() ? raw.author.trim() : author,
		subtitle: rawDesc
			? rawDesc.slice(0, 140)
			: [firstUsefulTag, license ? `license: ${license}` : null]
					.filter(Boolean)
					.join(" · ") || "Hugging Face Dataset Repository",
		primaryTag: firstUsefulTag,
		libraryOrSdk: "datasets",
		downloads: asNonNegativeInt(raw.downloads) ?? 0,
		likes: asNonNegativeInt(raw.likes) ?? 0,
		trendingScore: asNonNegativeInt(raw.trendingScore),
		updatedAt,
		createdAt,
		hubUrl: sanitizeHubUrl("datasets", id),
	};
}

export function normalizeHfSpaceItem(raw: Record<string, unknown>): HfLiveHubItem | null {
	const id = typeof raw.id === "string" ? raw.id.trim() : "";
	if (!id || !SAFE_REPO_ID_RE.test(id)) return null;

	const { author } = splitRepoAuthor(id);
	const sdk =
		typeof raw.sdk === "string" && raw.sdk.trim() ? raw.sdk.trim() : null;
	const createdAt = asIsoDate(raw.createdAt);
	const updatedAt = asIsoDate(raw.lastModified) ?? createdAt;
	const cardTitle =
		typeof raw.cardData === "object" &&
		raw.cardData !== null &&
		typeof (raw.cardData as Record<string, unknown>).title === "string"
			? ((raw.cardData as Record<string, unknown>).title as string).trim()
			: "";

	return {
		id,
		kind: "spaces",
		title: id,
		author: typeof raw.author === "string" && raw.author.trim() ? raw.author.trim() : author,
		subtitle: cardTitle || (sdk ? `Interactive ${sdk} Space` : "Hugging Face Space"),
		primaryTag: sdk,
		libraryOrSdk: sdk,
		downloads: null,
		likes: asNonNegativeInt(raw.likes) ?? 0,
		trendingScore: asNonNegativeInt(raw.trendingScore),
		updatedAt,
		createdAt,
		hubUrl: sanitizeHubUrl("spaces", id),
	};
}

export function normalizeHfPaperItem(raw: Record<string, unknown>): HfLiveHubItem | null {
	const paper =
		typeof raw.paper === "object" && raw.paper !== null
			? (raw.paper as Record<string, unknown>)
			: raw;
	const id = typeof paper.id === "string" ? paper.id.trim() : "";
	const title = typeof paper.title === "string" ? paper.title.replace(/\s+/g, " ").trim() : "";
	if (!id || !title || !SAFE_PAPER_ID_RE.test(id)) return null;

	const authors = Array.isArray(paper.authors)
		? paper.authors
				.map((a) =>
					typeof a === "object" && a !== null && typeof (a as Record<string, unknown>).name === "string"
						? ((a as Record<string, unknown>).name as string).trim()
						: null,
				)
				.filter((name): name is string => Boolean(name))
		: [];
	const authorLabel =
		authors.length > 2
			? `${authors[0]}, ${authors[1]} +${authors.length - 2}`
			: authors.join(", ") || "Hugging Face Research";

	const summary =
		typeof paper.summary === "string"
			? paper.summary.replace(/\s+/g, " ").trim().slice(0, 150)
			: "Published on Hugging Face Daily Papers";
	const publishedAt =
		asIsoDate(raw.publishedAt) ?? asIsoDate(paper.publishedAt);

	return {
		id,
		kind: "papers",
		title,
		author: authorLabel,
		subtitle: summary,
		primaryTag: `arXiv:${id}`,
		libraryOrSdk: "daily-papers",
		downloads: null,
		likes: asNonNegativeInt(paper.upvotes) ?? 0,
		trendingScore: null,
		updatedAt: publishedAt,
		createdAt: publishedAt,
		hubUrl: sanitizeHubUrl("papers", id),
	};
}

export function mapEcosystemToolToHubQuery(toolId: string): ToolHubQuerySpec {
	switch (toolId) {
		case "transformers":
			return { kind: "models", filter: "transformers", sort: "trendingScore", label: "Trending Transformers Models" };
		case "diffusers":
			return { kind: "models", filter: "diffusers", sort: "trendingScore", label: "Trending Diffusers Models" };
		case "datasets":
		case "dataset-viewer":
			return { kind: "datasets", sort: "trendingScore", label: "Trending Hub Datasets" };
		case "transformers-js":
			return { kind: "models", filter: "transformers.js", sort: "downloads", label: "Top Transformers.js Browser Models" };
		case "tokenizers":
			return { kind: "models", filter: "transformers", sort: "downloads", label: "Most Downloaded Tokenized Models" };
		case "timm":
			return { kind: "models", filter: "timm", sort: "downloads", label: "Top timm Vision Models" };
		case "sentence-transformers":
			return { kind: "models", filter: "sentence-transformers", sort: "downloads", label: "Top Sentence Transformers Models" };
		case "peft":
			return { kind: "models", filter: "peft", sort: "trendingScore", label: "Trending PEFT LoRA Adapters" };
		case "safetensors":
			return { kind: "models", filter: "safetensors", sort: "trendingScore", label: "Trending Safetensors Checkpoints" };
		case "bitsandbytes":
			return { kind: "models", filter: "bitsandbytes", sort: "downloads", label: "Top Bitsandbytes Quantized Models" };
		case "optimum":
		case "aws-trainium":
		case "google-tpus":
			return { kind: "models", filter: "onnx", sort: "downloads", label: "Top Optimum & ONNX Models" };
		case "trl":
			return { kind: "models", search: "dpo", sort: "trendingScore", label: "Trending RL & Post-Trained Models" };
		case "gradio":
			return { kind: "spaces", filter: "gradio", sort: "trendingScore", label: "Trending Gradio Spaces" };
		case "lerobot":
			return { kind: "datasets", search: "lerobot", sort: "downloads", label: "Live LeRobot Robotics Datasets" };
		case "reachy-mini":
			return { kind: "spaces", search: "reachy", sort: "likes", label: "Live Reachy Robotics Spaces" };
		case "smolagents":
		case "openenv":
			return { kind: "spaces", search: "smolagents", sort: "likes", label: "Live smolagents & Agentic Spaces" };
		case "chat-ui":
			return { kind: "spaces", search: "chat", sort: "trendingScore", label: "Trending Chat UI Spaces" };
		case "leaderboards":
			return { kind: "spaces", search: "leaderboard", sort: "likes", label: "Top Evaluation Leaderboards" };
		case "tei":
			return { kind: "models", filter: "feature-extraction", sort: "downloads", label: "Top TEI Embedding Models" };
		case "inference-endpoints":
		case "inference-providers":
		case "deploying-aws":
		case "microsoft-azure":
		case "google-cloud":
			return { kind: "models", filter: "endpoints_compatible", sort: "trendingScore", label: "Trending Endpoint-Ready Models" };
		case "kernels":
		case "accelerate":
		case "lighteval":
		case "trackio":
		case "xet":
			return { kind: "models", filter: "safetensors", sort: "lastModified", label: "Recently Updated Hub Models" };
		default: {
			const exists = HF_ECOSYSTEM_PRODUCTS.some((p) => p.id === toolId);
			return {
				kind: "models",
				sort: "trendingScore",
				label: exists ? "Trending on Hugging Face Hub" : "Trending Hub Models",
			};
		}
	}
}

export function formatCompactMetric(value: number | null): string {
	if (value === null || !Number.isFinite(value)) return "—";
	if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}B`;
	if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
	if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
	return String(value);
}

export function formatHfDate(iso: string | null): string {
	if (!iso) return "Recent";
	const timestamp = Date.parse(iso);
	if (!Number.isFinite(timestamp)) return "Recent";
	const date = new Date(timestamp);
	return date.toLocaleDateString("en-US", {
		year: "numeric",
		month: "short",
		day: "numeric",
		timeZone: "UTC",
	});
}
