import test from "node:test";
import assert from "node:assert/strict";
import {
	DEFAULT_QUICK_ACTIONS_STATE,
	DEGRADED_LATENCY_THRESHOLD_MS,
	ESTIMATED_RESYNC_MS,
	MAX_RESYNC_ERROR_LOG,
	MAX_RESYNC_HISTORY,
	MAX_RESYNC_RETRIES,
	RECENT_AVG_ALERT_THRESHOLD_MS,
	RECENT_WINDOW_RUNS,
	RESYNC_ERROR_LOG_AUTOSCROLL_STORAGE_KEY,
	RESYNC_PIPELINE_STAGES,
	STABILITY_CRITICAL_FAILURE_THRESHOLD,
	STABILITY_WARNING_FAILURE_THRESHOLD,
	analyzeResyncLatencyTrend,
	appendResyncErrorLog,
	appendResyncSample,
	applyQuickActionUpdate,
	classifyResyncSampleStatus,
	computeInterpolatedResyncProgress,
	computeNextSyncStatus,
	computeQuantile,
	computeResyncRetryDecision,
	computeStageLatencyDistributions,
	createSeedCiTestRun,
	createSeedResyncHistory,
	deriveStageDurationsMs,
	evaluateRecentResyncAlert,
	evaluateResyncFailureStability,
	formatCiRunClipboardSummary,
	formatErrorLogClipboardText,
	formatErrorLogTimestamp,
	formatRelativeSyncAge,
	formatResyncDuration,
	getPipelineStatusMeta,
	mergeResyncErrorLogs,
	normalizeCiTestRun,
	normalizeResyncErrorLog,
	parseAutoScrollPreference,
	refreshCiRunOnPipelineSync,
	sanitizeResyncErrorMessage,
	shouldAutoScrollToLatestLog,
	summarizeCiTestRun,
} from "./quickActionsEngine";

test("getPipelineStatusMeta maps Synced, Reconnecting, and Offline to metallic tokens, distinct icons, and accessible labels", () => {
	const synced = getPipelineStatusMeta("synced");
	assert.equal(synced.label, "Synced");
	assert.equal(synced.tone, "gold");
	assert.equal(synced.icon, "check-circle");
	assert.match(synced.a11ySummary, /Synced/i);
	assert.equal(synced.animate, false);

	const reconnecting = getPipelineStatusMeta("reconnecting");
	assert.equal(reconnecting.label, "Reconnecting");
	assert.equal(reconnecting.tone, "copper");
	assert.equal(reconnecting.icon, "refresh-cw");
	assert.match(reconnecting.a11ySummary, /Reconnecting/i);
	assert.equal(reconnecting.animate, true);

	const offline = getPipelineStatusMeta("offline");
	assert.equal(offline.label, "Offline");
	assert.equal(offline.tone, "silver");
	assert.equal(offline.icon, "wifi-off");
	assert.match(offline.a11ySummary, /Offline/i);
	assert.equal(offline.animate, false);

	// Ensure every sync status has a strictly unique icon identifier for non-color visual identification
	const icons = new Set([synced.icon, reconnecting.icon, offline.icon]);
	assert.equal(icons.size, 3);
});

test("applyQuickActionUpdate handles maintenance toggle, sync cycling, and immediate resync with bounded 10-sample history", () => {
	assert.equal(computeNextSyncStatus("synced"), "reconnecting");
	assert.equal(computeNextSyncStatus("reconnecting"), "offline");
	assert.equal(computeNextSyncStatus("offline"), "synced");

	const inMaint = applyQuickActionUpdate(DEFAULT_QUICK_ACTIONS_STATE, {
		maintenanceMode: true,
		syncStatus: "offline",
		autoRetryOnFailure: false,
	});
	assert.equal(inMaint.maintenanceMode, true);
	assert.equal(inMaint.syncStatus, "offline");
	assert.equal(inMaint.autoRetryOnFailure, false);
	assert.equal(inMaint.resyncHistory.length, MAX_RESYNC_HISTORY);

	const now = Date.parse("2026-12-01T19:00:00.000Z");
	const resynced = applyQuickActionUpdate(
		inMaint,
		{ resyncNow: true, lastResyncDurationMs: 1120 },
		now,
	);
	assert.equal(resynced.syncStatus, "synced");
	assert.equal(resynced.lastSyncedAt, now);
	assert.equal(resynced.lastResyncDurationMs, 1120);
	assert.equal(resynced.maintenanceMode, true);
	assert.equal(resynced.autoRetryOnFailure, false);
	assert.equal(resynced.resyncHistory.length, MAX_RESYNC_HISTORY);
	assert.equal(resynced.resyncHistory.at(-1)?.durationMs, 1120);
	assert.equal(resynced.resyncHistory.at(-1)?.status, "ok");

	const withErrorSample = applyQuickActionUpdate(
		resynced,
		{ failedResyncDurationMs: 1840 },
		now + 5_000,
	);
	assert.equal(withErrorSample.resyncHistory.length, MAX_RESYNC_HISTORY);
	assert.equal(withErrorSample.resyncHistory.at(-1)?.status, "error");
	assert.equal(withErrorSample.resyncHistory.at(-1)?.durationMs, 1840);
});

test("formatRelativeSyncAge produces concise human-readable sync timestamps", () => {
	const base = 1_700_000_000_000;
	assert.equal(formatRelativeSyncAge(base, base + 4_000), "just now");
	assert.equal(formatRelativeSyncAge(base, base + 35_000), "35s ago");
	assert.equal(formatRelativeSyncAge(base, base + 180_000), "3m ago");
	assert.equal(formatRelativeSyncAge(base, base + 7_200_000), "2h ago");
});

test("resync duration formatter, progress interpolator, and auto-retry policy enforce bounded retries", () => {
	assert.equal(RESYNC_PIPELINE_STAGES.at(-1)?.targetPct, 100);
	assert.ok(ESTIMATED_RESYNC_MS >= 800);
	assert.equal(formatResyncDuration(null), "—");
	assert.equal(formatResyncDuration(420), "420ms");
	assert.equal(formatResyncDuration(1240), "1.2s");

	assert.equal(computeInterpolatedResyncProgress(0, 0, 1000), 0);
	const mid = computeInterpolatedResyncProgress(500, 26, 1000);
	assert.ok(mid >= 45 && mid <= 60);
	assert.equal(computeInterpolatedResyncProgress(5000, 86, 1000), 96);
	assert.equal(computeInterpolatedResyncProgress(1100, 100, 1000), 100);

	// Auto-retry enabled: retries up to MAX_RESYNC_RETRIES with growing delay
	const retry1 = computeResyncRetryDecision(0, true);
	assert.equal(retry1.shouldRetry, true);
	assert.equal(retry1.nextAttempt, 1);
	assert.equal(retry1.delayMs, 800);

	const retry2 = computeResyncRetryDecision(1, true);
	assert.equal(retry2.shouldRetry, true);
	assert.equal(retry2.nextAttempt, 2);
	assert.equal(retry2.delayMs, 1600);

	const exhausted = computeResyncRetryDecision(MAX_RESYNC_RETRIES, true);
	assert.equal(exhausted.shouldRetry, false);

	// Auto-retry disabled: never retries
	const disabled = computeResyncRetryDecision(0, false);
	assert.equal(disabled.shouldRetry, false);
});

test("appendResyncSample and analyzeResyncLatencyTrend cap at 10 samples and flag network degradation", () => {
	const seeded = createSeedResyncHistory(1_700_000_000_000);
	assert.equal(seeded.length, 10);
	assert.equal(classifyResyncSampleStatus(950, false), "ok");
	assert.equal(
		classifyResyncSampleStatus(DEGRADED_LATENCY_THRESHOLD_MS, false),
		"degraded",
	);
	assert.equal(classifyResyncSampleStatus(400, true), "error");

	const baselineSummary = analyzeResyncLatencyTrend(seeded);
	assert.equal(baselineSummary.sampleCount, 10);
	assert.equal(baselineSummary.trend, "stable");
	assert.equal(baselineSummary.trendLabel, "Stable");
	assert.ok(baselineSummary.avgMs !== null && baselineSummary.avgMs > 900);
	assert.ok(
		baselineSummary.minMs !== null &&
			baselineSummary.maxMs !== null &&
			baselineSummary.minMs < baselineSummary.maxMs,
	);

	// Simulate rising latency / network degradation over last 3 resyncs
	let degradedHistory = seeded;
	degradedHistory = appendResyncSample(degradedHistory, {
		id: "s-11",
		timestamp: 1_700_000_100_000,
		durationMs: 1480,
	});
	degradedHistory = appendResyncSample(degradedHistory, {
		id: "s-12",
		timestamp: 1_700_000_200_000,
		durationMs: 1690,
	});
	assert.equal(degradedHistory.length, MAX_RESYNC_HISTORY);

	const degradedSummary = analyzeResyncLatencyTrend(degradedHistory);
	assert.equal(degradedSummary.trend, "degrading");
	assert.equal(degradedSummary.trendLabel, "Degrading");
	assert.equal(degradedSummary.latestMs, 1690);
	assert.ok(degradedSummary.deltaPct >= 18);
	assert.equal(degradedSummary.degradedCount, 2);

	const emptySummary = analyzeResyncLatencyTrend([]);
	assert.equal(emptySummary.sampleCount, 0);
	assert.equal(emptySummary.latestMs, null);
	assert.equal(emptySummary.trend, "stable");
});

test("deriveStageDurationsMs preserves explicit stage telemetry and falls back proportionally", () => {
	const explicit = {
		"checkpoint-cursor": 205,
		"hf-hub-sync": 412,
		"migration-parity": 298,
		"finalize-cache": 185,
	};
	assert.deepEqual(deriveStageDurationsMs(1100, explicit), explicit);

	const derived = deriveStageDurationsMs(1100);
	const derivedSum = RESYNC_PIPELINE_STAGES.reduce(
		(acc, s) => acc + (derived[s.id] ?? 0),
		0,
	);
	assert.equal(derivedSum, 1100);
	for (const stage of RESYNC_PIPELINE_STAGES) {
		assert.ok((derived[stage.id] ?? 0) > 0);
	}
});

test("computeQuantile and computeStageLatencyDistributions compute monotonic quartiles, shares, and bottleneck stage", () => {
	assert.equal(computeQuantile([100, 200, 300, 400, 500], 0.5), 300);
	assert.equal(computeQuantile([100, 200, 300, 400, 500], 0.25), 200);
	assert.equal(computeQuantile([100, 200, 300, 400, 500], 0.75), 400);

	const seeded = createSeedResyncHistory(1_700_000_000_000);
	// Every seeded sample has per-stage durations whose sum matches total durationMs
	for (const sample of seeded) {
		assert.ok(sample.stageDurationsMs);
		const stageSum = RESYNC_PIPELINE_STAGES.reduce(
			(acc, s) => acc + (sample.stageDurationsMs?.[s.id] ?? 0),
			0,
		);
		assert.equal(stageSum, sample.durationMs);
	}

	const dist = computeStageLatencyDistributions(seeded, "all");
	assert.equal(dist.sampleCount, 10);
	assert.equal(dist.totalRunsCount, 10);
	assert.equal(dist.stages.length, RESYNC_PIPELINE_STAGES.length);
	assert.equal(dist.runs.length, 10);
	assert.equal(dist.bottleneckStageId, "hf-hub-sync");
	assert.ok(dist.overallMedianMs !== null && dist.overallMedianMs > 900);
	assert.ok(
		dist.overallP95Ms !== null &&
			dist.overallMedianMs !== null &&
			dist.overallP95Ms >= dist.overallMedianMs,
	);

	let shareSum = 0;
	for (const stage of dist.stages) {
		assert.equal(stage.count, 10);
		assert.ok(stage.minMs <= stage.q1Ms);
		assert.ok(stage.q1Ms <= stage.medianMs);
		assert.ok(stage.medianMs <= stage.q3Ms);
		assert.ok(stage.q3Ms <= stage.p95Ms);
		assert.ok(stage.p95Ms <= stage.maxMs);
		assert.equal(stage.points.length, 10);
		shareSum += stage.shareOfTotalPct;
	}
	assert.equal(shareSum, 100);

	// Filtering for flagged runs when all runs are healthy returns clean empty distribution
	const flaggedOnly = computeStageLatencyDistributions(seeded, "flagged");
	assert.equal(flaggedOnly.sampleCount, 0);
	assert.equal(flaggedOnly.totalRunsCount, 10);
	assert.equal(flaggedOnly.runs.length, 0);

	// Appending a slow degraded run populates flagged filter and preserves explicit stages
	const withSpike = appendResyncSample(seeded, {
		id: "resync-spike",
		timestamp: 1_700_000_060_000,
		durationMs: 1620,
		stageDurationsMs: {
			"checkpoint-cursor": 250,
			"hf-hub-sync": 740,
			"migration-parity": 410,
			"finalize-cache": 220,
		},
	});
	const flaggedAfterSpike = computeStageLatencyDistributions(
		withSpike,
		"flagged",
	);
	assert.equal(flaggedAfterSpike.sampleCount, 1);
	assert.equal(flaggedAfterSpike.flaggedRunsCount, 1);
	const hubStage = flaggedAfterSpike.stages.find(
		(s) => s.stageId === "hf-hub-sync",
	);
	assert.equal(hubStage?.medianMs, 740);
	assert.equal(hubStage?.overBudgetCount, 1);
	assert.equal(hubStage?.health, "degraded");
});

test("evaluateRecentResyncAlert triggers copper alert only when last 3 runs average exceeds threshold", () => {
	assert.equal(RECENT_WINDOW_RUNS, 3);
	assert.equal(RECENT_AVG_ALERT_THRESHOLD_MS, 1200);

	// Empty and partial (<3 runs) windows stay inactive
	const emptyAlert = evaluateRecentResyncAlert([]);
	assert.equal(emptyAlert.active, false);
	assert.equal(emptyAlert.recentAvgMs, null);

	const partialAlert = evaluateRecentResyncAlert([
		{ id: "p1", timestamp: 1, durationMs: 1600, status: "degraded" },
		{ id: "p2", timestamp: 2, durationMs: 1700, status: "degraded" },
	]);
	assert.equal(partialAlert.active, false);
	assert.equal(partialAlert.recentAvgMs, 1650);

	// Seeded baseline stays below 1200ms threshold (avg of last 3 = 1148ms)
	const seeded = createSeedResyncHistory(1_700_000_000_000);
	const baselineAlert = evaluateRecentResyncAlert(seeded);
	assert.equal(baselineAlert.active, false);
	assert.ok(
		baselineAlert.recentAvgMs !== null &&
			baselineAlert.recentAvgMs <= RECENT_AVG_ALERT_THRESHOLD_MS,
	);
	assert.equal(baselineAlert.excessMs, 0);

	// Exactly at threshold (1200ms avg) is NOT alerting (strictly exceeds)
	const boundaryAlert = evaluateRecentResyncAlert([
		{ id: "b1", timestamp: 1, durationMs: 1150, status: "ok" },
		{ id: "b2", timestamp: 2, durationMs: 1200, status: "ok" },
		{ id: "b3", timestamp: 3, durationMs: 1250, status: "ok" },
	]);
	assert.equal(boundaryAlert.active, false);
	assert.equal(boundaryAlert.recentAvgMs, 1200);

	// Exceeding threshold across last 3 runs activates heuristic alert with excessMs
	const triggered = evaluateRecentResyncAlert([
		{ id: "a1", timestamp: 1, durationMs: 900, status: "ok" },
		{ id: "a2", timestamp: 2, durationMs: 1260, status: "ok" },
		{ id: "a3", timestamp: 3, durationMs: 1320, status: "ok" },
		{ id: "a4", timestamp: 4, durationMs: 1380, status: "ok" },
	]);
	assert.equal(triggered.active, true);
	assert.equal(triggered.recentAvgMs, 1320);
	assert.equal(triggered.excessMs, 120);

	// Custom threshold override
	const customAlert = evaluateRecentResyncAlert(seeded, 3, 1100);
	assert.equal(customAlert.active, true);
	assert.ok(customAlert.excessMs > 0);
});

test("evaluateResyncFailureStability maps resync failure counts to silver/gold/copper stability tiers", () => {
	assert.equal(STABILITY_WARNING_FAILURE_THRESHOLD, 1);
	assert.equal(STABILITY_CRITICAL_FAILURE_THRESHOLD, 3);

	// Empty and healthy baseline histories are stable (0 failures)
	const empty = evaluateResyncFailureStability([]);
	assert.equal(empty.tier, "stable");
	assert.equal(empty.tone, "silver");
	assert.equal(empty.failureCount, 0);
	assert.equal(empty.filledSegments, 0);
	assert.equal(empty.shortReadout, "Stable");

	const seeded = createSeedResyncHistory(1_700_000_000_000);
	const healthy = evaluateResyncFailureStability(seeded);
	assert.equal(healthy.tier, "stable");
	assert.equal(healthy.sampleCount, 10);
	assert.equal(healthy.failureCount, 0);

	// Slow degraded (non-error) runs do not count as hard failures
	const withDegradedOnly = appendResyncSample(seeded, {
		id: "slow-1",
		timestamp: 1_700_000_050_000,
		durationMs: 1650,
	});
	assert.equal(evaluateResyncFailureStability(withDegradedOnly).tier, "stable");

	// 1 failure -> warning (gold, 1 filled segment)
	const oneFail = appendResyncSample(seeded, {
		id: "err-1",
		timestamp: 1_700_000_060_000,
		durationMs: 1400,
		failed: true,
	});
	const warn1 = evaluateResyncFailureStability(oneFail);
	assert.equal(warn1.tier, "warning");
	assert.equal(warn1.tone, "gold");
	assert.equal(warn1.failureCount, 1);
	assert.equal(warn1.filledSegments, 1);
	assert.equal(warn1.shortReadout, "1 fail");

	// 2 failures -> warning (gold, 2 filled segments)
	const twoFails = appendResyncSample(oneFail, {
		id: "err-2",
		timestamp: 1_700_000_070_000,
		durationMs: 1520,
		failed: true,
	});
	const warn2 = evaluateResyncFailureStability(twoFails);
	assert.equal(warn2.tier, "warning");
	assert.equal(warn2.tone, "gold");
	assert.equal(warn2.failureCount, 2);
	assert.equal(warn2.filledSegments, 2);
	assert.equal(warn2.shortReadout, "2 fails");

	// 3+ failures -> critical (copper, 3/3 filled segments)
	const threeFails = appendResyncSample(twoFails, {
		id: "err-3",
		timestamp: 1_700_000_080_000,
		durationMs: 1710,
		failed: true,
	});
	const crit = evaluateResyncFailureStability(threeFails);
	assert.equal(crit.tier, "critical");
	assert.equal(crit.tone, "copper");
	assert.equal(crit.failureCount, 3);
	assert.equal(crit.filledSegments, 3);
	assert.equal(crit.shortReadout, "3 fails");

	// Only the most recent MAX_RESYNC_HISTORY (10) samples are evaluated
	const agedOut = [
		{ id: "old-err-1", timestamp: 1, durationMs: 1500, status: "error" as const },
		{ id: "old-err-2", timestamp: 2, durationMs: 1500, status: "error" as const },
		{ id: "old-err-3", timestamp: 3, durationMs: 1500, status: "error" as const },
		...seeded,
	];
	assert.equal(evaluateResyncFailureStability(agedOut).tier, "stable");
	assert.equal(evaluateResyncFailureStability(agedOut).failureCount, 0);

	// Custom thresholds work cleanly
	const customCrit = evaluateResyncFailureStability(twoFails, 1, 2);
	assert.equal(customCrit.tier, "critical");
	assert.equal(customCrit.filledSegments, 3);
});

test("resync error history log captures newest 5 failures with sanitized messages, UTC timestamps, deduplication, and clearing", () => {
	assert.equal(MAX_RESYNC_ERROR_LOG, 5);
	assert.deepEqual(DEFAULT_QUICK_ACTIONS_STATE.errorLog, []);

	// Message sanitization collapses whitespace, defaults empty input, and truncates overly long messages
	assert.equal(
		sanitizeResyncErrorMessage("  Stream   timed\nout\t "),
		"Stream timed out",
	);
	assert.equal(
		sanitizeResyncErrorMessage("   "),
		"Pipeline re-sync failed due to an unexpected stream error.",
	);
	const longMsg = "X".repeat(300);
	assert.equal(sanitizeResyncErrorMessage(longMsg).length, 240);
	assert.ok(sanitizeResyncErrorMessage(longMsg).endsWith("..."));

	// Timestamp formatter returns deterministic UTC timestamps
	assert.equal(
		formatErrorLogTimestamp(Date.parse("2026-12-04T09:05:07.000Z")),
		"2026-12-04 09:05:07 UTC",
	);
	assert.equal(formatErrorLogTimestamp(Number.NaN), "—");

	// Appending 7 failures caps strictly at 5 newest entries in newest-first order
	const baseTime = Date.parse("2026-12-04T10:00:00.000Z");
	let state = DEFAULT_QUICK_ACTIONS_STATE;
	for (let i = 1; i <= 7; i++) {
		state = applyQuickActionUpdate(
			state,
			{
				failedResyncDurationMs: 900 + i * 100,
				failedResyncMessage: `Failure #${i}: Upstream shard timeout`,
				failedStageId: "hf-hub-sync",
				failedStageLabel: "Refreshing HF Hub & ecosystem",
				failedAttempt: i % 3,
			},
			baseTime + i * 15_000,
		);
	}

	assert.equal(state.errorLog.length, MAX_RESYNC_ERROR_LOG);
	assert.equal(
		state.errorLog[0].message,
		"Failure #7: Upstream shard timeout",
	);
	assert.equal(
		state.errorLog[4].message,
		"Failure #3: Upstream shard timeout",
	);
	assert.equal(state.errorLog[0].stageLabel, "Refreshing HF Hub & ecosystem");
	assert.equal(state.errorLog[0].durationMs, 1600);
	assert.ok(state.errorLog[0].timestamp > state.errorLog[1].timestamp);

	// Subsequent healthy resync preserves the persistent error log for debugging
	const afterRecovery = applyQuickActionUpdate(
		state,
		{ resyncNow: true, lastResyncDurationMs: 980 },
		baseTime + 200_000,
	);
	assert.equal(afterRecovery.syncStatus, "synced");
	assert.equal(afterRecovery.errorLog.length, MAX_RESYNC_ERROR_LOG);

	// Merge deduplicates identical entries across server and local fallback logs
	const extraLocal = appendResyncErrorLog([], {
		id: state.errorLog[0].id,
		timestamp: state.errorLog[0].timestamp,
		message: state.errorLog[0].message,
	});
	const merged = mergeResyncErrorLogs(afterRecovery.errorLog, extraLocal);
	assert.equal(merged.length, MAX_RESYNC_ERROR_LOG);
	assert.equal(
		merged.filter((e) => e.id === state.errorLog[0].id).length,
		1,
	);

	// Normalization safely filters invalid persisted JSON entries
	const normalized = normalizeResyncErrorLog([
		null,
		{ bad: true },
		{ timestamp: baseTime + 5_000, message: "Valid failure" },
	]);
	assert.equal(normalized.length, 1);
	assert.equal(normalized[0].message, "Valid failure");

	// Clearing resets errorLog to empty while preserving latency history
	const cleared = applyQuickActionUpdate(afterRecovery, {
		clearErrorLog: true,
	});
	assert.deepEqual(cleared.errorLog, []);
	assert.equal(cleared.resyncHistory.length, MAX_RESYNC_HISTORY);
});

test("parseAutoScrollPreference and shouldAutoScrollToLatestLog govern error log auto-scroll locking", () => {
	assert.equal(
		RESYNC_ERROR_LOG_AUTOSCROLL_STORAGE_KEY,
		"hfl-pipeline-error-log-autoscroll",
	);

	assert.equal(parseAutoScrollPreference("true"), true);
	assert.equal(parseAutoScrollPreference("false"), false);
	assert.equal(parseAutoScrollPreference("1", false), true);
	assert.equal(parseAutoScrollPreference("0", true), false);
	assert.equal(parseAutoScrollPreference(true, false), true);
	assert.equal(parseAutoScrollPreference(false, true), false);
	assert.equal(parseAutoScrollPreference(null, true), true);
	assert.equal(parseAutoScrollPreference("unexpected", false), false);

	// Does not auto-scroll when modal is closed, toggle is disabled, or list is empty
	assert.equal(
		shouldAutoScrollToLatestLog({
			enabled: true,
			wasEnabled: true,
			modalOpen: false,
			previousLatestId: "err-1",
			nextLatestId: "err-2",
		}),
		false,
	);
	assert.equal(
		shouldAutoScrollToLatestLog({
			enabled: false,
			wasEnabled: false,
			modalOpen: true,
			previousLatestId: "err-1",
			nextLatestId: "err-2",
		}),
		false,
	);
	assert.equal(
		shouldAutoScrollToLatestLog({
			enabled: true,
			wasEnabled: false,
			modalOpen: true,
			previousLatestId: null,
			nextLatestId: null,
		}),
		false,
	);

	// Auto-scrolls when enabled and a new latest entry arrives
	assert.equal(
		shouldAutoScrollToLatestLog({
			enabled: true,
			wasEnabled: true,
			modalOpen: true,
			previousLatestId: "err-1",
			nextLatestId: "err-2",
		}),
		true,
	);

	// Does not re-scroll on unrelated re-renders when latest entry is unchanged
	assert.equal(
		shouldAutoScrollToLatestLog({
			enabled: true,
			wasEnabled: true,
			modalOpen: true,
			previousLatestId: "err-2",
			nextLatestId: "err-2",
		}),
		false,
	);

	// Immediately locks back to latest entry when user toggles auto-scroll from OFF to ON
	assert.equal(
		shouldAutoScrollToLatestLog({
			enabled: true,
			wasEnabled: false,
			modalOpen: true,
			previousLatestId: "err-2",
			nextLatestId: "err-2",
		}),
		true,
	);

	// Clipboard formatter produces clean diagnostic line with optional metadata
	assert.equal(
		formatErrorLogClipboardText({
			id: "e1",
			timestamp: Date.parse("2026-12-04T14:15:30.000Z"),
			stageLabel: "HF Hub Sync",
			durationMs: 1420,
			attempt: 2,
			message: "Upstream shard timed out",
		}),
		"[2026-12-04 14:15:30 UTC] [HF Hub Sync] (1.4s) [Retry #2] Upstream shard timed out",
	);
	assert.equal(
		formatErrorLogClipboardText({
			id: "e2",
			timestamp: Date.parse("2026-12-04T14:16:00.000Z"),
			message: "Connection reset",
		}),
		"[2026-12-04 14:16:00 UTC] Connection reset",
	);
});

test("CI test run metrics normalize safely, summarize pass/fail states, and synchronize with pipeline resyncs", () => {
	const baseTime = Date.parse("2026-12-04T10:30:00.000Z");
	const seeded = createSeedCiTestRun(baseTime);
	assert.equal(seeded.status, "passed");
	assert.equal(seeded.failed, 0);
	assert.equal(seeded.passed, seeded.total);
	assert.equal(seeded.passRatePct, 100);
	assert.equal(seeded.suites.length, 5);

	const seededSummary = summarizeCiTestRun(seeded);
	assert.equal(seededSummary.statusLabel, "Passing");
	assert.equal(seededSummary.tone, "gold");
	assert.equal(seededSummary.compactReadout, `${seeded.passed}/${seeded.total}`);
	assert.equal(seededSummary.passRateLabel, "100.0%");
	assert.equal(seededSummary.isSynced, true);

	// Normalization handles failing and skipped suites accurately and ignores corrupt data
	const failingRun = normalizeCiTestRun(
		{
			runNumber: 4900,
			branch: "feat/ci-sync",
			commitSha: "f12ab89",
			completedAt: baseTime,
			syncedWithPipelineAt: baseTime,
			suites: [
				{
					id: "s-1",
					name: "Controllers",
					passed: 18,
					failed: 2,
					skipped: 0,
					durationMs: 2100,
				},
				{
					id: "s-2",
					name: "Domain",
					passed: 30,
					failed: 0,
					skipped: 1,
					durationMs: 1200,
				},
			],
		},
		baseTime,
	);
	assert.equal(failingRun.status, "failed");
	assert.equal(failingRun.passed, 48);
	assert.equal(failingRun.failed, 2);
	assert.equal(failingRun.skipped, 1);
	assert.equal(failingRun.total, 51);
	assert.equal(failingRun.passRatePct, 94.1);

	const failingSummary = summarizeCiTestRun(failingRun);
	assert.equal(failingSummary.statusLabel, "Failing");
	assert.equal(failingSummary.tone, "copper");
	assert.equal(failingSummary.compactReadout, "48/51 · 2 fail");

	// Corrupt input gracefully falls back to seeded defaults
	const fallbackRun = normalizeCiTestRun("not-an-object", baseTime);
	assert.equal(fallbackRun.runNumber, seeded.runNumber);
	assert.equal(fallbackRun.total, seeded.total);

	// Pipeline resync refreshes CI run number & syncedWithPipelineAt timestamp
	const syncedAt = baseTime + 90_000;
	const refreshed = refreshCiRunOnPipelineSync(seeded, syncedAt, 1080);
	assert.equal(refreshed.runNumber, seeded.runNumber + 1);
	assert.equal(refreshed.runId, `ci-run-${seeded.runNumber + 1}`);
	assert.equal(refreshed.syncedWithPipelineAt, syncedAt);

	// applyQuickActionUpdate integrates resyncNow and ciRunUpdate cleanly
	const afterResync = applyQuickActionUpdate(
		DEFAULT_QUICK_ACTIONS_STATE,
		{ resyncNow: true, lastResyncDurationMs: 1050 },
		syncedAt,
	);
	assert.equal(
		afterResync.latestCiRun.runNumber,
		DEFAULT_QUICK_ACTIONS_STATE.latestCiRun.runNumber + 1,
	);
	assert.equal(afterResync.latestCiRun.syncedWithPipelineAt, syncedAt);

	const afterCiPatch = applyQuickActionUpdate(
		afterResync,
		{
			ciRunUpdate: {
				runNumber: 5001,
				branch: "release/v2",
				commitSha: "9d8e7f6",
				suites: [
					{
						id: "smoke",
						name: "Release Smoke",
						passed: 9,
						failed: 1,
						skipped: 0,
						durationMs: 850,
					},
				],
			},
		},
		syncedAt + 5_000,
	);
	assert.equal(afterCiPatch.latestCiRun.runNumber, 5001);
	assert.equal(afterCiPatch.latestCiRun.status, "failed");
	assert.equal(afterCiPatch.latestCiRun.failed, 1);

	const report = formatCiRunClipboardSummary(afterCiPatch.latestCiRun);
	assert.match(report, /\[CI #5001 · release\/v2@9d8e7f6\] Failing: 9 passed, 1 failed/);
	assert.match(report, /Release Smoke: 9 passed, 1 failed/);
});

