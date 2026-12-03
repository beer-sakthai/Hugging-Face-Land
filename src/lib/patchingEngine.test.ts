import assert from "node:assert/strict";
import test from "node:test";
import {
	computeFleetMetrics,
	filterFleetServices,
	formatRawBackendRecord,
	generateWorkflowArtifact,
	normalizeBackendRecord,
	sliceWorkItemsIntoPRs,
	WORKFLOW_STEPS,
} from "./patchingEngine";
import { INITIAL_FLEET_SERVICES, INITIAL_HARDENING_TASKS } from "./seedData";
import type { DataSourceMode, PatchWorkflowConfig } from "../types";

const BASE_CONFIG: PatchWorkflowConfig = {
	serviceId: INITIAL_FLEET_SERVICES[0].id,
	canaryPercent: 15,
	soakSeconds: 2,
	requireApproval: true,
	revision: "v3-dual-source",
};

test("generateWorkflowArtifact produces valid line ranges for every workflow step", () => {
	const artifact = generateWorkflowArtifact(
		BASE_CONFIG,
		"openssl-edge-proxy",
		"CVE-2026-4108",
		"dual-write",
	);
	const totalLines = artifact.code.split("\n").length;

	for (const step of WORKFLOW_STEPS) {
		const range = artifact.lineRanges[step.name];
		assert.ok(range, `Expected line range for step "${step.name}"`);
		assert.ok(range[0] >= 1 && range[0] <= range[1] && range[1] <= totalLines);
	}
});

test("generateWorkflowArtifact switches approval step when requireApproval is false", () => {
	const gated = generateWorkflowArtifact(
		{ ...BASE_CONFIG, requireApproval: true },
		"openssl-edge-proxy",
		"CVE-2026-4108",
		"stream-v2",
	);
	const autoApproved = generateWorkflowArtifact(
		{ ...BASE_CONFIG, requireApproval: false },
		"openssl-edge-proxy",
		"CVE-2026-4108",
		"stream-v2",
	);

	assert.match(gated.code, /waitForEvent\('security approval'/);
	assert.match(autoApproved.code, /autoApproveLowRisk/);
});

test("data source adapters normalize legacy v1, dual-write, and stream v2 without breaking contracts", () => {
	const service = INITIAL_FLEET_SERVICES[0];
	const modes: DataSourceMode[] = ["legacy-v1", "dual-write", "stream-v2"];

	for (const mode of modes) {
		const raw = formatRawBackendRecord(service, mode);
		const normalized = normalizeBackendRecord(raw, mode);

		assert.equal(normalized.id, service.id);
		assert.equal(normalized.name, service.name);
		assert.equal(normalized.cveId, service.cveId);
		assert.equal(normalized.status, service.status);
		assert.equal(normalized.cvssScore, service.cvssScore);
		assert.equal(normalized.targetVersion, service.targetVersion);
	}
});

test("computeFleetMetrics and filterFleetServices accurately reflect service state", () => {
	const metrics = computeFleetMetrics(INITIAL_FLEET_SERVICES, []);
	assert.equal(metrics.totalServices, INITIAL_FLEET_SERVICES.length);
	assert.equal(metrics.openCriticalCount, 2);
	assert.equal(metrics.contractParityPct, 100);

	const criticalNeedsPatch = filterFleetServices(
		INITIAL_FLEET_SERVICES,
		"openssl",
		"needs-patch",
		"critical",
	);
	assert.equal(criticalNeedsPatch.length, 1);
	assert.equal(criticalNeedsPatch[0].name, "openssl-edge-proxy");
});

test("sliceWorkItemsIntoPRs respects maxLoc budget and preserves cross-service dependencies", () => {
	const prs = sliceWorkItemsIntoPRs(
		INITIAL_HARDENING_TASKS,
		"service-boundary",
		220,
	);

	assert.ok(prs.length >= 5);
	for (const pr of prs) {
		if (pr.taskIds.length > 1) {
			assert.ok(
				pr.totalDiffLines <= 220,
				`Multi-task PR ${pr.id} exceeded budget: ${pr.totalDiffLines}`,
			);
		}
	}

	const canaryPr = prs.find((pr) => pr.service === "canary-verifier");
	assert.ok(canaryPr);
	assert.ok(canaryPr.dependsOnPrNumbers.length > 0);
});
