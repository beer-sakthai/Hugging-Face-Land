export type MigrationStage = "legacy-v1" | "dual-write" | "stream-v2";

export type WorkItemLayer = "backend" | "frontend" | "paired";

export type WorkItemStatus = "backlog" | "in-progress" | "verified";

export type DashboardHealthState = "nominal" | "degraded" | "watching";

export interface MigrationWorkItem {
	id: string;
	code: string;
	title: string;
	layer: WorkItemLayer;
	status: WorkItemStatus;
	estimatedMinutes: number;
	backendFiles: string[];
	frontendFiles: string[];
	summary: string;
	beforeSnippet: string;
	afterSnippet: string;
	protectedWorkflow: string;
}

export interface DashboardWidgetRecord {
	id: string;
	widgetName: string;
	domain: "Inference" | "Evaluation" | "Billing" | "Spaces" | "Governance";
	ownerTeam: string;
	requestsPerMin: number;
	legacyLatencyMs: number;
	streamLatencyMs: number;
	errorRatePct: number;
	health: DashboardHealthState;
	lastSyncedIso: string;
	activeUsers: number;
}

export interface UserWorkflowCheck {
	id: string;
	name: string;
	surface: string;
	description: string;
	runsPassed: number;
	lastVerifiedStage: MigrationStage;
	lastRunMs: number;
	intact: boolean;
}

export interface SchemaFieldContractRow {
	legacyV1Path: string;
	streamV2Path: string;
	uiProp: string;
	adapterTransform: string;
}

export interface ParityAuditEntry {
	id: string;
	timestamp: number;
	stage: MigrationStage;
	checkedRecords: number;
	mismatches: number;
	note: string;
}

export interface DashboardMigrationStatePayload {
	stage: MigrationStage;
	deprecationDaysRemaining: number;
	elapsedHours: number;
	workItems: MigrationWorkItem[];
	records: DashboardWidgetRecord[];
	workflows: UserWorkflowCheck[];
	parityLog: ParityAuditEntry[];
}

export interface MigrationSummaryMetrics {
	parityPct: number;
	intactWorkflows: number;
	totalWorkflows: number;
	verifiedTasks: number;
	totalTasks: number;
	remainingMinutes: number;
	activeP95LatencyMs: number;
	latencyReductionPct: number;
}

export const INITIAL_MIGRATION_WORK_ITEMS: MigrationWorkItem[] = [
	{
		id: "mig-1",
		code: "BE+FE 01",
		title: "Introduce dual-write parity adapter behind unified /api/dashboard-migration contract",
		layer: "paired",
		status: "verified",
		estimatedMinutes: 35,
		backendFiles: [
			"src/server/adapters/analyticsV1Adapter.ts",
			"src/server/adapters/eventStreamV2Adapter.ts",
		],
		frontendFiles: ["src/hooks/useDashboardWidgets.ts"],
		summary:
			"Shadow-compare deprecated REST v1 snapshots against Stream v2 envelopes before exposing any schema change to dashboard widgets.",
		beforeSnippet: `// Deprecated REST v1 poller\nconst res = await fetch('/v1/metrics/snapshot');\nreturn res.rows.map(r => ({ name: r.w_title, ms: r.p95_ms }));`,
		afterSnippet: `// Dual-write parity adapter (stable UI contract)\nconst envelope = await pipeline.readNormalized(stage);\nreturn envelope.records; // 100% typed DashboardWidgetRecord[]`,
		protectedWorkflow: "Live KPI & SLA Drift Monitor",
	},
	{
		id: "mig-2",
		code: "BE 02",
		title: "Normalize integer status codes and epoch timestamps in backend mapper",
		layer: "backend",
		status: "verified",
		estimatedMinutes: 25,
		backendFiles: [
			"src/server/mappers/widgetContractMapper.ts",
			"src/server/validators/streamV2Schema.ts",
		],
		frontendFiles: ["src/types/dashboardContract.ts"],
		summary:
			"Coerce legacy health_code (0/1/2) and synced_epoch_ms into strict ISO-8601 strings and semantic states on the server boundary.",
		beforeSnippet: `status: raw.health_code === 0 ? 'OK' : 'WARN',\nupdated: new Date(raw.synced_epoch_ms)`,
		afterSnippet: `health: normalizeHealthEnum(source.telemetry.health),\nlastSyncedIso: source.telemetry.syncedAtIso`,
		protectedWorkflow: "SLA Anomaly Filter & Triage",
	},
	{
		id: "mig-3",
		code: "FE 03",
		title: "Refactor dashboard data grid and latency chart to consume canonical ViewModels",
		layer: "frontend",
		status: "verified",
		estimatedMinutes: 40,
		backendFiles: ["src/server/routes/dashboardMigration.ts"],
		frontendFiles: [
			"src/components/hf/DashboardMigrationView.tsx",
			"src/components/hf/WidgetLatencyChart.tsx",
		],
		summary:
			"Decouple Recharts series and filterable table rows from legacy snake_case keys so hot-swapping sources never unmounts user filters.",
		beforeSnippet: `<Bar dataKey="p95_ms_legacy" />\n<td>{row.w_owner_grp}</td>`,
		afterSnippet: `<Bar dataKey="activeLatencyMs" />\n<td>{row.ownerTeam}</td>`,
		protectedWorkflow: "Interactive Widget Search & Domain Filter",
	},
	{
		id: "mig-4",
		code: "BE+FE 04",
		title: "Preserve existing CSV export and threshold alert workflows across cutover",
		layer: "paired",
		status: "in-progress",
		estimatedMinutes: 30,
		backendFiles: ["src/server/services/workflowCompatService.ts"],
		frontendFiles: ["src/components/hf/WorkflowGuardPanel.tsx"],
		summary:
			"Route existing user workflow actions through the active adapter without changing button labels, shortcut behavior, or CSV column order.",
		beforeSnippet: `exportCsv(legacyRows, ['w_title', 'rpm_cnt', 'p95_ms']);`,
		afterSnippet: `exportCsv(canonicalRecords, LEGACY_COMPAT_COLUMN_ORDER);`,
		protectedWorkflow: "Scheduled CSV Snapshot Export",
	},
	{
		id: "mig-5",
		code: "BE 05",
		title: "Enable cursor-backed Stream v2 fan-out and deprecation sunset headers",
		layer: "backend",
		status: "in-progress",
		estimatedMinutes: 35,
		backendFiles: ["src/server/streams/cursorFanoutWorker.ts"],
		frontendFiles: ["src/lib/dashboardMigrationEngine.ts"],
		summary:
			"Eliminate full-table REST v1 polling spikes by streaming incremental widget telemetry frames with zero duplicate frames.",
		beforeSnippet: `setInterval(() => pollRestV1('/v1/metrics?offset=0'), 5000);`,
		afterSnippet: `streamV2.subscribe({ cursor, partitionKey: orgId });`,
		protectedWorkflow: "Quota Threshold Acknowledgement",
	},
	{
		id: "mig-6",
		code: "BE+FE 06",
		title: "Cut over 100% read traffic to Unified Stream v2 and retire REST v1 shims",
		layer: "paired",
		status: "backlog",
		estimatedMinutes: 20,
		backendFiles: ["src/server/adapters/registry.ts"],
		frontendFiles: ["src/hooks/useDashboardWidgets.ts"],
		summary:
			"Flip default source to stream-v2 after 0-mismatch parity confirmation and remove deprecated v1 client fallback paths.",
		beforeSnippet: `const DEFAULT_SOURCE = 'legacy-v1'; // Sunset in 14d`,
		afterSnippet: `const DEFAULT_SOURCE = 'stream-v2'; // Legacy v1 retired`,
		protectedWorkflow: "Zero-Downtime Production Cutover",
	},
];

export const INITIAL_DASHBOARD_RECORDS: DashboardWidgetRecord[] = [
	{
		id: "wdg-inference-slo",
		widgetName: "Inference Endpoint Latency SLO",
		domain: "Inference",
		ownerTeam: "Serving Platform",
		requestsPerMin: 18420,
		legacyLatencyMs: 418,
		streamLatencyMs: 114,
		errorRatePct: 0.12,
		health: "nominal",
		lastSyncedIso: "2026-12-01T17:42:00.000Z",
		activeUsers: 142,
	},
	{
		id: "wdg-eval-leaderboard",
		widgetName: "Model Eval Benchmark Matrix",
		domain: "Evaluation",
		ownerTeam: "Research Tooling",
		requestsPerMin: 6280,
		legacyLatencyMs: 465,
		streamLatencyMs: 132,
		errorRatePct: 0.08,
		health: "nominal",
		lastSyncedIso: "2026-12-01T17:41:30.000Z",
		activeUsers: 89,
	},
	{
		id: "wdg-gpu-quota",
		widgetName: "Spaces GPU Quota & Billing Ledger",
		domain: "Billing",
		ownerTeam: "FinOps Core",
		requestsPerMin: 9140,
		legacyLatencyMs: 392,
		streamLatencyMs: 108,
		errorRatePct: 0.44,
		health: "watching",
		lastSyncedIso: "2026-12-01T17:41:45.000Z",
		activeUsers: 64,
	},
	{
		id: "wdg-spaces-coldstart",
		widgetName: "Gradio Spaces Cold-Start Monitor",
		domain: "Spaces",
		ownerTeam: "Runtime Infra",
		requestsPerMin: 12390,
		legacyLatencyMs: 440,
		streamLatencyMs: 126,
		errorRatePct: 0.91,
		health: "degraded",
		lastSyncedIso: "2026-12-01T17:40:10.000Z",
		activeUsers: 118,
	},
	{
		id: "wdg-card-compliance",
		widgetName: "Model Card License & Audit Feed",
		domain: "Governance",
		ownerTeam: "Trust & Safety",
		requestsPerMin: 4810,
		legacyLatencyMs: 356,
		streamLatencyMs: 96,
		errorRatePct: 0.04,
		health: "nominal",
		lastSyncedIso: "2026-12-01T17:42:12.000Z",
		activeUsers: 53,
	},
	{
		id: "wdg-dataset-viewer",
		widgetName: "Parquet Dataset Streaming Health",
		domain: "Inference",
		ownerTeam: "Data Platform",
		requestsPerMin: 14750,
		legacyLatencyMs: 404,
		streamLatencyMs: 121,
		errorRatePct: 0.19,
		health: "nominal",
		lastSyncedIso: "2026-12-01T17:41:58.000Z",
		activeUsers: 97,
	},
];

export const INITIAL_USER_WORKFLOWS: UserWorkflowCheck[] = [
	{
		id: "wf-kpi-monitor",
		name: "Live KPI & SLA Drift Monitor",
		surface: "Executive Overview Strip",
		description: "Reads live p95 latency and active user counts without view remount.",
		runsPassed: 14,
		lastVerifiedStage: "dual-write",
		lastRunMs: 142,
		intact: true,
	},
	{
		id: "wf-search-filter",
		name: "Interactive Widget Search & Domain Filter",
		surface: "Production Dashboard Grid",
		description: "Preserves active query text and domain selection during source cutover.",
		runsPassed: 19,
		lastVerifiedStage: "dual-write",
		lastRunMs: 18,
		intact: true,
	},
	{
		id: "wf-csv-export",
		name: "Scheduled CSV Snapshot Export",
		surface: "Finance & Ops Toolbar",
		description: "Emits exact legacy column ordering for downstream Excel macros.",
		runsPassed: 11,
		lastVerifiedStage: "dual-write",
		lastRunMs: 64,
		intact: true,
	},
	{
		id: "wf-sla-ack",
		name: "Quota Threshold Acknowledgement",
		surface: "Billing & Spaces Alert Drawer",
		description: "Commits alert sign-off through the active backend write adapter.",
		runsPassed: 8,
		lastVerifiedStage: "dual-write",
		lastRunMs: 95,
		intact: true,
	},
	{
		id: "wf-drilldown",
		name: "Widget Telemetry Drill-Down Inspector",
		surface: "Side Record Drawer",
		description: "Inspects underlying raw backend payload alongside canonical UI contract.",
		runsPassed: 23,
		lastVerifiedStage: "dual-write",
		lastRunMs: 31,
		intact: true,
	},
];

export const INITIAL_PARITY_LOG: ParityAuditEntry[] = [
	{
		id: "audit-1",
		timestamp: Date.parse("2026-12-01T16:30:00.000Z"),
		stage: "legacy-v1",
		checkedRecords: 6,
		mismatches: 0,
		note: "Baseline captured from deprecated REST Analytics v1 prior to refactor.",
	},
	{
		id: "audit-2",
		timestamp: Date.parse("2026-12-01T17:15:00.000Z"),
		stage: "dual-write",
		checkedRecords: 6,
		mismatches: 0,
		note: "Dual-Write Shadow bridge verified 100% field parity across all 6 widgets.",
	},
];

export const SCHEMA_CONTRACT_ROWS: SchemaFieldContractRow[] = [
	{
		legacyV1Path: "w_title",
		streamV2Path: "widget.displayName",
		uiProp: "widgetName",
		adapterTransform: "Trim canonical display label without altering table sort key",
	},
	{
		legacyV1Path: "w_domain_id",
		streamV2Path: "widget.domain",
		uiProp: "domain",
		adapterTransform: "Map numeric domain enum to canonical Inference/Billing/Spaces tag",
	},
	{
		legacyV1Path: "rpm_cnt",
		streamV2Path: "telemetry.throughputRpm",
		uiProp: "requestsPerMin",
		adapterTransform: "Coerce stringified counters to integer tabular metrics",
	},
	{
		legacyV1Path: "p95_ms_v1",
		streamV2Path: "telemetry.latency.p95Ms",
		uiProp: "activeLatencyMs",
		adapterTransform: "Resolve stage-specific latency metric for unified Recharts axis",
	},
	{
		legacyV1Path: "health_code",
		streamV2Path: "telemetry.healthState",
		uiProp: "health",
		adapterTransform: "Normalize 0/1/2 legacy codes into nominal/watching/degraded",
	},
	{
		legacyV1Path: "synced_epoch_ms",
		streamV2Path: "telemetry.syncedAtIso",
		uiProp: "lastSyncedIso",
		adapterTransform: "Convert epoch milliseconds into strict UTC ISO-8601 string",
	},
];

const HEALTH_TO_LEGACY_CODE: Record<DashboardHealthState, number> = {
	nominal: 0,
	watching: 1,
	degraded: 2,
};

const LEGACY_CODE_TO_HEALTH: Record<number, DashboardHealthState> = {
	0: "nominal",
	1: "watching",
	2: "degraded",
};

export function getActiveLatencyMs(
	record: DashboardWidgetRecord,
	stage: MigrationStage,
): number {
	if (stage === "legacy-v1") return record.legacyLatencyMs;
	if (stage === "dual-write") {
		return Math.round(record.streamLatencyMs * 1.48);
	}
	return record.streamLatencyMs;
}

export function formatRawPipelinePayload(
	record: DashboardWidgetRecord,
	stage: MigrationStage,
): Record<string, unknown> {
	if (stage === "legacy-v1") {
		return {
			schema_version: "analytics_rest_v1_deprecated",
			sunset_warning: "Deprecated endpoint — scheduled retirement in 14 days",
			w_id: record.id,
			w_title: record.widgetName,
			w_domain_id: record.domain.toUpperCase(),
			w_owner_grp: record.ownerTeam,
			rpm_cnt: String(record.requestsPerMin),
			p95_ms_v1: record.legacyLatencyMs,
			p95_ms_stream_ref: record.streamLatencyMs,
			err_pct: record.errorRatePct.toFixed(2),
			health_code: HEALTH_TO_LEGACY_CODE[record.health],
			synced_epoch_ms: Date.parse(record.lastSyncedIso),
			active_usr_cnt: record.activeUsers,
		};
	}

	const v2Payload = {
		schema_version: "unified_event_stream_v2",
		widget: {
			id: record.id,
			displayName: record.widgetName,
			domain: record.domain,
			ownerTeam: record.ownerTeam,
			activeUsers: record.activeUsers,
		},
		telemetry: {
			throughputRpm: record.requestsPerMin,
			latency: {
				legacyBaselineMs: record.legacyLatencyMs,
				p95Ms: record.streamLatencyMs,
			},
			errorRatePct: record.errorRatePct,
			healthState: record.health,
			syncedAtIso: record.lastSyncedIso,
		},
	};

	if (stage === "dual-write") {
		return {
			schema_version: "dual_write_shadow_bridge",
			parity_status: "verified_zero_diff",
			primary_stream_v2: v2Payload,
			shadow_legacy_v1: {
				w_id: record.id,
				w_title: record.widgetName,
				rpm_cnt: String(record.requestsPerMin),
				health_code: HEALTH_TO_LEGACY_CODE[record.health],
				synced_epoch_ms: Date.parse(record.lastSyncedIso),
			},
		};
	}

	return v2Payload;
}

export function normalizePipelineRecord(
	raw: Record<string, unknown>,
	stage: MigrationStage,
): DashboardWidgetRecord {
	if (stage === "legacy-v1") {
		const rawDomain = String(raw.w_domain_id ?? "INFERENCE").toLowerCase();
		const domainMap: Record<string, DashboardWidgetRecord["domain"]> = {
			inference: "Inference",
			evaluation: "Evaluation",
			billing: "Billing",
			spaces: "Spaces",
			governance: "Governance",
		};
		const code = Number(raw.health_code ?? 0);
		return {
			id: String(raw.w_id ?? ""),
			widgetName: String(raw.w_title ?? ""),
			domain: domainMap[rawDomain] ?? "Inference",
			ownerTeam: String(raw.w_owner_grp ?? ""),
			requestsPerMin: Number(raw.rpm_cnt ?? 0),
			legacyLatencyMs: Number(raw.p95_ms_v1 ?? 0),
			streamLatencyMs: Number(raw.p95_ms_stream_ref ?? raw.p95_ms_v1 ?? 0),
			errorRatePct: Number(raw.err_pct ?? 0),
			health: LEGACY_CODE_TO_HEALTH[code] ?? "nominal",
			lastSyncedIso: new Date(
				Number(raw.synced_epoch_ms ?? Date.now()),
			).toISOString(),
			activeUsers: Number(raw.active_usr_cnt ?? 0),
		};
	}

	const envelope =
		stage === "dual-write" &&
		raw.primary_stream_v2 &&
		typeof raw.primary_stream_v2 === "object"
			? (raw.primary_stream_v2 as Record<string, unknown>)
			: raw;

	const widget = (envelope.widget ?? {}) as Record<string, unknown>;
	const telemetry = (envelope.telemetry ?? {}) as Record<string, unknown>;
	const latency = (telemetry.latency ?? {}) as Record<string, unknown>;

	return {
		id: String(widget.id ?? ""),
		widgetName: String(widget.displayName ?? ""),
		domain: (String(widget.domain ?? "Inference") as DashboardWidgetRecord["domain"]),
		ownerTeam: String(widget.ownerTeam ?? ""),
		requestsPerMin: Number(telemetry.throughputRpm ?? 0),
		legacyLatencyMs: Number(latency.legacyBaselineMs ?? 0),
		streamLatencyMs: Number(latency.p95Ms ?? 0),
		errorRatePct: Number(telemetry.errorRatePct ?? 0),
		health: String(telemetry.healthState ?? "nominal") as DashboardHealthState,
		lastSyncedIso: String(telemetry.syncedAtIso ?? new Date().toISOString()),
		activeUsers: Number(widget.activeUsers ?? 0),
	};
}

export function runParityVerification(
	records: DashboardWidgetRecord[],
	stage: MigrationStage,
): { checkedRecords: number; mismatches: number; parityPct: number } {
	let mismatches = 0;

	for (const rec of records) {
		const rawLegacy = formatRawPipelinePayload(rec, "legacy-v1");
		const rawTarget = formatRawPipelinePayload(rec, stage);
		const normalizedLegacy = normalizePipelineRecord(rawLegacy, "legacy-v1");
		const normalizedTarget = normalizePipelineRecord(rawTarget, stage);

		const same =
			normalizedLegacy.id === normalizedTarget.id &&
			normalizedLegacy.widgetName === normalizedTarget.widgetName &&
			normalizedLegacy.domain === normalizedTarget.domain &&
			normalizedLegacy.requestsPerMin === normalizedTarget.requestsPerMin &&
			normalizedLegacy.health === normalizedTarget.health &&
			normalizedLegacy.lastSyncedIso === normalizedTarget.lastSyncedIso &&
			normalizedLegacy.activeUsers === normalizedTarget.activeUsers;

		if (!same) {
			mismatches += 1;
		}
	}

	const checkedRecords = records.length;
	const parityPct =
		checkedRecords === 0
			? 100
			: Math.round(((checkedRecords - mismatches) / checkedRecords) * 100);

	return { checkedRecords, mismatches, parityPct };
}

export function computeMigrationParitySummary(
	records: DashboardWidgetRecord[],
	workItems: MigrationWorkItem[],
	workflows: UserWorkflowCheck[],
	stage: MigrationStage,
): MigrationSummaryMetrics {
	const parity = runParityVerification(records, stage);
	const intactWorkflows = workflows.filter((w) => w.intact).length;
	const verifiedTasks = workItems.filter((item) => item.status === "verified").length;
	const remainingMinutes = workItems
		.filter((item) => item.status !== "verified")
		.reduce((sum, item) => sum + item.estimatedMinutes, 0);

	const avgLegacy =
		records.length === 0
			? 0
			: Math.round(
					records.reduce((sum, r) => sum + r.legacyLatencyMs, 0) / records.length,
				);
	const activeP95LatencyMs =
		records.length === 0
			? 0
			: Math.round(
					records.reduce((sum, r) => sum + getActiveLatencyMs(r, stage), 0) /
						records.length,
				);
	const latencyReductionPct =
		avgLegacy === 0
			? 0
			: Math.max(0, Math.round(((avgLegacy - activeP95LatencyMs) / avgLegacy) * 100));

	return {
		parityPct: parity.parityPct,
		intactWorkflows,
		totalWorkflows: workflows.length,
		verifiedTasks,
		totalTasks: workItems.length,
		remainingMinutes,
		activeP95LatencyMs,
		latencyReductionPct,
	};
}

export function filterDashboardRecords(
	records: DashboardWidgetRecord[],
	query: string,
	domainFilter: "all" | DashboardWidgetRecord["domain"],
): DashboardWidgetRecord[] {
	const normalized = query.trim().toLowerCase();
	return records.filter((rec) => {
		if (domainFilter !== "all" && rec.domain !== domainFilter) {
			return false;
		}
		if (!normalized) return true;
		return (
			rec.widgetName.toLowerCase().includes(normalized) ||
			rec.domain.toLowerCase().includes(normalized) ||
			rec.ownerTeam.toLowerCase().includes(normalized) ||
			rec.health.toLowerCase().includes(normalized)
		);
	});
}

export function buildCompatCsvExport(
	records: DashboardWidgetRecord[],
	stage: MigrationStage,
): string {
	const header = "widget_id,widget_name,domain,owner_team,rpm,active_p95_ms,error_pct,health,source_stage";
	const rows = records.map((rec) => {
		const activeMs = getActiveLatencyMs(rec, stage);
		return [
			rec.id,
			`"${rec.widgetName.replace(/"/g, '""')}"`,
			rec.domain,
			`"${rec.ownerTeam.replace(/"/g, '""')}"`,
			rec.requestsPerMin,
			activeMs,
			rec.errorRatePct.toFixed(2),
			rec.health,
			stage,
		].join(",");
	});
	return [header, ...rows].join("\n");
}
