export type PipelineSyncStatus = "synced" | "reconnecting" | "offline";

export type ResyncPhase = "idle" | "running" | "retrying" | "complete" | "error";

export const MAX_RESYNC_RETRIES = 2;
export const MAX_RESYNC_HISTORY = 10;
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

export interface QuickActionsState {
	maintenanceMode: boolean;
	syncStatus: PipelineSyncStatus;
	autoSyncEnabled: boolean;
	autoRetryOnFailure: boolean;
	lastSyncedAt: number;
	lastResyncDurationMs: number | null;
	resyncHistory: ResyncLatencySample[];
	maintenanceNote: string;
}

export interface PipelineStatusMeta {
	status: PipelineSyncStatus;
	label: "Synced" | "Reconnecting" | "Offline";
	description: string;
	tone: "gold" | "copper" | "silver";
	animate: boolean;
}

const DEFAULT_SEED_TIME = Date.parse("2026-12-01T18:45:00.000Z");

export const DEFAULT_QUICK_ACTIONS_STATE: QuickActionsState = {
	maintenanceMode: false,
	syncStatus: "synced",
	autoSyncEnabled: true,
	autoRetryOnFailure: true,
	lastSyncedAt: DEFAULT_SEED_TIME,
	lastResyncDurationMs:
		INITIAL_LATENCY_PROFILE_MS[INITIAL_LATENCY_PROFILE_MS.length - 1],
	resyncHistory: createSeedResyncHistory(DEFAULT_SEED_TIME),
	maintenanceNote: "Write actions paused during scheduled pipeline maintenance.",
};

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
				animate: false,
			};
		case "reconnecting":
			return {
				status: "reconnecting",
				label: "Reconnecting",
				description: "Re-establishing cursor stream with backend pipelines.",
				tone: "copper",
				animate: true,
			};
		case "offline":
			return {
				status: "offline",
				label: "Offline",
				description: "Pipeline sync paused; serving cached workspace snapshot.",
				tone: "silver",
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
		stageDurationsMs?: Record<string, number>;
	},
	nowMs = Date.now(),
): QuickActionsState {
	const currentHistory = Array.isArray(current.resyncHistory)
		? current.resyncHistory
		: [];

	if (
		typeof patch.failedResyncDurationMs === "number" &&
		Number.isFinite(patch.failedResyncDurationMs)
	) {
		const durationMs = Math.max(1, Math.round(patch.failedResyncDurationMs));
		return {
			...current,
			resyncHistory: appendResyncSample(currentHistory, {
				id: `resync-err-${nowMs}`,
				timestamp: nowMs,
				durationMs,
				failed: true,
				stageDurationsMs: patch.stageDurationsMs,
			}),
		};
	}

	if (patch.resyncNow) {
		const recordedDuration =
			typeof patch.lastResyncDurationMs === "number" &&
			Number.isFinite(patch.lastResyncDurationMs)
				? Math.max(1, Math.round(patch.lastResyncDurationMs))
				: current.lastResyncDurationMs ?? ESTIMATED_RESYNC_MS;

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
		nextAttempt,
		delayMs,
	};
}
