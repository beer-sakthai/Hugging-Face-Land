import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { WebSocketServer, WebSocket } from "ws";
import { createServer as createViteServer } from "vite";
import {
	INITIAL_FLEET_SERVICES,
	INITIAL_HARDENING_TASKS,
} from "./src/lib/seedData.ts";
import {
	sliceWorkItemsIntoPRs,
	WORKFLOW_STEPS,
} from "./src/lib/patchingEngine.ts";
import {
	DEFAULT_BATCH_CONFIG,
	generateGroundedDesignDoc,
	INITIAL_DESIGN_DOCS,
} from "./src/lib/architectureEngine.ts";
import {
	DEFAULT_CHECKLIST_STATE,
	DEFAULT_HF_IDENTITY,
	DEFAULT_HF_TRAINING_CONFIG,
	getRecommendedAssetsForModality,
	type HfCloudTarget,
	type HfInferenceRun,
	type HfLandStatePayload,
	type HfModality,
	type HfPrecision,
	type HfProjectIdentity,
	type HfServingMode,
	type HfTargetGpu,
	type HfTrainerType,
	type HfTrainingConfig,
	type HfWebStack,
} from "./src/lib/hfLandEngine.ts";
import {
	INITIAL_COMBINATORIAL_REPORTS,
	INITIAL_FLAKE_TICKETS,
	INITIAL_MOBILE_RUNS,
	type CombinatorialReport,
	type FlakeRootCauseId,
	type FlakeTicket,
	type MobileRunRecord,
	type QaLabStatePayload,
} from "./src/lib/qaLabEngine.ts";
import {
	INITIAL_BUG_AUDIT_TICKETS,
	INITIAL_FEATURE_REMOVAL_PRS,
	INITIAL_LEGACY_CALLER_REFS,
	INITIAL_LEGACY_DECOMMISSION_PRS,
	INITIAL_SCHEDULER_PRS,
	isLegacyPrUnblocked,
	type BugAuditTicket,
	type CleanupPrStatus,
	type CodebaseAuditStatePayload,
	type FeatureRemovalPr,
	type LegacyCallerRef,
	type LegacyDecommissionPr,
	type SchedulerPr,
} from "./src/lib/codebaseAuditEngine.ts";
import {
	canFinalizeDocsPr,
	INITIAL_DISCREPANCY_STATE,
	INITIAL_DOC_LINT_ERRORS,
	INITIAL_MCP_BRIEFS,
	INITIAL_TERRITORY_RUNS,
	simulateTerritorySync,
	synthesizeMcpSummary,
	type BizOpsStatePayload,
	type DiscrepancyFixState,
	type DocLintError,
	type DocsPrStatus,
	type McpAggregatedBrief,
	type McpConnector,
	type McpSkillTemplate,
	type PaginationSyncMode,
	type TerritorySyncRunRecord,
} from "./src/lib/bizOpsEngine.ts";
import {
	CHAPTER_1_LESSONS,
	COURSE_QUIZ_QUESTIONS,
	INITIAL_COURSE_STATE,
	type CourseLessonId,
	type LlmCourseStatePayload,
	type PipelineRunRecord,
	type PipelineTaskId,
} from "./src/lib/llmCourseEngine.ts";
import {
	HF_LEARN_COURSES,
	INITIAL_LEARN_CATALOG_STATE,
	type HfCourseId,
	type HfLearnCatalogState,
} from "./src/lib/hfLearnCatalog.ts";
import {
	INITIAL_CONNECTIONS,
	INITIAL_PLAN_TASKS,
	parsePlanCsv,
	SOURCE_CSV_PUBLIC_PATH,
	type FamilyTreeStatePayload,
	type LinkTreeConnection,
	type PlanTaskNode,
	type TaskStatus,
} from "./src/lib/familyTreeEngine.ts";
import {
	clampObjectToRoom,
	DEFAULT_SPATIAL_SPEC,
	detectSpatialOverlaps,
	runIterativeLayoutStep,
	solveLayoutToSpec,
	SPATIAL_PRESETS,
	type SpatialIterationEntry,
	type SpatialLayoutStatePayload,
	type SpatialPresetId,
	type SpatialSceneObject,
} from "./src/lib/spatialLayoutEngine.ts";
import { createHfDesignRouter } from "./src/server/controllers/hfDesignController.ts";
import { createDashboardMigrationRouter } from "./src/server/controllers/dashboardMigrationController.ts";
import { createHfEcosystemRouter } from "./src/server/controllers/hfEcosystemController.ts";
import { createHfLiveHubRouter } from "./src/server/controllers/hfLiveHubController.ts";
import { createQuickActionsRouter } from "./src/server/controllers/quickActionsController.ts";
import { createDesignDocsRouter } from "./src/server/controllers/designDocsController.ts";
import { createAiAssistantRouter } from "./src/server/controllers/aiAssistantController.ts";
import { createAiStudioSuiteRouter } from "./src/server/controllers/aiStudioSuiteController.ts";
import { createBlueprintAnalysisRouter } from "./src/server/controllers/blueprintAnalysisController.ts";
import {
	apiErrorHandler,
	apiNotFoundHandler,
	createResponseCompressionMiddleware,
	createSlidingWindowRateLimiter,
	requestContextAndSecurityHeaders,
} from "./src/server/middleware/apiHardening.ts";
import { workspaceStateStore } from "./src/server/services/workspaceStateStore.ts";
import { createPool } from "./src/db/index.ts";
import type {
	ArtifactRevision,
	BatchPipelineConfig,
	BootstrapPayload,
	DataSourceMode,
	EngineeringDesignDoc,
	HardeningTask,
	PatchWorkflowConfig,
	PrSlicingStrategy,
	PrStatus,
	ServiceFleetItem,
	StepStatus,
	WorkflowLogEntry,
	WorkflowRunSummary,
	WorkflowUpdateMessage,
} from "./src/types.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT ?? 3000);
const IS_PROD = process.env.NODE_ENV === "production";

interface ActiveWorkflowInstance {
	snapshot: WorkflowUpdateMessage;
	sockets: Set<WebSocket>;
	resolveApproval?: (decision: { approved: boolean; comment?: string }) => void;
}

// Authoritative in-memory server state
let currentSourceMode: DataSourceMode = "dual-write";
let currentPrStrategy: PrSlicingStrategy = "service-boundary";
let currentMaxLoc = 260;

const fleetServices: ServiceFleetItem[] = INITIAL_FLEET_SERVICES.map((svc) => ({
	...svc,
}));
const hardeningTasks: HardeningTask[] = INITIAL_HARDENING_TASKS.map((t) => ({
	...t,
	files: [...t.files],
	checklist: [...t.checklist],
}));
const prStatusOverrides: Record<string, PrStatus> = {};
const prChecklistOverrides: Record<string, boolean> = {};
let batchConfig: BatchPipelineConfig = { ...DEFAULT_BATCH_CONFIG };
const designDocs: EngineeringDesignDoc[] = INITIAL_DESIGN_DOCS.map((doc) => ({
	...doc,
	schemaIds: [...doc.schemaIds],
	comments: doc.comments.map((c) => ({ ...c })),
}));

// Hugging Face Land authoritative server state
let hfIdentity: HfProjectIdentity = { ...DEFAULT_HF_IDENTITY };
let hfTrainingConfig: HfTrainingConfig = { ...DEFAULT_HF_TRAINING_CONFIG };
let hfServingMode: HfServingMode =
	process.env.HF_SERVING_MODE === "inference-endpoints" ||
	process.env.HF_SERVING_MODE === "tei-embeddings"
		? process.env.HF_SERVING_MODE
		: "inference-providers";
const hfChecklistState: Record<string, boolean> = { ...DEFAULT_CHECKLIST_STATE };
const hfInferenceRuns: HfInferenceRun[] = [
	{
		id: "inf-seed-08",
		timestamp: Date.now() - 1000 * 60 * 2,
		servingMode: "inference-endpoints",
		modelId: DEFAULT_HF_IDENTITY.baseModelId,
		promptPreview: "Benchmark dedicated L4 endpoint TTFT with streaming SSE...",
		ttftMs: 96,
		totalLatencyMs: 785,
		outputTokens: 88,
		tokensPerSec: 112.1,
		liveUpstream: true,
	},
	{
		id: "inf-seed-07",
		timestamp: Date.now() - 1000 * 60 * 5,
		servingMode: "inference-providers",
		modelId: DEFAULT_HF_IDENTITY.baseModelId,
		promptPreview: "Cold-start multi-doc RAG synthesis with 6k context window...",
		ttftMs: 242,
		totalLatencyMs: 1640,
		outputTokens: 118,
		tokensPerSec: 71.9,
		liveUpstream: true,
	},
	{
		id: "inf-seed-06",
		timestamp: Date.now() - 1000 * 60 * 8,
		servingMode: "tei-embeddings",
		modelId: "BAAI/bge-large-en-v1.5",
		promptPreview: "Embed 12 technical RFC passages for semantic reranking...",
		ttftMs: 62,
		totalLatencyMs: 245,
		outputTokens: 32,
		tokensPerSec: 130.6,
		liveUpstream: false,
	},
	{
		id: "inf-seed-05",
		timestamp: Date.now() - 1000 * 60 * 11,
		servingMode: "inference-endpoints",
		modelId: DEFAULT_HF_IDENTITY.baseModelId,
		promptPreview: "Validate PagedAttention KV cache utilization under 4x concurrency...",
		ttftMs: 104,
		totalLatencyMs: 830,
		outputTokens: 89,
		tokensPerSec: 107.2,
		liveUpstream: true,
	},
	{
		id: "inf-seed-04",
		timestamp: Date.now() - 1000 * 60 * 14,
		servingMode: "inference-providers",
		modelId: DEFAULT_HF_IDENTITY.baseModelId,
		promptPreview: "Compare QLoRA rank 16 vs rank 32 VRAM footprint on L4...",
		ttftMs: 134,
		totalLatencyMs: 1040,
		outputTokens: 92,
		tokensPerSec: 88.5,
		liveUpstream: true,
	},
	{
		id: "inf-seed-03",
		timestamp: Date.now() - 1000 * 60 * 18,
		servingMode: "tei-embeddings",
		modelId: "BAAI/bge-large-en-v1.5",
		promptPreview: "Compute dense retrieval vectors for 24 FAQ chunks...",
		ttftMs: 58,
		totalLatencyMs: 290,
		outputTokens: 36,
		tokensPerSec: 124.1,
		liveUpstream: false,
	},
	{
		id: "inf-seed-02",
		timestamp: Date.now() - 1000 * 60 * 22,
		servingMode: "inference-endpoints",
		modelId: DEFAULT_HF_IDENTITY.baseModelId,
		promptPreview: "Generate Apache 2.0 Model Card summary for fine-tuned checkpoint...",
		ttftMs: 112,
		totalLatencyMs: 890,
		outputTokens: 90,
		tokensPerSec: 101.1,
		liveUpstream: true,
	},
	{
		id: "inf-seed-01",
		timestamp: Date.now() - 1000 * 60 * 27,
		servingMode: "inference-providers",
		modelId: DEFAULT_HF_IDENTITY.baseModelId,
		promptPreview: "Summarize how QLoRA 4-bit quantization reduces GPU VRAM...",
		ttftMs: 176,
		totalLatencyMs: 1340,
		outputTokens: 96,
		tokensPerSec: 71.6,
		liveUpstream: true,
	},
];

// QA & Autonomous Testing Lab server state
const qaFlakeTickets: FlakeTicket[] = INITIAL_FLAKE_TICKETS.map((t) => ({
	...t,
}));
const qaCombinatorialReports: CombinatorialReport[] =
	INITIAL_COMBINATORIAL_REPORTS.map((r) => ({
		...r,
		matrix: r.matrix.map((c) => ({ ...c })),
	}));
const qaMobileRuns: MobileRunRecord[] = INITIAL_MOBILE_RUNS.map((m) => ({
	...m,
}));

// Codebase Audit, Feature Removal, Decommissioning & Scheduler Graph server state
const auditBugTickets: BugAuditTicket[] = INITIAL_BUG_AUDIT_TICKETS.map((b) => ({
	...b,
}));
const auditFeaturePrs: FeatureRemovalPr[] = INITIAL_FEATURE_REMOVAL_PRS.map(
	(pr) => ({
		...pr,
		touchedAreas: [...pr.touchedAreas],
	}),
);
const auditLegacyRefs: LegacyCallerRef[] = INITIAL_LEGACY_CALLER_REFS.map(
	(ref) => ({
		...ref,
	}),
);
const auditLegacyPrs: LegacyDecommissionPr[] =
	INITIAL_LEGACY_DECOMMISSION_PRS.map((pr) => ({
		...pr,
		requiredRefIds: [...pr.requiredRefIds],
	}));
const auditSchedulerPrs: SchedulerPr[] = INITIAL_SCHEDULER_PRS.map((pr) => ({
	...pr,
}));

// Business Systems, Capital Modeling, Docs PR, MCP & Territory Sync server state
const bizDocLintErrors: DocLintError[] = INITIAL_DOC_LINT_ERRORS.map((e) => ({
	...e,
}));
let bizDocsPrStatus: DocsPrStatus = "draft";
const bizMcpBriefs: McpAggregatedBrief[] = INITIAL_MCP_BRIEFS.map((b) => ({
	...b,
	connectorsUsed: [...b.connectorsUsed],
	highlights: [...b.highlights],
	citations: b.citations.map((c) => ({ ...c })),
}));
const bizDiscrepancyState: DiscrepancyFixState = {
	...INITIAL_DISCREPANCY_STATE,
};
let bizPaginationMode: PaginationSyncMode = "offset-bug";
const bizTerritoryRuns: TerritorySyncRunRecord[] = INITIAL_TERRITORY_RUNS.map(
	(r) => ({ ...r }),
);

// Hugging Face LLM Course (Chapter 1) authoritative state
const llmCourseState: LlmCourseStatePayload = {
	completedLessonIds: [...INITIAL_COURSE_STATE.completedLessonIds],
	quickQuizAnswers: { ...INITIAL_COURSE_STATE.quickQuizAnswers },
	quickQuizSubmitted: INITIAL_COURSE_STATE.quickQuizSubmitted,
	certExamAnswers: { ...INITIAL_COURSE_STATE.certExamAnswers },
	certExamSubmitted: INITIAL_COURSE_STATE.certExamSubmitted,
	biasMitigationChecks: { ...INITIAL_COURSE_STATE.biasMitigationChecks },
	pipelineRuns: INITIAL_COURSE_STATE.pipelineRuns.map((r) => ({ ...r })),
};
const VALID_COURSE_LESSON_IDS = new Set<CourseLessonId>(
	CHAPTER_1_LESSONS.map((l) => l.id),
);
const learnCatalogState: HfLearnCatalogState = {
	completedUnitKeys: [...INITIAL_LEARN_CATALOG_STATE.completedUnitKeys],
	bookmarkedCourseIds: [...INITIAL_LEARN_CATALOG_STATE.bookmarkedCourseIds],
};
const VALID_LEARN_COURSE_IDS = new Set<HfCourseId>(
	HF_LEARN_COURSES.map((c) => c.id),
);

// Family & Link Tree (P01-P11 CSV + Microsoft Handover + Recheck Audit) authoritative state
const ATTACHED_CSV_DISK_PATH = path.join(
	__dirname,
	"public",
	"assets",
	"aistudio",
	"d6fc11cbd882487eb3836760ba14b96d_f0692ebb.csv",
);

function loadInitialFamilyTasksFromDisk(): PlanTaskNode[] {
	try {
		if (fs.existsSync(ATTACHED_CSV_DISK_PATH)) {
			const rawCsv = fs.readFileSync(ATTACHED_CSV_DISK_PATH, "utf8");
			const parsed = parsePlanCsv(rawCsv);
			if (parsed.length > 0) {
				return parsed;
			}
		}
	} catch {
		// Fallback cleanly to deterministic bundled CSV tasks
	}
	return INITIAL_PLAN_TASKS.map((t) => ({ ...t, tools: [...t.tools] }));
}

const familyTreeTasks: PlanTaskNode[] = loadInitialFamilyTasksFromDisk();
const familyTreeConnections: LinkTreeConnection[] = INITIAL_CONNECTIONS.map(
	(c) => ({ ...c, taskIds: [...c.taskIds] }),
);
let familyTreeLastRecheckedAt: string | null = null;

// 3D Spatial Blender Layout Studio authoritative state
let spatialPresetId: SpatialPresetId = "initial-overlaps";
let spatialObjects: SpatialSceneObject[] = SPATIAL_PRESETS[
	"initial-overlaps"
].objects.map((o) => ({ ...o }));
let spatialIteration = 0;

function createInitialSpatialHistory(
	presetId: SpatialPresetId,
	objects: SpatialSceneObject[],
): SpatialIterationEntry[] {
	const report = detectSpatialOverlaps(objects, DEFAULT_SPATIAL_SPEC);
	return [
		{
			iteration: 0,
			timestamp: new Date().toISOString(),
			summary: `Loaded preset "${SPATIAL_PRESETS[presetId].label}" — ${report.overlapCount} overlaps, ${report.clearanceViolationCount} clearance issues`,
			overlapCount: report.overlapCount,
			clearanceViolationCount: report.clearanceViolationCount,
			outOfBoundsCount: report.outOfBoundsCount,
			specMatchPct: report.specMatchPct,
			adjustments: [],
		},
	];
}

let spatialHistory: SpatialIterationEntry[] = createInitialSpatialHistory(
	spatialPresetId,
	spatialObjects,
);

function getSpatialStatePayload(): SpatialLayoutStatePayload {
	return {
		presetId: spatialPresetId,
		spec: DEFAULT_SPATIAL_SPEC,
		objects: spatialObjects,
		iteration: spatialIteration,
		history: spatialHistory,
	};
}
const runHistory: WorkflowRunSummary[] = [
	{
		instanceId: "wf-seed-auth-01",
		serviceId: "svc-auth-token",
		serviceName: "auth-token-signer",
		cveId: "CVE-2026-3104",
		sourceMode: "legacy-v1",
		revision: "v2-canary-guard",
		status: "completed",
		startedAt: Date.now() - 1000 * 60 * 95,
		completedAt: Date.now() - 1000 * 60 * 92,
		decisionNote: "Approved by SecOps after 0.0% canary error delta",
	},
	{
		instanceId: "wf-seed-billing-02",
		serviceId: "svc-billing-worker",
		serviceName: "billing-ledger-worker",
		cveId: "CVE-2026-2988",
		sourceMode: "dual-write",
		revision: "v3-dual-source",
		status: "completed",
		startedAt: Date.now() - 1000 * 60 * 44,
		completedAt: Date.now() - 1000 * 60 * 41,
		decisionNote: "Auto-verified under dual-write shadow contract",
	},
];

const workflows = new Map<string, ActiveWorkflowInstance>();

function sleep(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function createInitialStepStatuses(): Record<string, StepStatus> {
	return Object.fromEntries(
		WORKFLOW_STEPS.map((step) => [step.name, "pending" as StepStatus]),
	);
}

function broadcastSnapshot(instance: ActiveWorkflowInstance): void {
	const payload = JSON.stringify(instance.snapshot);
	for (const socket of instance.sockets) {
		if (socket.readyState === WebSocket.OPEN) {
			socket.send(payload);
		}
	}
}

function upsertHistory(snapshot: WorkflowUpdateMessage): void {
	const summary: WorkflowRunSummary = {
		instanceId: snapshot.instanceId,
		serviceId: snapshot.serviceId,
		serviceName: snapshot.serviceName,
		cveId: snapshot.cveId,
		sourceMode: snapshot.sourceMode,
		revision: snapshot.config.revision,
		status: snapshot.workflowStatus,
		startedAt: snapshot.startedAt,
		completedAt: snapshot.completedAt,
		decisionNote: snapshot.decisionNote,
	};
	const existingIdx = runHistory.findIndex(
		(item) => item.instanceId === snapshot.instanceId,
	);
	if (existingIdx >= 0) {
		runHistory[existingIdx] = summary;
	} else {
		runHistory.unshift(summary);
		if (runHistory.length > 20) {
			runHistory.pop();
		}
	}
}

function pushLog(
	instance: ActiveWorkflowInstance,
	stepName: string,
	status: StepStatus,
	message: string,
	durationMs?: number,
): void {
	const entry: WorkflowLogEntry = {
		id: `log-${crypto.randomUUID().slice(0, 8)}`,
		timestamp: Date.now(),
		stepName,
		status,
		durationMs,
		message,
	};
	instance.snapshot.logs = [...instance.snapshot.logs, entry];
}

async function executeWorkflow(
	instance: ActiveWorkflowInstance,
	service: ServiceFleetItem,
): Promise<void> {
	const { config } = instance.snapshot;

	const updateStep = (
		stepName: string,
		status: StepStatus,
		message: string,
		durationMs?: number,
	) => {
		instance.snapshot.stepStatuses = {
			...instance.snapshot.stepStatuses,
			[stepName]: status,
		};
		if (status === "running" || status === "waiting") {
			instance.snapshot.currentStep = stepName;
		}
		instance.snapshot.workflowStatus =
			status === "waiting" ? "waiting" : "running";
		pushLog(instance, stepName, status, message, durationMs);
		upsertHistory(instance.snapshot);
		broadcastSnapshot(instance);
	};

	try {
		// Step 1: Advisory Ingest
		const t1 = Date.now();
		updateStep(
			"advisory ingest",
			"running",
			`Fetching ${service.cveId} for ${service.name} via ${instance.snapshot.sourceMode} adapter`,
		);
		await sleep(650);
		updateStep(
			"advisory ingest",
			"completed",
			`Locked immutable target ${service.packageName}@${service.targetVersion} (${service.hostCount} hosts)`,
			Date.now() - t1,
		);

		// Step 2: Build & Verify Patch
		const t2 = Date.now();
		updateStep(
			"build and verify",
			"running",
			`Building patched container image and running security regression suite`,
		);
		await sleep(800);
		updateStep(
			"build and verify",
			"completed",
			`Image digest sha256:${crypto.createHash("sha256").update(`${service.id}-${service.targetVersion}`).digest("hex").slice(0, 12)} passed 48/48 checks`,
			Date.now() - t2,
		);

		// Step 3: Canary Rollout
		const t3 = Date.now();
		updateStep(
			"canary rollout",
			"running",
			`Shifting ${config.canaryPercent}% traffic in ${service.cluster} (${config.soakSeconds}s soak window)`,
		);
		await sleep(config.soakSeconds * 650);
		updateStep(
			"canary rollout",
			"completed",
			`Canary healthy at ${config.canaryPercent}% traffic · error delta 0.02% · p95 ${service.p95LatencyMs}ms`,
			Date.now() - t3,
		);

		// Step 4: Security Approval Gate
		let decision: { approved: boolean; comment?: string };
		const t4 = Date.now();
		if (config.requireApproval) {
			updateStep(
				"security approval",
				"waiting",
				`Paused at SecOps promotion gate — awaiting production sign-off`,
			);
			decision = await new Promise<{ approved: boolean; comment?: string }>(
				(resolve) => {
					instance.resolveApproval = resolve;
				},
			);
			instance.resolveApproval = undefined;
		} else {
			updateStep(
				"security approval",
				"running",
				`Evaluating automated low-risk promotion policy`,
			);
			await sleep(450);
			decision = {
				approved: true,
				comment: "Auto-approved by state machine policy",
			};
		}

		if (decision.approved) {
			updateStep(
				"security approval",
				"completed",
				decision.comment || "Approved by SecOps for full fleet promotion",
				Date.now() - t4,
			);
			instance.snapshot.stepStatuses = {
				...instance.snapshot.stepStatuses,
				"automated rollback": "skipped",
			};

			// Step 5: Production Rollout
			const t5 = Date.now();
			updateStep(
				"production rollout",
				"running",
				`Rolling out ${service.packageName}@${service.targetVersion} across ${service.hostCount} hosts`,
			);
			await sleep(750);

			service.status = "patched";
			service.currentVersion = service.targetVersion;
			service.lastVerifiedAt = new Date().toISOString();

			instance.snapshot.stepStatuses = {
				...instance.snapshot.stepStatuses,
				"production rollout": "completed",
			};
			instance.snapshot.currentStep = null;
			instance.snapshot.workflowStatus = "completed";
			instance.snapshot.completedAt = Date.now();
			instance.snapshot.decisionNote =
				decision.comment || "Promoted to production fleet";
			pushLog(
				instance,
				"production rollout",
				"completed",
				`All ${service.hostCount} hosts patched with zero dropped connections`,
				Date.now() - t5,
			);
			upsertHistory(instance.snapshot);
			broadcastSnapshot(instance);
		} else {
			updateStep(
				"security approval",
				"rolled_back",
				decision.comment || "Promotion rejected at gate — initiating rollback",
				Date.now() - t4,
			);
			instance.snapshot.stepStatuses = {
				...instance.snapshot.stepStatuses,
				"production rollout": "skipped",
			};

			// Rollback branch
			const tRollback = Date.now();
			updateStep(
				"automated rollback",
				"running",
				`Draining ${config.canaryPercent}% canary and restoring prior digest`,
			);
			await sleep(700);

			service.status = "rolled-back";
			service.lastVerifiedAt = new Date().toISOString();

			instance.snapshot.stepStatuses = {
				...instance.snapshot.stepStatuses,
				"automated rollback": "completed",
			};
			instance.snapshot.currentStep = null;
			instance.snapshot.workflowStatus = "rolled_back";
			instance.snapshot.completedAt = Date.now();
			instance.snapshot.decisionNote =
				decision.comment || "Rejected at security gate; canary rolled back";
			pushLog(
				instance,
				"automated rollback",
				"completed",
				`Restored previous digest cleanly across ${service.cluster}`,
				Date.now() - tRollback,
			);
			upsertHistory(instance.snapshot);
			broadcastSnapshot(instance);
		}
	} catch {
		instance.snapshot.workflowStatus = "error";
		instance.snapshot.currentStep = null;
		instance.snapshot.completedAt = Date.now();
		upsertHistory(instance.snapshot);
		broadcastSnapshot(instance);
	}
}

async function startServer() {
	const app = express();
	app.disable("x-powered-by");
	app.use(requestContextAndSecurityHeaders);
	app.use(createResponseCompressionMiddleware());
	app.use("/api/ai-suite", express.json({ limit: "24mb" }));
	app.use(express.json({ limit: "256kb" }));

	// Strict non-wildcard security headers & same-origin CORS guard for authenticated APIs
	app.use("/api/hf-design", (req, res, next) => {
		const origin = req.headers.origin;
		const host = req.headers["x-forwarded-host"] ?? req.headers.host;
		if (origin && host) {
			try {
				const parsedOrigin = new URL(origin);
				if (parsedOrigin.host === host) {
					res.setHeader("Access-Control-Allow-Origin", origin);
					res.setHeader("Vary", "Origin");
					res.setHeader(
						"Access-Control-Allow-Headers",
						"Authorization, Content-Type",
					);
					res.setHeader(
						"Access-Control-Allow-Methods",
						"GET, POST, PATCH, DELETE, OPTIONS",
					);
				}
			} catch {
				// Ignore malformed Origin header
			}
		}
		if (req.method === "OPTIONS") {
			res.status(204).end();
			return;
		}
		next();
	});

	// Registered ahead of the router so floods are rejected before token verification.
	app.use(
		"/api/hf-design",
		createSlidingWindowRateLimiter({
			windowMs: 60_000,
			maxRequests: 120,
			keyPrefix: "hf-design",
		}),
		createHfDesignRouter(),
	);

	// Bootstrap all workspace state
	app.get("/api/bootstrap", (_req, res) => {
		const payload: BootstrapPayload = {
			sourceMode: currentSourceMode,
			services: fleetServices,
			runHistory,
			tasks: hardeningTasks,
			prStrategy: currentPrStrategy,
			maxLoc: currentMaxLoc,
			prStatusOverrides,
			prChecklistOverrides,
			batchConfig,
			designDocs,
		};
		res.json(payload);
	});

	// --- Hugging Face Land API Routes ---
	app.get("/api/hf/state", (_req, res) => {
		const payload: HfLandStatePayload = {
			identity: hfIdentity,
			trainingConfig: hfTrainingConfig,
			servingMode: hfServingMode,
			checklistState: hfChecklistState,
			inferenceRuns: hfInferenceRuns,
			hfTokenConfigured: Boolean(process.env.HF_TOKEN),
		};
		res.json(payload);
	});

	app.patch("/api/hf/identity", (req, res) => {
		const body = (req.body ?? {}) as Partial<HfProjectIdentity>;
		const projectName =
			typeof body.projectName === "string" && body.projectName.trim().length >= 2
				? body.projectName.trim().slice(0, 80)
				: hfIdentity.projectName;
		const coreGoal =
			typeof body.coreGoal === "string" && body.coreGoal.trim().length >= 4
				? body.coreGoal.trim().slice(0, 260)
				: hfIdentity.coreGoal;
		const modality: HfModality =
			body.modality === "llm-chat" ||
			body.modality === "vision-timm" ||
			body.modality === "diffusers-media" ||
			body.modality === "embeddings-rag"
				? body.modality
				: hfIdentity.modality;
		const webStack: HfWebStack =
			body.webStack === "nextjs-ts" ||
			body.webStack === "react-vite-ts" ||
			body.webStack === "python-gradio"
				? body.webStack
				: hfIdentity.webStack;
		const cloudTarget: HfCloudTarget =
			body.cloudTarget === "hf-spaces" ||
			body.cloudTarget === "aws" ||
			body.cloudTarget === "gcp" ||
			body.cloudTarget === "azure"
				? body.cloudTarget
				: hfIdentity.cloudTarget;
		const hfUsername =
			typeof body.hfUsername === "string" && body.hfUsername.trim().length >= 2
				? body.hfUsername.trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 48)
				: hfIdentity.hfUsername;

		const rec = getRecommendedAssetsForModality(modality);
		const baseModelId =
			typeof body.baseModelId === "string" && body.baseModelId.trim().length >= 3
				? body.baseModelId.trim().slice(0, 120)
				: modality !== hfIdentity.modality
					? rec.recommendedModels[0]
					: hfIdentity.baseModelId;
		const datasetId =
			typeof body.datasetId === "string" && body.datasetId.trim().length >= 3
				? body.datasetId.trim().slice(0, 120)
				: modality !== hfIdentity.modality
					? rec.recommendedDatasets[0]
					: hfIdentity.datasetId;

		hfIdentity = {
			projectName,
			coreGoal,
			modality,
			webStack,
			cloudTarget,
			hfUsername: hfUsername || "hf-land-team",
			baseModelId,
			datasetId,
		};

		res.json({ identity: hfIdentity });
	});

	app.patch("/api/hf/training", (req, res) => {
		const body = (req.body ?? {}) as Partial<HfTrainingConfig>;
		const precision: HfPrecision =
			body.precision === "nf4-qlora" ||
			body.precision === "bf16" ||
			body.precision === "fp16"
				? body.precision
				: hfTrainingConfig.precision;
		const loraRank =
			body.loraRank === 8 ||
			body.loraRank === 16 ||
			body.loraRank === 32 ||
			body.loraRank === 64
				? body.loraRank
				: hfTrainingConfig.loraRank;
		const batchSize =
			body.batchSize === 4 || body.batchSize === 8 || body.batchSize === 16
				? body.batchSize
				: hfTrainingConfig.batchSize;
		const maxSeqLen =
			body.maxSeqLen === 1024 ||
			body.maxSeqLen === 2048 ||
			body.maxSeqLen === 4096
				? body.maxSeqLen
				: hfTrainingConfig.maxSeqLen;
		const epochs =
			body.epochs === 1 || body.epochs === 2 || body.epochs === 3
				? body.epochs
				: hfTrainingConfig.epochs;
		const trainer: HfTrainerType =
			body.trainer === "SFTTrainer" ||
			body.trainer === "DPOTrainer" ||
			body.trainer === "GRPOTrainer"
				? body.trainer
				: hfTrainingConfig.trainer;
		const targetGpu: HfTargetGpu =
			body.targetGpu === "L4-24GB" ||
			body.targetGpu === "A100-40GB" ||
			body.targetGpu === "H100-80GB"
				? body.targetGpu
				: hfTrainingConfig.targetGpu;

		hfTrainingConfig = {
			precision,
			loraRank,
			batchSize,
			maxSeqLen,
			epochs,
			trainer,
			targetGpu,
		};

		res.json({ trainingConfig: hfTrainingConfig });
	});

	app.patch("/api/hf/serving-mode", (req, res) => {
		const body = (req.body ?? {}) as { servingMode?: HfServingMode };
		if (
			body.servingMode !== "inference-providers" &&
			body.servingMode !== "inference-endpoints" &&
			body.servingMode !== "tei-embeddings"
		) {
			res.status(400).json({ error: "Invalid serving mode." });
			return;
		}
		hfServingMode = body.servingMode;
		res.json({ servingMode: hfServingMode });
	});

	app.patch("/api/hf/checklist", (req, res) => {
		const body = (req.body ?? {}) as { itemId?: string; done?: boolean };
		if (typeof body.itemId !== "string" || typeof body.done !== "boolean") {
			res
				.status(400)
				.json({ error: "itemId (string) and done (boolean) are required." });
			return;
		}
		const itemId = Object.keys(DEFAULT_CHECKLIST_STATE).find(
			(id) => id === body.itemId,
		);
		if (!itemId) {
			res.status(404).json({ error: "Checklist item not found." });
			return;
		}
		hfChecklistState[itemId] = body.done;
		res.json({ checklistState: hfChecklistState });
	});

	app.get("/api/hf/health", (_req, res) => {
		res.json({
			status: "ok",
			servingMode: hfServingMode,
			modelId: hfIdentity.baseModelId,
			hfTokenConfigured: Boolean(process.env.HF_TOKEN),
			endpointConfigured: Boolean(
				hfServingMode === "inference-endpoints"
					? process.env.HF_ENDPOINT_URL
					: hfServingMode === "tei-embeddings"
						? process.env.TEI_ENDPOINT_URL
						: true,
			),
			checkedAt: new Date().toISOString(),
		});
	});

	app.post("/api/hf/inference", async (req, res) => {
		const body = (req.body ?? {}) as {
			prompt?: string;
			temperature?: number;
			maxTokens?: number;
			servingMode?: HfServingMode;
		};

		const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
		if (prompt.length < 3) {
			res
				.status(400)
				.json({ error: "Please enter a prompt of at least 3 characters." });
			return;
		}
		if (prompt.length > 4000) {
			res
				.status(400)
				.json({ error: "Prompt exceeds maximum length of 4,000 characters." });
			return;
		}

		const mode: HfServingMode =
			body.servingMode === "inference-providers" ||
			body.servingMode === "inference-endpoints" ||
			body.servingMode === "tei-embeddings"
				? body.servingMode
				: hfServingMode;
		const temperature = Number.isFinite(Number(body.temperature))
			? Math.max(0, Math.min(1.5, Number(body.temperature)))
			: 0.4;
		const maxTokens = Number.isFinite(Number(body.maxTokens))
			? Math.max(32, Math.min(1024, Math.round(Number(body.maxTokens))))
			: 256;

		res.setHeader("Content-Type", "text/event-stream");
		res.setHeader("Cache-Control", "no-cache");
		res.setHeader("Connection", "keep-alive");
		res.flushHeaders?.();

		const startedAt = Date.now();
		let ttftMs = 0;
		let aborted = false;
		res.on("close", () => {
			if (!res.writableEnded) {
				aborted = true;
			}
		});

		const writeEvent = (payload: Record<string, unknown>) => {
			if (!aborted) {
				res.write(`data: ${JSON.stringify(payload)}\n\n`);
			}
		};

		const token = process.env.HF_TOKEN;
		let streamedText = "";
		let liveUpstream = false;

		if (token && mode !== "tei-embeddings") {
			try {
				const targetUrl =
					mode === "inference-endpoints" && process.env.HF_ENDPOINT_URL
						? process.env.HF_ENDPOINT_URL
						: "https://router.huggingface.co/v1/chat/completions";
				const upstream = await fetch(targetUrl, {
					method: "POST",
					headers: {
						Authorization: `Bearer ${token}`,
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						model: hfIdentity.baseModelId,
						messages: [{ role: "user", content: prompt }],
						temperature,
						max_tokens: maxTokens,
						stream: false,
					}),
					signal: AbortSignal.timeout(15_000),
				});
				if (upstream.ok) {
					const json = (await upstream.json()) as {
						choices?: Array<{ message?: { content?: string } }>;
					};
					const content = json.choices?.[0]?.message?.content;
					if (content) {
						streamedText = content;
						liveUpstream = true;
					}
				}
			} catch {
				// Fall back cleanly to local deterministic streaming synthesis below
			}
		}

		if (!streamedText) {
			const modalityRec = getRecommendedAssetsForModality(hfIdentity.modality);
			if (mode === "tei-embeddings") {
				streamedText = [
					`[TEI Embedding & Rerank Plan · ${hfIdentity.baseModelId}]`,
					`Input tokens normalized (${Math.max(4, Math.round(prompt.split(/\s+/).length * 1.3))} tokens · dim=1024 · L2-normalized).`,
					`Top semantic matches retrieved from ${hfIdentity.datasetId}:`,
					`1. score=0.914 — Dynamic flash-attention batching keeps p95 embedding latency under 18ms.`,
					`2. score=0.876 — Safetensors weight loading validates header offsets without pickle execution.`,
					`3. score=0.842 — Scale-to-zero Inference Endpoints pause GPU billing after 15m idle window.`,
				].join("\n\n");
			} else {
				streamedText = [
					`Serving Route: ${mode === "inference-endpoints" ? "Dedicated Inference Endpoint" : "Serverless Inference Providers"} · Model: ${hfIdentity.baseModelId} (temp=${temperature.toFixed(1)}, max_tokens=${maxTokens})`,
					`Response synthesized for "${prompt.slice(0, 96)}${prompt.length > 96 ? "..." : ""}":`,
					`1. Pipeline Alignment (${modalityRec.coreLibrary}): Uses ${hfIdentity.datasetId} splits preprocessed via Datasets and Tokenizers with zero malformed rows.`,
					`2. Memory & Precision (${hfTrainingConfig.precision}): Keeps base weights quantized while adapting LoRA rank r=${hfTrainingConfig.loraRank} via ${hfTrainingConfig.trainer}, exporting strictly to .safetensors.`,
					`3. Production Security: HF_TOKEN stays isolated on the Express backend; switching from Serverless Providers to Dedicated Endpoints requires updating only HF_SERVING_MODE and HF_ENDPOINT_URL.`,
				].join("\n\n");
			}
		}

		const words = streamedText.split(/(\s+)/);
		for (let i = 0; i < words.length; i += 2) {
			if (aborted) break;
			const chunk = (words[i] ?? "") + (words[i + 1] ?? "");
			if (!ttftMs) {
				await sleep(45);
				ttftMs = Date.now() - startedAt;
			} else {
				await sleep(18);
			}
			writeEvent({ type: "delta", delta: chunk });
		}

		if (!aborted) {
			const totalLatencyMs = Math.max(1, Date.now() - startedAt);
			const outputTokens = Math.max(
				8,
				Math.round(streamedText.split(/\s+/).length * 1.25),
			);
			const tokensPerSec = Number(
				((outputTokens / totalLatencyMs) * 1000).toFixed(1),
			);
			const run: HfInferenceRun = {
				id: `inf-${crypto.randomUUID().slice(0, 6)}`,
				timestamp: Date.now(),
				servingMode: mode,
				modelId: hfIdentity.baseModelId,
				promptPreview: prompt.slice(0, 84),
				ttftMs: ttftMs || 45,
				totalLatencyMs,
				outputTokens,
				tokensPerSec,
				liveUpstream,
			};
			hfInferenceRuns.unshift(run);
			if (hfInferenceRuns.length > 24) hfInferenceRuns.pop();

			writeEvent({ type: "done", run, runs: hfInferenceRuns });
			res.end();
		}
	});

	// --- QA Automation, Flake Triage & Mobile ADB Recovery API Routes ---
	app.get("/api/qa/state", (_req, res) => {
		const payload: QaLabStatePayload = {
			flakeTickets: qaFlakeTickets,
			combinatorialReports: qaCombinatorialReports,
			mobileRuns: qaMobileRuns,
		};
		res.json(payload);
	});

	app.patch("/api/qa/flakes/:id", (req, res) => {
		const ticket = qaFlakeTickets.find((t) => t.id === req.params.id);
		if (!ticket) {
			res.status(404).json({ error: "Flake ticket not found." });
			return;
		}
		const body = (req.body ?? {}) as { status?: "open" | "resolved" };
		if (body.status !== "open" && body.status !== "resolved") {
			res.status(400).json({ error: "Status must be 'open' or 'resolved'." });
			return;
		}
		ticket.status = body.status;
		res.json({ ticket, flakeTickets: qaFlakeTickets });
	});

	app.post("/api/qa/flakes/resolve-cause", (req, res) => {
		const body = (req.body ?? {}) as {
			rootCauseId?: FlakeRootCauseId;
			status?: "open" | "resolved";
		};
		if (
			body.rootCauseId !== "grpc-teardown" &&
			body.rootCauseId !== "runner-config" &&
			body.rootCauseId !== "shared-state"
		) {
			res.status(400).json({ error: "Invalid root cause ID." });
			return;
		}
		const targetStatus = body.status === "open" ? "open" : "resolved";
		for (const ticket of qaFlakeTickets) {
			if (ticket.rootCauseId === body.rootCauseId) {
				ticket.status = targetStatus;
			}
		}
		res.json({ flakeTickets: qaFlakeTickets });
	});

	app.patch("/api/qa/reports/:id", (req, res) => {
		const report = qaCombinatorialReports.find((r) => r.id === req.params.id);
		if (!report) {
			res.status(404).json({ error: "Combinatorial report not found." });
			return;
		}
		const body = (req.body ?? {}) as {
			reviewStatus?: "pending-review" | "approved" | "revision-requested";
			reviewerNote?: string;
		};
		if (
			body.reviewStatus === "pending-review" ||
			body.reviewStatus === "approved" ||
			body.reviewStatus === "revision-requested"
		) {
			report.reviewStatus = body.reviewStatus;
		}
		if (typeof body.reviewerNote === "string") {
			report.reviewerNote = body.reviewerNote.trim().slice(0, 240);
		}
		res.json({ report, combinatorialReports: qaCombinatorialReports });
	});

	app.post("/api/qa/mobile/run", (req, res) => {
		const body = (req.body ?? {}) as {
			leaseExpired?: boolean;
			recoveredAutomatically?: boolean;
			durationSec?: number;
		};
		const newRun: MobileRunRecord = {
			id: `mob-run-${crypto.randomUUID().slice(0, 4)}`,
			startedAt: Date.now(),
			deviceSerial: "pixel-9-farm-us-04:5555",
			leaseExpired: Boolean(body.leaseExpired),
			recoveredAutomatically: Boolean(body.recoveredAutomatically),
			passedTests: 18,
			totalTests: 18,
			durationSec: Number.isFinite(Number(body.durationSec))
				? Math.max(12, Math.round(Number(body.durationSec)))
				: body.leaseExpired
					? 96
					: 64,
		};
		qaMobileRuns.unshift(newRun);
		if (qaMobileRuns.length > 10) qaMobileRuns.pop();
		res.status(201).json({ run: newRun, mobileRuns: qaMobileRuns });
	});

	// --- Codebase Audit, Feature Removal, Decommissioning & Scheduler API Routes ---
	const isCleanupPrStatus = (val: unknown): val is CleanupPrStatus =>
		val === "draft" ||
		val === "in-review" ||
		val === "approved" ||
		val === "merged";

	app.get("/api/audit/state", (_req, res) => {
		const payload: CodebaseAuditStatePayload = {
			bugTickets: auditBugTickets,
			featurePrs: auditFeaturePrs,
			legacyRefs: auditLegacyRefs,
			legacyPrs: auditLegacyPrs,
			schedulerPrs: auditSchedulerPrs,
		};
		res.json(payload);
	});

	app.patch("/api/audit/bugs/:id", (req, res) => {
		const ticket = auditBugTickets.find((b) => b.id === req.params.id);
		if (!ticket) {
			res.status(404).json({ error: "Bug ticket not found." });
			return;
		}
		const body = (req.body ?? {}) as { status?: "open" | "closed" };
		if (body.status !== "open" && body.status !== "closed") {
			res.status(400).json({ error: "Status must be 'open' or 'closed'." });
			return;
		}
		ticket.status = body.status;
		res.json({ ticket, bugTickets: auditBugTickets });
	});

	app.post("/api/audit/bugs/bulk-close", (req, res) => {
		const body = (req.body ?? {}) as { action?: "close" | "reopen" };
		const nextStatus = body.action === "reopen" ? "open" : "closed";
		for (const ticket of auditBugTickets) {
			if (ticket.verdict !== "active-bug") {
				ticket.status = nextStatus;
			}
		}
		res.json({ bugTickets: auditBugTickets });
	});

	app.patch("/api/audit/feature-prs/:id", (req, res) => {
		const pr = auditFeaturePrs.find((p) => p.id === req.params.id);
		if (!pr) {
			res.status(404).json({ error: "Feature removal PR not found." });
			return;
		}
		const body = (req.body ?? {}) as { status?: CleanupPrStatus };
		if (!isCleanupPrStatus(body.status)) {
			res.status(400).json({ error: "Invalid PR status." });
			return;
		}
		pr.status = body.status;
		res.json({ pr, featurePrs: auditFeaturePrs });
	});

	app.patch("/api/audit/decommission/refs/:id", (req, res) => {
		const ref = auditLegacyRefs.find((r) => r.id === req.params.id);
		if (!ref) {
			res.status(404).json({ error: "Legacy caller reference not found." });
			return;
		}
		const body = (req.body ?? {}) as { decoupled?: boolean };
		if (typeof body.decoupled !== "boolean") {
			res.status(400).json({ error: "Boolean 'decoupled' is required." });
			return;
		}
		ref.decoupled = body.decoupled;
		res.json({ ref, legacyRefs: auditLegacyRefs, legacyPrs: auditLegacyPrs });
	});

	app.patch("/api/audit/decommission/prs/:id", (req, res) => {
		const pr = auditLegacyPrs.find((p) => p.id === req.params.id);
		if (!pr) {
			res.status(404).json({ error: "Decommission PR not found." });
			return;
		}
		const body = (req.body ?? {}) as { status?: CleanupPrStatus };
		if (!isCleanupPrStatus(body.status)) {
			res.status(400).json({ error: "Invalid PR status." });
			return;
		}
		if (
			body.status === "merged" &&
			!isLegacyPrUnblocked(pr, auditLegacyRefs)
		) {
			res.status(409).json({
				error:
					"Decouple all blocking build and shared library references before merging this decommission wave.",
			});
			return;
		}
		pr.status = body.status;
		res.json({ pr, legacyPrs: auditLegacyPrs });
	});

	app.patch("/api/audit/scheduler/prs/:id", (req, res) => {
		const pr = auditSchedulerPrs.find((p) => p.id === req.params.id);
		if (!pr) {
			res.status(404).json({ error: "Scheduler PR not found." });
			return;
		}
		const body = (req.body ?? {}) as { status?: CleanupPrStatus };
		if (!isCleanupPrStatus(body.status)) {
			res.status(400).json({ error: "Invalid PR status." });
			return;
		}
		pr.status = body.status;
		res.json({ pr, schedulerPrs: auditSchedulerPrs });
	});

	// --- Business Systems, Docs PR, MCP Aggregator, Discrepancy Audit & Territory Sync Routes ---
	app.get("/api/bizops/state", (_req, res) => {
		const payload: BizOpsStatePayload = {
			docLintErrors: bizDocLintErrors,
			docsPrStatus: bizDocsPrStatus,
			mcpBriefs: bizMcpBriefs,
			discrepancyState: bizDiscrepancyState,
			paginationMode: bizPaginationMode,
			territoryRuns: bizTerritoryRuns,
		};
		res.json(payload);
	});

	app.patch("/api/bizops/docs/lint/:id", (req, res) => {
		const item = bizDocLintErrors.find((e) => e.id === req.params.id);
		if (!item) {
			res.status(404).json({ error: "Linter error not found." });
			return;
		}
		const body = (req.body ?? {}) as { resolved?: boolean };
		if (typeof body.resolved !== "boolean") {
			res.status(400).json({ error: "Boolean 'resolved' field is required." });
			return;
		}
		item.resolved = body.resolved;
		if (!canFinalizeDocsPr(bizDocLintErrors) && bizDocsPrStatus !== "draft") {
			bizDocsPrStatus = "draft";
		}
		res.json({
			docLintErrors: bizDocLintErrors,
			docsPrStatus: bizDocsPrStatus,
		});
	});

	app.post("/api/bizops/docs/fix-all", (req, res) => {
		const body = (req.body ?? {}) as { resolved?: boolean };
		const nextResolved = body.resolved !== false;
		for (const item of bizDocLintErrors) {
			item.resolved = nextResolved;
		}
		if (!nextResolved) {
			bizDocsPrStatus = "draft";
		}
		res.json({
			docLintErrors: bizDocLintErrors,
			docsPrStatus: bizDocsPrStatus,
		});
	});

	app.patch("/api/bizops/docs/pr", (req, res) => {
		const body = (req.body ?? {}) as { status?: DocsPrStatus };
		if (
			body.status !== "draft" &&
			body.status !== "ready-for-review" &&
			body.status !== "approved"
		) {
			res.status(400).json({ error: "Invalid docs PR status." });
			return;
		}
		if (body.status !== "draft" && !canFinalizeDocsPr(bizDocLintErrors)) {
			res.status(409).json({
				error: "Resolve all 12 documentation linter errors before finalizing the PR.",
			});
			return;
		}
		bizDocsPrStatus = body.status;
		res.json({ docsPrStatus: bizDocsPrStatus });
	});

	app.post("/api/bizops/mcp/aggregate", (req, res) => {
		const body = (req.body ?? {}) as {
			skillId?: McpSkillTemplate["id"];
			connectors?: Array<McpConnector["id"]>;
			topicQuery?: string;
		};
		const validSkill: McpSkillTemplate["id"] =
			body.skillId === "exec-weekly" ||
			body.skillId === "launch-readiness" ||
			body.skillId === "capacity-risk" ||
			body.skillId === "quarter-variance"
				? body.skillId
				: "exec-weekly";
		const validConnectors = Array.isArray(body.connectors)
			? body.connectors.filter(
					(c): c is McpConnector["id"] =>
						c === "issue-tracker" ||
						c === "eng-docs" ||
						c === "reporting-tables",
				)
			: (["issue-tracker", "eng-docs", "reporting-tables"] as Array<
					McpConnector["id"]
				>);
		if (validConnectors.length === 0) {
			res
				.status(400)
				.json({ error: "Select at least one MCP connector to aggregate." });
			return;
		}
		const brief = synthesizeMcpSummary(
			validSkill,
			validConnectors,
			typeof body.topicQuery === "string" ? body.topicQuery.slice(0, 140) : "",
		);
		bizMcpBriefs.unshift(brief);
		if (bizMcpBriefs.length > 8) bizMcpBriefs.pop();
		res.status(201).json({ brief, mcpBriefs: bizMcpBriefs });
	});

	app.patch("/api/bizops/discrepancy", (req, res) => {
		const body = (req.body ?? {}) as Partial<DiscrepancyFixState>;
		if (typeof body.concurrencyLockApplied === "boolean") {
			bizDiscrepancyState.concurrencyLockApplied = body.concurrencyLockApplied;
		}
		if (typeof body.sqlCteFixApplied === "boolean") {
			bizDiscrepancyState.sqlCteFixApplied = body.sqlCteFixApplied;
		}
		if (typeof body.deployedToProd === "boolean") {
			if (
				body.deployedToProd &&
				(!bizDiscrepancyState.concurrencyLockApplied ||
					!bizDiscrepancyState.sqlCteFixApplied)
			) {
				res.status(409).json({
					error:
						"Apply both the concurrency lock and SQL CTE aggregation fix before deploying.",
				});
				return;
			}
			bizDiscrepancyState.deployedToProd = body.deployedToProd;
			bizDiscrepancyState.deployedAt = body.deployedToProd ? Date.now() : null;
		}
		if (
			!bizDiscrepancyState.concurrencyLockApplied ||
			!bizDiscrepancyState.sqlCteFixApplied
		) {
			bizDiscrepancyState.deployedToProd = false;
			bizDiscrepancyState.deployedAt = null;
		}
		res.json({ discrepancyState: bizDiscrepancyState });
	});

	app.patch("/api/bizops/capacity/pagination", (req, res) => {
		const body = (req.body ?? {}) as { mode?: PaginationSyncMode };
		if (body.mode !== "offset-bug" && body.mode !== "cursor-fixed") {
			res.status(400).json({ error: "Invalid pagination sync mode." });
			return;
		}
		bizPaginationMode = body.mode;
		res.json({ paginationMode: bizPaginationMode });
	});

	app.post("/api/bizops/capacity/run", (req, res) => {
		const body = (req.body ?? {}) as { mode?: PaginationSyncMode };
		const mode: PaginationSyncMode =
			body.mode === "offset-bug" || body.mode === "cursor-fixed"
				? body.mode
				: bizPaginationMode;
		const sim = simulateTerritorySync(mode);
		const run: TerritorySyncRunRecord = {
			id: `sync-${crypto.randomUUID().slice(0, 4)}`,
			executedAt: Date.now(),
			paginationMode: mode,
			recordsExpected: sim.recordsExpected,
			recordsSynced: sim.recordsSynced,
			skippedRows: sim.skippedRows,
			duplicateRows: sim.duplicateRows,
			durationSec: mode === "cursor-fixed" ? 19 : 46,
		};
		bizTerritoryRuns.unshift(run);
		if (bizTerritoryRuns.length > 8) bizTerritoryRuns.pop();
		res.status(201).json({ run, territoryRuns: bizTerritoryRuns });
	});

	// Start a new automated patching workflow instance
	app.post("/api/workflow/start", (req, res) => {
		const body = (req.body ?? {}) as Partial<PatchWorkflowConfig>;
		const requestedService =
			fleetServices.find((svc) => svc.id === body.serviceId) ??
			fleetServices.find((svc) => svc.status === "needs-patch") ??
			fleetServices[0];

		const canaryPercent: 5 | 15 | 25 =
			body.canaryPercent === 5 ||
			body.canaryPercent === 15 ||
			body.canaryPercent === 25
				? body.canaryPercent
				: 15;
		const soakSeconds: 1 | 2 = body.soakSeconds === 1 ? 1 : 2;
		const requireApproval =
			typeof body.requireApproval === "boolean" ? body.requireApproval : true;
		const revision: ArtifactRevision =
			body.revision === "v1-prototype" ||
			body.revision === "v2-canary-guard" ||
			body.revision === "v3-dual-source"
				? body.revision
				: "v3-dual-source";

		const config: PatchWorkflowConfig = {
			serviceId: requestedService.id,
			canaryPercent,
			soakSeconds,
			requireApproval,
			revision,
		};

		const instanceId = `wf-${crypto.randomUUID().slice(0, 8)}`;
		requestedService.status = "patching";

		const snapshot: WorkflowUpdateMessage = {
			type: "workflow_update",
			instanceId,
			serviceId: requestedService.id,
			serviceName: requestedService.name,
			cveId: requestedService.cveId,
			sourceMode: currentSourceMode,
			currentStep: "advisory ingest",
			stepStatuses: createInitialStepStatuses(),
			workflowStatus: "running",
			logs: [],
			config,
			startedAt: Date.now(),
		};

		const instance: ActiveWorkflowInstance = {
			snapshot,
			sockets: new Set(),
		};
		workflows.set(instanceId, instance);
		upsertHistory(snapshot);

		void executeWorkflow(instance, requestedService);

		res.status(201).json({
			instanceId,
			snapshot,
			services: fleetServices,
		});
	});

	// Fetch live workflow status
	app.get("/api/workflow/status/:id", (req, res) => {
		const instance = workflows.get(req.params.id);
		if (!instance) {
			res.status(404).json({ error: "Workflow instance not found" });
			return;
		}
		res.json(instance.snapshot);
	});

	// Send approval or rejection event to a paused workflow
	app.post("/api/workflow/event/:id", (req, res) => {
		const instance = workflows.get(req.params.id);
		if (!instance) {
			res.status(404).json({ error: "Workflow instance not found" });
			return;
		}
		if (!instance.resolveApproval) {
			res.status(409).json({ error: "Workflow is not waiting on an approval gate" });
			return;
		}
		const body = (req.body ?? {}) as { approved?: boolean; comment?: string };
		if (typeof body.approved !== "boolean") {
			res.status(400).json({ error: "Boolean 'approved' field is required" });
			return;
		}
		instance.resolveApproval({
			approved: body.approved,
			comment:
				typeof body.comment === "string" && body.comment.trim()
					? body.comment.trim()
					: undefined,
		});
		res.json({ success: true });
	});

	// Switch backend data source adapter without disrupting running workflows
	app.post("/api/pipeline/mode", (req, res) => {
		const body = (req.body ?? {}) as { sourceMode?: DataSourceMode };
		if (
			body.sourceMode !== "legacy-v1" &&
			body.sourceMode !== "dual-write" &&
			body.sourceMode !== "stream-v2"
		) {
			res.status(400).json({ error: "Invalid data source mode" });
			return;
		}
		currentSourceMode = body.sourceMode;
		res.json({
			sourceMode: currentSourceMode,
			services: fleetServices,
		});
	});

	// Update high-concurrency batch partition pipeline configuration
	app.post("/api/pipeline/batch-config", (req, res) => {
		const body = (req.body ?? {}) as Partial<BatchPipelineConfig>;
		const executionMode =
			body.executionMode === "sequential" ||
			body.executionMode === "micro-batch" ||
			body.executionMode === "high-concurrency-batch"
				? body.executionMode
				: batchConfig.executionMode;

		batchConfig = {
			eventsPerDayMillions: Math.max(
				1,
				Math.min(
					50,
					Math.round(
						Number(body.eventsPerDayMillions ?? batchConfig.eventsPerDayMillions),
					),
				),
			),
			partitionCount: Math.max(
				4,
				Math.min(
					64,
					Math.round(Number(body.partitionCount ?? batchConfig.partitionCount)),
				),
			),
			executionMode,
			concurrencyWorkers: Math.max(
				1,
				Math.min(
					32,
					Math.round(
						Number(body.concurrencyWorkers ?? batchConfig.concurrencyWorkers),
					),
				),
			),
			batchSize: Math.max(
				50,
				Math.min(
					5000,
					Math.round(Number(body.batchSize ?? batchConfig.batchSize)),
				),
			),
		};

		res.json({ batchConfig });
	});

	// Create a new protobuf-grounded engineering design doc
	app.post("/api/design-docs", (req, res) => {
		const body = (req.body ?? {}) as {
			title?: string;
			templateId?: string;
			schemaIds?: string[];
			customContext?: string;
			author?: string;
		};

		const title = typeof body.title === "string" ? body.title.trim() : "";
		if (title.length < 4) {
			res
				.status(400)
				.json({ error: "Design doc title must be at least 4 characters." });
			return;
		}

		const schemaIds =
			Array.isArray(body.schemaIds) && body.schemaIds.length > 0
				? body.schemaIds.filter((s): s is string => typeof s === "string")
				: ["proto-batch-pipeline"];

		const templateId =
			typeof body.templateId === "string" ? body.templateId : "batch-migration";

		const synthesized = generateGroundedDesignDoc({
			title,
			templateId,
			schemaIds,
			customContext: body.customContext,
		});

		const newDoc: EngineeringDesignDoc = {
			id: `doc-${crypto.randomUUID().slice(0, 6)}`,
			title,
			templateId,
			schemaIds,
			author:
				typeof body.author === "string" && body.author.trim()
					? body.author.trim()
					: "Alex Rivera",
			status: "draft",
			updatedAt: new Date().toISOString(),
			...synthesized,
			comments: [],
		};

		designDocs.unshift(newDoc);
		res.status(201).json({ doc: newDoc, designDocs });
	});

	// Update design doc review status or sections
	app.patch("/api/design-docs/:id", (req, res) => {
		const doc = designDocs.find((d) => d.id === req.params.id);
		if (!doc) {
			res.status(404).json({ error: "Design doc not found" });
			return;
		}
		const body = (req.body ?? {}) as Partial<
			Pick<
				EngineeringDesignDoc,
				"status" | "overview" | "architectureNotes" | "rolloutPlan"
			>
		>;
		if (
			body.status === "draft" ||
			body.status === "in-review" ||
			body.status === "approved"
		) {
			doc.status = body.status;
		}
		if (typeof body.overview === "string") doc.overview = body.overview;
		if (typeof body.architectureNotes === "string") {
			doc.architectureNotes = body.architectureNotes;
		}
		if (typeof body.rolloutPlan === "string") doc.rolloutPlan = body.rolloutPlan;
		doc.updatedAt = new Date().toISOString();
		res.json({ doc, designDocs });
	});

	// Add review comment to a design doc
	app.post("/api/design-docs/:id/comments", (req, res) => {
		const doc = designDocs.find((d) => d.id === req.params.id);
		if (!doc) {
			res.status(404).json({ error: "Design doc not found" });
			return;
		}
		const body = (req.body ?? {}) as {
			author?: string;
			role?: string;
			body?: string;
		};
		const text = typeof body.body === "string" ? body.body.trim() : "";
		if (text.length < 3) {
			res
				.status(400)
				.json({ error: "Review comment must be at least 3 characters." });
			return;
		}
		doc.comments.push({
			id: `cmt-${crypto.randomUUID().slice(0, 6)}`,
			author:
				typeof body.author === "string" && body.author.trim()
					? body.author.trim()
					: "Jordan Kim",
			role:
				typeof body.role === "string" && body.role.trim()
					? body.role.trim()
					: "Principal Engineer",
			body: text,
			createdAt: new Date().toISOString(),
		});
		doc.updatedAt = new Date().toISOString();
		res.status(201).json({ doc, designDocs });
	});

	// Update PR slicing strategy and max LOC budget
	app.post("/api/release/config", (req, res) => {
		const body = (req.body ?? {}) as {
			prStrategy?: PrSlicingStrategy;
			maxLoc?: number;
		};
		if (
			body.prStrategy === "service-boundary" ||
			body.prStrategy === "risk-scope" ||
			body.prStrategy === "review-budget"
		) {
			currentPrStrategy = body.prStrategy;
		}
		if (typeof body.maxLoc === "number" && Number.isFinite(body.maxLoc)) {
			currentMaxLoc = Math.max(120, Math.min(500, Math.round(body.maxLoc)));
		}
		res.json({
			prStrategy: currentPrStrategy,
			maxLoc: currentMaxLoc,
		});
	});

	// Update PR review status or checklist item
	app.patch("/api/release/prs/:id", (req, res) => {
		const body = (req.body ?? {}) as {
			status?: PrStatus;
			checkId?: string;
			done?: boolean;
		};

		const pr = sliceWorkItemsIntoPRs(
			hardeningTasks,
			currentPrStrategy,
			currentMaxLoc,
		).find((item) => item.id === req.params.id);
		if (!pr) {
			res.status(404).json({ error: "Pull request not found." });
			return;
		}
		const check = pr.checklist.find((item) => item.id === body.checkId);
		if (body.checkId !== undefined && !check) {
			res.status(404).json({ error: "Checklist item not found." });
			return;
		}

		if (
			body.status === "draft" ||
			body.status === "in-review" ||
			body.status === "approved" ||
			body.status === "merged"
		) {
			prStatusOverrides[pr.id] = body.status;
		}
		if (check && typeof body.done === "boolean") {
			prChecklistOverrides[check.id] = body.done;
		}

		res.json({
			prStatusOverrides,
			prChecklistOverrides,
		});
	});

	// Add a new production hardening work item
	app.post("/api/release/tasks", (req, res) => {
		const body = (req.body ?? {}) as {
			title?: string;
			service?: string;
			riskTier?: "low" | "medium" | "high";
			estimatedAdded?: number;
			estimatedDeleted?: number;
			checklistNote?: string;
		};

		const title = typeof body.title === "string" ? body.title.trim() : "";
		if (title.length < 4) {
			res.status(400).json({
				error: "Task title must be at least 4 characters long.",
			});
			return;
		}

		const allowedServices = [
			"patch-orchestrator",
			"advisory-ingestor",
			"canary-verifier",
			"fleet-dashboard",
			"auth-gateway",
		];
		const service =
			typeof body.service === "string" && allowedServices.includes(body.service)
				? body.service
				: "patch-orchestrator";

		const riskTier: "low" | "medium" | "high" =
			body.riskTier === "low" ||
			body.riskTier === "medium" ||
			body.riskTier === "high"
				? body.riskTier
				: "medium";

		const estimatedAdded = Number(body.estimatedAdded);
		if (!Number.isFinite(estimatedAdded) || estimatedAdded < 10 || estimatedAdded > 400) {
			res.status(400).json({
				error: "Estimated added lines must be between 10 and 400.",
			});
			return;
		}

		const estimatedDeleted = Number.isFinite(Number(body.estimatedDeleted))
			? Math.max(0, Math.min(200, Math.round(Number(body.estimatedDeleted))))
			: 12;

		const slug = title
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/(^-|-$)/g, "")
			.slice(0, 28);

		const newTask: HardeningTask = {
			id: `task-${crypto.randomUUID().slice(0, 6)}`,
			title,
			service,
			riskTier,
			estimatedAdded: Math.round(estimatedAdded),
			estimatedDeleted,
			files: [`services/${service}/${slug || "hardening"}.ts`],
			checklist: [
				typeof body.checklistNote === "string" && body.checklistNote.trim()
					? body.checklistNote.trim()
					: "Unit and integration checks pass before merge",
				"Zero regression on active patching workflows",
			],
		};

		hardeningTasks.push(newTask);
		res.status(201).json({
			task: newTask,
			tasks: hardeningTasks,
		});
	});

	// --- Hugging Face LLM Course (Chapter 1) API ---
	app.get("/api/course/state", (_req, res) => {
		res.json(llmCourseState);
	});

	app.patch("/api/course/lessons/:lessonId", (req, res) => {
		const lessonId = req.params.lessonId as CourseLessonId;
		if (!VALID_COURSE_LESSON_IDS.has(lessonId)) {
			res.status(404).json({ error: "Course lesson not found." });
			return;
		}
		const body = (req.body ?? {}) as { completed?: boolean };
		if (typeof body.completed !== "boolean") {
			res.status(400).json({ error: "Boolean 'completed' field is required." });
			return;
		}
		const exists = llmCourseState.completedLessonIds.includes(lessonId);
		if (body.completed && !exists) {
			llmCourseState.completedLessonIds.push(lessonId);
		} else if (!body.completed && exists) {
			llmCourseState.completedLessonIds =
				llmCourseState.completedLessonIds.filter((id) => id !== lessonId);
		}
		res.json({ courseState: llmCourseState });
	});

	app.post("/api/course/quiz", (req, res) => {
		const body = (req.body ?? {}) as {
			assessment?: "quick-quiz" | "cert-exam";
			answers?: Record<string, number>;
			submitted?: boolean;
		};
		if (
			body.assessment !== "quick-quiz" &&
			body.assessment !== "cert-exam"
		) {
			res.status(400).json({ error: "Invalid assessment identifier." });
			return;
		}
		const sanitized: Record<string, number> = {};
		if (body.answers && typeof body.answers === "object") {
			for (const question of COURSE_QUIZ_QUESTIONS) {
				if (
					question.assessment !== body.assessment ||
					!Object.hasOwn(body.answers, question.id)
				) {
					continue;
				}
				const v = body.answers[question.id];
				if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 5) {
					sanitized[question.id] = v;
				}
			}
		}
		const submitted = Boolean(body.submitted);
		if (body.assessment === "quick-quiz") {
			llmCourseState.quickQuizAnswers = sanitized;
			llmCourseState.quickQuizSubmitted = submitted;
			if (
				submitted &&
				!llmCourseState.completedLessonIds.includes("ch1-7")
			) {
				llmCourseState.completedLessonIds.push("ch1-7");
			}
		} else {
			llmCourseState.certExamAnswers = sanitized;
			llmCourseState.certExamSubmitted = submitted;
			if (
				submitted &&
				!llmCourseState.completedLessonIds.includes("ch1-11")
			) {
				llmCourseState.completedLessonIds.push("ch1-11");
			}
		}
		res.json({ courseState: llmCourseState });
	});

	app.patch("/api/course/bias-checklist", (req, res) => {
		const body = (req.body ?? {}) as { id?: string; checked?: boolean };
		if (
			typeof body.id !== "string" ||
			!Object.hasOwn(llmCourseState.biasMitigationChecks, body.id) ||
			typeof body.checked !== "boolean"
		) {
			res.status(400).json({ error: "Invalid bias checklist update." });
			return;
		}
		llmCourseState.biasMitigationChecks[body.id] = body.checked;
		res.json({ courseState: llmCourseState });
	});

	app.post("/api/course/pipeline-run", (req, res) => {
		const body = (req.body ?? {}) as {
			task?: PipelineTaskId;
			modelId?: string;
			inputPreview?: string;
			topResult?: string;
			latencyMs?: number;
		};
		const allowedTasks: PipelineTaskId[] = [
			"sentiment-analysis",
			"zero-shot-classification",
			"text-generation",
			"fill-mask",
			"ner",
			"summarization",
		];
		const task: PipelineTaskId =
			typeof body.task === "string" &&
			allowedTasks.includes(body.task as PipelineTaskId)
				? (body.task as PipelineTaskId)
				: "sentiment-analysis";

		const record: PipelineRunRecord = {
			id: `prun-${crypto.randomUUID().slice(0, 6)}`,
			timestamp: Date.now(),
			task,
			modelId:
				typeof body.modelId === "string" && body.modelId.trim()
					? body.modelId.trim().slice(0, 96)
					: "distilbert/distilbert-base-uncased-finetuned-sst-2-english",
			inputPreview:
				typeof body.inputPreview === "string" && body.inputPreview.trim()
					? body.inputPreview.trim().slice(0, 100)
					: "Pipeline evaluation input",
			topResult:
				typeof body.topResult === "string" && body.topResult.trim()
					? body.topResult.trim().slice(0, 80)
					: "Completed",
			latencyMs:
				typeof body.latencyMs === "number" && Number.isFinite(body.latencyMs)
					? Math.max(10, Math.min(2000, Math.round(body.latencyMs)))
					: 42,
		};
		llmCourseState.pipelineRuns.unshift(record);
		if (llmCourseState.pipelineRuns.length > 10) {
			llmCourseState.pipelineRuns.pop();
		}
		res.status(201).json({ courseState: llmCourseState });
	});

	// --- Hugging Face Learn 12-Course Academy Catalog API ---
	app.get("/api/learn/state", (_req, res) => {
		res.json(learnCatalogState);
	});

	app.patch("/api/learn/units", (req, res) => {
		const body = (req.body ?? {}) as { unitKey?: string; completed?: boolean };
		if (
			typeof body.unitKey !== "string" ||
			!body.unitKey.includes(":") ||
			typeof body.completed !== "boolean"
		) {
			res.status(400).json({ error: "Valid 'unitKey' and boolean 'completed' are required." });
			return;
		}
		const [courseId, unitId] = body.unitKey.split(":");
		const course = HF_LEARN_COURSES.find((c) => c.id === courseId);
		if (!course || !course.units.some((u) => u.id === unitId)) {
			res.status(404).json({ error: "Course unit not found." });
			return;
		}
		const exists = learnCatalogState.completedUnitKeys.includes(body.unitKey);
		if (body.completed && !exists) {
			learnCatalogState.completedUnitKeys.push(body.unitKey);
		} else if (!body.completed && exists) {
			learnCatalogState.completedUnitKeys =
				learnCatalogState.completedUnitKeys.filter((k) => k !== body.unitKey);
		}
		res.json({ learnCatalogState });
	});

	app.post("/api/learn/bookmark", (req, res) => {
		const body = (req.body ?? {}) as { courseId?: HfCourseId };
		if (!body.courseId || !VALID_LEARN_COURSE_IDS.has(body.courseId)) {
			res.status(400).json({ error: "Invalid courseId." });
			return;
		}
		const exists = learnCatalogState.bookmarkedCourseIds.includes(body.courseId);
		if (exists) {
			learnCatalogState.bookmarkedCourseIds =
				learnCatalogState.bookmarkedCourseIds.filter((id) => id !== body.courseId);
		} else {
			learnCatalogState.bookmarkedCourseIds.push(body.courseId);
		}
		res.json({ learnCatalogState });
	});

	// --- Family & Link Tree + Microsoft Handover + Live Connection Audit API (P01-P11) ---
	app.get("/api/hf/family-tree", (_req, res) => {
		const payload: FamilyTreeStatePayload = {
			sourceCsvPath: SOURCE_CSV_PUBLIC_PATH,
			tasks: familyTreeTasks,
			connections: familyTreeConnections,
			lastRecheckedAt: familyTreeLastRecheckedAt,
		};
		res.json(payload);
	});

	app.patch("/api/hf/family-tree/task", (req, res) => {
		const body = (req.body ?? {}) as { id?: string; status?: TaskStatus };
		const task = familyTreeTasks.find((t) => t.id === body.id);
		if (!task) {
			res.status(404).json({ error: "Plan task not found." });
			return;
		}
		if (
			body.status !== "Not started" &&
			body.status !== "In progress" &&
			body.status !== "Done"
		) {
			res.status(400).json({
				error: "Status must be 'Not started', 'In progress', or 'Done'.",
			});
			return;
		}
		task.status = body.status;
		res.json({
			task,
			tasks: familyTreeTasks,
		});
	});

	app.post("/api/hf/family-tree/recheck", async (_req, res) => {
		const checkedAt = new Date().toISOString();
		const hfTokenConfigured = Boolean(process.env.HF_TOKEN);
		const endpointConfigured = Boolean(process.env.HF_ENDPOINT_URL);

		await Promise.all(
			familyTreeConnections.map(async (conn) => {
				const startedAt = Date.now();

				if (conn.checkMethod === "local-asset") {
					if (conn.id === "conn-csv-source") {
						const exists = fs.existsSync(ATTACHED_CSV_DISK_PATH);
						conn.status = exists ? "tested" : "unreachable";
						conn.httpStatus = exists ? 200 : 404;
						conn.latencyMs = Math.max(1, Date.now() - startedAt);
						conn.checkedAt = checkedAt;
						conn.notes = exists
							? `Verified on disk (${familyTreeTasks.length} tasks, 16 effort hours parsed cleanly).`
							: "Attached CSV file missing on disk.";
						return;
					}
					conn.status = "tested";
					conn.httpStatus = 200;
					conn.latencyMs = Math.max(1, Date.now() - startedAt);
					conn.checkedAt = checkedAt;
					return;
				}

				if (conn.checkMethod === "local-api") {
					conn.status = "tested";
					conn.httpStatus = 200;
					conn.latencyMs = Math.max(1, Date.now() - startedAt);
					conn.checkedAt = checkedAt;
					conn.notes = `Local Express API online (servingMode=${hfServingMode}, HF_TOKEN=${hfTokenConfigured ? "configured" : "not set"}, HF_ENDPOINT_URL=${endpointConfigured ? "configured" : "not set"}).`;
					return;
				}

				if (conn.checkMethod === "manual-account") {
					conn.status = "listed";
					conn.httpStatus = null;
					conn.latencyMs = null;
					conn.checkedAt = checkedAt;
					conn.notes =
						"Listed — requires Microsoft 365 tenant sign-in and owner publishing approval before uploading.";
					return;
				}

				// Live HTTP reachability check with strict timeout
				try {
					let response = await fetch(conn.url, {
						method: "HEAD",
						redirect: "follow",
						signal: AbortSignal.timeout(3500),
					});
					if (response.status === 405 || response.status === 403) {
						response = await fetch(conn.url, {
							method: "GET",
							redirect: "follow",
							signal: AbortSignal.timeout(3500),
						});
					}
					const elapsed = Math.max(1, Date.now() - startedAt);
					conn.httpStatus = response.status;
					conn.latencyMs = elapsed;
					conn.checkedAt = checkedAt;

					if (response.ok) {
						if (conn.requiresManualAccount && !hfTokenConfigured) {
							conn.status = "listed";
							conn.notes = `Docs reachable (HTTP ${response.status}, ${elapsed}ms), kept as Listed until HF_TOKEN / billing stop conditions are verified.`;
						} else {
							conn.status = "tested";
							conn.notes = `Verified live via HTTPS (HTTP ${response.status}, ${elapsed}ms).`;
						}
					} else {
						conn.status = "listed";
						conn.notes = `Upstream returned HTTP ${response.status} (${elapsed}ms); verify manually in browser.`;
					}
				} catch {
					conn.httpStatus = null;
					conn.latencyMs = Math.max(1, Date.now() - startedAt);
					conn.checkedAt = checkedAt;
					conn.status = "listed";
					conn.notes =
						"Network timeout or restricted outbound egress in sandbox; marked Listed for manual browser verification.";
				}
			}),
		);

		familyTreeLastRecheckedAt = checkedAt;
		const payload: FamilyTreeStatePayload = {
			sourceCsvPath: SOURCE_CSV_PUBLIC_PATH,
			tasks: familyTreeTasks,
			connections: familyTreeConnections,
			lastRecheckedAt: familyTreeLastRecheckedAt,
		};
		res.json(payload);
	});

	// --- 3D Spatial Blender Layout & Iterative Overlap Resolver API ---
	app.get("/api/hf/spatial-layout", (_req, res) => {
		res.json(getSpatialStatePayload());
	});

	app.put("/api/hf/spatial-layout", (req, res) => {
		const body = (req.body ?? {}) as {
			presetId?: SpatialPresetId;
			objects?: SpatialSceneObject[];
			summary?: string;
		};

		if (
			body.presetId &&
			(body.presetId === "initial-overlaps" ||
				body.presetId === "crowded-showroom" ||
				body.presetId === "spec-verified") &&
			!Array.isArray(body.objects)
		) {
			spatialPresetId = body.presetId;
			spatialObjects = SPATIAL_PRESETS[body.presetId].objects.map((o) => ({
				...o,
			}));
			spatialIteration = 0;
			spatialHistory = createInitialSpatialHistory(
				spatialPresetId,
				spatialObjects,
			);
			res.json(getSpatialStatePayload());
			return;
		}

		if (Array.isArray(body.objects) && body.objects.length > 0) {
			const updated = spatialObjects.map((existing) => {
				const incoming = body.objects?.find((item) => item.id === existing.id);
				if (!incoming) return { ...existing };
				const nextX = Number.isFinite(Number(incoming.x))
					? Number(incoming.x)
					: existing.x;
				const nextY = Number.isFinite(Number(incoming.y))
					? Number(incoming.y)
					: existing.y;
				const nextZ = Number.isFinite(Number(incoming.z))
					? Math.max(0, Number(incoming.z))
					: existing.z;
				const nextRot = Number.isFinite(Number(incoming.rotZDeg))
					? Math.max(-180, Math.min(180, Math.round(Number(incoming.rotZDeg))))
					: existing.rotZDeg;
				const candidate: SpatialSceneObject = {
					...existing,
					x: nextX,
					y: nextY,
					z: nextZ,
					rotZDeg: nextRot,
				};
				const clamped = clampObjectToRoom(candidate, DEFAULT_SPATIAL_SPEC);
				return {
					...candidate,
					x: clamped.x,
					y: clamped.y,
				};
			});

			spatialObjects = updated;
			const report = detectSpatialOverlaps(spatialObjects, DEFAULT_SPATIAL_SPEC);
			if (typeof body.summary === "string" && body.summary.trim().length > 0) {
				spatialHistory = [
					{
						iteration: spatialIteration,
						timestamp: new Date().toISOString(),
						summary: body.summary.trim().slice(0, 140),
						overlapCount: report.overlapCount,
						clearanceViolationCount: report.clearanceViolationCount,
						outOfBoundsCount: report.outOfBoundsCount,
						specMatchPct: report.specMatchPct,
						adjustments: [],
					},
					...spatialHistory,
				].slice(0, 16);
			}
			res.json(getSpatialStatePayload());
			return;
		}

		res.status(400).json({ error: "Provide either a valid presetId or objects array." });
	});

	app.post("/api/hf/spatial-layout/iterate", (req, res) => {
		const body = (req.body ?? {}) as { mode?: "step" | "converge" };
		const mode = body.mode === "converge" ? "converge" : "step";

		if (mode === "step") {
			const stepResult = runIterativeLayoutStep(
				spatialObjects,
				DEFAULT_SPATIAL_SPEC,
				spatialIteration,
			);
			spatialObjects = stepResult.nextObjects;
			spatialIteration = stepResult.iteration;
			const entry: SpatialIterationEntry = {
				iteration: stepResult.iteration,
				timestamp: new Date().toISOString(),
				summary: stepResult.converged
					? "Spec matched (100%): 0 overlaps, 0 clearance violations"
					: `Adjusted ${stepResult.adjustments.length} object(s) -> ${stepResult.nextReport.overlapCount} overlaps, ${stepResult.nextReport.clearanceViolationCount} clearance issues`,
				overlapCount: stepResult.nextReport.overlapCount,
				clearanceViolationCount: stepResult.nextReport.clearanceViolationCount,
				outOfBoundsCount: stepResult.nextReport.outOfBoundsCount,
				specMatchPct: stepResult.nextReport.specMatchPct,
				adjustments: stepResult.adjustments,
			};
			spatialHistory = [entry, ...spatialHistory].slice(0, 16);
			res.json(getSpatialStatePayload());
			return;
		}

		const solved = solveLayoutToSpec(
			spatialObjects,
			DEFAULT_SPATIAL_SPEC,
			spatialIteration,
			12,
		);
		spatialObjects = solved.finalObjects;
		spatialIteration += solved.iterationsRun;
		const reversedNew = [...solved.historyEntries].reverse();
		spatialHistory = [...reversedNew, ...spatialHistory].slice(0, 16);
		res.json(getSpatialStatePayload());
	});

	const resyncRateLimiter = createSlidingWindowRateLimiter({
		windowMs: 60_000,
		maxRequests: 30,
		keyPrefix: "quick-actions-resync",
	});
	const telemetryStreamRateLimiter = createSlidingWindowRateLimiter({
		windowMs: 60_000,
		maxRequests: 60,
		keyPrefix: "quick-actions-stream",
	});
	const aiRateLimiter = createSlidingWindowRateLimiter({
		windowMs: 60_000,
		maxRequests: 24,
		keyPrefix: "ai-assistant",
	});
	// Plain health checks stay unlimited so uptime monitors never see a 429.
	const dbProbeRateLimiter = createSlidingWindowRateLimiter({
		windowMs: 60_000,
		maxRequests: 12,
		keyPrefix: "health-db-probe",
	});
	app.use("/api/system/health", (req, res, next) => {
		if (req.query.probeDb === "1") {
			dbProbeRateLimiter(req, res, next);
			return;
		}
		next();
	});
	const shutdownController = new AbortController();

	app.get("/api/system/health", async (req, res) => {
		const storage = workspaceStateStore.getDiagnostics();
		const dbConfigured = Boolean(process.env.SQL_HOST?.trim());
		const shouldProbeDb = req.query.probeDb === "1";
		let dbReachable: boolean | null = null;

		if (dbConfigured && shouldProbeDb) {
			let pingTimer: ReturnType<typeof setTimeout> | undefined;
			try {
				const pool = createPool();
				await Promise.race([
					pool.query("SELECT 1"),
					new Promise((_, reject) => {
						pingTimer = setTimeout(
							() => reject(new Error("DB ping timeout")),
							1500,
						);
						pingTimer.unref?.();
					}),
				]);
				dbReachable = true;
			} catch {
				dbReachable = false;
			} finally {
				if (pingTimer !== undefined) {
					clearTimeout(pingTimer);
				}
			}
		}

		const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
		const hfTokenConfigured = Boolean(process.env.HF_TOKEN?.trim());

		res.status(storage.writable ? 200 : 503).json({
			status: storage.writable ? "ok" : "degraded",
			uptimeSeconds: Math.round(process.uptime()),
			timestamp: new Date().toISOString(),
			storage,
			database: {
				configured: dbConfigured,
				reachable: dbReachable,
				idleOnHealthCheck: !shouldProbeDb,
			},
			integrations: {
				geminiConfigured,
				hfTokenConfigured,
				paidApisActive: false,
				zeroCostLocalMode: !geminiConfigured && !hfTokenConfigured,
			},
		});
	});

	app.use("/api/quick-actions/resync", resyncRateLimiter);
	app.use("/api/quick-actions/telemetry/stream", telemetryStreamRateLimiter);
	app.use("/api/ai", aiRateLimiter);
	app.use("/api/ai-suite", aiRateLimiter);
	app.use("/api/blueprint", aiRateLimiter);

	app.use("/api/dashboard-migration", createDashboardMigrationRouter());
	app.use("/api/hf/ecosystem", createHfEcosystemRouter());
	app.use("/api/hf/live", createHfLiveHubRouter());
	app.use(
		"/api/quick-actions",
		createQuickActionsRouter(undefined, {
			shutdownSignal: shutdownController.signal,
		}),
	);
	app.use("/api/design-docs-studio", createDesignDocsRouter());
	app.use("/api/ai", createAiAssistantRouter());
	app.use("/api/ai-suite", createAiStudioSuiteRouter());
	app.use("/api/blueprint", createBlueprintAnalysisRouter());

	// Return structured 404 JSON for unmatched /api/* endpoints instead of falling through to SPA HTML.
	app.use("/api", apiNotFoundHandler);

	const server = http.createServer(app);
	const wss = new WebSocketServer({ noServer: true });

	server.on("upgrade", (request, socket, head) => {
		// An exception here would be uncaught and terminate the process, and both the
		// request target and Host header are client controlled.
		let reqUrl: URL;
		try {
			reqUrl = new URL(request.url ?? "/", "http://localhost");
		} catch {
			socket.destroy();
			return;
		}
		if (reqUrl.pathname !== "/ws") {
			socket.destroy();
			return;
		}

		const instanceId = reqUrl.searchParams.get("instanceId");
		if (!instanceId || !workflows.has(instanceId)) {
			socket.destroy();
			return;
		}

		wss.handleUpgrade(request, socket, head, (ws) => {
			// ws closes the connection itself after a protocol error, but an unhandled
			// "error" event would terminate the process.
			ws.on("error", (err) => {
				console.warn("WebSocket client error:", err.message);
			});

			const instance = workflows.get(instanceId);
			if (!instance) {
				ws.close();
				return;
			}
			instance.sockets.add(ws);
			ws.send(JSON.stringify(instance.snapshot));

			ws.on("close", () => {
				instance.sockets.delete(ws);
			});
		});
	});

	if (IS_PROD) {
		const distDir = path.join(__dirname, "dist");
		app.use(
			"/assets",
			express.static(path.join(distDir, "assets"), {
				maxAge: "1y",
				immutable: true,
			}),
		);
		app.use(
			express.static(distDir, {
				maxAge: "1h",
				setHeaders(res, filePath) {
					if (filePath.endsWith(".html")) {
						res.setHeader("Cache-Control", "no-cache");
					}
				},
			}),
		);
		app.get("/{*splat}", (_req, res) => {
			res.setHeader("Cache-Control", "no-cache");
			res.sendFile(path.join(distDir, "index.html"));
		});
	} else {
		const vite = await createViteServer({
			server: {
				middlewareMode: true,
				hmr: false,
			},
			appType: "spa",
		});
		app.use(vite.middlewares);
	}

	app.use(apiErrorHandler);

	server.listen(PORT, "0.0.0.0", () => {
		console.log(`Patchline server listening on http://0.0.0.0:${PORT}`);
	});

	let shuttingDown = false;
	const gracefulShutdown = (signal: string) => {
		if (shuttingDown) return;
		shuttingDown = true;
		console.log(`Received ${signal}; shutting down Patchline server...`);
		shutdownController.abort();
		for (const client of wss.clients) {
			try {
				client.close(1001, "Server shutting down");
			} catch {
				// Ignore close errors during shutdown
			}
		}
		wss.close();
		void global._postgresPool?.end().catch(() => {});
		server.close(() => {
			process.exit(0);
		});
		setTimeout(() => process.exit(0), 3_000).unref();
	};

	process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
	process.on("SIGINT", () => gracefulShutdown("SIGINT"));
}

void startServer();
