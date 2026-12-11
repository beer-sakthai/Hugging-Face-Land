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
		code: "Step 1",
		title: "Connect both the old and new data feeds safely behind the scenes",
		layer: "paired",
		status: "verified",
		estimatedMinutes: 35,
		backendFiles: [
			"src/server/adapters/analyticsV1Adapter.ts",
			"src/server/adapters/eventStreamV2Adapter.ts",
		],
		frontendFiles: ["src/hooks/useDashboardWidgets.ts"],
		summary:
			"Compare the old feed (v1) and new fast stream (v2) side by side in the background before changing what appears on screen.",
		beforeSnippet: `// Old v1 feed\nconst res = await fetch('/v1/metrics/snapshot');\nreturn res.rows.map(r => ({ name: r.w_title, ms: r.p95_ms }));`,
		afterSnippet: `// Safe bridge (same format for all screens)\nconst envelope = await pipeline.readNormalized(stage);\nreturn envelope.records;`,
		protectedWorkflow: "Live Health & Speed Monitor",
	},
	{
		id: "mig-2",
		code: "Step 2",
		title: "Clean up status labels and timestamps automatically on the server",
		layer: "backend",
		status: "verified",
		estimatedMinutes: 25,
		backendFiles: [
			"src/server/mappers/widgetContractMapper.ts",
			"src/server/validators/streamV2Schema.ts",
		],
		frontendFiles: ["src/types/dashboardContract.ts"],
		summary:
			"Turn old number codes (0, 1, 2) and raw timestamps into clear status names and readable dates before sending them to the app.",
		beforeSnippet: `status: raw.health_code === 0 ? 'OK' : 'WARN',\nupdated: new Date(raw.synced_epoch_ms)`,
		afterSnippet: `health: normalizeHealthEnum(source.telemetry.health),\nlastSyncedIso: source.telemetry.syncedAtIso`,
		protectedWorkflow: "Slowdown Alerts & Filters",
	},
	{
		id: "mig-3",
		code: "Step 3",
		title: "Connect the dashboard cards and speed chart to the new shared format",
		layer: "frontend",
		status: "verified",
		estimatedMinutes: 40,
		backendFiles: ["src/server/routes/dashboardMigration.ts"],
		frontendFiles: [
			"src/components/hf/DashboardMigrationView.tsx",
			"src/components/hf/WidgetLatencyChart.tsx",
		],
		summary:
			"Update the table and speed chart so switching data feeds never resets your search box or selected filters.",
		beforeSnippet: `<Bar dataKey="p95_ms_legacy" />\n<td>{row.w_owner_grp}</td>`,
		afterSnippet: `<Bar dataKey="activeLatencyMs" />\n<td>{row.ownerTeam}</td>`,
		protectedWorkflow: "Card Search & Area Filter",
	},
	{
		id: "mig-4",
		code: "Step 4",
		title: "Keep CSV downloads and alert buttons working the exact same way",
		layer: "paired",
		status: "in-progress",
		estimatedMinutes: 30,
		backendFiles: ["src/server/services/workflowCompatService.ts"],
		frontendFiles: ["src/components/hf/WorkflowGuardPanel.tsx"],
		summary:
			"Keep every button, keyboard shortcut, and downloaded spreadsheet column in the same order people already expect.",
		beforeSnippet: `exportCsv(legacyRows, ['w_title', 'rpm_cnt', 'p95_ms']);`,
		afterSnippet: `exportCsv(canonicalRecords, LEGACY_COMPAT_COLUMN_ORDER);`,
		protectedWorkflow: "Spreadsheet (CSV) Download",
	},
	{
		id: "mig-5",
		code: "Step 5",
		title: "Turn on live streaming updates instead of slow full-page reloads",
		layer: "backend",
		status: "in-progress",
		estimatedMinutes: 35,
		backendFiles: ["src/server/streams/cursorFanoutWorker.ts"],
		frontendFiles: ["src/lib/dashboardMigrationEngine.ts"],
		summary:
			"Send small live updates as things change instead of re-downloading the entire dashboard every few seconds.",
		beforeSnippet: `setInterval(() => pollRestV1('/v1/metrics?offset=0'), 5000);`,
		afterSnippet: `streamV2.subscribe({ cursor, partitionKey: orgId });`,
		protectedWorkflow: "Usage Limit Alerts",
	},
	{
		id: "mig-6",
		code: "Step 6",
		title: "Switch everyone to the new fast stream (v2) and retire the old feed",
		layer: "paired",
		status: "backlog",
		estimatedMinutes: 20,
		backendFiles: ["src/server/adapters/registry.ts"],
		frontendFiles: ["src/hooks/useDashboardWidgets.ts"],
		summary:
			"Once every card matches 100%, make the fast v2 stream the default and safely remove the old v1 feed code.",
		beforeSnippet: `const DEFAULT_SOURCE = 'legacy-v1'; // Retires in 14 days`,
		afterSnippet: `const DEFAULT_SOURCE = 'stream-v2'; // Old feed retired`,
		protectedWorkflow: "Smooth Zero-Downtime Switch",
	},
];

export const INITIAL_DASHBOARD_RECORDS: DashboardWidgetRecord[] = [
	{
		id: "wdg-inference-slo",
		widgetName: "Model Response Speed",
		domain: "Inference",
		ownerTeam: "Serving Team",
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
		widgetName: "Model Scoreboard",
		domain: "Evaluation",
		ownerTeam: "Research Team",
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
		widgetName: "GPU Quota & Usage Tracker",
		domain: "Billing",
		ownerTeam: "FinOps Team",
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
		widgetName: "App Startup Speed",
		domain: "Spaces",
		ownerTeam: "App Hosting Team",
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
		widgetName: "Model License & Safety Check",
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
		widgetName: "Dataset Loading Health",
		domain: "Inference",
		ownerTeam: "Data Team",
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
		name: "Live Health & Speed Monitor",
		surface: "Top Overview Cards",
		description: "Shows live response speeds and active users without reloading the page.",
		runsPassed: 14,
		lastVerifiedStage: "dual-write",
		lastRunMs: 142,
		intact: true,
	},
	{
		id: "wf-search-filter",
		name: "Card Search & Area Filter",
		surface: "Dashboard Cards Table",
		description: "Keeps your search text and selected area in place when switching feeds.",
		runsPassed: 19,
		lastVerifiedStage: "dual-write",
		lastRunMs: 18,
		intact: true,
	},
	{
		id: "wf-csv-export",
		name: "Spreadsheet (CSV) Download",
		surface: "Table Download Button",
		description: "Keeps the exact same column order so saved spreadsheets still work.",
		runsPassed: 11,
		lastVerifiedStage: "dual-write",
		lastRunMs: 64,
		intact: true,
	},
	{
		id: "wf-sla-ack",
		name: "Usage Limit Alerts",
		surface: "Billing & App Alerts",
		description: "Saves alert confirmations cleanly on both the old and new feeds.",
		runsPassed: 8,
		lastVerifiedStage: "dual-write",
		lastRunMs: 95,
		intact: true,
	},
	{
		id: "wf-drilldown",
		name: "Live Card Data Preview",
		surface: "Data Preview Panel",
		description: "Lets you compare the raw feed next to the clean app format anytime.",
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
		note: "Saved starting snapshot from the old v1 feed before beginning the upgrade.",
	},
	{
		id: "audit-2",
		timestamp: Date.parse("2026-12-01T17:15:00.000Z"),
		stage: "dual-write",
		checkedRecords: 6,
		mismatches: 0,
		note: "Checked all 6 dashboard cards in Safe Test Mode — 100% match with zero differences.",
	},
];

export const SCHEMA_CONTRACT_ROWS: SchemaFieldContractRow[] = [
	{
		legacyV1Path: "w_title",
		streamV2Path: "widget.displayName",
		uiProp: "widgetName",
		adapterTransform: "Shows the clean card name without changing table sorting",
	},
	{
		legacyV1Path: "w_domain_id",
		streamV2Path: "widget.domain",
		uiProp: "domain",
		adapterTransform: "Converts old area codes into clear names like Billing or Spaces",
	},
	{
		legacyV1Path: "rpm_cnt",
		streamV2Path: "telemetry.throughputRpm",
		uiProp: "requestsPerMin",
		adapterTransform: "Turns text traffic counts into clean numbers for charts",
	},
	{
		legacyV1Path: "p95_ms_v1",
		streamV2Path: "telemetry.latency.p95Ms",
		uiProp: "activeLatencyMs",
		adapterTransform: "Picks the right speed value for whichever feed is active",
	},
	{
		legacyV1Path: "health_code",
		streamV2Path: "telemetry.healthState",
		uiProp: "health",
		adapterTransform: "Turns 0 / 1 / 2 codes into Healthy, Watch, or Slow",
	},
	{
		legacyV1Path: "synced_epoch_ms",
		streamV2Path: "telemetry.syncedAtIso",
		uiProp: "lastSyncedIso",
		adapterTransform: "Converts raw millisecond numbers into a readable date and time",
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
