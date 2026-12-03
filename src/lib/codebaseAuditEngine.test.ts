import test from "node:test";
import assert from "node:assert/strict";
import {
	computeBugAuditSummary,
	computeDecommissionSummary,
	computeFeatureRemovalSummary,
	evaluateSchedulerTtlEdgeCase,
	FEATURE_REMOVAL_PHASES,
	filterBugAuditTickets,
	INITIAL_BUG_AUDIT_TICKETS,
	INITIAL_FEATURE_REMOVAL_PRS,
	INITIAL_LEGACY_CALLER_REFS,
	INITIAL_LEGACY_DECOMMISSION_PRS,
	INITIAL_SCHEDULER_PRS,
	isLegacyPrUnblocked,
	SCHEDULER_FILTER_NODES,
} from "./codebaseAuditEngine";

test("INITIAL_BUG_AUDIT_TICKETS contains 134 bugs with 97 resolved/obsolete tickets linked to commits", () => {
	const summary = computeBugAuditSummary(INITIAL_BUG_AUDIT_TICKETS);
	assert.equal(summary.total, 134);
	assert.equal(summary.readyToCloseTotal, 97);
	assert.equal(summary.activeBugs, 37);
	assert.equal(summary.resolvedByCommit + summary.obsolete, 97);

	const closable = filterBugAuditTickets(
		INITIAL_BUG_AUDIT_TICKETS,
		"closable",
		"open",
		"",
	);
	assert.equal(closable.length, 97);
	for (const ticket of closable) {
		assert.ok(ticket.commitSha && ticket.commitSha.length >= 7);
	}
});

test("FEATURE_REMOVAL_PHASES spans >300 files and exactly 16,000 LOC removed across 4 phases", () => {
	const initial = computeFeatureRemovalSummary(
		FEATURE_REMOVAL_PHASES,
		INITIAL_FEATURE_REMOVAL_PRS,
	);
	assert.ok(initial.totalFiles > 300);
	assert.equal(initial.totalFiles, 312);
	assert.equal(initial.totalLoc, 16000);
	assert.equal(initial.removedLoc, 0);

	const allMerged = INITIAL_FEATURE_REMOVAL_PRS.map((pr) => ({
		...pr,
		status: "merged" as const,
	}));
	const completed = computeFeatureRemovalSummary(
		FEATURE_REMOVAL_PHASES,
		allMerged,
	);
	assert.equal(completed.removedLoc, 16000);
	assert.equal(completed.removedFiles, 312);
	assert.equal(completed.percentComplete, 100);
});

test("Legacy decommissioning tracks ~40,000 deprecated LOC and unblocks wave PRs once references decouple", () => {
	const summary = computeDecommissionSummary(
		INITIAL_LEGACY_CALLER_REFS,
		INITIAL_LEGACY_DECOMMISSION_PRS,
	);
	assert.ok(summary.totalDeprecatedLoc >= 40000);
	assert.equal(summary.remainingCallers, 4);
	assert.equal(
		isLegacyPrUnblocked(
			INITIAL_LEGACY_DECOMMISSION_PRS[0],
			INITIAL_LEGACY_CALLER_REFS,
		),
		true,
	);
	assert.equal(
		isLegacyPrUnblocked(
			INITIAL_LEGACY_DECOMMISSION_PRS[1],
			INITIAL_LEGACY_CALLER_REFS,
		),
		false,
	);

	const allDecoupled = INITIAL_LEGACY_CALLER_REFS.map((r) => ({
		...r,
		decoupled: true,
	}));
	assert.equal(
		isLegacyPrUnblocked(INITIAL_LEGACY_DECOMMISSION_PRS[2], allDecoupled),
		true,
	);
});

test("Scheduler call graph confirms 1 unreachable filter, 2 draft PRs, and TTL edge-case fix", () => {
	const unreachable = SCHEDULER_FILTER_NODES.filter(
		(n) => n.reachability === "unreachable",
	);
	assert.equal(unreachable.length, 1);
	assert.equal(unreachable[0].callers.length, 0);
	assert.equal(INITIAL_SCHEDULER_PRS.length, 2);

	const legacyBug = evaluateSchedulerTtlEdgeCase({
		ttlMode: "unset",
		ttlSeconds: 0,
		gracePeriodSeconds: 15,
		syncIntervalSeconds: 30,
		applyPatch: false,
	});
	assert.equal(legacyBug.wouldEvictPrematurely, true);
	assert.equal(legacyBug.riskLevel, "critical");

	const patched = evaluateSchedulerTtlEdgeCase({
		ttlMode: "unset",
		ttlSeconds: 0,
		gracePeriodSeconds: 15,
		syncIntervalSeconds: 30,
		applyPatch: true,
	});
	assert.equal(patched.wouldEvictPrematurely, false);
	assert.equal(patched.riskLevel, "safe");
});
