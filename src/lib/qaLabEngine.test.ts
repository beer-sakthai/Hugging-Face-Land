import assert from "node:assert/strict";
import test from "node:test";
import {
	buildMobileRunSteps,
	computeBenchmarkSummary,
	computeFlakeTriageStats,
	cutoffFromNormalizedY,
	filterFlakeTickets,
	INITIAL_FLAKE_TICKETS,
	noteFromNormalizedX,
} from "./qaLabEngine";

test("INITIAL_FLAKE_TICKETS contains exactly 43 tickets grouped across 3 core root causes", () => {
	const stats = computeFlakeTriageStats(INITIAL_FLAKE_TICKETS);
	assert.equal(stats.total, 43);
	assert.equal(stats.openCount, 43);
	assert.equal(stats.byCause["grpc-teardown"].total, 19);
	assert.equal(stats.byCause["runner-config"].total, 14);
	assert.equal(stats.byCause["shared-state"].total, 10);

	const sharedLeaks = filterFlakeTickets(
		INITIAL_FLAKE_TICKETS,
		"shared-state",
		"open",
		"",
	);
	assert.equal(sharedLeaks.length, 10);
});

test("computeBenchmarkSummary verifies CLI wrapper speedup and 3.0 hrs/wk staging savings", () => {
	const staging = computeBenchmarkSummary("staging-e2e");
	assert.equal(staging.weeklyQaHoursSaved, 3.0);
	assert.ok(staging.totalWrapperSec < staging.totalBaselineSec);
	assert.ok(staging.speedupFactor > 2.5);
	assert.ok(staging.timeSavedPct >= 60);
});

test("buildMobileRunSteps inserts ADB disconnect recovery steps when lease expiry is simulated", () => {
	const withRecovery = buildMobileRunSteps(true);
	const nominal = buildMobileRunSteps(false);

	assert.equal(withRecovery.length, 7);
	assert.equal(nominal.length, 4);
	assert.ok(withRecovery.some((s) => s.isFaultStep));
	assert.equal(withRecovery.filter((s) => s.isRecoveryStep).length, 2);
});

test("Canvas and Web Audio math maps normalized coordinates to valid pentatonic frequencies and filter cutoffs", () => {
	const low = noteFromNormalizedX(0.02);
	const high = noteFromNormalizedX(0.98);
	assert.equal(low.noteLabel, "C4");
	assert.equal(high.noteLabel, "A5");
	assert.ok(high.frequencyHz > low.frequencyHz);

	const bright = cutoffFromNormalizedY(0.05);
	const warm = cutoffFromNormalizedY(0.95);
	assert.ok(bright > warm);
	assert.ok(warm >= 260 && bright <= 5200);
});
