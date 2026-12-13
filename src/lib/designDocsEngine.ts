export type DesignDocStatus =
	| "draft"
	| "in-review"
	| "changes-requested"
	| "approved";

export type ReviewCommentCategory =
	| "contract-check"
	| "architecture"
	| "question"
	| "approval";

export type RfcTemplateId =
	| "pipeline-architecture"
	| "service-migration"
	| "inference-telemetry"
	| "security-rollout";

export interface ProtoRpcDefinition {
	name: string;
	requestType: string;
	responseType: string;
	clientStreaming: boolean;
	serverStreaming: boolean;
}

export interface ProtoFieldDefinition {
	name: string;
	type: string;
	number: number;
	repeated: boolean;
}

export interface ProtoMessageDefinition {
	name: string;
	fields: ProtoFieldDefinition[];
}

export interface ParsedProtoAst {
	syntax: string;
	packageName: string;
	serviceName: string;
	rpcs: ProtoRpcDefinition[];
	messages: ProtoMessageDefinition[];
}

export interface RepoProtoSchema {
	id: string;
	filePath: string;
	filename: string;
	serviceName: string;
	packageName: string;
	ownerTeam: string;
	version: string;
	summary: string;
	source: string;
}

export interface RepoServiceEndpoint {
	method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
	path: string;
	sourceFile: string;
}

export interface RepoServiceDefinition {
	id: string;
	name: string;
	filePath: string;
	layer: "controller" | "engine" | "shared-contract";
	endpoints: RepoServiceEndpoint[];
	exportedSymbols: string[];
	summary: string;
}

export interface DesignDocReviewComment {
	id: string;
	author: string;
	role: string;
	category: ReviewCommentCategory;
	linkedSymbol: string | null;
	body: string;
	resolved: boolean;
	createdAt: string;
}

export interface DesignDocRecord {
	id: string;
	rfcNumber: string;
	title: string;
	templateId: RfcTemplateId;
	author: string;
	reviewers: string[];
	status: DesignDocStatus;
	schemaIds: string[];
	serviceIds: string[];
	overview: string;
	architectureNotes: string;
	contractSection: string;
	rolloutPlan: string;
	comments: DesignDocReviewComment[];
	updatedAt: string;
}

export interface DriftDiagnostic {
	id: string;
	severity: "warning" | "error";
	token: string;
	message: string;
	suggestion: string;
}

export interface AlignmentReport {
	alignmentPct: number;
	matchedSymbols: string[];
	missingSymbols: string[];
	totalIndexedSymbols: number;
	matchedEndpoints: string[];
	missingEndpoints: string[];
	diagnostics: DriftDiagnostic[];
	reviewChecks: Array<{
		id: string;
		label: string;
		passed: boolean;
		detail: string;
	}>;
}

export interface DesignDocsStudioPayload {
	schemas: RepoProtoSchema[];
	services: RepoServiceDefinition[];
	docs: DesignDocRecord[];
	lastRepoScanAt: string;
}

export const RFC_TEMPLATES: Array<{
	id: RfcTemplateId;
	label: string;
	description: string;
}> = [
	{
		id: "pipeline-architecture",
		label: "Pipeline Architecture RFC",
		description:
			"Partitioned ingestion, backpressure leases, and streaming checkpoint invariants.",
	},
	{
		id: "service-migration",
		label: "Service Migration & Contract RFC",
		description:
			"Dual-write cutover, backwards-compatible adapters, and zero-downtime rollout.",
	},
	{
		id: "inference-telemetry",
		label: "Inference & Hardware Telemetry Spec",
		description:
			"Model serving registry, streaming completion chunks, and latency histograms.",
	},
	{
		id: "security-rollout",
		label: "Security & Rollout Guardrail RFC",
		description:
			"Automated patch orchestration, promotion gates, and deterministic rollback.",
	},
];

export const REPO_PROTO_SCHEMAS: RepoProtoSchema[] = [
	{
		id: "proto-hf-inference",
		filename: "hf_inference_registry.proto",
		filePath: "proto/huggingface/serving/v2/hf_inference_registry.proto",
		serviceName: "InferenceServingRegistry",
		packageName: "huggingface.serving.v2",
		ownerTeam: "Inference Platform",
		version: "v2.4",
		summary:
			"Governs Hugging Face dedicated endpoint registration, SSE token streaming, and p95 latency histogram aggregation.",
		source: `syntax = "proto3";
package huggingface.serving.v2;

service InferenceServingRegistry {
  rpc RegisterModelEndpoint(ModelEndpointSpec) returns (EndpointReceipt);
  rpc StreamCompletion(CompletionRequest) returns (stream CompletionChunk);
  rpc ReportLatencyHistogram(LatencyBucketReport) returns (HistogramAck);
}

message ModelEndpointSpec {
  string repo_id = 1;
  string revision_sha = 2;
  string accelerator_profile = 3;
  uint32 max_batch_tokens = 4;
  bool safetensors_only = 5;
}

message EndpointReceipt {
  string endpoint_id = 1;
  string routing_url = 2;
  uint64 activated_at_ms = 3;
}

message CompletionRequest {
  string endpoint_id = 1;
  string prompt = 2;
  float temperature = 3;
  uint32 max_new_tokens = 4;
}

message CompletionChunk {
  string token_text = 1;
  uint32 ttft_ms = 2;
  bool is_final = 3;
}

message LatencyBucketReport {
  string endpoint_id = 1;
  string serving_mode = 2;
  uint32 p95_latency_ms = 3;
  repeated uint32 histogram_bins = 4;
}

message HistogramAck {
  bool accepted = 1;
  uint64 ingested_at_ms = 2;
}`,
	},
	{
		id: "proto-batch-pipeline",
		filename: "batch_pipeline.proto",
		filePath: "proto/patchline/pipeline/v2/batch_pipeline.proto",
		serviceName: "BatchIngestCoordinator",
		packageName: "patchline.pipeline.v2",
		ownerTeam: "Data Pipelines",
		version: "v2.1",
		summary:
			"Coordinates high-concurrency partitioned ingestion leases, cursor checkpoints, and graceful drain handshakes.",
		source: `syntax = "proto3";
package patchline.pipeline.v2;

service BatchIngestCoordinator {
  rpc SubmitPartitionBatch(PartitionBatchRequest) returns (BatchLeaseAck);
  rpc ReportPartitionProgress(PartitionCheckpoint) returns (CheckpointAck);
  rpc DrainPartitionLease(LeaseDrainRequest) returns (LeaseDrainReply);
}

message PartitionBatchRequest {
  string job_id = 1;
  uint32 partition_id = 2;
  uint32 batch_size = 3;
  uint32 max_concurrency = 4;
  repeated bytes encoded_events = 5;
}

message BatchLeaseAck {
  string lease_token = 1;
  uint64 expires_at_ms = 2;
  uint32 assigned_worker_slot = 3;
}

message PartitionCheckpoint {
  string job_id = 1;
  uint32 partition_id = 2;
  uint64 committed_offset = 3;
  uint32 p95_batch_ms = 4;
}

message CheckpointAck {
  bool persisted = 1;
  uint64 watermark_offset = 2;
}

message LeaseDrainRequest {
  string lease_token = 1;
  string drain_reason = 2;
}

message LeaseDrainReply {
  bool drained = 1;
  uint64 final_offset = 2;
}`,
	},
	{
		id: "proto-patch-orchestrator",
		filename: "patch_orchestrator.proto",
		filePath: "proto/patchline/security/v3/patch_orchestrator.proto",
		serviceName: "PatchStateMachineService",
		packageName: "patchline.security.v3",
		ownerTeam: "Platform Security",
		version: "v3.0",
		summary:
			"Defines CVE patch workflow state machines, SecOps promotion gate approvals, and canary rollout event streams.",
		source: `syntax = "proto3";
package patchline.security.v3;

service PatchStateMachineService {
  rpc StartPatchRun(StartPatchRunRequest) returns (PatchRunSnapshot);
  rpc SubmitPromotionGate(PromotionGateDecision) returns (PatchRunSnapshot);
  rpc WatchRolloutEvents(RolloutWatchRequest) returns (stream RolloutEvent);
}

message StartPatchRunRequest {
  string service_id = 1;
  string cve_id = 2;
  uint32 canary_percent = 3;
  bool require_secops_gate = 4;
}

message PromotionGateDecision {
  string instance_id = 1;
  bool approved = 2;
  string reviewer_identity = 3;
  string audit_note = 4;
}

message PatchRunSnapshot {
  string instance_id = 1;
  string current_step = 2;
  string rollout_phase = 3;
  string image_digest = 4;
}

message RolloutWatchRequest {
  string instance_id = 1;
}

message RolloutEvent {
  string instance_id = 1;
  string step_name = 2;
  string status = 3;
  uint64 emitted_at_ms = 4;
}`,
	},
	{
		id: "proto-accel-telemetry",
		filename: "accel_telemetry.proto",
		filePath: "proto/patchline/hardware/v1/accel_telemetry.proto",
		serviceName: "AcceleratorTelemetryService",
		packageName: "patchline.hardware.v1",
		ownerTeam: "Silicon Systems",
		version: "v1.3",
		summary:
			"Streams per-block systolic/NoC hardware counters and verifies RTL dataflow graph topology snapshots.",
		source: `syntax = "proto3";
package patchline.hardware.v1;

service AcceleratorTelemetryService {
  rpc StreamBlockCounters(CounterSubscribeRequest) returns (stream RtlBlockSample);
  rpc FetchDataflowTopology(TopologyQuery) returns (TopologySnapshot);
}

message CounterSubscribeRequest {
  string device_id = 1;
  repeated string rtl_block_ids = 2;
  uint32 sample_interval_ms = 3;
}

message RtlBlockSample {
  string rtl_block_id = 1;
  uint64 active_cycles = 2;
  uint64 stall_cycles = 3;
  float noc_bandwidth_gbs = 4;
}

message TopologyQuery {
  string device_id = 1;
  bool include_port_widths = 2;
}

message TopologySnapshot {
  string device_id = 1;
  uint32 block_count = 2;
  uint32 total_pipeline_cycles = 3;
}`,
	},
];

export const FALLBACK_REPO_SERVICES: RepoServiceDefinition[] = [
	{
		id: "svc-quick-actions",
		name: "QuickActionsController",
		filePath: "src/server/controllers/quickActionsController.ts",
		layer: "controller",
		endpoints: [
			{
				method: "GET",
				path: "/api/quick-actions/state",
				sourceFile: "src/server/controllers/quickActionsController.ts",
			},
			{
				method: "PATCH",
				path: "/api/quick-actions/state",
				sourceFile: "src/server/controllers/quickActionsController.ts",
			},
			{
				method: "POST",
				path: "/api/quick-actions/resync",
				sourceFile: "src/server/controllers/quickActionsController.ts",
			},
		],
		exportedSymbols: ["createQuickActionsRouter", "QuickActionPatchSchema"],
		summary:
			"Manages maintenance mode toggles, SSE pipeline re-sync progress streams, and auto-retry failure persistence.",
	},
	{
		id: "svc-dashboard-migration",
		name: "DashboardMigrationController",
		filePath: "src/server/controllers/dashboardMigrationController.ts",
		layer: "controller",
		endpoints: [
			{
				method: "GET",
				path: "/api/dashboard-migration/state",
				sourceFile: "src/server/controllers/dashboardMigrationController.ts",
			},
			{
				method: "POST",
				path: "/api/dashboard-migration/stage",
				sourceFile: "src/server/controllers/dashboardMigrationController.ts",
			},
			{
				method: "POST",
				path: "/api/dashboard-migration/verify-parity",
				sourceFile: "src/server/controllers/dashboardMigrationController.ts",
			},
			{
				method: "POST",
				path: "/api/dashboard-migration/complete-cutover",
				sourceFile: "src/server/controllers/dashboardMigrationController.ts",
			},
		],
		exportedSymbols: ["createDashboardMigrationRouter"],
		summary:
			"Handles dual-write shadow parity verification and zero-downtime REST v1 to Stream v2 cutover.",
	},
	{
		id: "svc-hf-live-hub",
		name: "HfLiveHubController",
		filePath: "src/server/controllers/hfLiveHubController.ts",
		layer: "controller",
		endpoints: [
			{
				method: "GET",
				path: "/api/hf/live/hub",
				sourceFile: "src/server/controllers/hfLiveHubController.ts",
			},
			{
				method: "GET",
				path: "/api/hf/live/tool/:toolId",
				sourceFile: "src/server/controllers/hfLiveHubController.ts",
			},
		],
		exportedSymbols: ["createHfLiveHubRouter"],
		summary:
			"Proxies live Hugging Face Hub Models, Datasets, Spaces, and Daily Papers with bounded cache TTLs.",
	},
	{
		id: "svc-hf-design",
		name: "HfDesignController",
		filePath: "src/server/controllers/hfDesignController.ts",
		layer: "controller",
		endpoints: [
			{
				method: "GET",
				path: "/api/hf-design/projects",
				sourceFile: "src/server/controllers/hfDesignController.ts",
			},
			{
				method: "POST",
				path: "/api/hf-design/projects",
				sourceFile: "src/server/controllers/hfDesignController.ts",
			},
			{
				method: "PATCH",
				path: "/api/hf-design/features/:featureId",
				sourceFile: "src/server/controllers/hfDesignController.ts",
			},
		],
		exportedSymbols: ["createHfDesignRouter"],
		summary:
			"Persists Hugging Face Model Card YAML specifications, feature readiness checklists, and RBAC guards.",
	},
];

const KNOWN_DRIFT_RULES: Array<{
	pattern: RegExp;
	token: string;
	severity: "warning" | "error";
	message: string;
	suggestion: string;
}> = [
	{
		pattern: /\bbatch_limit\b/g,
		token: "batch_limit",
		severity: "error",
		message:
			"Field 'batch_limit' does not exist in PartitionBatchRequest (batch_pipeline.proto).",
		suggestion: "Replace 'batch_limit' with 'batch_size' (field #3, uint32).",
	},
	{
		pattern: /\blegacy_v1_payload\b/gi,
		token: "legacy_v1_payload",
		severity: "error",
		message:
			"Deprecated 'legacy_v1_payload' contract is scheduled for sunset and cannot be referenced in new specs.",
		suggestion:
			"Bind to PartitionBatchRequest or Unified Stream v2 normalized contracts.",
	},
	{
		pattern: /\bmodel_name\b/g,
		token: "model_name",
		severity: "warning",
		message:
			"Ambiguous identifier 'model_name' drifts from ModelEndpointSpec schema.",
		suggestion:
			"Use canonical field 'repo_id' (field #1) with 'revision_sha' (field #2).",
	},
	{
		pattern: /\bapprove_gate\b/g,
		token: "approve_gate",
		severity: "error",
		message:
			"RPC 'approve_gate' is not defined on PatchStateMachineService.",
		suggestion:
			"Reference rpc SubmitPromotionGate(PromotionGateDecision) returns (PatchRunSnapshot).",
	},
];

export function parseProtoSchemaDetailed(source: string): ParsedProtoAst {
	const syntaxMatch = source.match(/syntax\s*=\s*"([^"]+)"/);
	const packageMatch = source.match(/package\s+([a-zA-Z0-9_.]+)\s*;/);
	const serviceMatch = source.match(/service\s+(\w+)\s*\{/);

	const rpcs: ProtoRpcDefinition[] = [];
	const rpcRegex =
		/rpc\s+(\w+)\s*\(\s*(stream\s+)?(\w+)\s*\)\s*returns\s*\(\s*(stream\s+)?(\w+)\s*\)/g;
	let rpcMatch = rpcRegex.exec(source);
	while (rpcMatch) {
		rpcs.push({
			name: rpcMatch[1],
			clientStreaming: Boolean(rpcMatch[2]),
			requestType: rpcMatch[3],
			serverStreaming: Boolean(rpcMatch[4]),
			responseType: rpcMatch[5],
		});
		rpcMatch = rpcRegex.exec(source);
	}

	const messages: ProtoMessageDefinition[] = [];
	const msgRegex = /message\s+(\w+)\s*\{([^}]*)\}/g;
	let msgMatch = msgRegex.exec(source);
	while (msgMatch) {
		const fields: ProtoFieldDefinition[] = [];
		const lines = msgMatch[2]
			.split("\n")
			.map((l) => l.trim())
			.filter((l) => l.length > 0 && !l.startsWith("//"));

		for (const line of lines) {
			const fieldMatch = line.match(
				/^(repeated\s+)?([a-zA-Z0-9_.]+)\s+(\w+)\s*=\s*(\d+)\s*;/,
			);
			if (fieldMatch) {
				fields.push({
					repeated: Boolean(fieldMatch[1]),
					type: fieldMatch[2],
					name: fieldMatch[3],
					number: Number(fieldMatch[4]),
				});
			}
		}

		messages.push({
			name: msgMatch[1],
			fields,
		});
		msgMatch = msgRegex.exec(source);
	}

	return {
		syntax: syntaxMatch?.[1] ?? "proto3",
		packageName: packageMatch?.[1] ?? "unknown",
		serviceName: serviceMatch?.[1] ?? "UnnamedService",
		rpcs,
		messages,
	};
}

export function extractExpressEndpointsFromSource(
	source: string,
	mountPrefix: string,
	sourceFile: string,
): { endpoints: RepoServiceEndpoint[]; exportedSymbols: string[] } {
	const endpoints: RepoServiceEndpoint[] = [];
	const routeRegex =
		/router\.(get|post|patch|put|delete)\(\s*["'`]([^"'`]+)["'`]/gi;
	let match = routeRegex.exec(source);
	while (match) {
		const method = match[1].toUpperCase() as RepoServiceEndpoint["method"];
		const rawPath = match[2];
		const fullPath =
			rawPath === "/" ? mountPrefix : `${mountPrefix}${rawPath}`;
		if (
			!endpoints.some(
				(item) => item.method === method && item.path === fullPath,
			)
		) {
			endpoints.push({ method, path: fullPath, sourceFile });
		}
		match = routeRegex.exec(source);
	}

	const exportedSymbols: string[] = [];
	const exportRegex =
		/export\s+(?:async\s+)?(?:function|const|class|interface|type)\s+(\w+)/g;
	let expMatch = exportRegex.exec(source);
	while (expMatch) {
		if (!exportedSymbols.includes(expMatch[1])) {
			exportedSymbols.push(expMatch[1]);
		}
		expMatch = exportRegex.exec(source);
	}

	return { endpoints, exportedSymbols };
}

export function buildContractSectionText(
	schemas: RepoProtoSchema[],
	services: RepoServiceDefinition[],
): string {
	const lines: string[] = [];

	for (const schema of schemas) {
		const ast = parseProtoSchemaDetailed(schema.source);
		lines.push(
			`### Protobuf Service: ${ast.serviceName} (${ast.packageName})`,
		);
		lines.push(`Source: ${schema.filePath}`);
		for (const rpc of ast.rpcs) {
			const reqPrefix = rpc.clientStreaming ? "stream " : "";
			const resPrefix = rpc.serverStreaming ? "stream " : "";
			lines.push(
				`- rpc ${rpc.name}(${reqPrefix}${rpc.requestType}) returns (${resPrefix}${rpc.responseType})`,
			);
		}
		for (const msg of ast.messages) {
			const fieldSummary = msg.fields
				.map(
					(f) =>
						`${f.repeated ? "repeated " : ""}${f.type} ${f.name} = ${f.number}`,
				)
				.join("; ");
			lines.push(`- message ${msg.name} { ${fieldSummary} }`);
		}
		lines.push("");
	}

	if (services.length > 0) {
		lines.push("### Repository Service Definitions");
		for (const svc of services) {
			lines.push(`Service ${svc.name} (${svc.filePath}):`);
			for (const ep of svc.endpoints) {
				lines.push(`- ${ep.method} ${ep.path}`);
			}
		}
	}

	return lines.join("\n").trim();
}

export function draftGroundedRfc(params: {
	title: string;
	templateId: RfcTemplateId;
	schemaIds: string[];
	serviceIds: string[];
	customContext?: string;
	schemas?: RepoProtoSchema[];
	services?: RepoServiceDefinition[];
}): Pick<
	DesignDocRecord,
	"overview" | "architectureNotes" | "contractSection" | "rolloutPlan"
> {
	const allSchemas = params.schemas ?? REPO_PROTO_SCHEMAS;
	const allServices = params.services ?? FALLBACK_REPO_SERVICES;

	const selectedSchemas = allSchemas.filter((s) =>
		params.schemaIds.includes(s.id),
	);
	const effectiveSchemas =
		selectedSchemas.length > 0 ? selectedSchemas : [allSchemas[0]];
	const selectedServices = allServices.filter((s) =>
		params.serviceIds.includes(s.id),
	);

	const schemaLabels = effectiveSchemas.map(
		(s) => `${s.serviceName} (${s.filename})`,
	);
	const serviceLabels = selectedServices.map((s) => s.name);
	const contextNote = params.customContext?.trim()
		? ` Additional constraint: ${params.customContext.trim()}`
		: "";

	let overview: string;
	let architectureNotes: string;
	let rolloutPlan: string;

	switch (params.templateId) {
		case "inference-telemetry":
			overview = `Establishes the end-to-end serving specification for "${params.title}", aligning Hugging Face model endpoints and streaming telemetry directly against ${schemaLabels.join(", ")}${serviceLabels.length > 0 ? ` and repository services ${serviceLabels.join(", ")}` : ""}.${contextNote}`;
			architectureNotes = `All serving endpoints register immutable revision_sha artifacts with safetensors_only enforcement before serving traffic. Streaming token responses emit CompletionChunk frames with exact ttft_ms measurements while LatencyBucketReport aggregates p95_latency_ms across serving_mode filters without blocking inference workers.`;
			rolloutPlan = [
				"1. Verify protobuf field alignment and backwards compatibility against InferenceServingRegistry (PR #1).",
				"2. Enable shadow LatencyBucketReport ingestion and validate p95 histogram parity against staging traffic (PR #2).",
				"3. Cut over production routing with automated rollback trigger if error rate exceeds 0.1% over 10 minutes (PR #3).",
			].join("\n");
			break;
		case "service-migration":
			overview = `Coordinates a zero-downtime service interface migration for "${params.title}" grounded in ${schemaLabels.join(", ")}${serviceLabels.length > 0 ? ` alongside ${serviceLabels.join(", ")}` : ""}, eliminating contract drift between backend pipelines and UI consumers.${contextNote}`;
			architectureNotes = `Incoming requests are normalized at the controller boundary with strict Zod validation before delegating to protobuf-backed service adapters. Dual-write shadow verification asserts 100% field parity across active widgets before retiring deprecated callers, preserving idempotency and rollback safety.`;
			rolloutPlan = [
				"1. Land protobuf contract updates and contract-parity unit tests alongside controller adapters (PR #1).",
				"2. Run dual-write shadow parity sweep across all linked endpoints with zero regression tolerance (PR #2).",
				"3. Promote target service routes and archive deprecated adapters after 72-hour soak verification (PR #3).",
			].join("\n");
			break;
		case "security-rollout":
			overview = `Specifies automated security rollout and promotion-gate invariants for "${params.title}" grounded directly in ${schemaLabels.join(", ")}${serviceLabels.length > 0 ? ` and ${serviceLabels.join(", ")}` : ""}.${contextNote}`;
			architectureNotes = `Every patch execution locks an immutable image_digest, enforces configurable canary_percent soak windows, and pauses at SubmitPromotionGate when require_secops_gate is enabled. Rejected promotions deterministically drain canary traffic and emit auditable RolloutEvent transitions.`;
			rolloutPlan = [
				"1. Enforce PromotionGateDecision audit metadata and schema checks in CI (PR #1).",
				"2. Dry-run WatchRolloutEvents streaming telemetry against staging clusters (PR #2).",
				"3. Activate automated rollback guardrails across production fleets with SecOps sign-off (PR #3).",
			].join("\n");
			break;
		case "pipeline-architecture":
		default:
			overview = `Defines the high-concurrency pipeline architecture for "${params.title}" derived directly from repository schemas ${schemaLabels.join(", ")}${serviceLabels.length > 0 ? ` and ${serviceLabels.join(", ")}` : ""}, keeping implementation and team review tightly aligned.${contextNote}`;
			architectureNotes = `Partition workers claim bounded leases through SubmitPartitionBatch using explicit batch_size and max_concurrency budgets, persisting committed_offset checkpoints after each window. Graceful lease drain via DrainPartitionLease guarantees zero duplicate commits during deploys or retries.`;
			rolloutPlan = [
				"1. Merge protobuf schema updates and partition lease contract tests (PR #1).",
				"2. Enable bounded auto-retry and shadow checkpoint verification on 10% of partitions (PR #2).",
				"3. Expand worker pool across all partitions with 15-minute SLA alerting and automatic rollback fallback (PR #3).",
			].join("\n");
			break;
	}

	const contractSection = buildContractSectionText(
		effectiveSchemas,
		selectedServices,
	);

	return {
		overview,
		architectureNotes,
		contractSection,
		rolloutPlan,
	};
}

export function analyzeSpecAlignment(
	doc: Pick<
		DesignDocRecord,
		| "overview"
		| "architectureNotes"
		| "contractSection"
		| "rolloutPlan"
		| "schemaIds"
		| "serviceIds"
		| "comments"
	>,
	schemas: RepoProtoSchema[] = REPO_PROTO_SCHEMAS,
	services: RepoServiceDefinition[] = FALLBACK_REPO_SERVICES,
): AlignmentReport {
	const fullText = [
		doc.overview,
		doc.architectureNotes,
		doc.contractSection,
		doc.rolloutPlan,
	].join("\n");

	const boundSchemas = schemas.filter((s) => doc.schemaIds.includes(s.id));
	const boundServices = services.filter((s) => doc.serviceIds.includes(s.id));

	const allSymbols: string[] = [];
	for (const schema of boundSchemas) {
		const ast = parseProtoSchemaDetailed(schema.source);
		allSymbols.push(ast.serviceName);
		for (const rpc of ast.rpcs) {
			allSymbols.push(rpc.name);
		}
		for (const msg of ast.messages) {
			allSymbols.push(msg.name);
		}
	}

	const uniqueSymbols = Array.from(new Set(allSymbols));
	const matchedSymbols = uniqueSymbols.filter((sym) => fullText.includes(sym));
	const missingSymbols = uniqueSymbols.filter((sym) => !fullText.includes(sym));

	const boundEndpoints = Array.from(
		new Set(
			boundServices.flatMap((svc) =>
				svc.endpoints.map((ep) => `${ep.method} ${ep.path}`),
			),
		),
	);
	const matchedEndpoints = boundEndpoints.filter((ep) => fullText.includes(ep));
	const missingEndpoints = boundEndpoints.filter(
		(ep) => !fullText.includes(ep),
	);

	const totalTracked = uniqueSymbols.length + boundEndpoints.length;
	const matchedTracked = matchedSymbols.length + matchedEndpoints.length;
	const alignmentPct =
		totalTracked === 0
			? 100
			: Math.round((matchedTracked / totalTracked) * 100);

	const diagnostics: DriftDiagnostic[] = [];
	for (const rule of KNOWN_DRIFT_RULES) {
		rule.pattern.lastIndex = 0;
		if (rule.pattern.test(fullText)) {
			diagnostics.push({
				id: `drift-${rule.token}`,
				severity: rule.severity,
				token: rule.token,
				message: rule.message,
				suggestion: rule.suggestion,
			});
		}
	}

	if (missingSymbols.length > 0) {
		diagnostics.push({
			id: "missing-proto-symbols",
			severity: missingSymbols.length >= 3 ? "error" : "warning",
			token: missingSymbols[0],
			message: `${missingSymbols.length} protobuf symbol(s) from bound schemas are missing in this spec (${missingSymbols.slice(0, 3).join(", ")}${missingSymbols.length > 3 ? "…" : ""}).`,
			suggestion:
				"Click 'Sync Interfaces into Draft' to refresh the Protobuf & Service Contracts section.",
		});
	}

	const hasRollbackClause = /rollback|drain|fallback|revert/i.test(
		`${doc.architectureNotes}\n${doc.rolloutPlan}`,
	);
	const unresolvedComments = doc.comments.filter((c) => !c.resolved).length;
	const hasErrorDrift = diagnostics.some((d) => d.severity === "error");

	const reviewChecks = [
		{
			id: "proto-coverage",
			label: "Protobuf & service symbol coverage (>= 85%)",
			passed: alignmentPct >= 85,
			detail: `${matchedTracked}/${totalTracked} indexed interfaces cited (${alignmentPct}%)`,
		},
		{
			id: "zero-drift",
			label: "Zero deprecated or drifted contract identifiers",
			passed: !hasErrorDrift,
			detail: hasErrorDrift
				? `${diagnostics.filter((d) => d.severity === "error").length} contract drift error(s) detected`
				: "All cited fields match repository protobuf definitions",
		},
		{
			id: "rollback-guardrail",
			label: "Rollout & rollback/drain guardrail documented",
			passed: hasRollbackClause,
			detail: hasRollbackClause
				? "Deterministic rollback or lease drain path specified"
				: "Document a rollback, fallback, or lease drain strategy",
		},
		{
			id: "threads-resolved",
			label: "Open review threads addressed",
			passed: unresolvedComments === 0,
			detail:
				unresolvedComments === 0
					? "All review threads resolved"
					: `${unresolvedComments} open review thread(s) remaining`,
		},
	];

	return {
		alignmentPct,
		matchedSymbols,
		missingSymbols,
		totalIndexedSymbols: uniqueSymbols.length,
		matchedEndpoints,
		missingEndpoints,
		diagnostics,
		reviewChecks,
	};
}

export function formatDesignDocMarkdown(
	doc: DesignDocRecord,
	report: AlignmentReport,
	schemas: RepoProtoSchema[] = REPO_PROTO_SCHEMAS,
): string {
	const boundFiles = schemas
		.filter((s) => doc.schemaIds.includes(s.id))
		.map((s) => `  - ${s.filePath}`);

	return [
		"---",
		`rfc: ${doc.rfcNumber}`,
		`title: ${JSON.stringify(doc.title)}`,
		`author: ${JSON.stringify(doc.author)}`,
		`status: ${doc.status}`,
		`interface_alignment_pct: ${report.alignmentPct}`,
		`updated_at: ${doc.updatedAt}`,
		"protobuf_schemas:",
		...(boundFiles.length > 0 ? boundFiles : ["  - none"]),
		"---",
		"",
		`# ${doc.rfcNumber}: ${doc.title}`,
		"",
		"## 1. Overview & Motivation",
		doc.overview,
		"",
		"## 2. Architecture & Interface Alignment",
		doc.architectureNotes,
		"",
		"## 3. Verified Protobuf & Service Contracts",
		doc.contractSection,
		"",
		"## 4. Rollout & Verification Plan",
		doc.rolloutPlan,
		"",
		"## 5. Team Review Thread",
		...(doc.comments.length === 0
			? ["_No review comments logged yet._"]
			: doc.comments.map(
					(c) =>
						`- **${c.author}** (${c.role} · ${c.category}${c.linkedSymbol ? ` · \`${c.linkedSymbol}\`` : ""}) [${c.resolved ? "Resolved" : "Open"}]: ${c.body}`,
				)),
	].join("\n");
}

export function createInitialStudioDocs(
	schemas: RepoProtoSchema[] = REPO_PROTO_SCHEMAS,
	services: RepoServiceDefinition[] = FALLBACK_REPO_SERVICES,
): DesignDocRecord[] {
	const rfc1 = draftGroundedRfc({
		title: "Unified Hugging Face Serving Registry & Latency Telemetry Pipeline",
		templateId: "inference-telemetry",
		schemaIds: ["proto-hf-inference", "proto-batch-pipeline"],
		serviceIds: ["svc-hf-live-hub", "svc-quick-actions"],
		schemas,
		services,
	});

	const rfc2 = draftGroundedRfc({
		title: "Zero-Downtime Dashboard Stream v2 Cutover & Auto-Retry Contracts",
		templateId: "service-migration",
		schemaIds: ["proto-batch-pipeline", "proto-patch-orchestrator"],
		serviceIds: ["svc-dashboard-migration", "svc-quick-actions"],
		schemas,
		services,
	});

	const rfc3 = draftGroundedRfc({
		title: "RTL Accelerator Counter Streaming & Topology Verification Spec",
		templateId: "inference-telemetry",
		schemaIds: ["proto-accel-telemetry"],
		serviceIds: ["svc-hf-design"],
		schemas,
		services,
	});

	return [
		{
			id: "rfc-042",
			rfcNumber: "RFC-042",
			title: "Unified Hugging Face Serving Registry & Latency Telemetry Pipeline",
			templateId: "inference-telemetry",
			author: "Elena Park",
			reviewers: ["Marcus Chen", "Priya Nair"],
			status: "in-review",
			schemaIds: ["proto-hf-inference", "proto-batch-pipeline"],
			serviceIds: ["svc-hf-live-hub", "svc-quick-actions"],
			...rfc1,
			updatedAt: "2026-12-02T10:15:00Z",
			comments: [
				{
					id: "rc-101",
					author: "Marcus Chen",
					role: "Staff Infrastructure Engineer",
					category: "contract-check",
					linkedSymbol: "StreamCompletion",
					body: "Verified CompletionChunk.ttft_ms and LatencyBucketReport.histogram_bins match hf_inference_registry.proto v2.4 cleanly.",
					resolved: true,
					createdAt: "2026-12-02T10:42:00Z",
				},
				{
					id: "rc-102",
					author: "Priya Nair",
					role: "Principal Systems Architect",
					category: "architecture",
					linkedSymbol: "DrainPartitionLease",
					body: "Confirm DrainPartitionLease timeout stays under the 800ms auto-retry backoff window so workers never double-commit checkpoints.",
					resolved: false,
					createdAt: "2026-12-02T11:05:00Z",
				},
			],
		},
		{
			id: "rfc-041",
			rfcNumber: "RFC-041",
			title: "Zero-Downtime Dashboard Stream v2 Cutover & Auto-Retry Contracts",
			templateId: "service-migration",
			author: "Devon Patel",
			reviewers: ["Elena Park", "Jordan Kim"],
			status: "approved",
			schemaIds: ["proto-batch-pipeline", "proto-patch-orchestrator"],
			serviceIds: ["svc-dashboard-migration", "svc-quick-actions"],
			...rfc2,
			updatedAt: "2026-12-01T16:30:00Z",
			comments: [
				{
					id: "rc-103",
					author: "Jordan Kim",
					role: "Principal Engineer",
					category: "approval",
					linkedSymbol: "SubmitPromotionGate",
					body: "All REST v1 -> Stream v2 adapter routes and SubmitPromotionGate rollback invariants are verified. Approved for rollout.",
					resolved: true,
					createdAt: "2026-12-01T17:12:00Z",
				},
			],
		},
		{
			id: "rfc-039",
			rfcNumber: "RFC-039",
			title: "RTL Accelerator Counter Streaming & Topology Verification Spec",
			templateId: "inference-telemetry",
			author: "Sora Takahashi",
			reviewers: ["Priya Nair"],
			status: "draft",
			schemaIds: ["proto-accel-telemetry"],
			serviceIds: ["svc-hf-design"],
			...rfc3,
			updatedAt: "2026-11-29T14:18:00Z",
			comments: [],
		},
	];
}
