import test from "node:test";
import assert from "node:assert/strict";
import {
	initialWorkflowState,
	workflowReducer,
} from "./useWorkflowWebSocket";
import type { WorkflowUpdateMessage } from "../types";

test("workflowReducer toggles wsConnected on CONNECTED and DISCONNECTED without losing workflow state", () => {
	const connected = workflowReducer(initialWorkflowState, { type: "CONNECTED" });
	assert.equal(connected.wsConnected, true);
	assert.equal(connected.workflowStatus, "idle");

	const disconnected = workflowReducer(connected, { type: "DISCONNECTED" });
	assert.equal(disconnected.wsConnected, false);
});

test("workflowReducer applies UPDATE snapshots and cleanly restores defaults on RESET", () => {
	const snapshot: WorkflowUpdateMessage = {
		type: "workflow_update",
		instanceId: "wf-123",
		serviceId: "svc-auth",
		serviceName: "Auth Gateway",
		cveId: "CVE-2026-0001",
		currentStep: "verify-canary",
		stepStatuses: {
			"triage-cve": "completed",
			"verify-canary": "running",
		},
		workflowStatus: "running",
		logs: [
			{
				id: "log-1",
				timestamp: 1796374800000,
				stepName: "triage-cve",
				status: "completed",
				message: "Validated CVE patch scope",
			},
		],
		sourceMode: "dual-write",
		config: {
			serviceId: "svc-auth",
			canaryPercent: 15,
			soakSeconds: 1,
			requireApproval: true,
			revision: "v3-dual-source",
		},
		startedAt: 1796374799000,
		decisionNote: "Approved by release captain",
	};

	const connected = workflowReducer(initialWorkflowState, { type: "CONNECTED" });
	const updated = workflowReducer(connected, {
		type: "UPDATE",
		payload: snapshot,
	});

	assert.equal(updated.wsConnected, true);
	assert.equal(updated.instanceId, "wf-123");
	assert.equal(updated.serviceName, "Auth Gateway");
	assert.equal(updated.currentStep, "verify-canary");
	assert.equal(updated.workflowStatus, "running");
	assert.equal(updated.logs.length, 1);
	assert.equal(updated.decisionNote, "Approved by release captain");

	const reset = workflowReducer(updated, { type: "RESET" });
	assert.equal(reset.instanceId, null);
	assert.equal(reset.workflowStatus, "idle");
	assert.equal(reset.wsConnected, false);
	assert.deepEqual(reset.logs, []);
	assert.notEqual(reset.stepStatuses, initialWorkflowState.stepStatuses);
});
