import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Router } from "express";
import { z } from "zod";
import {
	FALLBACK_REPO_SERVICES,
	REPO_PROTO_SCHEMAS,
	analyzeSpecAlignment,
	buildContractSectionText,
	createInitialStudioDocs,
	draftGroundedRfc,
	extractExpressEndpointsFromSource,
	type DesignDocRecord,
	type DesignDocsStudioPayload,
	type RepoServiceDefinition,
} from "../../lib/designDocsEngine.ts";
import {
	workspaceStateStore,
	type WorkspaceStateStore,
} from "../services/workspaceStateStore.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../../..");

const LIVE_SERVICE_TARGETS: Array<{
	id: string;
	name: string;
	relPath: string;
	mountPrefix: string;
	layer: RepoServiceDefinition["layer"];
	summary: string;
}> = [
	{
		id: "svc-quick-actions",
		name: "QuickActionsController",
		relPath: "src/server/controllers/quickActionsController.ts",
		mountPrefix: "/api/quick-actions",
		layer: "controller",
		summary:
			"Manages maintenance mode toggles, SSE pipeline re-sync progress streams, and auto-retry failure persistence.",
	},
	{
		id: "svc-dashboard-migration",
		name: "DashboardMigrationController",
		relPath: "src/server/controllers/dashboardMigrationController.ts",
		mountPrefix: "/api/dashboard-migration",
		layer: "controller",
		summary:
			"Handles dual-write shadow parity verification and zero-downtime REST v1 to Stream v2 cutover.",
	},
	{
		id: "svc-hf-live-hub",
		name: "HfLiveHubController",
		relPath: "src/server/controllers/hfLiveHubController.ts",
		mountPrefix: "/api/hf/live",
		layer: "controller",
		summary:
			"Proxies live Hugging Face Hub Models, Datasets, Spaces, and Daily Papers with bounded cache TTLs.",
	},
	{
		id: "svc-hf-design",
		name: "HfDesignController",
		relPath: "src/server/controllers/hfDesignController.ts",
		mountPrefix: "/api/hf-design",
		layer: "controller",
		summary:
			"Persists Hugging Face Model Card YAML specifications, feature readiness checklists, and RBAC guards.",
	},
	{
		id: "svc-hf-ecosystem",
		name: "HfEcosystemController",
		relPath: "src/server/controllers/hfEcosystemController.ts",
		mountPrefix: "/api/hf/ecosystem",
		layer: "controller",
		summary:
			"Serves the 38-tool Hugging Face Ecosystem directory and persisted stack builder selections.",
	},
];

function scanRepositoryServices(): RepoServiceDefinition[] {
	const scanned: RepoServiceDefinition[] = [];
	for (const target of LIVE_SERVICE_TARGETS) {
		const absPath = path.join(REPO_ROOT, target.relPath);
		try {
			if (!fs.existsSync(absPath)) continue;
			const source = fs.readFileSync(absPath, "utf8");
			const { endpoints, exportedSymbols } = extractExpressEndpointsFromSource(
				source,
				target.mountPrefix,
				target.relPath,
			);
			scanned.push({
				id: target.id,
				name: target.name,
				filePath: target.relPath,
				layer: target.layer,
				endpoints,
				exportedSymbols,
				summary: target.summary,
			});
		} catch {
			// Skip unreadable file safely
		}
	}
	return scanned.length > 0 ? scanned : FALLBACK_REPO_SERVICES;
}

const CreateDocSchema = z.object({
	title: z.string().trim().min(4, "Title must be at least 4 characters").max(140),
	templateId: z
		.enum([
			"pipeline-architecture",
			"service-migration",
			"inference-telemetry",
			"security-rollout",
		])
		.default("pipeline-architecture"),
	schemaIds: z.array(z.string()).min(1, "Select at least one protobuf schema"),
	serviceIds: z.array(z.string()).default([]),
	author: z.string().trim().min(2).max(60).optional(),
	customContext: z.string().trim().max(400).optional(),
});

const PatchDocSchema = z.object({
	title: z.string().trim().min(4).max(140).optional(),
	status: z
		.enum(["draft", "in-review", "changes-requested", "approved"])
		.optional(),
	schemaIds: z.array(z.string()).min(1).optional(),
	serviceIds: z.array(z.string()).optional(),
	overview: z.string().max(4000).optional(),
	architectureNotes: z.string().max(6000).optional(),
	contractSection: z.string().max(8000).optional(),
	rolloutPlan: z.string().max(4000).optional(),
});

const CreateCommentSchema = z.object({
	author: z.string().trim().min(2).max(60).optional(),
	role: z.string().trim().min(2).max(60).optional(),
	category: z
		.enum(["contract-check", "architecture", "question", "approval"])
		.default("contract-check"),
	linkedSymbol: z.string().trim().max(80).nullable().optional(),
	body: z
		.string()
		.trim()
		.min(3, "Comment must be at least 3 characters")
		.max(600),
});

const PatchCommentSchema = z.object({
	resolved: z.boolean(),
});

interface PersistedDesignDocsSnapshot {
	docs: DesignDocRecord[];
	nextRfcNumber: number;
}

function isValidDesignDocsSnapshot(
	candidate: unknown,
): candidate is PersistedDesignDocsSnapshot {
	if (!candidate || typeof candidate !== "object") return false;
	const rec = candidate as Record<string, unknown>;
	return (
		Array.isArray(rec.docs) &&
		rec.docs.length > 0 &&
		typeof rec.nextRfcNumber === "number" &&
		Number.isFinite(rec.nextRfcNumber)
	);
}

export function createDesignDocsRouter(
	store: WorkspaceStateStore = workspaceStateStore,
): Router {
	const router = Router();
	let scannedServices: RepoServiceDefinition[] = scanRepositoryServices();
	let lastRepoScanAt = new Date().toISOString();
	const persisted = store.load<PersistedDesignDocsSnapshot>(
		"design-docs",
		() => ({
			docs: createInitialStudioDocs(REPO_PROTO_SCHEMAS, scannedServices),
			nextRfcNumber: 43,
		}),
		isValidDesignDocsSnapshot,
	);
	const docs: DesignDocRecord[] = persisted.docs;
	let nextRfcNumber = persisted.nextRfcNumber;

	const persistDocs = () => {
		store.save<PersistedDesignDocsSnapshot>("design-docs", {
			docs,
			nextRfcNumber,
		});
	};

	const buildPayload = (): DesignDocsStudioPayload => ({
		schemas: REPO_PROTO_SCHEMAS,
		services: scannedServices,
		docs,
		lastRepoScanAt,
	});

	router.get("/state", (_req, res) => {
		res.json(buildPayload());
	});

	router.post("/scan", (_req, res) => {
		scannedServices = scanRepositoryServices();
		lastRepoScanAt = new Date().toISOString();
		res.json(buildPayload());
	});

	router.post("/docs", (req, res) => {
		const parsed = CreateDocSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: parsed.error.issues[0]?.message ?? "Invalid design doc request.",
			});
			return;
		}

		const validSchemaIds = parsed.data.schemaIds.filter((id) =>
			REPO_PROTO_SCHEMAS.some((s) => s.id === id),
		);
		if (validSchemaIds.length === 0) {
			res.status(400).json({ error: "Select at least one valid protobuf schema." });
			return;
		}
		const validServiceIds = parsed.data.serviceIds.filter((id) =>
			scannedServices.some((s) => s.id === id),
		);

		const drafted = draftGroundedRfc({
			title: parsed.data.title,
			templateId: parsed.data.templateId,
			schemaIds: validSchemaIds,
			serviceIds: validServiceIds,
			customContext: parsed.data.customContext,
			schemas: REPO_PROTO_SCHEMAS,
			services: scannedServices,
		});

		const rfcNum = `RFC-${String(nextRfcNumber++).padStart(3, "0")}`;
		const newDoc: DesignDocRecord = {
			id: `rfc-${crypto.randomUUID().slice(0, 6)}`,
			rfcNumber: rfcNum,
			title: parsed.data.title,
			templateId: parsed.data.templateId,
			author: parsed.data.author ?? "Alex Rivera",
			reviewers: ["Elena Park", "Marcus Chen"],
			status: "draft",
			schemaIds: validSchemaIds,
			serviceIds: validServiceIds,
			...drafted,
			comments: [],
			updatedAt: new Date().toISOString(),
		};

		docs.unshift(newDoc);
		persistDocs();
		res.status(201).json({ doc: newDoc, state: buildPayload() });
	});

	router.patch("/docs/:docId", (req, res) => {
		const doc = docs.find((d) => d.id === req.params.docId);
		if (!doc) {
			res.status(404).json({ error: "Engineering design doc not found." });
			return;
		}

		const parsed = PatchDocSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: parsed.error.issues[0]?.message ?? "Invalid design doc update.",
			});
			return;
		}

		const data = parsed.data;
		if (typeof data.title === "string") doc.title = data.title;
		if (data.schemaIds) {
			const validSchemaIds = data.schemaIds.filter((id) =>
				REPO_PROTO_SCHEMAS.some((s) => s.id === id),
			);
			if (validSchemaIds.length > 0) doc.schemaIds = validSchemaIds;
		}
		if (data.serviceIds) {
			doc.serviceIds = data.serviceIds.filter((id) =>
				scannedServices.some((s) => s.id === id),
			);
		}
		if (typeof data.overview === "string") doc.overview = data.overview;
		if (typeof data.architectureNotes === "string") {
			doc.architectureNotes = data.architectureNotes;
		}
		if (typeof data.contractSection === "string") {
			doc.contractSection = data.contractSection;
		}
		if (typeof data.rolloutPlan === "string") {
			doc.rolloutPlan = data.rolloutPlan;
		}
		if (data.status) {
			if (data.status === "approved") {
				const report = analyzeSpecAlignment(
					doc,
					REPO_PROTO_SCHEMAS,
					scannedServices,
				);
				if (report.alignmentPct < 80) {
					res.status(409).json({
						error: `Interface alignment is ${report.alignmentPct}%. Sync protobuf interfaces to at least 80% before approving.`,
					});
					return;
				}
			}
			doc.status = data.status;
		}

		doc.updatedAt = new Date().toISOString();
		persistDocs();
		res.json({ doc, state: buildPayload() });
	});

const SyncInterfacesSchema = z
	.object({
		overview: z.string().max(4000).optional(),
		architectureNotes: z.string().max(6000).optional(),
		rolloutPlan: z.string().max(4000).optional(),
	})
	.optional();

	router.post("/docs/:docId/sync-interfaces", (req, res) => {
		const doc = docs.find((d) => d.id === req.params.docId);
		if (!doc) {
			res.status(404).json({ error: "Engineering design doc not found." });
			return;
		}

		const parsed = SyncInterfacesSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error:
					parsed.error.issues[0]?.message ?? "Invalid interface sync payload.",
			});
			return;
		}
		if (parsed.data) {
			if (typeof parsed.data.overview === "string") {
				doc.overview = parsed.data.overview;
			}
			if (typeof parsed.data.architectureNotes === "string") {
				doc.architectureNotes = parsed.data.architectureNotes;
			}
			if (typeof parsed.data.rolloutPlan === "string") {
				doc.rolloutPlan = parsed.data.rolloutPlan;
			}
		}

		const boundSchemas = REPO_PROTO_SCHEMAS.filter((s) =>
			doc.schemaIds.includes(s.id),
		);
		const boundServices = scannedServices.filter((s) =>
			doc.serviceIds.includes(s.id),
		);

		doc.contractSection = buildContractSectionText(boundSchemas, boundServices);
		// Also clean known drifted tokens from prose when explicitly syncing contracts
		doc.overview = doc.overview
			.replace(/\bbatch_limit\b/g, "batch_size")
			.replace(/\blegacy_v1_payload\b/gi, "PartitionBatchRequest")
			.replace(/\bapprove_gate\b/g, "SubmitPromotionGate");
		doc.architectureNotes = doc.architectureNotes
			.replace(/\bbatch_limit\b/g, "batch_size")
			.replace(/\blegacy_v1_payload\b/gi, "PartitionBatchRequest")
			.replace(/\bapprove_gate\b/g, "SubmitPromotionGate");
		doc.updatedAt = new Date().toISOString();
		persistDocs();

		res.json({ doc, state: buildPayload() });
	});

	router.post("/docs/:docId/comments", (req, res) => {
		const doc = docs.find((d) => d.id === req.params.docId);
		if (!doc) {
			res.status(404).json({ error: "Engineering design doc not found." });
			return;
		}

		const parsed = CreateCommentSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: parsed.error.issues[0]?.message ?? "Invalid review comment.",
			});
			return;
		}

		doc.comments.push({
			id: `rc-${crypto.randomUUID().slice(0, 6)}`,
			author: parsed.data.author ?? "Jordan Kim",
			role: parsed.data.role ?? "Principal Engineer",
			category: parsed.data.category,
			linkedSymbol: parsed.data.linkedSymbol || null,
			body: parsed.data.body,
			resolved: parsed.data.category === "approval",
			createdAt: new Date().toISOString(),
		});

		if (doc.status === "draft") {
			doc.status = "in-review";
		}
		doc.updatedAt = new Date().toISOString();
		persistDocs();
		res.status(201).json({ doc, state: buildPayload() });
	});

	router.patch("/docs/:docId/comments/:commentId", (req, res) => {
		const doc = docs.find((d) => d.id === req.params.docId);
		if (!doc) {
			res.status(404).json({ error: "Engineering design doc not found." });
			return;
		}
		const comment = doc.comments.find((c) => c.id === req.params.commentId);
		if (!comment) {
			res.status(404).json({ error: "Review comment not found." });
			return;
		}
		const parsed = PatchCommentSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({ error: "Boolean 'resolved' field is required." });
			return;
		}
		comment.resolved = parsed.data.resolved;
		doc.updatedAt = new Date().toISOString();
		persistDocs();
		res.json({ doc, state: buildPayload() });
	});

	return router;
}
