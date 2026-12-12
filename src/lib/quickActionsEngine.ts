export type PipelineSyncStatus = "synced" | "reconnecting" | "offline";

export type ResyncPhase = "idle" | "running" | "retrying" | "complete" | "error";

export const MAX_RESYNC_RETRIES = 2;
export const MAX_RESYNC_HISTORY = 10;
export const MAX_RESYNC_ERROR_LOG = 5;
export const RESYNC_ERROR_LOG_STORAGE_KEY = "hfl-pipeline-resync-error-log";
export const RESYNC_ERROR_LOG_AUTOSCROLL_STORAGE_KEY =
	"hfl-pipeline-error-log-autoscroll";
export const DEGRADED_LATENCY_THRESHOLD_MS = 1450;
export const RECENT_WINDOW_RUNS = 3;
export const RECENT_AVG_ALERT_THRESHOLD_MS = 1200;
export const STABILITY_WARNING_FAILURE_THRESHOLD = 1;
export const STABILITY_CRITICAL_FAILURE_THRESHOLD = 3;

export type ResyncSampleStatus = "ok" | "degraded" | "error";

export interface ResyncLatencySample {
	id: string;
	timestamp: number;
	durationMs: number;
	status: ResyncSampleStatus;
	stageDurationsMs?: Record<string, number>;
}

export interface ResyncErrorLogEntry {
	id: string;
	timestamp: number;
	message: string;
	stageId?: string;
	stageLabel?: string;
	durationMs?: number;
	attempt?: number;
}

export type LatencyTrendSeverity = "stable" | "elevated" | "degrading";

export interface ResyncLatencySummary {
	sampleCount: number;
	latestMs: number | null;
	avgMs: number | null;
	minMs: number | null;
	maxMs: number | null;
	p95Ms: number | null;
	deltaPct: number;
	degradedCount: number;
	trend: LatencyTrendSeverity;
	trendLabel: "Stable" | "Elevated" | "Degrading";
}

export interface RecentResyncHeuristicAlert {
	active: boolean;
	windowSize: number;
	recentAvgMs: number | null;
	thresholdMs: number;
	excessMs: number;
}

export type PipelineStabilityTier = "stable" | "warning" | "critical";

export interface PipelineStabilityAssessment {
	tier: PipelineStabilityTier;
	label: "Stable" | "Warning" | "Critical";
	shortReadout: string;
	tone: "silver" | "gold" | "copper";
	failureCount: number;
	sampleCount: number;
	warningThreshold: number;
	criticalThreshold: number;
	filledSegments: number;
	totalSegments: number;
}

export interface ResyncStageSpec {
	id: string;
	label: string;
	shortLabel: string;
	targetPct: number;
	durationMs: number;
	budgetMs: number;
}

export interface StageRunPoint {
	runId: string;
	runNumber: number;
	timestamp: number;
	durationMs: number;
	totalRunMs: number;
	status: ResyncSampleStatus;
	overBudget: boolean;
}

export type StageHealthTone = "nominal" | "elevated" | "degraded";

export interface StageLatencyDistribution {
	stageId: string;
	label: string;
	shortLabel: string;
	budgetMs: number;
	count: number;
	minMs: number;
	q1Ms: number;
	medianMs: number;
	q3Ms: number;
	p95Ms: number;
	maxMs: number;
	meanMs: number;
	shareOfTotalPct: number;
	overBudgetCount: number;
	health: StageHealthTone;
	points: StageRunPoint[];
}

export interface StageRunBreakdown {
	id: string;
	runNumber: number;
	timestamp: number;
	totalMs: number;
	status: ResyncSampleStatus;
	stageDurationsMs: Record<string, number>;
}

export interface PipelineHealthSummary {
	sampleCount: number;
	totalRunsCount: number;
	flaggedRunsCount: number;
	overallMedianMs: number | null;
	overallP95Ms: number | null;
	bottleneckStageId: string | null;
	bottleneckStageLabel: string | null;
	bottleneckSharePct: number;
	overallHealth: StageHealthTone;
	stages: StageLatencyDistribution[];
	runs: StageRunBreakdown[];
}

export type PipelineHealthFilter = "all" | "healthy" | "flagged";

export interface ResyncProgressState {
	phase: ResyncPhase;
	stageId: string | null;
	stageLabel: string;
	progressPct: number;
	elapsedMs: number;
	lastDurationMs: number | null;
	retryAttempt: number;
	maxRetries: number;
	nextRetryDelayMs: number | null;
	errorMessage: string | null;
}

export interface ResyncRetryDecision {
	shouldRetry: boolean;
	nextAttempt: number;
	delayMs: number;
}

export const RESYNC_PIPELINE_STAGES: ResyncStageSpec[] = [
	{
		id: "checkpoint-cursor",
		label: "Verifying stream cursors",
		shortLabel: "Stream Cursors",
		targetPct: 26,
		durationMs: 260,
		budgetMs: 280,
	},
	{
		id: "hf-hub-sync",
		label: "Refreshing HF Hub & ecosystem",
		shortLabel: "HF Hub Sync",
		targetPct: 58,
		durationMs: 320,
		budgetMs: 360,
	},
	{
		id: "migration-parity",
		label: "Checking pipeline parity",
		shortLabel: "Parity Check",
		targetPct: 86,
		durationMs: 300,
		budgetMs: 330,
	},
	{
		id: "finalize-cache",
		label: "Committing synced snapshot",
		shortLabel: "Snapshot Commit",
		targetPct: 100,
		durationMs: 220,
		budgetMs: 245,
	},
];

export const ESTIMATED_RESYNC_MS = RESYNC_PIPELINE_STAGES.reduce(
	(acc, stage) => acc + stage.durationMs,
	0,
);

// Realistic 10-run seeded stage distributions whose row totals equal INITIAL_LATENCY_PROFILE_MS
const INITIAL_STAGE_LATENCY_PROFILES: Array<Record<string, number>> = [
	{
		"checkpoint-cursor": 212,
		"hf-hub-sync": 298,
		"migration-parity": 258,
		"finalize-cache": 192,
	},
	{
		"checkpoint-cursor": 236,
		"hf-hub-sync": 318,
		"migration-parity": 264,
		"finalize-cache": 202,
	},
	{
		"checkpoint-cursor": 224,
		"hf-hub-sync": 304,
		"migration-parity": 268,
		"finalize-cache": 194,
	},
	{
		"checkpoint-cursor": 248,
		"hf-hub-sync": 342,
		"migration-parity": 286,
		"finalize-cache": 209,
	},
	{
		"checkpoint-cursor": 252,
		"hf-hub-sync": 374,
		"migration-parity": 304,
		"finalize-cache": 210,
	},
	{
		"checkpoint-cursor": 238,
		"hf-hub-sync": 324,
		"migration-parity": 290,
		"finalize-cache": 208,
	},
	{
		"checkpoint-cursor": 264,
		"hf-hub-sync": 398,
		"migration-parity": 306,
		"finalize-cache": 212,
	},
	{
		"checkpoint-cursor": 244,
		"hf-hub-sync": 356,
		"migration-parity": 310,
		"finalize-cache": 215,
	},
	{
		"checkpoint-cursor": 268,
		"hf-hub-sync": 418,
		"migration-parity": 312,
		"finalize-cache": 212,
	},
	{
		"checkpoint-cursor": 246,
		"hf-hub-sync": 340,
		"migration-parity": 314,
		"finalize-cache": 210,
	},
];

const INITIAL_LATENCY_PROFILE_MS = INITIAL_STAGE_LATENCY_PROFILES.map((row) =>
	RESYNC_PIPELINE_STAGES.reduce((acc, s) => acc + (row[s.id] ?? 0), 0),
);

export function deriveStageDurationsMs(
	totalDurationMs: number,
	explicitStages?: Record<string, number>,
): Record<string, number> {
	const safeTotal = Math.max(RESYNC_PIPELINE_STAGES.length, Math.round(totalDurationMs));
	const hasCompleteExplicit =
		explicitStages !== undefined &&
		RESYNC_PIPELINE_STAGES.every(
			(stage) =>
				typeof explicitStages[stage.id] === "number" &&
				Number.isFinite(explicitStages[stage.id]) &&
				explicitStages[stage.id] > 0,
		);

	if (hasCompleteExplicit && explicitStages) {
		const normalized: Record<string, number> = {};
		for (const stage of RESYNC_PIPELINE_STAGES) {
			normalized[stage.id] = Math.max(1, Math.round(explicitStages[stage.id]));
		}
		return normalized;
	}

	const derived: Record<string, number> = {};
	let allocated = 0;
	RESYNC_PIPELINE_STAGES.forEach((stage, idx) => {
		if (idx === RESYNC_PIPELINE_STAGES.length - 1) {
			derived[stage.id] = Math.max(1, safeTotal - allocated);
		} else {
			const weight = stage.durationMs / ESTIMATED_RESYNC_MS;
			const ms = Math.max(1, Math.round(safeTotal * weight));
			derived[stage.id] = ms;
			allocated += ms;
		}
	});
	return derived;
}

export function createSeedResyncHistory(
	nowMs = Date.parse("2026-12-01T18:45:00.000Z"),
): ResyncLatencySample[] {
	return INITIAL_LATENCY_PROFILE_MS.map((durationMs, idx) => {
		const offsetMin = (INITIAL_LATENCY_PROFILE_MS.length - 1 - idx) * 6;
		return {
			id: `resync-seed-${idx + 1}`,
			timestamp: nowMs - offsetMin * 60_000,
			durationMs,
			status: classifyResyncSampleStatus(durationMs, false),
			stageDurationsMs: { ...INITIAL_STAGE_LATENCY_PROFILES[idx] },
		};
	});
}

export function classifyResyncSampleStatus(
	durationMs: number,
	failed = false,
): ResyncSampleStatus {
	if (failed) return "error";
	if (durationMs >= DEGRADED_LATENCY_THRESHOLD_MS) return "degraded";
	return "ok";
}

export function appendResyncSample(
	history: ResyncLatencySample[],
	sample: Omit<ResyncLatencySample, "status"> & {
		status?: ResyncSampleStatus;
		failed?: boolean;
	},
	maxSamples = MAX_RESYNC_HISTORY,
): ResyncLatencySample[] {
	const safeDuration = Math.max(1, Math.round(sample.durationMs));
	const entry: ResyncLatencySample = {
		id: sample.id,
		timestamp: sample.timestamp,
		durationMs: safeDuration,
		status:
			sample.status ?? classifyResyncSampleStatus(safeDuration, sample.failed),
		stageDurationsMs: deriveStageDurationsMs(safeDuration, sample.stageDurationsMs),
	};
	const combined = [...history, entry];
	const cap = Math.max(1, Math.floor(maxSamples));
	return combined.slice(-cap);
}

export function computeQuantile(sortedValues: number[], q: number): number {
	if (sortedValues.length === 0) return 0;
	if (sortedValues.length === 1) return sortedValues[0];
	const clampedQ = Math.max(0, Math.min(1, q));
	const pos = (sortedValues.length - 1) * clampedQ;
	const lower = Math.floor(pos);
	const upper = Math.ceil(pos);
	if (lower === upper) return sortedValues[lower];
	const weight = pos - lower;
	return sortedValues[lower] * (1 - weight) + sortedValues[upper] * weight;
}

export function computeStageLatencyDistributions(
	history: ResyncLatencySample[],
	filter: PipelineHealthFilter = "all",
): PipelineHealthSummary {
	const windowSamples = history.slice(-MAX_RESYNC_HISTORY);
	const flaggedRunsCount = windowSamples.filter(
		(s) => s.status === "degraded" || s.status === "error",
	).length;

	const filteredEntries = windowSamples
		.map((sample, idx) => ({ sample, runNumber: idx + 1 }))
		.filter(({ sample }) => {
			if (filter === "healthy") return sample.status === "ok";
			if (filter === "flagged") {
				return sample.status === "degraded" || sample.status === "error";
			}
			return true;
		});

	const runs: StageRunBreakdown[] = filteredEntries.map(
		({ sample, runNumber }) => {
			const stagesMap = deriveStageDurationsMs(
				sample.durationMs,
				sample.stageDurationsMs,
			);
			const totalMs = RESYNC_PIPELINE_STAGES.reduce(
				(acc, s) => acc + (stagesMap[s.id] ?? 0),
				0,
			);
			return {
				id: sample.id,
				runNumber,
				timestamp: sample.timestamp,
				totalMs,
				status: sample.status,
				stageDurationsMs: stagesMap,
			};
		},
	);

	if (runs.length === 0) {
		return {
			sampleCount: 0,
			totalRunsCount: windowSamples.length,
			flaggedRunsCount,
			overallMedianMs: null,
			overallP95Ms: null,
			bottleneckStageId: null,
			bottleneckStageLabel: null,
			bottleneckSharePct: 0,
			overallHealth: flaggedRunsCount >= 2 ? "degraded" : "nominal",
			stages: RESYNC_PIPELINE_STAGES.map((stage) => ({
				stageId: stage.id,
				label: stage.label,
				shortLabel: stage.shortLabel,
				budgetMs: stage.budgetMs,
				count: 0,
				minMs: 0,
				q1Ms: 0,
				medianMs: 0,
				q3Ms: 0,
				p95Ms: 0,
				maxMs: 0,
				meanMs: 0,
				shareOfTotalPct: 0,
				overBudgetCount: 0,
				health: "nominal",
				points: [],
			})),
			runs: [],
		};
	}

	const totalDurationsSorted = runs
		.map((r) => r.totalMs)
		.sort((a, b) => a - b);
	const overallMedianMs = Math.round(computeQuantile(totalDurationsSorted, 0.5));
	const overallP95Ms = Math.round(computeQuantile(totalDurationsSorted, 0.95));

	const stageMeansRaw = RESYNC_PIPELINE_STAGES.map((stage) => {
		const values = runs.map((r) => r.stageDurationsMs[stage.id] ?? 0);
		return values.reduce((acc, v) => acc + v, 0) / values.length;
	});
	const sumOfMeans = stageMeansRaw.reduce((acc, v) => acc + v, 0) || 1;

	const rawShares = stageMeansRaw.map((mean) => (mean / sumOfMeans) * 100);
	const roundedShares = rawShares.map((s) => Math.round(s));
	const shareDiff = 100 - roundedShares.reduce((acc, v) => acc + v, 0);
	if (shareDiff !== 0 && roundedShares.length > 0) {
		let maxIdx = 0;
		for (let i = 1; i < rawShares.length; i++) {
			if (rawShares[i] > rawShares[maxIdx]) maxIdx = i;
		}
		roundedShares[maxIdx] += shareDiff;
	}

	const stages: StageLatencyDistribution[] = RESYNC_PIPELINE_STAGES.map(
		(stage, stageIdx) => {
			const points: StageRunPoint[] = runs.map((run) => {
				const durationMs = run.stageDurationsMs[stage.id] ?? 0;
				return {
					runId: run.id,
					runNumber: run.runNumber,
					timestamp: run.timestamp,
					durationMs,
					totalRunMs: run.totalMs,
					status: run.status,
					overBudget: durationMs > stage.budgetMs,
				};
			});

			const sorted = points.map((p) => p.durationMs).sort((a, b) => a - b);
			const minMs = sorted[0];
			const maxMs = sorted[sorted.length - 1];
			const q1Ms = Math.round(computeQuantile(sorted, 0.25));
			const medianMs = Math.round(computeQuantile(sorted, 0.5));
			const q3Ms = Math.round(computeQuantile(sorted, 0.75));
			const p95Ms = Math.round(computeQuantile(sorted, 0.95));
			const meanMs = Math.round(stageMeansRaw[stageIdx]);
			const overBudgetCount = points.filter((p) => p.overBudget).length;
			const overBudgetRatio = overBudgetCount / points.length;

			let health: StageHealthTone = "nominal";
			if (p95Ms > stage.budgetMs * 1.15 || overBudgetRatio >= 0.4) {
				health = "degraded";
			} else if (p95Ms > stage.budgetMs || overBudgetCount >= 1) {
				health = "elevated";
			}

			return {
				stageId: stage.id,
				label: stage.label,
				shortLabel: stage.shortLabel,
				budgetMs: stage.budgetMs,
				count: points.length,
				minMs,
				q1Ms,
				medianMs,
				q3Ms,
				p95Ms,
				maxMs,
				meanMs,
				shareOfTotalPct: roundedShares[stageIdx],
				overBudgetCount,
				health,
				points,
			};
		},
	);

	let bottleneck = stages[0];
	for (let i = 1; i < stages.length; i++) {
		if (stages[i].medianMs > bottleneck.medianMs) {
			bottleneck = stages[i];
		}
	}

	const degradedStages = stages.filter((s) => s.health === "degraded").length;
	const elevatedStages = stages.filter((s) => s.health === "elevated").length;
	const overallHealth: StageHealthTone =
		degradedStages >= 1 || flaggedRunsCount >= 2
			? "degraded"
			: elevatedStages >= 1 || flaggedRunsCount === 1
				? "elevated"
				: "nominal";

	return {
		sampleCount: runs.length,
		totalRunsCount: windowSamples.length,
		flaggedRunsCount,
		overallMedianMs,
		overallP95Ms,
		bottleneckStageId: bottleneck.stageId,
		bottleneckStageLabel: bottleneck.shortLabel,
		bottleneckSharePct: bottleneck.shareOfTotalPct,
		overallHealth,
		stages,
		runs,
	};
}

export function analyzeResyncLatencyTrend(
	history: ResyncLatencySample[],
): ResyncLatencySummary {
	const windowSamples = history.slice(-MAX_RESYNC_HISTORY);
	if (windowSamples.length === 0) {
		return {
			sampleCount: 0,
			latestMs: null,
			avgMs: null,
			minMs: null,
			maxMs: null,
			p95Ms: null,
			deltaPct: 0,
			degradedCount: 0,
			trend: "stable",
			trendLabel: "Stable",
		};
	}

	const durations = windowSamples.map((s) => s.durationMs);
	const sorted = [...durations].sort((a, b) => a - b);
	const sum = durations.reduce((acc, v) => acc + v, 0);
	const avgMs = Math.round(sum / durations.length);
	const minMs = sorted[0];
	const maxMs = sorted[sorted.length - 1];
	const p95Index = Math.min(
		sorted.length - 1,
		Math.max(0, Math.ceil(sorted.length * 0.95) - 1),
	);
	const p95Ms = sorted[p95Index];
	const latest = windowSamples[windowSamples.length - 1];
	const degradedCount = windowSamples.filter(
		(s) => s.status === "degraded" || s.status === "error",
	).length;

	let deltaPct = 0;
	if (windowSamples.length >= 4) {
		const splitIdx = Math.max(1, windowSamples.length - 3);
		const baseline = durations.slice(0, splitIdx);
		const recent = durations.slice(splitIdx);
		const baselineAvg =
			baseline.reduce((acc, v) => acc + v, 0) / baseline.length;
		const recentAvg = recent.reduce((acc, v) => acc + v, 0) / recent.length;
		if (baselineAvg > 0) {
			deltaPct = Math.round(((recentAvg - baselineAvg) / baselineAvg) * 100);
		}
	}

	let trend: LatencyTrendSeverity = "stable";
	if (
		latest.status === "error" ||
		latest.status === "degraded" ||
		degradedCount >= 2 ||
		deltaPct >= 18
	) {
		trend = "degrading";
	} else if (deltaPct >= 10 || avgMs >= 1300) {
		trend = "elevated";
	}

	const trendLabel =
		trend === "degrading"
			? "Degrading"
			: trend === "elevated"
				? "Elevated"
				: "Stable";

	return {
		sampleCount: windowSamples.length,
		latestMs: latest.durationMs,
		avgMs,
		minMs,
		maxMs,
		p95Ms,
		deltaPct,
		degradedCount,
		trend,
		trendLabel,
	};
}

export function evaluateRecentResyncAlert(
	history: ResyncLatencySample[],
	windowSize = RECENT_WINDOW_RUNS,
	thresholdMs = RECENT_AVG_ALERT_THRESHOLD_MS,
): RecentResyncHeuristicAlert {
	const safeWindow = Math.max(1, Math.floor(windowSize));
	const safeThreshold = Math.max(1, Math.round(thresholdMs));
	const recentSlice = history.slice(-safeWindow);

	if (recentSlice.length === 0) {
		return {
			active: false,
			windowSize: safeWindow,
			recentAvgMs: null,
			thresholdMs: safeThreshold,
			excessMs: 0,
		};
	}

	const recentAvgMs = Math.round(
		recentSlice.reduce((acc, sample) => acc + sample.durationMs, 0) /
			recentSlice.length,
	);
	const hasFullWindow = recentSlice.length >= safeWindow;
	const active = hasFullWindow && recentAvgMs > safeThreshold;
	const excessMs = active ? recentAvgMs - safeThreshold : 0;

	return {
		active,
		windowSize: safeWindow,
		recentAvgMs,
		thresholdMs: safeThreshold,
		excessMs,
	};
}

export function evaluateResyncFailureStability(
	history: ResyncLatencySample[],
	warningThreshold = STABILITY_WARNING_FAILURE_THRESHOLD,
	criticalThreshold = STABILITY_CRITICAL_FAILURE_THRESHOLD,
): PipelineStabilityAssessment {
	const safeWarning = Math.max(1, Math.floor(warningThreshold));
	const safeCritical = Math.max(safeWarning + 1, Math.floor(criticalThreshold));
	const windowSamples = history.slice(-MAX_RESYNC_HISTORY);
	const sampleCount = windowSamples.length;
	const failureCount = windowSamples.filter(
		(sample) => sample.status === "error",
	).length;
	const totalSegments = 3;

	if (failureCount >= safeCritical) {
		return {
			tier: "critical",
			label: "Critical",
			shortReadout: `${failureCount} fails`,
			tone: "copper",
			failureCount,
			sampleCount,
			warningThreshold: safeWarning,
			criticalThreshold: safeCritical,
			filledSegments: totalSegments,
			totalSegments,
		};
	}

	if (failureCount >= safeWarning) {
		const ratio = (failureCount - safeWarning + 1) / (safeCritical - safeWarning);
		const filledSegments = Math.min(2, Math.max(1, Math.round(ratio * 2)));
		return {
			tier: "warning",
			label: "Warning",
			shortReadout: failureCount === 1 ? "1 fail" : `${failureCount} fails`,
			tone: "gold",
			failureCount,
			sampleCount,
			warningThreshold: safeWarning,
			criticalThreshold: safeCritical,
			filledSegments,
			totalSegments,
		};
	}

	return {
		tier: "stable",
		label: "Stable",
		shortReadout: "Stable",
		tone: "silver",
		failureCount: 0,
		sampleCount,
		warningThreshold: safeWarning,
		criticalThreshold: safeCritical,
		filledSegments: 0,
		totalSegments,
	};
}

export type CiRunStatus = "passed" | "failed" | "degraded";

export interface CiTestSuiteMetric {
	id: string;
	name: string;
	passed: number;
	failed: number;
	skipped: number;
	durationMs: number;
}

export interface CiTestRunMetrics {
	runId: string;
	runNumber: number;
	commitSha: string;
	branch: string;
	status: CiRunStatus;
	passed: number;
	failed: number;
	skipped: number;
	total: number;
	passRatePct: number;
	durationMs: number;
	completedAt: number;
	syncedWithPipelineAt: number;
	suites: CiTestSuiteMetric[];
}

export interface CiTestRunSummary {
	status: CiRunStatus;
	statusLabel: "Passing" | "Failing" | "Partial";
	tone: "gold" | "copper" | "silver";
	compactReadout: string;
	passRateLabel: string;
	passedPct: number;
	failedPct: number;
	skippedPct: number;
	isSynced: boolean;
}

export interface QuickActionsState {
	maintenanceMode: boolean;
	syncStatus: PipelineSyncStatus;
	autoSyncEnabled: boolean;
	autoRetryOnFailure: boolean;
	lastSyncedAt: number;
	lastResyncDurationMs: number | null;
	resyncHistory: ResyncLatencySample[];
	errorLog: ResyncErrorLogEntry[];
	latestCiRun: CiTestRunMetrics;
	maintenanceNote: string;
}

export type PipelineStatusIconName = "check-circle" | "refresh-cw" | "wifi-off";

export interface PipelineStatusMeta {
	status: PipelineSyncStatus;
	label: "Synced" | "Reconnecting" | "Offline";
	description: string;
	tone: "gold" | "copper" | "silver";
	icon: PipelineStatusIconName;
	a11ySummary: string;
	animate: boolean;
}

const DEFAULT_SEED_TIME = Date.parse("2026-12-01T18:45:00.000Z");

const DEFAULT_CI_SUITES: CiTestSuiteMetric[] = [
	{
		id: "suite-domain-engines",
		name: "Domain, Catalog & Data Integrity",
		passed: 112,
		failed: 0,
		skipped: 0,
		durationMs: 3920,
	},
	{
		id: "suite-api-controllers",
		name: "Express Controllers & Store",
		passed: 34,
		failed: 0,
		skipped: 0,
		durationMs: 4180,
	},
	{
		id: "suite-auth-security",
		name: "Auth, RBAC & API Hardening",
		passed: 26,
		failed: 0,
		skipped: 0,
		durationMs: 1640,
	},
	{
		id: "suite-blueprint-suggester",
		name: "Blueprint Logic & Test Suggester",
		passed: 22,
		failed: 0,
		skipped: 0,
		durationMs: 1120,
	},
	{
		id: "suite-gemini-worker",
		name: "Workflow Worker & SSE Streams",
		passed: 21,
		failed: 0,
		skipped: 0,
		durationMs: 2410,
	},
];

function computeCiRunTotals(suites: CiTestSuiteMetric[]) {
	let passed = 0;
	let failed = 0;
	let skipped = 0;
	let durationMs = 0;

	for (const suite of suites) {
		passed += Math.max(0, Math.floor(suite.passed));
		failed += Math.max(0, Math.floor(suite.failed));
		skipped += Math.max(0, Math.floor(suite.skipped));
		durationMs += Math.max(1, Math.round(suite.durationMs));
	}

	const total = passed + failed + skipped;
	const passRatePct =
		total === 0 ? 100 : Number(((passed / total) * 100).toFixed(1));
	const status: CiRunStatus =
		failed > 0 ? "failed" : skipped > 0 ? "degraded" : "passed";

	return {
		passed,
		failed,
		skipped,
		total,
		passRatePct,
		durationMs: Math.max(1, durationMs),
		status,
	};
}

export function createSeedCiTestRun(
	nowMs = DEFAULT_SEED_TIME,
): CiTestRunMetrics {
	const suites = DEFAULT_CI_SUITES.map((suite) => ({ ...suite }));
	const totals = computeCiRunTotals(suites);
	return {
		runId: "ci-run-4821",
		runNumber: 4821,
		commitSha: "a9f4c12",
		branch: "main",
		...totals,
		completedAt: nowMs - 45_000,
		syncedWithPipelineAt: nowMs,
		suites,
	};
}

export function normalizeCiTestRun(
	raw: unknown,
	fallbackNowMs = DEFAULT_SEED_TIME,
): CiTestRunMetrics {
	const fallback = createSeedCiTestRun(fallbackNowMs);
	if (!raw || typeof raw !== "object") return fallback;
	const rec = raw as Record<string, unknown>;

	const normalizedSuites: CiTestSuiteMetric[] = [];
	if (Array.isArray(rec.suites)) {
		for (let i = 0; i < rec.suites.length; i++) {
			const candidate = rec.suites[i];
			if (!candidate || typeof candidate !== "object") continue;
			const item = candidate as Record<string, unknown>;
			const name =
				typeof item.name === "string" && item.name.trim().length > 0
					? item.name.trim().slice(0, 80)
					: `Suite ${i + 1}`;
			const id =
				typeof item.id === "string" && item.id.trim().length > 0
					? item.id.trim().slice(0, 64)
					: `suite-${i + 1}`;
			const passed =
				typeof item.passed === "number" && Number.isFinite(item.passed)
					? Math.max(0, Math.floor(item.passed))
					: 0;
			const failed =
				typeof item.failed === "number" && Number.isFinite(item.failed)
					? Math.max(0, Math.floor(item.failed))
					: 0;
			const skipped =
				typeof item.skipped === "number" && Number.isFinite(item.skipped)
					? Math.max(0, Math.floor(item.skipped))
					: 0;
			const durationMs =
				typeof item.durationMs === "number" && Number.isFinite(item.durationMs)
					? Math.max(1, Math.round(item.durationMs))
					: 1000;
			normalizedSuites.push({ id, name, passed, failed, skipped, durationMs });
		}
	}

	const suites =
		normalizedSuites.length > 0 ? normalizedSuites : fallback.suites;
	const totals = computeCiRunTotals(suites);

	const runNumber =
		typeof rec.runNumber === "number" &&
		Number.isFinite(rec.runNumber) &&
		rec.runNumber >= 1
			? Math.floor(rec.runNumber)
			: fallback.runNumber;
	const runId =
		typeof rec.runId === "string" && rec.runId.trim().length > 0
			? rec.runId.trim().slice(0, 40)
			: `ci-run-${runNumber}`;
	const commitSha =
		typeof rec.commitSha === "string" && rec.commitSha.trim().length > 0
			? rec.commitSha.trim().slice(0, 12)
			: fallback.commitSha;
	const branch =
		typeof rec.branch === "string" && rec.branch.trim().length > 0
			? rec.branch.trim().slice(0, 60)
			: fallback.branch;
	const completedAt =
		typeof rec.completedAt === "number" && Number.isFinite(rec.completedAt)
			? Math.round(rec.completedAt)
			: fallback.completedAt;
	const syncedWithPipelineAt =
		typeof rec.syncedWithPipelineAt === "number" &&
		Number.isFinite(rec.syncedWithPipelineAt)
			? Math.round(rec.syncedWithPipelineAt)
			: completedAt;

	return {
		runId,
		runNumber,
		commitSha,
		branch,
		...totals,
		completedAt,
		syncedWithPipelineAt,
		suites,
	};
}

export function refreshCiRunOnPipelineSync(
	current: CiTestRunMetrics | undefined,
	nowMs: number,
	resyncDurationMs?: number,
): CiTestRunMetrics {
	const base = normalizeCiTestRun(current, nowMs);
	const nextRunNumber = base.runNumber + 1;
	const latencyDelta =
		typeof resyncDurationMs === "number" && Number.isFinite(resyncDurationMs)
			? Math.round((resyncDurationMs % 180) - 90)
			: 0;
	const suites = base.suites.map((suite, idx) => ({
		...suite,
		durationMs: Math.max(
			120,
			suite.durationMs + (idx === 0 ? latencyDelta : ((nextRunNumber + idx) % 3 - 1) * 25),
		),
	}));
	const totals = computeCiRunTotals(suites);

	return {
		...base,
		runNumber: nextRunNumber,
		runId: `ci-run-${nextRunNumber}`,
		...totals,
		completedAt: nowMs,
		syncedWithPipelineAt: nowMs,
		suites,
	};
}

export function summarizeCiTestRun(run: CiTestRunMetrics): CiTestRunSummary {
	const total = Math.max(0, run.total);
	const passedPct = total === 0 ? 100 : Number(((run.passed / total) * 100).toFixed(1));
	const failedPct = total === 0 ? 0 : Number(((run.failed / total) * 100).toFixed(1));
	const skippedPct =
		total === 0
			? 0
			: Number(Math.max(0, 100 - passedPct - failedPct).toFixed(1));

	const statusLabel =
		run.status === "failed"
			? "Failing"
			: run.status === "degraded"
				? "Partial"
				: "Passing";
	const tone =
		run.status === "failed"
			? "copper"
			: run.status === "degraded"
				? "silver"
				: "gold";
	const compactReadout =
		run.failed > 0
			? `${run.passed}/${total} · ${run.failed} fail`
			: `${run.passed}/${total}`;

	return {
		status: run.status,
		statusLabel,
		tone,
		compactReadout,
		passRateLabel: `${run.passRatePct.toFixed(1)}%`,
		passedPct,
		failedPct,
		skippedPct,
		isSynced: run.syncedWithPipelineAt >= run.completedAt,
	};
}

export function formatCiRunClipboardSummary(run: CiTestRunMetrics): string {
	const summary = summarizeCiTestRun(run);
	const header = `[CI #${run.runNumber} · ${run.branch}@${run.commitSha}] ${summary.statusLabel}: ${run.passed} passed, ${run.failed} failed, ${run.skipped} skipped (${summary.passRateLabel}) · ${formatResyncDuration(run.durationMs)}`;
	const suiteLines = run.suites.map(
		(suite) =>
			`  - ${suite.name}: ${suite.passed} passed, ${suite.failed} failed, ${suite.skipped} skipped (${formatResyncDuration(suite.durationMs)})`,
	);
	return [header, ...suiteLines].join("\n");
}

export const DEFAULT_QUICK_ACTIONS_STATE: QuickActionsState = {
	maintenanceMode: false,
	syncStatus: "synced",
	autoSyncEnabled: true,
	autoRetryOnFailure: true,
	lastSyncedAt: DEFAULT_SEED_TIME,
	lastResyncDurationMs:
		INITIAL_LATENCY_PROFILE_MS[INITIAL_LATENCY_PROFILE_MS.length - 1],
	resyncHistory: createSeedResyncHistory(DEFAULT_SEED_TIME),
	errorLog: [],
	latestCiRun: createSeedCiTestRun(DEFAULT_SEED_TIME),
	maintenanceNote: "Write actions paused during scheduled pipeline maintenance.",
};

const DEFAULT_RESYNC_ERROR_MESSAGE =
	"Pipeline re-sync failed due to an unexpected stream error.";

export function sanitizeResyncErrorMessage(message?: string | null): string {
	if (typeof message !== "string") return DEFAULT_RESYNC_ERROR_MESSAGE;
	const collapsed = message.replace(/\s+/g, " ").trim();
	if (!collapsed) return DEFAULT_RESYNC_ERROR_MESSAGE;
	return collapsed.length > 240 ? `${collapsed.slice(0, 237)}...` : collapsed;
}

export function normalizeResyncErrorLog(
	entries: unknown,
	maxEntries = MAX_RESYNC_ERROR_LOG,
): ResyncErrorLogEntry[] {
	if (!Array.isArray(entries)) return [];
	const cap = Math.max(1, Math.floor(maxEntries));
	const seenIds = new Set<string>();
	const seenKey = new Set<string>();
	const cleaned: ResyncErrorLogEntry[] = [];

	for (const raw of entries) {
		if (!raw || typeof raw !== "object") continue;
		const rec = raw as Record<string, unknown>;
		if (typeof rec.timestamp !== "number" || !Number.isFinite(rec.timestamp)) {
			continue;
		}
		const timestamp = Math.round(rec.timestamp);
		const message = sanitizeResyncErrorMessage(
			typeof rec.message === "string" ? rec.message : null,
		);
		const id =
			typeof rec.id === "string" && rec.id.trim().length > 0
				? rec.id.trim()
				: `resync-err-${timestamp}`;
		const dedupeKey = `${timestamp}:${message}`;
		if (seenIds.has(id) || seenKey.has(dedupeKey)) continue;
		seenIds.add(id);
		seenKey.add(dedupeKey);

		const entry: ResyncErrorLogEntry = {
			id,
			timestamp,
			message,
		};
		if (typeof rec.stageId === "string" && rec.stageId.trim()) {
			entry.stageId = rec.stageId.trim();
		}
		if (typeof rec.stageLabel === "string" && rec.stageLabel.trim()) {
			entry.stageLabel = rec.stageLabel.trim();
		}
		if (
			typeof rec.durationMs === "number" &&
			Number.isFinite(rec.durationMs) &&
			rec.durationMs > 0
		) {
			entry.durationMs = Math.max(1, Math.round(rec.durationMs));
		}
		if (
			typeof rec.attempt === "number" &&
			Number.isFinite(rec.attempt) &&
			rec.attempt >= 0
		) {
			entry.attempt = Math.floor(rec.attempt);
		}
		cleaned.push(entry);
	}

	cleaned.sort((a, b) => b.timestamp - a.timestamp);
	return cleaned.slice(0, cap);
}

export function appendResyncErrorLog(
	log: ResyncErrorLogEntry[],
	entry: {
		id?: string;
		timestamp: number;
		message?: string | null;
		stageId?: string;
		stageLabel?: string;
		durationMs?: number;
		attempt?: number;
	},
	maxEntries = MAX_RESYNC_ERROR_LOG,
): ResyncErrorLogEntry[] {
	const safeTimestamp = Number.isFinite(entry.timestamp)
		? Math.round(entry.timestamp)
		: Date.now();
	const nextEntry: ResyncErrorLogEntry = {
		id:
			typeof entry.id === "string" && entry.id.trim().length > 0
				? entry.id.trim()
				: `resync-err-${safeTimestamp}`,
		timestamp: safeTimestamp,
		message: sanitizeResyncErrorMessage(entry.message),
		...(entry.stageId?.trim() ? { stageId: entry.stageId.trim() } : {}),
		...(entry.stageLabel?.trim()
			? { stageLabel: entry.stageLabel.trim() }
			: {}),
		...(typeof entry.durationMs === "number" &&
		Number.isFinite(entry.durationMs) &&
		entry.durationMs > 0
			? { durationMs: Math.max(1, Math.round(entry.durationMs)) }
			: {}),
		...(typeof entry.attempt === "number" &&
		Number.isFinite(entry.attempt) &&
		entry.attempt >= 0
			? { attempt: Math.floor(entry.attempt) }
			: {}),
	};
	return normalizeResyncErrorLog([nextEntry, ...log], maxEntries);
}

export function mergeResyncErrorLogs(
	primary: ResyncErrorLogEntry[],
	secondary: ResyncErrorLogEntry[],
	maxEntries = MAX_RESYNC_ERROR_LOG,
): ResyncErrorLogEntry[] {
	return normalizeResyncErrorLog([...primary, ...secondary], maxEntries);
}

export function formatErrorLogTimestamp(timestamp: number): string {
	if (!Number.isFinite(timestamp)) return "—";
	const date = new Date(timestamp);
	if (Number.isNaN(date.getTime())) return "—";
	const pad = (value: number) => String(value).padStart(2, "0");
	const year = date.getUTCFullYear();
	const month = pad(date.getUTCMonth() + 1);
	const day = pad(date.getUTCDate());
	const hours = pad(date.getUTCHours());
	const minutes = pad(date.getUTCMinutes());
	const seconds = pad(date.getUTCSeconds());
	return `${year}-${month}-${day} ${hours}:${minutes}:${seconds} UTC`;
}

export function parseAutoScrollPreference(
	raw: unknown,
	fallback = true,
): boolean {
	if (typeof raw === "boolean") return raw;
	if (typeof raw === "string") {
		const normalized = raw.trim().toLowerCase();
		if (normalized === "true" || normalized === "1") return true;
		if (normalized === "false" || normalized === "0") return false;
	}
	return fallback;
}

export function shouldAutoScrollToLatestLog(params: {
	enabled: boolean;
	wasEnabled: boolean;
	modalOpen: boolean;
	previousLatestId: string | null;
	nextLatestId: string | null;
}): boolean {
	if (!params.modalOpen || !params.enabled || !params.nextLatestId) {
		return false;
	}
	if (!params.wasEnabled && params.enabled) {
		return true;
	}
	return params.previousLatestId !== params.nextLatestId;
}

export function formatErrorLogClipboardText(
	entry: ResyncErrorLogEntry,
): string {
	const parts: string[] = [`[${formatErrorLogTimestamp(entry.timestamp)}]`];
	if (entry.stageLabel) {
		parts.push(`[${entry.stageLabel}]`);
	}
	if (typeof entry.durationMs === "number" && Number.isFinite(entry.durationMs)) {
		parts.push(`(${formatResyncDuration(entry.durationMs)})`);
	}
	if (typeof entry.attempt === "number" && entry.attempt > 0) {
		parts.push(`[Retry #${entry.attempt}]`);
	}
	parts.push(entry.message);
	return parts.join(" ");
}

export function getPipelineStatusMeta(
	status: PipelineSyncStatus,
): PipelineStatusMeta {
	switch (status) {
		case "synced":
			return {
				status: "synced",
				label: "Synced",
				description: "Backend data pipelines are streaming in lockstep.",
				tone: "gold",
				icon: "check-circle",
				a11ySummary: "Synced: backend data pipelines streaming in lockstep",
				animate: false,
			};
		case "reconnecting":
			return {
				status: "reconnecting",
				label: "Reconnecting",
				description: "Re-establishing cursor stream with backend pipelines.",
				tone: "copper",
				icon: "refresh-cw",
				a11ySummary: "Reconnecting: restoring stream with backend pipelines",
				animate: true,
			};
		case "offline":
			return {
				status: "offline",
				label: "Offline",
				description: "Pipeline sync paused; serving cached workspace snapshot.",
				tone: "silver",
				icon: "wifi-off",
				a11ySummary: "Offline: sync paused, serving cached snapshot",
				animate: false,
			};
	}
}

export function computeNextSyncStatus(
	current: PipelineSyncStatus,
): PipelineSyncStatus {
	if (current === "synced") return "reconnecting";
	if (current === "reconnecting") return "offline";
	return "synced";
}

export function applyQuickActionUpdate(
	current: QuickActionsState,
	patch: {
		maintenanceMode?: boolean;
		syncStatus?: PipelineSyncStatus;
		autoSyncEnabled?: boolean;
		autoRetryOnFailure?: boolean;
		resyncNow?: boolean;
		lastResyncDurationMs?: number;
		failedResyncDurationMs?: number;
		failedResyncMessage?: string;
		failedStageId?: string;
		failedStageLabel?: string;
		failedAttempt?: number;
		clearErrorLog?: boolean;
		stageDurationsMs?: Record<string, number>;
		ciRunUpdate?: Partial<CiTestRunMetrics> & {
			suites?: CiTestSuiteMetric[];
		};
	},
	nowMs = Date.now(),
): QuickActionsState {
	const currentHistory = Array.isArray(current.resyncHistory)
		? current.resyncHistory
		: [];
	const currentErrorLog = normalizeResyncErrorLog(current.errorLog);
	const currentCiRun = normalizeCiTestRun(
		current.latestCiRun,
		current.lastSyncedAt || nowMs,
	);

	if (patch.clearErrorLog) {
		return {
			...current,
			resyncHistory: currentHistory,
			errorLog: [],
			latestCiRun: currentCiRun,
		};
	}

	if (
		typeof patch.failedResyncDurationMs === "number" &&
		Number.isFinite(patch.failedResyncDurationMs)
	) {
		const durationMs = Math.max(1, Math.round(patch.failedResyncDurationMs));
		const entryId = `resync-err-${nowMs}`;
		return {
			...current,
			resyncHistory: appendResyncSample(currentHistory, {
				id: entryId,
				timestamp: nowMs,
				durationMs,
				failed: true,
				stageDurationsMs: patch.stageDurationsMs,
			}),
			errorLog: appendResyncErrorLog(currentErrorLog, {
				id: entryId,
				timestamp: nowMs,
				message: patch.failedResyncMessage,
				stageId: patch.failedStageId,
				stageLabel: patch.failedStageLabel,
				durationMs,
				attempt: patch.failedAttempt,
			}),
			latestCiRun: currentCiRun,
		};
	}

	if (patch.resyncNow) {
		const recordedDuration =
			typeof patch.lastResyncDurationMs === "number" &&
			Number.isFinite(patch.lastResyncDurationMs)
				? Math.max(1, Math.round(patch.lastResyncDurationMs))
				: current.lastResyncDurationMs ?? ESTIMATED_RESYNC_MS;
		const syncedCiRun = patch.ciRunUpdate
			? normalizeCiTestRun(
					{
						...currentCiRun,
						...patch.ciRunUpdate,
						completedAt: patch.ciRunUpdate.completedAt ?? nowMs,
						syncedWithPipelineAt: nowMs,
					},
					nowMs,
				)
			: refreshCiRunOnPipelineSync(currentCiRun, nowMs, recordedDuration);

		return {
			...current,
			syncStatus: "synced",
			lastSyncedAt: nowMs,
			lastResyncDurationMs: recordedDuration,
			resyncHistory: appendResyncSample(currentHistory, {
				id: `resync-${nowMs}`,
				timestamp: nowMs,
				durationMs: recordedDuration,
				stageDurationsMs: patch.stageDurationsMs,
			}),
			errorLog: currentErrorLog,
			latestCiRun: syncedCiRun,
		};
	}

	const nextMaintenance =
		typeof patch.maintenanceMode === "boolean"
			? patch.maintenanceMode
			: current.maintenanceMode;
	const nextAutoSync =
		typeof patch.autoSyncEnabled === "boolean"
			? patch.autoSyncEnabled
			: current.autoSyncEnabled;
	const nextAutoRetry =
		typeof patch.autoRetryOnFailure === "boolean"
			? patch.autoRetryOnFailure
			: current.autoRetryOnFailure;
	const nextSyncStatus = patch.syncStatus ?? current.syncStatus;
	const nextCiRun = patch.ciRunUpdate
		? normalizeCiTestRun(
				{
					...currentCiRun,
					...patch.ciRunUpdate,
					completedAt: patch.ciRunUpdate.completedAt ?? nowMs,
					syncedWithPipelineAt:
						nextSyncStatus === "synced"
							? nowMs
							: currentCiRun.syncedWithPipelineAt,
				},
				nowMs,
			)
		: nextSyncStatus === "synced" && current.syncStatus !== "synced"
			? { ...currentCiRun, syncedWithPipelineAt: nowMs }
			: currentCiRun;

	return {
		...current,
		maintenanceMode: nextMaintenance,
		autoSyncEnabled: nextAutoSync,
		autoRetryOnFailure: nextAutoRetry,
		syncStatus: nextSyncStatus,
		lastSyncedAt:
			nextSyncStatus === "synced" && current.syncStatus !== "synced"
				? nowMs
				: current.lastSyncedAt,
		lastResyncDurationMs:
			typeof patch.lastResyncDurationMs === "number" &&
			Number.isFinite(patch.lastResyncDurationMs)
				? Math.max(1, Math.round(patch.lastResyncDurationMs))
				: current.lastResyncDurationMs,
		resyncHistory: currentHistory,
		errorLog: currentErrorLog,
		latestCiRun: nextCiRun,
	};
}

export function formatRelativeSyncAge(
	lastSyncedAt: number,
	nowMs = Date.now(),
): string {
	const deltaSec = Math.max(0, Math.floor((nowMs - lastSyncedAt) / 1000));
	if (deltaSec < 10) return "just now";
	if (deltaSec < 60) return `${deltaSec}s ago`;
	const deltaMin = Math.floor(deltaSec / 60);
	if (deltaMin < 60) return `${deltaMin}m ago`;
	const deltaHr = Math.floor(deltaMin / 60);
	return `${deltaHr}h ago`;
}

export function formatResyncDuration(durationMs: number | null): string {
	if (durationMs === null || !Number.isFinite(durationMs) || durationMs < 0) {
		return "—";
	}
	if (durationMs < 1000) {
		return `${Math.round(durationMs)}ms`;
	}
	return `${(durationMs / 1000).toFixed(1)}s`;
}

export function computeInterpolatedResyncProgress(
	elapsedMs: number,
	reportedPct: number,
	estimatedTotalMs = ESTIMATED_RESYNC_MS,
): number {
	const clampedReported = Math.max(0, Math.min(100, Math.round(reportedPct)));
	if (clampedReported >= 100) return 100;
	const safeTotal = Math.max(100, estimatedTotalMs);
	const timeRatioPct = Math.min(
		96,
		Math.round((Math.max(0, elapsedMs) / safeTotal) * 95),
	);
	return Math.max(clampedReported, timeRatioPct);
}

export function computeResyncRetryDecision(
	currentAttempt: number,
	autoRetryOnFailure: boolean,
	maxRetries = MAX_RESYNC_RETRIES,
): ResyncRetryDecision {
	const safeAttempt = Math.max(0, Math.floor(currentAttempt));
	const safeMax = Math.max(0, Math.floor(maxRetries));
	if (!autoRetryOnFailure || safeAttempt >= safeMax) {
		return {
			shouldRetry: false,
			nextAttempt: safeAttempt,
			delayMs: 0,
		};
	}
	const nextAttempt = safeAttempt + 1;
	const delayMs = 800 * nextAttempt;
	return {
		shouldRetry: true,
		nextAttempt: safeAttempt + 1,
		delayMs,
	};
}

export type PipelineHealthPulseMode =
	| "healthy"
	| "warning"
	| "critical"
	| "syncing"
	| "offline";

export interface PipelineHealthPulseSpec {
	mode: PipelineHealthPulseMode;
	tone: "gold" | "copper" | "silver";
	isActiveSync: boolean;
	ringAnimationClass: string;
	echoRingAnimationClass: string;
	outerWaveAnimationClass: string;
	coreAnimationClass: string;
	haloClass: string;
	syncShellClass: string;
	syncSheenClass: string;
	syncTrackClass: string;
	compactLabel: string;
	shouldPulseRing: boolean;
}

export function getPipelineHealthPulseSpec(input: {
	status: PipelineSyncStatus;
	stabilityTier: PipelineStabilityTier;
	resyncing?: boolean;
	prefersReducedMotion?: boolean;
}): PipelineHealthPulseSpec {
	const reduced = input.prefersReducedMotion === true;

	if (input.resyncing || input.status === "reconnecting") {
		return {
			mode: "syncing",
			tone: "copper",
			isActiveSync: true,
			ringAnimationClass: "pipeline-pulse-ring-syncing",
			echoRingAnimationClass: "pipeline-pulse-echo-syncing",
			outerWaveAnimationClass: reduced ? "" : "pipeline-pulse-wave-syncing",
			coreAnimationClass: "pipeline-pulse-core-syncing",
			haloClass: "pipeline-pulse-halo-syncing",
			syncShellClass: reduced
				? "pipeline-sync-shell pipeline-sync-shell-static"
				: "pipeline-sync-shell",
			syncSheenClass: reduced ? "" : "pipeline-sync-sheen",
			syncTrackClass: reduced ? "" : "pipeline-sync-track",
			compactLabel: input.resyncing ? "Syncing" : "Reconnecting",
			shouldPulseRing: true,
		};
	}

	if (input.status === "offline") {
		return {
			mode: "offline",
			tone: "silver",
			isActiveSync: false,
			ringAnimationClass: "",
			echoRingAnimationClass: "",
			outerWaveAnimationClass: "",
			coreAnimationClass: "pipeline-pulse-core-offline",
			haloClass: "",
			syncShellClass: "",
			syncSheenClass: "",
			syncTrackClass: "",
			compactLabel: "Offline",
			shouldPulseRing: false,
		};
	}

	if (input.stabilityTier === "critical") {
		return {
			mode: "critical",
			tone: "copper",
			isActiveSync: false,
			ringAnimationClass: "pipeline-pulse-ring-critical",
			echoRingAnimationClass: "pipeline-pulse-echo-critical",
			outerWaveAnimationClass: "",
			coreAnimationClass: "pipeline-pulse-core-critical",
			haloClass: "pipeline-pulse-halo-critical",
			syncShellClass: "",
			syncSheenClass: "",
			syncTrackClass: "",
			compactLabel: "Critical",
			shouldPulseRing: true,
		};
	}

	if (input.stabilityTier === "warning") {
		return {
			mode: "warning",
			tone: "gold",
			isActiveSync: false,
			ringAnimationClass: "pipeline-pulse-ring-warning",
			echoRingAnimationClass: "pipeline-pulse-echo-warning",
			outerWaveAnimationClass: "",
			coreAnimationClass: "pipeline-pulse-core-warning",
			haloClass: "pipeline-pulse-halo-warning",
			syncShellClass: "",
			syncSheenClass: "",
			syncTrackClass: "",
			compactLabel: "Elevated",
			shouldPulseRing: true,
		};
	}

	return {
		mode: "healthy",
		tone: "gold",
		isActiveSync: false,
		ringAnimationClass: "pipeline-pulse-ring-healthy",
		echoRingAnimationClass: "pipeline-pulse-echo-healthy",
		outerWaveAnimationClass: "",
		coreAnimationClass: "pipeline-pulse-core-healthy",
		haloClass: "pipeline-pulse-halo-healthy",
		syncShellClass: "",
		syncSheenClass: "",
		syncTrackClass: "",
		compactLabel: "Synced",
		shouldPulseRing: true,
	};
}

export type PipelineLiveGlowIntensity = "none" | "subtle" | "active" | "urgent";

export interface PipelineLiveTelemetryMicroSpec {
	isLiveActive: boolean;
	streamState: TelemetryStreamStatus;
	microLabel: "LIVE" | "SYNC" | "RETRY" | null;
	statusDetail: string;
	glowIntensity: PipelineLiveGlowIntensity;
	shellGlowClass: string;
	sheenClass: string;
	beaconAuraClass: string;
	microDotClass: string;
	barAnimationClass: string;
	a11yLiveSummary: string;
}

export function getPipelineLiveTelemetryMicroSpec(input: {
	liveStreamEnabled?: boolean;
	liveStreamStatus?: TelemetryStreamStatus;
	status: PipelineSyncStatus;
	stabilityTier: PipelineStabilityTier;
	resyncing?: boolean;
	prefersReducedMotion?: boolean;
}): PipelineLiveTelemetryMicroSpec {
	const {
		liveStreamEnabled = false,
		liveStreamStatus = "paused",
		status,
		stabilityTier,
		resyncing = false,
		prefersReducedMotion = false,
	} = input;

	if (!liveStreamEnabled || liveStreamStatus === "paused" || status === "offline") {
		return {
			isLiveActive: false,
			streamState: "paused",
			microLabel: null,
			statusDetail: status === "offline" ? "Offline · stream paused" : "Stream paused",
			glowIntensity: "none",
			shellGlowClass: "",
			sheenClass: "",
			beaconAuraClass: "",
			microDotClass: "",
			barAnimationClass: "",
			a11yLiveSummary: "",
		};
	}

	const isUrgent =
		liveStreamStatus === "reconnecting" ||
		status === "reconnecting" ||
		resyncing ||
		stabilityTier === "critical";
	const isConnecting = !isUrgent && liveStreamStatus === "connecting";

	const glowIntensity: PipelineLiveGlowIntensity = isUrgent
		? "urgent"
		: isConnecting
			? "subtle"
			: "active";

	const microLabel: "LIVE" | "SYNC" | "RETRY" =
		liveStreamStatus === "reconnecting" || status === "reconnecting"
			? "RETRY"
			: resyncing || isConnecting
				? "SYNC"
				: "LIVE";

	const statusDetail =
		microLabel === "RETRY"
			? "Reconnecting telemetry stream"
			: microLabel === "SYNC"
				? "Connecting live telemetry"
				: "Live telemetry streaming";

	const shellParts = [
		"pipeline-live-shell",
		isUrgent
			? "pipeline-live-shell-urgent"
			: isConnecting
				? "pipeline-live-shell-connecting"
				: "pipeline-live-shell-active",
	];
	if (prefersReducedMotion) {
		shellParts.push("pipeline-live-shell-static");
	}

	const sheenClass = prefersReducedMotion
		? ""
		: isUrgent
			? "pipeline-live-sheen-urgent"
			: "pipeline-live-sheen-active";

	const beaconAuraClass = isUrgent
		? "pipeline-beacon-live-aura-urgent"
		: "pipeline-beacon-live-aura-active";

	const microDotClass = isUrgent
		? "pipeline-micro-dot-urgent"
		: isConnecting
			? "pipeline-micro-dot-connecting"
			: "pipeline-micro-dot-live";

	const barAnimationClass = prefersReducedMotion
		? ""
		: isUrgent
			? "pipeline-live-bar-urgent"
			: isConnecting
				? "pipeline-live-bar-connecting"
				: "pipeline-live-bar-active";

	return {
		isLiveActive: true,
		streamState: liveStreamStatus,
		microLabel,
		statusDetail,
		glowIntensity,
		shellGlowClass: shellParts.join(" "),
		sheenClass,
		beaconAuraClass,
		microDotClass,
		barAnimationClass,
		a11yLiveSummary: statusDetail,
	};
}

export interface ExactTelemetryTimestamp {
	exactDateTime: string;
	exactTime: string;
	isoUtc: string;
}

export function formatExactTelemetryTimestamp(
	timestampMs: number,
): ExactTelemetryTimestamp {
	if (!Number.isFinite(timestampMs)) {
		return {
			exactDateTime: "—",
			exactTime: "—",
			isoUtc: "—",
		};
	}
	const date = new Date(timestampMs);
	if (Number.isNaN(date.getTime())) {
		return {
			exactDateTime: "—",
			exactTime: "—",
			isoUtc: "—",
		};
	}
	const pad2 = (n: number) => String(n).padStart(2, "0");
	const pad3 = (n: number) => String(n).padStart(3, "0");
	const months = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec",
	];
	const year = date.getUTCFullYear();
	const monthLabel = months[date.getUTCMonth()] ?? "Jan";
	const day = pad2(date.getUTCDate());
	const hours = pad2(date.getUTCHours());
	const minutes = pad2(date.getUTCMinutes());
	const seconds = pad2(date.getUTCSeconds());
	const millis = pad3(date.getUTCMilliseconds());
	const exactTime = `${hours}:${minutes}:${seconds}.${millis} UTC`;
	const exactDateTime = `${monthLabel} ${day}, ${year} · ${exactTime}`;
	const isoUtc = date.toISOString();
	return {
		exactDateTime,
		exactTime,
		isoUtc,
	};
}

export function findNearestSparklineSampleIndex(
	pointerX: number,
	sampleCount: number,
	chartWidth: number,
	padX: number,
): number {
	if (sampleCount <= 0 || !Number.isFinite(sampleCount)) return -1;
	if (sampleCount === 1) return 0;
	const innerWidth = Math.max(1, chartWidth - padX * 2);
	const clampedX = Math.max(padX, Math.min(chartWidth - padX, pointerX));
	const ratio = (clampedX - padX) / innerWidth;
	return Math.max(
		0,
		Math.min(sampleCount - 1, Math.round(ratio * (sampleCount - 1))),
	);
}

export interface SparklineEntryAnimationSpec {
	lineDurationMs: number;
	areaDelayMs: number;
	areaDurationMs: number;
	dotDelayStepMs: number;
	dotDurationMs: number;
	animate: boolean;
}

export function computeSparklineEntryAnimationSpec(
	sampleCount: number,
	prefersReducedMotion = false,
): SparklineEntryAnimationSpec {
	if (prefersReducedMotion || sampleCount <= 0) {
		return {
			lineDurationMs: 0,
			areaDelayMs: 0,
			areaDurationMs: 0,
			dotDelayStepMs: 0,
			dotDurationMs: 0,
			animate: false,
		};
	}
	const safeCount = Math.max(1, Math.min(20, Math.floor(sampleCount)));
	const dotDelayStepMs = Math.max(16, Math.round(180 / safeCount));
	return {
		lineDurationMs: 520,
		areaDelayMs: 110,
		areaDurationMs: 420,
		dotDelayStepMs,
		dotDurationMs: 220,
		animate: true,
	};
}

export type TelemetryStreamStatus =
	| "paused"
	| "connecting"
	| "live"
	| "reconnecting";

export const TELEMETRY_STREAM_ENABLED_STORAGE_KEY =
	"hf-land-pipeline-telemetry-stream-enabled";

export interface TelemetryStreamEvent {
	type: "connected" | "telemetry" | "state";
	state: QuickActionsState;
	sample?: ResyncLatencySample;
	intervalMs?: number;
	streamedCount?: number;
	timestamp?: number;
}

export function parseTelemetryStreamPreference(
	raw: string | null | undefined,
	fallback = false,
): boolean {
	if (raw === "true" || raw === "1") return true;
	if (raw === "false" || raw === "0") return false;
	return fallback;
}

export function parseTelemetryStreamEvent(
	rawData: string,
): TelemetryStreamEvent | null {
	if (typeof rawData !== "string" || !rawData.trim()) return null;
	try {
		const parsed = JSON.parse(rawData) as Record<string, unknown>;
		if (!parsed || typeof parsed !== "object") return null;
		const type = parsed.type;
		if (type !== "connected" && type !== "telemetry" && type !== "state") {
			return null;
		}
		const stateCandidate = parsed.state as Record<string, unknown> | undefined;
		if (
			!stateCandidate ||
			typeof stateCandidate !== "object" ||
			!Array.isArray(stateCandidate.resyncHistory) ||
			typeof stateCandidate.lastSyncedAt !== "number"
		) {
			return null;
		}
		return {
			type,
			state: stateCandidate as unknown as QuickActionsState,
			sample:
				parsed.sample && typeof parsed.sample === "object"
					? (parsed.sample as ResyncLatencySample)
					: undefined,
			intervalMs:
				typeof parsed.intervalMs === "number" ? parsed.intervalMs : undefined,
			streamedCount:
				typeof parsed.streamedCount === "number"
					? parsed.streamedCount
					: undefined,
			timestamp:
				typeof parsed.timestamp === "number" ? parsed.timestamp : undefined,
		};
	} catch {
		return null;
	}
}

export function mergeStreamedQuickActionsState(
	current: QuickActionsState,
	incoming: QuickActionsState,
	maxSamples = MAX_RESYNC_HISTORY,
): QuickActionsState {
	const seenIds = new Set<string>();
	const mergedHistory: ResyncLatencySample[] = [];
	const combined = [...(current.resyncHistory ?? []), ...(incoming.resyncHistory ?? [])];
	for (const item of combined) {
		if (!item || typeof item.id !== "string" || seenIds.has(item.id)) continue;
		seenIds.add(item.id);
		mergedHistory.push(item);
	}
	mergedHistory.sort((a, b) => a.timestamp - b.timestamp);
	const cap = Math.max(1, Math.floor(maxSamples));

	return {
		...incoming,
		resyncHistory: mergedHistory.slice(-cap),
		errorLog: mergeResyncErrorLogs(current.errorLog ?? [], incoming.errorLog ?? []),
	};
}

export type SparklineLiveGlowTone = "idle" | "gold" | "copper";
export type SparklineLiveGlowCadence =
	| "none"
	| "steady"
	| "connecting"
	| "reconnecting";

export interface SparklineLiveGlowState {
	active: boolean;
	tone: SparklineLiveGlowTone;
	cadence: SparklineLiveGlowCadence;
	animate: boolean;
	dataGlowAttr: "idle" | "gold" | "copper" | "connecting" | "reconnecting";
	shellClassName: string;
	sheenToneClassName: string;
	strokeGlowClassName: string;
	beaconClassName: string;
}

export function resolveSparklineLiveGlowState(options: {
	liveStreamEnabled: boolean;
	liveStreamStatus: TelemetryStreamStatus;
	isAlert?: boolean;
	prefersReducedMotion?: boolean;
}): SparklineLiveGlowState {
	const {
		liveStreamEnabled,
		liveStreamStatus,
		isAlert = false,
		prefersReducedMotion = false,
	} = options;

	if (!liveStreamEnabled || liveStreamStatus === "paused") {
		return {
			active: false,
			tone: "idle",
			cadence: "none",
			animate: false,
			dataGlowAttr: "idle",
			shellClassName: "",
			sheenToneClassName: "",
			strokeGlowClassName: "",
			beaconClassName: "",
		};
	}

	const isReconnecting = liveStreamStatus === "reconnecting";
	const isConnecting = liveStreamStatus === "connecting";
	const tone: SparklineLiveGlowTone = isAlert || isReconnecting ? "copper" : "gold";
	const cadence: SparklineLiveGlowCadence = isReconnecting
		? "reconnecting"
		: isConnecting
			? "connecting"
			: "steady";
	const animate = !prefersReducedMotion;

	const dataGlowAttr = isReconnecting
		? "reconnecting"
		: isConnecting
			? "connecting"
			: tone;

	const shellParts = [
		"sparkline-live-glow-card",
		tone === "copper" ? "sparkline-live-glow-copper" : "sparkline-live-glow-gold",
	];
	if (!animate) {
		shellParts.push("sparkline-live-glow-static");
	} else if (isReconnecting) {
		shellParts.push("sparkline-live-glow-reconnecting");
	} else if (isConnecting) {
		shellParts.push("sparkline-live-glow-connecting");
	}

	const sheenToneClassName =
		tone === "copper"
			? "sparkline-live-sheen-copper"
			: "sparkline-live-sheen-gold";

	const strokeGlowClassName = animate
		? tone === "copper"
			? "sparkline-live-stroke-copper"
			: "sparkline-live-stroke-gold"
		: "";

	const beaconClassName = animate
		? isReconnecting || isConnecting
			? "sparkline-live-beacon-ring sparkline-live-beacon-ring-fast"
			: "sparkline-live-beacon-ring"
		: "";

	return {
		active: true,
		tone,
		cadence,
		animate,
		dataGlowAttr,
		shellClassName: shellParts.join(" "),
		sheenToneClassName,
		strokeGlowClassName,
		beaconClassName,
	};
}
