import test from "node:test";
import assert from "node:assert/strict";
import {
	auditSchedulingDiscrepancy,
	canFinalizeDocsPr,
	evaluateCapitalScenario,
	INDEXED_CAPITAL_MODEL,
	INFRA_PROGRAMS,
	INITIAL_DISCREPANCY_STATE,
	INITIAL_DOC_LINT_ERRORS,
	simulateTerritorySync,
	synthesizeMcpSummary,
} from "./bizOpsEngine";

test("Indexed capital model aggregates all 320 programs accurately across scenarios", () => {
	assert.equal(INFRA_PROGRAMS.length, 320);

	const baseline = evaluateCapitalScenario(INDEXED_CAPITAL_MODEL, "baseline");
	const accel = evaluateCapitalScenario(
		INDEXED_CAPITAL_MODEL,
		"accelerated-ai",
	);
	const powerCap = evaluateCapitalScenario(INDEXED_CAPITAL_MODEL, "power-cap");

	assert.equal(baseline.programCount, 320);
	assert.ok(Math.abs(baseline.deltaVsBaselineM) < 0.2);
	assert.ok(accel.totalCapexM > baseline.totalCapexM);
	assert.ok(powerCap.totalCapexM < baseline.totalCapexM);
	assert.equal(baseline.quarterlySeriesM.length, 6);
});

test("Public docs backlog tracks 12 linter errors and blocks PR finalization until all 12 are fixed", () => {
	assert.equal(INITIAL_DOC_LINT_ERRORS.length, 12);
	assert.equal(canFinalizeDocsPr(INITIAL_DOC_LINT_ERRORS), false);

	const resolvedAll = INITIAL_DOC_LINT_ERRORS.map((e) => ({
		...e,
		resolved: true,
	}));
	assert.equal(canFinalizeDocsPr(resolvedAll), true);
});

test("MCP context aggregator pulls citations from all selected connectors and computes time saved", () => {
	const brief = synthesizeMcpSummary(
		"capacity-risk",
		["issue-tracker", "eng-docs", "reporting-tables"],
		"EMEA Q4 Capacity",
	);
	assert.equal(brief.connectorsUsed.length, 3);
	assert.equal(brief.citations.length, 3);
	assert.ok(brief.manualMinutesSaved >= 30);
});

test("Scheduling discrepancy audit isolates concurrency & SQL fan-out bugs and verifies full fix", () => {
	const broken = auditSchedulingDiscrepancy(INITIAL_DISCREPANCY_STATE);
	assert.equal(broken.doubleBookedSlots, 3);
	assert.equal(broken.phantomHoursOvercount, 14.5);
	assert.equal(broken.status, "discrepancy-active");

	const fixed = auditSchedulingDiscrepancy({
		concurrencyLockApplied: true,
		sqlCteFixApplied: true,
		deployedToProd: true,
		deployedAt: Date.now(),
	});
	assert.equal(fixed.doubleBookedSlots, 0);
	assert.equal(fixed.phantomHoursOvercount, 0);
	assert.equal(fixed.status, "verified-clean");
});

test("Regional territory sync reproduces offset pagination bug and resolves 100% with keyset cursor", () => {
	const buggy = simulateTerritorySync("offset-bug");
	assert.equal(buggy.recordsExpected, 142);
	assert.equal(buggy.skippedRows, 18);
	assert.equal(buggy.duplicateRows, 6);

	const fixed = simulateTerritorySync("cursor-fixed");
	assert.equal(fixed.recordsExpected, 142);
	assert.equal(fixed.recordsSynced, 142);
	assert.equal(fixed.skippedRows, 0);
	assert.equal(fixed.duplicateRows, 0);
});
