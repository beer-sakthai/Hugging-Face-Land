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

test("runParityVerification confirms 100% parity across all stages and computes latency reduction", () => {
	const v1Check = runParityVerification(INITIAL_DASHBOARD_RECORDS, "legacy-v1");
	const dualCheck = runParityVerification(INITIAL_DASHBOARD_RECORDS, "dual-write");
	const v2Check = runParityVerification(INITIAL_DASHBOARD_RECORDS, "stream-v2");

	assert.equal(v1Check.mismatches, 0);
	assert.equal(dualCheck.parityPct, 100);
	assert.equal(v2Check.parityPct, 100);

	const v1Summary = computeMigrationParitySummary(
		INITIAL_DASHBOARD_RECORDS,
		INITIAL_MIGRATION_WORK_ITEMS,
		INITIAL_USER_WORKFLOWS,
		"legacy-v1",
	);
	const v2Summary = computeMigrationParitySummary(
		INITIAL_DASHBOARD_RECORDS,
		INITIAL_MIGRATION_WORK_ITEMS,
		INITIAL_USER_WORKFLOWS,
		"stream-v2",
	);

	assert.equal(v1Summary.latencyReductionPct, 0);
	assert.ok(v2Summary.activeP95LatencyMs < v1Summary.activeP95LatencyMs);
	assert.ok(v2Summary.latencyReductionPct >= 65);
	assert.equal(v2Summary.intactWorkflows, INITIAL_USER_WORKFLOWS.length);
});

test("filterDashboardRecords and buildCompatCsvExport preserve existing user search and export workflows", () => {
	const billingOnly = filterDashboardRecords(
		INITIAL_DASHBOARD_RECORDS,
		"quota",
		"Billing",
	);
	assert.equal(billingOnly.length, 1);
	assert.equal(billingOnly[0].id, "wdg-gpu-quota");

	const csv = buildCompatCsvExport(billingOnly, "stream-v2");
	assert.ok(csv.includes("widget_id,widget_name,domain,owner_team"));
	assert.ok(csv.includes("wdg-gpu-quota"));
	assert.ok(csv.includes(",stream-v2"));
});
