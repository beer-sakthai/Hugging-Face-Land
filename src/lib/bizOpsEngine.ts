export type CapitalScenarioId =
	| "baseline"
	| "accelerated-ai"
	| "power-cap"
	| "regional-rebalance";

export type ProgramCategory =
	| "Compute Clusters"
	| "Network Fabric"
	| "Power & Cooling"
	| "Edge POPs"
	| "Storage Arrays";

export interface InfraProgramRecord {
	id: string;
	name: string;
	category: ProgramCategory;
	region: "US-West" | "US-East" | "EU-Central" | "APAC-East";
	quarterlySpendM: [number, number, number, number, number, number];
	powerMw: number;
}

export interface IndexedCapitalModel {
	programs: InfraProgramRecord[];
	quarters: readonly string[];
	byCategory: Record<ProgramCategory, number[]>;
	totalByQuarterBaseline: [number, number, number, number, number, number];
}

export interface CapitalScenarioSummary {
	scenarioId: CapitalScenarioId;
	label: string;
	programCount: number;
	totalCapexM: number;
	deltaVsBaselineM: number;
	peakQuarterLabel: string;
	peakQuarterM: number;
	totalPowerMw: number;
	quarterlySeriesM: number[];
	budgetEnvelopeM: number[];
	categoryBreakdown: Array<{
		category: ProgramCategory;
		count: number;
		spendM: number;
		sharePct: number;
	}>;
}

export interface DocLintError {
	id: string;
	ruleCode: string;
	sectionId: string;
	filePath: string;
	line: number;
	message: string;
	resolved: boolean;
}

export interface DocSectionRevision {
	id: string;
	title: string;
	filePath: string;
	outdatedExcerpt: string;
	revisedExcerpt: string;
}

export type DocsPrStatus =
	| "draft"
	| "ready-for-review"
	| "approved";

export interface McpConnector {
	id: "issue-tracker" | "eng-docs" | "reporting-tables";
	name: string;
	sourceType: string;
	recordsIndexed: number;
	lastSyncedLabel: string;
}

export interface McpSkillTemplate {
	id: "exec-weekly" | "launch-readiness" | "capacity-risk" | "quarter-variance";
	name: string;
	description: string;
	manualMinutesSaved: number;
}

export interface McpAggregatedBrief {
	id: string;
	skillId: McpSkillTemplate["id"];
	skillName: string;
	topicQuery: string;
	connectorsUsed: string[];
	generatedAt: number;
	retrievalSeconds: number;
	manualMinutesSaved: number;
	headline: string;
	highlights: string[];
	citations: Array<{ source: string; ref: string; detail: string }>;
}

export interface SchedulingTransactionRecord {
	txId: string;
	slotWindow: string;
	region: string;
	workerId: string;
	segments: number;
	hoursPerSlot: number;
	hasConcurrencyCollision: boolean;
	sqlFanOutInflationHrs: number;
}

export interface DiscrepancyFixState {
	concurrencyLockApplied: boolean;
	sqlCteFixApplied: boolean;
	deployedToProd: boolean;
	deployedAt: number | null;
}

export interface DiscrepancyAuditResult {
	auditedRecords: number;
	doubleBookedSlots: number;
	phantomHoursOvercount: number;
	status: "discrepancy-active" | "partial-fix" | "verified-clean";
	summaryText: string;
}

export type PaginationSyncMode = "offset-bug" | "cursor-fixed";

export interface RegionalTerritoryPlan {
	id: string;
	region: string;
	lead: string;
	scheduledAccounts: number;
	weeklyCapacityHours: number;
	allocatedHours: number;
	utilizationPct: number;
}

export interface TerritorySyncRunRecord {
	id: string;
	executedAt: number;
	paginationMode: PaginationSyncMode;
	recordsExpected: number;
	recordsSynced: number;
	skippedRows: number;
	duplicateRows: number;
	durationSec: number;
}

export interface BizOpsStatePayload {
	docLintErrors: DocLintError[];
	docsPrStatus: DocsPrStatus;
	mcpBriefs: McpAggregatedBrief[];
	discrepancyState: DiscrepancyFixState;
	paginationMode: PaginationSyncMode;
	territoryRuns: TerritorySyncRunRecord[];
}

export const CAPITAL_QUARTERS = [
	"Q1 2026",
	"Q2 2026",
	"Q3 2026",
	"Q4 2026",
	"Q1 2027",
	"Q2 2027",
] as const;

export const PROGRAM_CATEGORIES: readonly ProgramCategory[] = [
	"Compute Clusters",
	"Network Fabric",
	"Power & Cooling",
	"Edge POPs",
	"Storage Arrays",
] as const;

export const CAPITAL_SCENARIOS: Array<{
	id: CapitalScenarioId;
	label: string;
	description: string;
	multipliers: Record<ProgramCategory, number>;
	quarterTilt: [number, number, number, number, number, number];
	budgetEnvelopeM: [number, number, number, number, number, number];
}> = [
	{
		id: "baseline",
		label: "Baseline Plan",
		description: "Approved FY26–FY27 multi-region capital allocation across 320 programs.",
		multipliers: {
			"Compute Clusters": 1.0,
			"Network Fabric": 1.0,
			"Power & Cooling": 1.0,
			"Edge POPs": 1.0,
			"Storage Arrays": 1.0,
		},
		quarterTilt: [1, 1, 1, 1, 1, 1],
		budgetEnvelopeM: [185, 195, 205, 215, 220, 225],
	},
	{
		id: "accelerated-ai",
		label: "Accelerated AI Buildout",
		description: "Pulls forward GPU cluster & liquid-cooling spend by +24% in Q3–Q4 2026.",
		multipliers: {
			"Compute Clusters": 1.32,
			"Network Fabric": 1.18,
			"Power & Cooling": 1.26,
			"Edge POPs": 0.94,
			"Storage Arrays": 1.15,
		},
		quarterTilt: [1.02, 1.08, 1.16, 1.18, 1.05, 0.98],
		budgetEnvelopeM: [195, 215, 240, 255, 245, 235],
	},
	{
		id: "power-cap",
		label: "Power-Constrained Cap",
		description: "Holds substation megawatt envelope flat and shifts budget to optical interconnect.",
		multipliers: {
			"Compute Clusters": 0.84,
			"Network Fabric": 1.14,
			"Power & Cooling": 0.88,
			"Edge POPs": 0.92,
			"Storage Arrays": 0.95,
		},
		quarterTilt: [0.96, 0.94, 0.91, 0.92, 0.95, 0.97],
		budgetEnvelopeM: [175, 175, 180, 185, 190, 195],
	},
	{
		id: "regional-rebalance",
		label: "Regional Efficiency Rebalance",
		description: "Reallocates edge POP refresh and storage expansion toward lower-tariff EMEA & APAC zones.",
		multipliers: {
			"Compute Clusters": 0.96,
			"Network Fabric": 1.05,
			"Power & Cooling": 0.92,
			"Edge POPs": 1.22,
			"Storage Arrays": 1.08,
		},
		quarterTilt: [0.98, 1.0, 1.03, 1.04, 1.02, 1.01],
		budgetEnvelopeM: [185, 192, 202, 210, 214, 218],
	},
];

function buildInfraPrograms(): InfraProgramRecord[] {
	const regions: InfraProgramRecord["region"][] = [
		"US-West",
		"US-East",
		"EU-Central",
		"APAC-East",
	];
	const baseByCategory: Record<ProgramCategory, number> = {
		"Compute Clusters": 0.92,
		"Network Fabric": 0.56,
		"Power & Cooling": 0.64,
		"Edge POPs": 0.38,
		"Storage Arrays": 0.48,
	};
	const powerByCategory: Record<ProgramCategory, number> = {
		"Compute Clusters": 4.2,
		"Network Fabric": 1.1,
		"Power & Cooling": 3.4,
		"Edge POPs": 0.8,
		"Storage Arrays": 1.6,
	};

	const list: InfraProgramRecord[] = [];
	for (let i = 0; i < 320; i++) {
		const category = PROGRAM_CATEGORIES[i % PROGRAM_CATEGORIES.length];
		const region = regions[Math.floor(i / 5) % regions.length];
		const base = baseByCategory[category] * (0.78 + ((i * 17) % 45) / 100);
		const q0 = Number((base * 0.88).toFixed(2));
		const q1 = Number((base * 0.94).toFixed(2));
		const q2 = Number((base * 1.02).toFixed(2));
		const q3 = Number((base * 1.08).toFixed(2));
		const q4 = Number((base * 1.12).toFixed(2));
		const q5 = Number((base * 1.15).toFixed(2));

		list.push({
			id: `CAP-${1001 + i}`,
			name: `${region} ${category} Wave ${Math.floor(i / 20) + 1}.${(i % 4) + 1}`,
			category,
			region,
			quarterlySpendM: [q0, q1, q2, q3, q4, q5],
			powerMw: Number(
				(powerByCategory[category] * (0.85 + ((i * 13) % 30) / 100)).toFixed(2),
			),
		});
	}
	return list;
}

export const INFRA_PROGRAMS: InfraProgramRecord[] = buildInfraPrograms();

export function buildIndexedCapitalModel(
	programs: InfraProgramRecord[],
): IndexedCapitalModel {
	const byCategory: Record<ProgramCategory, number[]> = {
		"Compute Clusters": [0, 0, 0, 0, 0, 0],
		"Network Fabric": [0, 0, 0, 0, 0, 0],
		"Power & Cooling": [0, 0, 0, 0, 0, 0],
		"Edge POPs": [0, 0, 0, 0, 0, 0],
		"Storage Arrays": [0, 0, 0, 0, 0, 0],
	};
	const totalByQuarterBaseline: [
		number,
		number,
		number,
		number,
		number,
		number,
	] = [0, 0, 0, 0, 0, 0];

	for (const p of programs) {
		const bucket = byCategory[p.category];
		for (let q = 0; q < 6; q++) {
			bucket[q] += p.quarterlySpendM[q];
			totalByQuarterBaseline[q] += p.quarterlySpendM[q];
		}
	}

	return {
		programs,
		quarters: CAPITAL_QUARTERS,
		byCategory,
		totalByQuarterBaseline,
	};
}

export const INDEXED_CAPITAL_MODEL: IndexedCapitalModel =
	buildIndexedCapitalModel(INFRA_PROGRAMS);

export function evaluateCapitalScenario(
	indexed: IndexedCapitalModel,
	scenarioId: CapitalScenarioId,
	categoryFilter: "all" | ProgramCategory = "all",
): CapitalScenarioSummary {
	const scenario =
		CAPITAL_SCENARIOS.find((s) => s.id === scenarioId) ?? CAPITAL_SCENARIOS[0];
	const categories =
		categoryFilter === "all" ? PROGRAM_CATEGORIES : [categoryFilter];

	const quarterlySeriesM = [0, 0, 0, 0, 0, 0];
	let baselineTotalM = 0;

	const categorySpends: Record<ProgramCategory, number> = {
		"Compute Clusters": 0,
		"Network Fabric": 0,
		"Power & Cooling": 0,
		"Edge POPs": 0,
		"Storage Arrays": 0,
	};

	for (const cat of categories) {
		const baseSeries = indexed.byCategory[cat];
		const mult = scenario.multipliers[cat];
		for (let q = 0; q < 6; q++) {
			baselineTotalM += baseSeries[q];
			const adjusted = baseSeries[q] * mult * scenario.quarterTilt[q];
			quarterlySeriesM[q] += adjusted;
			categorySpends[cat] += adjusted;
		}
	}

	const roundedSeries = quarterlySeriesM.map((v) => Number(v.toFixed(1)));
	const totalCapexM = Number(
		roundedSeries.reduce((acc, v) => acc + v, 0).toFixed(1),
	);
	const deltaVsBaselineM = Number((totalCapexM - baselineTotalM).toFixed(1));

	let peakIdx = 0;
	for (let i = 1; i < roundedSeries.length; i++) {
		if (roundedSeries[i] > roundedSeries[peakIdx]) peakIdx = i;
	}

	const filteredPrograms =
		categoryFilter === "all"
			? indexed.programs
			: indexed.programs.filter((p) => p.category === categoryFilter);

	const totalPowerMw = Number(
		filteredPrograms
			.reduce((acc, p) => acc + p.powerMw * scenario.multipliers[p.category], 0)
			.toFixed(1),
	);

	const categoryBreakdown = categories.map((cat) => {
		const spendM = Number(categorySpends[cat].toFixed(1));
		const count = indexed.programs.filter((p) => p.category === cat).length;
		const sharePct =
			totalCapexM > 0 ? Math.round((spendM / totalCapexM) * 100) : 0;
		return { category: cat, count, spendM, sharePct };
	});

	return {
		scenarioId: scenario.id,
		label: scenario.label,
		programCount: filteredPrograms.length,
		totalCapexM,
		deltaVsBaselineM,
		peakQuarterLabel: indexed.quarters[peakIdx],
		peakQuarterM: roundedSeries[peakIdx],
		totalPowerMw,
		quarterlySeriesM: roundedSeries,
		budgetEnvelopeM: [...scenario.budgetEnvelopeM],
		categoryBreakdown,
	};
}

export const DOC_SECTION_REVISIONS: DocSectionRevision[] = [
	{
		id: "sec-auth",
		title: "Authentication & Scoped API Keys",
		filePath: "docs/public/auth/token-scopes.mdx",
		outdatedExcerpt:
			"Pass `X-Legacy-Key` in query parameters for read-only webhook verification.",
		revisedExcerpt:
			"Send scoped Bearer tokens in the `Authorization` header; query-string credentials are rejected with HTTP 401.",
	},
	{
		id: "sec-pagination",
		title: "Keyset Cursor Pagination Contract",
		filePath: "docs/public/api/pagination.mdx",
		outdatedExcerpt:
			"Use `offset` and `limit` parameters to iterate across live scheduling exports.",
		revisedExcerpt:
			"Use opaque `cursor` tokens (`after_cursor`) for deterministic iteration across mutable scheduling tables.",
	},
	{
		id: "sec-webhooks",
		title: "Webhook Retry & Idempotency Windows",
		filePath: "docs/public/webhooks/retries.mdx",
		outdatedExcerpt:
			"Failed webhooks retry 3 times at fixed 5-minute intervals without signature rotation.",
		revisedExcerpt:
			"Failed deliveries retry with exponential backoff up to 24 hours and include `X-Signature-256` with dual-key overlap.",
	},
];

export const INITIAL_DOC_LINT_ERRORS: DocLintError[] = [
	{
		id: "lint-01",
		ruleCode: "LINK-404",
		sectionId: "sec-auth",
		filePath: "docs/public/auth/token-scopes.mdx",
		line: 18,
		message: "Broken relative link `/guides/v1-keys` (moved to `/auth/scoped-tokens`).",
		resolved: false,
	},
	{
		id: "lint-02",
		ruleCode: "MD013",
		sectionId: "sec-auth",
		filePath: "docs/public/auth/token-scopes.mdx",
		line: 34,
		message: "Line length exceeds 100-char public docs style limit (142 chars).",
		resolved: false,
	},
	{
		id: "lint-03",
		ruleCode: "CODE-TS-02",
		sectionId: "sec-auth",
		filePath: "docs/public/auth/token-scopes.mdx",
		line: 52,
		message: "Deprecated `createLegacyClient()` call in fenced TypeScript example.",
		resolved: false,
	},
	{
		id: "lint-04",
		ruleCode: "OAS-004",
		sectionId: "sec-auth",
		filePath: "docs/public/openapi/v2.yaml",
		line: 114,
		message: "Missing `401 Unauthorized` response schema on `/v2/tokens/introspect`.",
		resolved: false,
	},
	{
		id: "lint-05",
		ruleCode: "MD036",
		sectionId: "sec-pagination",
		filePath: "docs/public/api/pagination.mdx",
		line: 12,
		message: "Emphasis used instead of proper `###` heading for cursor guarantees.",
		resolved: false,
	},
	{
		id: "lint-06",
		ruleCode: "LINK-404",
		sectionId: "sec-pagination",
		filePath: "docs/public/api/pagination.mdx",
		line: 41,
		message: "Dead anchor `#offset-limits` removed in v2 API reference.",
		resolved: false,
	},
	{
		id: "lint-07",
		ruleCode: "OAS-011",
		sectionId: "sec-pagination",
		filePath: "docs/public/openapi/v2.yaml",
		line: 267,
		message: "Parameter `after_cursor` missing example string in OpenAPI spec.",
		resolved: false,
	},
	{
		id: "lint-08",
		ruleCode: "MD040",
		sectionId: "sec-pagination",
		filePath: "docs/public/api/pagination.mdx",
		line: 68,
		message: "Fenced JSON response block missing explicit `json` language tag.",
		resolved: false,
	},
	{
		id: "lint-09",
		ruleCode: "MD025",
		sectionId: "sec-webhooks",
		filePath: "docs/public/webhooks/retries.mdx",
		line: 9,
		message: "Duplicate top-level H1 heading conflicts with frontmatter title.",
		resolved: false,
	},
	{
		id: "lint-10",
		ruleCode: "CODE-HTTP-01",
		sectionId: "sec-webhooks",
		filePath: "docs/public/webhooks/retries.mdx",
		line: 47,
		message: "Example header `X-Sig` does not match canonical `X-Signature-256`.",
		resolved: false,
	},
	{
		id: "lint-11",
		ruleCode: "ALT-IMG-01",
		sectionId: "sec-webhooks",
		filePath: "docs/public/webhooks/retries.mdx",
		line: 73,
		message: "Sequence diagram missing descriptive accessibility alt text.",
		resolved: false,
	},
	{
		id: "lint-12",
		ruleCode: "FRONTMATTER-03",
		sectionId: "sec-webhooks",
		filePath: "docs/public/webhooks/retries.mdx",
		line: 4,
		message: "Stale `last_reviewed: 2024-11-02` exceeds 180-day docs freshness policy.",
		resolved: false,
	},
];

export function canFinalizeDocsPr(errors: DocLintError[]): boolean {
	return errors.every((e) => e.resolved);
}

export const MCP_CONNECTORS: McpConnector[] = [
	{
		id: "issue-tracker",
		name: "Issue Tracker MCP",
		sourceType: "Jira / Linear sprint & incident queues",
		recordsIndexed: 418,
		lastSyncedLabel: "2m ago",
	},
	{
		id: "eng-docs",
		name: "Knowledge & Runbook MCP",
		sourceType: "Confluence / RFC specs & public docs",
		recordsIndexed: 192,
		lastSyncedLabel: "4m ago",
	},
	{
		id: "reporting-tables",
		name: "Reporting Tables MCP",
		sourceType: "Warehouse CapEx, territory & SLA rollups",
		recordsIndexed: 64,
		lastSyncedLabel: "1m ago",
	},
];

export const MCP_SKILL_TEMPLATES: McpSkillTemplate[] = [
	{
		id: "exec-weekly",
		name: "Executive Weekly Brief",
		description: "Rolls up blockers, doc PR readiness, and quarterly CapEx drift.",
		manualMinutesSaved: 42,
	},
	{
		id: "launch-readiness",
		name: "Launch Readiness Audit",
		description: "Cross-checks open P1 bugs against public developer doc status and SLA tables.",
		manualMinutesSaved: 36,
	},
	{
		id: "capacity-risk",
		name: "Renewal & Capacity Risk",
		description: "Correlates territory utilization tables with regional scheduling incidents.",
		manualMinutesSaved: 48,
	},
	{
		id: "quarter-variance",
		name: "Quarter-End Variance",
		description: "Reconciles infrastructure program spend tables with engineering scope tickets.",
		manualMinutesSaved: 55,
	},
];

export function synthesizeMcpSummary(
	skillId: McpSkillTemplate["id"],
	activeConnectorIds: Array<McpConnector["id"]>,
	topicQuery: string,
): McpAggregatedBrief {
	const skill =
		MCP_SKILL_TEMPLATES.find((s) => s.id === skillId) ?? MCP_SKILL_TEMPLATES[0];
	const connectors =
		activeConnectorIds.length > 0
			? activeConnectorIds
			: (["issue-tracker", "eng-docs", "reporting-tables"] as Array<
					McpConnector["id"]
				>);
	const topic = topicQuery.trim() || "Q4 Infrastructure & Scheduling Ops";

	const citations: Array<{ source: string; ref: string; detail: string }> = [];
	const highlights: string[] = [];

	if (connectors.includes("issue-tracker")) {
		citations.push({
			source: "Issue Tracker MCP",
			ref: "OPS-842 · DOC-319",
			detail:
				"Scheduling double-allocation incident isolated; public docs backlog PR staged for engineering review.",
		});
		highlights.push(
			`Issue Tracker: 2 high-priority tickets mapped to "${topic}" with owner assignments verified.`,
		);
	}
	if (connectors.includes("eng-docs")) {
		citations.push({
			source: "Knowledge & Runbook MCP",
			ref: "RFC-108 · pagination.mdx",
			detail:
				"Keyset cursor pagination runbook aligned with updated public API documentation.",
		});
		highlights.push(
			"Documentation: Cursor pagination & Bearer auth guidance synced across internal RFCs and public MDX.",
		);
	}
	if (connectors.includes("reporting-tables")) {
		citations.push({
			source: "Reporting Tables MCP",
			ref: "dw.capex_quarterly_v2 · dw.territory_weekly",
			detail:
				"320 infrastructure programs indexed; regional capacity sync variance isolated to offset pagination.",
		});
		highlights.push(
			"Reporting Tables: Indexed CapEx rollups reconcile within 0.0% variance across all 6 forecast quarters.",
		);
	}

	return {
		id: `mcp-${Date.now().toString(36)}`,
		skillId: skill.id,
		skillName: skill.name,
		topicQuery: topic,
		connectorsUsed: connectors.map(
			(id) => MCP_CONNECTORS.find((c) => c.id === id)?.name ?? id,
		),
		generatedAt: Date.now(),
		retrievalSeconds: Number((3.4 + connectors.length * 1.4).toFixed(1)),
		manualMinutesSaved: Math.round(
			(skill.manualMinutesSaved * connectors.length) / 3,
		),
		headline: `${skill.name}: ${topic}`,
		highlights,
		citations,
	};
}

export const INITIAL_MCP_BRIEFS: McpAggregatedBrief[] = [
	synthesizeMcpSummary(
		"exec-weekly",
		["issue-tracker", "eng-docs", "reporting-tables"],
		"Q4 Infrastructure & Scheduling Ops",
	),
];

export const SCHEDULING_TRANSACTIONS: SchedulingTransactionRecord[] = [
	{
		txId: "TX-90412",
		slotWindow: "2026-11-28 09:00 UTC",
		region: "US-East",
		workerId: "sched-worker-04 / 07",
		segments: 3,
		hoursPerSlot: 2.5,
		hasConcurrencyCollision: true,
		sqlFanOutInflationHrs: 5.0,
	},
	{
		txId: "TX-90418",
		slotWindow: "2026-11-28 11:30 UTC",
		region: "EU-Central",
		workerId: "sched-worker-02 / 05",
		segments: 2,
		hoursPerSlot: 3.0,
		hasConcurrencyCollision: true,
		sqlFanOutInflationHrs: 3.0,
	},
	{
		txId: "TX-90425",
		slotWindow: "2026-11-28 14:00 UTC",
		region: "US-West",
		workerId: "sched-worker-01",
		segments: 3,
		hoursPerSlot: 1.5,
		hasConcurrencyCollision: false,
		sqlFanOutInflationHrs: 3.0,
	},
	{
		txId: "TX-90431",
		slotWindow: "2026-11-29 08:00 UTC",
		region: "APAC-East",
		workerId: "sched-worker-03 / 06",
		segments: 2,
		hoursPerSlot: 2.0,
		hasConcurrencyCollision: true,
		sqlFanOutInflationHrs: 2.0,
	},
	{
		txId: "TX-90439",
		slotWindow: "2026-11-29 16:00 UTC",
		region: "US-East",
		workerId: "sched-worker-04",
		segments: 2,
		hoursPerSlot: 1.5,
		hasConcurrencyCollision: false,
		sqlFanOutInflationHrs: 1.5,
	},
];

export const INITIAL_DISCREPANCY_STATE: DiscrepancyFixState = {
	concurrencyLockApplied: false,
	sqlCteFixApplied: false,
	deployedToProd: false,
	deployedAt: null,
};

export function auditSchedulingDiscrepancy(
	state: DiscrepancyFixState,
): DiscrepancyAuditResult {
	const doubleBookedSlots = state.concurrencyLockApplied
		? 0
		: SCHEDULING_TRANSACTIONS.filter((t) => t.hasConcurrencyCollision).length;
	const phantomHoursOvercount = state.sqlCteFixApplied
		? 0
		: Number(
				SCHEDULING_TRANSACTIONS.reduce(
					(acc, t) => acc + t.sqlFanOutInflationHrs,
					0,
				).toFixed(1),
			);

	if (doubleBookedSlots === 0 && phantomHoursOvercount === 0) {
		return {
			auditedRecords: SCHEDULING_TRANSACTIONS.length,
			doubleBookedSlots: 0,
			phantomHoursOvercount: 0,
			status: "verified-clean",
			summaryText:
				"Advisory row locking and pre-aggregated CTE rollups eliminate all slot conflicts and SQL fan-out overcounts.",
		};
	}

	if (state.concurrencyLockApplied || state.sqlCteFixApplied) {
		return {
			auditedRecords: SCHEDULING_TRANSACTIONS.length,
			doubleBookedSlots,
			phantomHoursOvercount,
			status: "partial-fix",
			summaryText:
				"One root cause remains active in the upstream pipeline. Apply both the concurrency lock and SQL CTE fix before deploying.",
		};
	}

	return {
		auditedRecords: SCHEDULING_TRANSACTIONS.length,
		doubleBookedSlots,
		phantomHoursOvercount,
		status: "discrepancy-active",
		summaryText:
			"Audit traced 3 concurrent double-booked slots and +14.5 hrs phantom overcount from a LEFT JOIN fan-out in the hourly SQL rollup.",
	};
}

export const REGIONAL_TERRITORY_PLANS: RegionalTerritoryPlan[] = [
	{
		id: "ter-usw",
		region: "North America West",
		lead: "M. Alvarez",
		scheduledAccounts: 34,
		weeklyCapacityHours: 420,
		allocatedHours: 368,
		utilizationPct: 88,
	},
	{
		id: "ter-use",
		region: "North America East",
		lead: "D. Patel",
		scheduledAccounts: 38,
		weeklyCapacityHours: 480,
		allocatedHours: 432,
		utilizationPct: 90,
	},
	{
		id: "ter-emea",
		region: "EMEA Central",
		lead: "H. Lindqvist",
		scheduledAccounts: 31,
		weeklyCapacityHours: 380,
		allocatedHours: 312,
		utilizationPct: 82,
	},
	{
		id: "ter-apac",
		region: "APAC Tokyo",
		lead: "K. Takahashi",
		scheduledAccounts: 23,
		weeklyCapacityHours: 310,
		allocatedHours: 248,
		utilizationPct: 80,
	},
	{
		id: "ter-latam",
		region: "LATAM South",
		lead: "C. Mendes",
		scheduledAccounts: 16,
		weeklyCapacityHours: 220,
		allocatedHours: 169,
		utilizationPct: 77,
	},
];

export function simulateTerritorySync(mode: PaginationSyncMode): {
	recordsExpected: number;
	recordsSynced: number;
	skippedRows: number;
	duplicateRows: number;
	pages: Array<{
		pageNumber: number;
		cursorRange: string;
		rowsFetched: number;
		issue: string | null;
	}>;
} {
	const recordsExpected = REGIONAL_TERRITORY_PLANS.reduce(
		(acc, t) => acc + t.scheduledAccounts,
		0,
	); // 142

	if (mode === "offset-bug") {
		return {
			recordsExpected,
			recordsSynced: recordsExpected - 18,
			skippedRows: 18,
			duplicateRows: 6,
			pages: [
				{
					pageNumber: 1,
					cursorRange: "OFFSET 0 LIMIT 50",
					rowsFetched: 50,
					issue: null,
				},
				{
					pageNumber: 2,
					cursorRange: "OFFSET 50 LIMIT 50",
					rowsFetched: 44,
					issue: "Mid-sync schedule insert shifted offset; 6 rows duplicated & 6 skipped",
				},
				{
					pageNumber: 3,
					cursorRange: "OFFSET 100 LIMIT 50",
					rowsFetched: 30,
					issue: "Premature EOF after row-count drift; 12 trailing territory records missed",
				},
			],
		};
	}

	return {
		recordsExpected,
		recordsSynced: recordsExpected,
		skippedRows: 0,
		duplicateRows: 0,
		pages: [
			{
				pageNumber: 1,
				cursorRange: "cursor: start -> slot_050",
				rowsFetched: 50,
				issue: null,
			},
			{
				pageNumber: 2,
				cursorRange: "cursor: slot_050 -> slot_100",
				rowsFetched: 50,
				issue: null,
			},
			{
				pageNumber: 3,
				cursorRange: "cursor: slot_100 -> slot_142 (EOF)",
				rowsFetched: 42,
				issue: null,
			},
		],
	};
}

export const INITIAL_TERRITORY_RUNS: TerritorySyncRunRecord[] = [
	{
		id: "sync-w47",
		executedAt: Date.now() - 1000 * 60 * 60 * 24 * 7,
		paginationMode: "offset-bug",
		recordsExpected: 142,
		recordsSynced: 124,
		skippedRows: 18,
		duplicateRows: 6,
		durationSec: 48,
	},
];
