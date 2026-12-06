import test from "node:test";
import assert from "node:assert/strict";
import {
	INITIAL_DASHBOARD_RECORDS,
	INITIAL_MIGRATION_WORK_ITEMS,
	INITIAL_USER_WORKFLOWS,
	buildCompatCsvExport,
	computeMigrationParitySummary,
	filterDashboardRecords,
	formatRawPipelinePayload,
	getActiveLatencyMs,
	normalizePipelineRecord,
	runParityVerification,
	type MigrationStage,
} from "./dashboardMigrationEngine";

test("pipeline adapters round-trip legacy-v1, dual-write, and stream-v2 into identical canonical records", () => {
	const stages: MigrationStage[] = ["legacy-v1", "dual-write", "stream-v2"];

	for (const record of INITIAL_DASHBOARD_RECORDS) {
		const normalizedByStage = stages.map((stage) => {
			const raw = formatRawPipelinePayload(record, stage);
			return normalizePipelineRecord(raw, stage);
		});

		assert.deepEqual(normalizedByStage[0], record);
		assert.deepEqual(normalizedByStage[1], record);
		assert.deepEqual(normalizedByStage[2], record);
	}
});

test("normalizePipelineRecord handles unknown domains, invalid health codes, and sparse envelopes gracefully", () => {
	const legacyFallback = normalizePipelineRecord(
		{
			w_id: "wdg-sparse",
			w_domain_id: "UNKNOWN_DOMAIN",
			health_code: 99,
			p95_ms_v1: 420,
			synced_epoch_ms: 1700000000000,
		},
		"legacy-v1",
	);
	assert.equal(legacyFallback.id, "wdg-sparse");
	assert.equal(legacyFallback.domain, "Inference");
	assert.equal(legacyFallback.health, "nominal");
	assert.equal(legacyFallback.streamLatencyMs, 420);

	// Dual-write without primary_stream_v2 wrapper falls back to root object
	const dualFlat = normalizePipelineRecord(
		{
			widget: { id: "wdg-flat", displayName: "Flat Stream", activeUsers: 12 },
			telemetry: { throughputRpm: 500, errorRatePct: 0.25 },
		},
		"dual-write",
	);
	assert.equal(dualFlat.id, "wdg-flat");
	assert.equal(dualFlat.widgetName, "Flat Stream");
	assert.equal(dualFlat.domain, "Inference");
	assert.equal(dualFlat.requestsPerMin, 500);
	assert.equal(dualFlat.legacyLatencyMs, 0);

	// Completely empty stream-v2 payload yields safe defaults
	const emptyV2 = normalizePipelineRecord({}, "stream-v2");
	assert.equal(emptyV2.id, "");
	assert.equal(emptyV2.health, "nominal");
	assert.equal(emptyV2.activeUsers, 0);
});

test("runParityVerification, getActiveLatencyMs, and computeMigrationParitySummary cover all stages and empty records", () => {
	const sample = INITIAL_DASHBOARD_RECORDS[0];
	assert.equal(getActiveLatencyMs(sample, "legacy-v1"), sample.legacyLatencyMs);
	assert.equal(
		getActiveLatencyMs(sample, "dual-write"),
		Math.round(sample.streamLatencyMs * 1.48),
	);
	assert.equal(getActiveLatencyMs(sample, "stream-v2"), sample.streamLatencyMs);

	const v1Check = runParityVerification(INITIAL_DASHBOARD_RECORDS, "legacy-v1");
	const dualCheck = runParityVerification(INITIAL_DASHBOARD_RECORDS, "dual-write");
	const v2Check = runParityVerification(INITIAL_DASHBOARD_RECORDS, "stream-v2");
	const emptyCheck = runParityVerification([], "stream-v2");

	assert.equal(v1Check.mismatches, 0);
	assert.equal(dualCheck.parityPct, 100);
	assert.equal(v2Check.parityPct, 100);
	assert.deepEqual(emptyCheck, { checkedRecords: 0, mismatches: 0, parityPct: 100 });

	const v1Summary = computeMigrationParitySummary(
		INITIAL_DASHBOARD_RECORDS,
		INITIAL_MIGRATION_WORK_ITEMS,
		INITIAL_USER_WORKFLOWS,
		"legacy-v1",
	);
	const dualSummary = computeMigrationParitySummary(
		INITIAL_DASHBOARD_RECORDS,
		INITIAL_MIGRATION_WORK_ITEMS,
		INITIAL_USER_WORKFLOWS,
		"dual-write",
	);
	const v2Summary = computeMigrationParitySummary(
		INITIAL_DASHBOARD_RECORDS,
		INITIAL_MIGRATION_WORK_ITEMS,
		INITIAL_USER_WORKFLOWS,
		"stream-v2",
	);
	const emptySummary = computeMigrationParitySummary(
		[],
		INITIAL_MIGRATION_WORK_ITEMS,
		INITIAL_USER_WORKFLOWS,
		"stream-v2",
	);

	assert.equal(v1Summary.latencyReductionPct, 0);
	assert.ok(dualSummary.activeP95LatencyMs < v1Summary.activeP95LatencyMs);
	assert.ok(v2Summary.activeP95LatencyMs < dualSummary.activeP95LatencyMs);
	assert.ok(v2Summary.latencyReductionPct >= 65);
	assert.equal(v2Summary.intactWorkflows, INITIAL_USER_WORKFLOWS.length);
	assert.equal(emptySummary.activeP95LatencyMs, 0);
	assert.equal(emptySummary.latencyReductionPct, 0);
});

test("filterDashboardRecords and buildCompatCsvExport preserve domain, owner, health search, and CSV escaping", () => {
	assert.equal(
		filterDashboardRecords(INITIAL_DASHBOARD_RECORDS, "   ", "all").length,
		INITIAL_DASHBOARD_RECORDS.length,
	);

	const billingOnly = filterDashboardRecords(
		INITIAL_DASHBOARD_RECORDS,
		"quota",
		"Billing",
	);
	assert.equal(billingOnly.length, 1);
	assert.equal(billingOnly[0].id, "wdg-gpu-quota");

	const byOwnerTeam = filterDashboardRecords(
		INITIAL_DASHBOARD_RECORDS,
		"finops",
		"all",
	);
	assert.ok(byOwnerTeam.some((r) => r.id === "wdg-gpu-quota"));

	const byHealth = filterDashboardRecords(
		INITIAL_DASHBOARD_RECORDS,
		"watching",
		"all",
	);
	assert.ok(byHealth.length >= 1);
	assert.ok(byHealth.every((r) => r.health === "watching"));

	assert.equal(
		filterDashboardRecords(INITIAL_DASHBOARD_RECORDS, "no-such-widget", "all")
			.length,
		0,
	);

	const quotedRecord = {
		...billingOnly[0],
		widgetName: 'GPU "Quota" Ledger',
		ownerTeam: 'FinOps "Core"',
	};
	const csv = buildCompatCsvExport([quotedRecord], "stream-v2");
	assert.ok(csv.includes("widget_id,widget_name,domain,owner_team"));
	assert.ok(csv.includes('"GPU ""Quota"" Ledger"'));
	assert.ok(csv.includes('"FinOps ""Core"""'));
	assert.ok(csv.includes(",stream-v2"));
});

