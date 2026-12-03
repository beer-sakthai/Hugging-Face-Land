export type StepStatus =
	| "pending"
	| "running"
	| "waiting"
	| "completed"
	| "skipped"
	| "rolled_back"
	| "error";

export type WorkflowStatus =
	| "idle"
	| "running"
	| "waiting"
	| "completed"
	| "rolled_back"
	| "error";

export type ArtifactRevision =
	| "v1-prototype"
	| "v2-canary-guard"
	| "v3-dual-source";

export type DataSourceMode = "legacy-v1" | "dual-write" | "stream-v2";

export type PrSlicingStrategy =
	| "service-boundary"
	| "risk-scope"
	| "review-budget";

export type PrStatus = "draft" | "in-review" | "approved" | "merged";

export type SeverityLevel = "critical" | "high" | "medium";

export type ServicePatchStatus =
	| "needs-patch"
	| "patching"
	| "patched"
	| "rolled-back";

export interface PatchWorkflowConfig {
	serviceId: string;
	canaryPercent: 5 | 15 | 25;
	soakSeconds: 1 | 2;
	requireApproval: boolean;
	revision: ArtifactRevision;
}

export interface StepDefinition {
	id: string;
	name: string;
	label: string;
	description: string;
	isRollbackBranch?: boolean;
}

export interface WorkflowLogEntry {
	id: string;
	timestamp: number;
	stepName: string;
	status: StepStatus;
	durationMs?: number;
	message: string;
}

export interface WorkflowUpdateMessage {
	type: "workflow_update";
	instanceId: string;
	serviceId: string;
	serviceName: string;
	cveId: string;
	sourceMode: DataSourceMode;
	currentStep: string | null;
	stepStatuses: Record<string, StepStatus>;
	workflowStatus: Exclude<WorkflowStatus, "idle">;
	logs: WorkflowLogEntry[];
	config: PatchWorkflowConfig;
	startedAt: number;
	completedAt?: number;
	decisionNote?: string;
}

export interface WorkflowState {
	instanceId: string | null;
	serviceId: string | null;
	serviceName: string | null;
	cveId: string | null;
	currentStep: string | null;
	stepStatuses: Record<string, StepStatus>;
	workflowStatus: WorkflowStatus;
	logs: WorkflowLogEntry[];
	wsConnected: boolean;
	decisionNote?: string;
}

export interface WorkflowRunSummary {
	instanceId: string;
	serviceId: string;
	serviceName: string;
	cveId: string;
	sourceMode: DataSourceMode;
	revision: ArtifactRevision;
	status: Exclude<WorkflowStatus, "idle">;
	startedAt: number;
	completedAt?: number;
	decisionNote?: string;
}

export interface ServiceFleetItem {
	id: string;
	name: string;
	cluster: string;
	ownerTeam: string;
	cveId: string;
	packageName: string;
	currentVersion: string;
	targetVersion: string;
	severity: SeverityLevel;
	cvssScore: number;
	hostCount: number;
	status: ServicePatchStatus;
	lastVerifiedAt: string;
	p95LatencyMs: number;
}

export interface SchemaFieldMapping {
	legacyField: string;
	streamField: string;
	uiContractField: string;
	transformRule: string;
	compatibility: "compatible" | "normalized";
}

export interface HardeningTask {
	id: string;
	title: string;
	service: string;
	riskTier: "low" | "medium" | "high";
	estimatedAdded: number;
	estimatedDeleted: number;
	files: string[];
	checklist: string[];
	dependsOnService?: string;
}

export interface PrChecklistItem {
	id: string;
	label: string;
	done: boolean;
}

export interface SlicedPullRequest {
	id: string;
	prNumber: number;
	title: string;
	service: string;
	riskTier: "low" | "medium" | "high";
	addedLines: number;
	deletedLines: number;
	totalDiffLines: number;
	taskIds: string[];
	files: string[];
	dependsOnPrNumbers: number[];
	reviewerGroup: string;
	status: PrStatus;
	checklist: PrChecklistItem[];
}

export type AppSection =
	| "state-machine"
	| "data-pipeline"
	| "rtl-map"
	| "design-docs"
	| "release-prs";

export type BatchExecutionMode =
	| "sequential"
	| "micro-batch"
	| "high-concurrency-batch";

export interface BatchPipelineConfig {
	eventsPerDayMillions: number;
	partitionCount: number;
	executionMode: BatchExecutionMode;
	concurrencyWorkers: number;
	batchSize: number;
}

export interface BatchPartitionMetric {
	partitionId: number;
	eventsCount: number;
	estimatedSeconds: number;
	utilizationPct: number;
	skewFactor: number;
}

export interface BatchPipelineSummary {
	totalRuntimeMinutes: number;
	formattedRuntime: string;
	throughputEventsPerSec: number;
	slaTargetMinutes: number;
	exceedsTimeout: boolean;
	speedupVsSequential: number;
	bottleneckPartitionId: number;
	partitions: BatchPartitionMetric[];
}

export type RtlBusType = "data" | "control" | "memory";

export interface RtlPort {
	name: string;
	direction: "in" | "out" | "inout";
	widthBits: number;
	bus: RtlBusType;
	protocol: string;
	peerBlockId: string;
}

export interface RtlModuleBlock {
	id: string;
	name: string;
	shortName: string;
	repoPath: string;
	clockGhz: number;
	pipelineCycles: number;
	category: "ingress" | "control" | "memory" | "compute";
	summary: string;
	responsibilities: string[];
	ports: RtlPort[];
	gridX: number;
	gridY: number;
}

export interface RtlConnection {
	id: string;
	fromId: string;
	toId: string;
	bus: RtlBusType;
	label: string;
	bandwidthGBs: number;
}

export interface RtlDataflowPath {
	id: string;
	name: string;
	description: string;
	blockIds: string[];
}

export interface ProtoSchemaFile {
	id: string;
	filename: string;
	serviceName: string;
	packageName: string;
	ownerTeam: string;
	source: string;
}

export interface ParsedProtoSummary {
	rpcs: Array<{ name: string; requestType: string; responseType: string }>;
	messages: Array<{ name: string; fields: string[] }>;
}

export interface DesignDocComment {
	id: string;
	author: string;
	role: string;
	body: string;
	createdAt: string;
}

export interface EngineeringDesignDoc {
	id: string;
	title: string;
	templateId: string;
	schemaIds: string[];
	author: string;
	status: "draft" | "in-review" | "approved";
	updatedAt: string;
	overview: string;
	architectureNotes: string;
	contractSection: string;
	rolloutPlan: string;
	comments: DesignDocComment[];
}

export interface BootstrapPayload {
	sourceMode: DataSourceMode;
	services: ServiceFleetItem[];
	runHistory: WorkflowRunSummary[];
	tasks: HardeningTask[];
	prStrategy: PrSlicingStrategy;
	maxLoc: number;
	prStatusOverrides: Record<string, PrStatus>;
	prChecklistOverrides: Record<string, boolean>;
	batchConfig: BatchPipelineConfig;
	designDocs: EngineeringDesignDoc[];
}
