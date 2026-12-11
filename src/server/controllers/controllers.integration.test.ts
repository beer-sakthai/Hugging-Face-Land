import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import express from "express";
import { createWorkspaceStateStore } from "../services/workspaceStateStore";
import {
	apiErrorHandler,
	apiNotFoundHandler,
	requestContextAndSecurityHeaders,
} from "../middleware/apiHardening";
import { createQuickActionsRouter } from "./quickActionsController";
import { createDashboardMigrationRouter } from "./dashboardMigrationController";
import { createDesignDocsRouter } from "./designDocsController";
import { createHfEcosystemRouter } from "./hfEcosystemController";
import { createBlueprintAnalysisRouter } from "./blueprintAnalysisController";
import type {
	BlueprintAiAnalysisResult,
	BlueprintAutoFixResponse,
	BlueprintTestRunSummary,
	SuggestScenariosResponse,
} from "../../lib/blueprintTestSuggester";
import type { QuickActionsState } from "../../lib/quickActionsEngine";
import type { DashboardMigrationStatePayload } from "../../lib/dashboardMigrationEngine";
import type {
	DesignDocRecord,
	DesignDocsStudioPayload,
} from "../../lib/designDocsEngine";

async function startTestServer(tempDir: string) {
	const store = createWorkspaceStateStore(tempDir);
	const app = express();
	app.use(requestContextAndSecurityHeaders);
	app.use(express.json({ limit: "256kb" }));
	app.use("/api/quick-actions", createQuickActionsRouter(store));
	app.use("/api/dashboard-migration", createDashboardMigrationRouter(store));
	app.use("/api/design-docs", createDesignDocsRouter(store));
	app.use("/api/hf/ecosystem", createHfEcosystemRouter(store));
	app.use("/api", apiNotFoundHandler);
	app.use(apiErrorHandler);

	const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
		const s = app.listen(0, "127.0.0.1", () => resolve(s));
	});
	const { port } = server.address() as AddressInfo;
	const baseUrl = `http://127.0.0.1:${port}`;

	const close = () =>
		new Promise<void>((resolve, reject) => {
			server.close((err) => (err ? reject(err) : resolve()));
		});

	return { baseUrl, close, store };
}

test("QuickActionsController: validates PATCH updates, persists state across restarts, and streams SSE resync", async (t) => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-ctrl-"));
	t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

	const srv = await startTestServer(tempDir);
	t.after(async () => {
		await srv.close();
	});

	// GET initial state
	const initialRes = await fetch(`${srv.baseUrl}/api/quick-actions/state`);
	assert.equal(initialRes.status, 200);
	assert.ok(initialRes.headers.get("x-request-id"));
	const initialState = (await initialRes.json()) as QuickActionsState;
	assert.equal(initialState.syncStatus, "synced");
	assert.equal(initialState.maintenanceMode, false);

	// PATCH invalid payload -> 400
	const badPatch = await fetch(`${srv.baseUrl}/api/quick-actions/state`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ syncStatus: "broken-status" }),
	});
	assert.equal(badPatch.status, 400);
	const badBody = (await badPatch.json()) as { error: { code: string } };
	assert.equal(badBody.error.code, "INVALID_QUICK_ACTION");

	// PATCH valid maintenance + reconnecting status
	const toggleRes = await fetch(`${srv.baseUrl}/api/quick-actions/state`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			maintenanceMode: true,
			syncStatus: "reconnecting",
		}),
	});
	assert.equal(toggleRes.status, 200);
	const toggled = (await toggleRes.json()) as QuickActionsState;
	assert.equal(toggled.maintenanceMode, true);
	assert.equal(toggled.syncStatus, "reconnecting");

	// PATCH failure log entry
	const patchRes = await fetch(`${srv.baseUrl}/api/quick-actions/state`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			failedResyncDurationMs: 1450,
			failedResyncMessage: "Replica cursor timed out",
			failedStageLabel: "Validate parity",
			failedAttempt: 2,
		}),
	});
	assert.equal(patchRes.status, 200);
	const patched = (await patchRes.json()) as QuickActionsState;
	assert.equal(patched.maintenanceMode, true);
	assert.equal(patched.errorLog.length, 1);
	assert.equal(patched.errorLog[0].message, "Replica cursor timed out");

	// Re-mount router against same tempDir: transient "reconnecting" resets to "synced", errorLog persists
	const srv2 = await startTestServer(tempDir);
	t.after(async () => {
		await srv2.close();
	});
	const reloadedRes = await fetch(`${srv2.baseUrl}/api/quick-actions/state`);
	const reloaded = (await reloadedRes.json()) as QuickActionsState;
	assert.equal(reloaded.syncStatus, "synced");
	assert.equal(reloaded.maintenanceMode, true);
	assert.equal(reloaded.errorLog.length, 1);

	// Clear error log
	const clearRes = await fetch(`${srv2.baseUrl}/api/quick-actions/state`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ clearErrorLog: true }),
	});
	assert.equal(clearRes.status, 200);
	const cleared = (await clearRes.json()) as QuickActionsState;
	assert.equal(cleared.errorLog.length, 0);

	// POST /resync SSE stream with priorFailures
	const resyncRes = await fetch(`${srv2.baseUrl}/api/quick-actions/resync`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			priorFailures: [
				{
					durationMs: 920,
					timestamp: Date.now() - 5000,
					message: "Transient network reset",
					attempt: 1,
				},
			],
		}),
	});
	assert.equal(resyncRes.status, 200);
	assert.match(resyncRes.headers.get("content-type") ?? "", /text\/event-stream/);
	const sseText = await resyncRes.text();
	assert.match(sseText, /"type":"start"/);
	assert.match(sseText, /"type":"stage"/);
	assert.match(sseText, /"type":"done"/);

	const afterResync = (await (
		await fetch(`${srv2.baseUrl}/api/quick-actions/state`)
	).json()) as QuickActionsState;
	assert.equal(afterResync.syncStatus, "synced");
	assert.equal(afterResync.errorLog.length, 1);
	assert.equal(afterResync.errorLog[0].message, "Transient network reset");
	assert.equal(
		afterResync.latestCiRun.runNumber,
		initialState.latestCiRun.runNumber + 1,
	);
	assert.equal(afterResync.latestCiRun.status, "passed");

	// PATCH ciRunUpdate updates latest CI metrics and persists
	const ciPatchRes = await fetch(`${srv2.baseUrl}/api/quick-actions/state`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			ciRunUpdate: {
				runNumber: 5100,
				branch: "main",
				commitSha: "c0ffee1",
				suites: [
					{
						id: "s-int",
						name: "Integration Suite",
						passed: 19,
						failed: 1,
						skipped: 0,
						durationMs: 1450,
					},
				],
			},
		}),
	});
	assert.equal(ciPatchRes.status, 200);
	const afterCiPatch = (await ciPatchRes.json()) as QuickActionsState;
	assert.equal(afterCiPatch.latestCiRun.runNumber, 5100);
	assert.equal(afterCiPatch.latestCiRun.status, "failed");
	assert.equal(afterCiPatch.latestCiRun.passed, 19);
	assert.equal(afterCiPatch.latestCiRun.failed, 1);
});

test("QuickActionsController: GET /telemetry/stream delivers connected snapshot and live telemetry SSE frames", async (t) => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-sse-"));
	t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

	const srv = await startTestServer(tempDir);
	t.after(async () => {
		await srv.close();
	});

	const controller = new AbortController();
	const res = await fetch(
		`${srv.baseUrl}/api/quick-actions/telemetry/stream?intervalMs=800`,
		{ signal: controller.signal },
	);
	assert.equal(res.status, 200);
	assert.match(res.headers.get("content-type") ?? "", /text\/event-stream/);
	assert.ok(res.body);

	const reader = res.body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	const events: Array<{ type: string; streamedCount?: number; sample?: { id: string } }> = [];

	const deadline = Date.now() + 4500;
	try {
		while (Date.now() < deadline && events.length < 2) {
			const { value, done } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			const chunks = buffer.split("\n\n");
			buffer = chunks.pop() ?? "";
			for (const chunk of chunks) {
				const dataLine = chunk
					.split("\n")
					.find((line) => line.startsWith("data: "));
				if (!dataLine) continue;
				events.push(JSON.parse(dataLine.slice(6)));
			}
		}
	} finally {
		controller.abort();
		await reader.cancel().catch(() => {});
	}

	assert.ok(events.length >= 2, `Expected >=2 SSE frames, got ${events.length}`);
	assert.equal(events[0].type, "connected");
	assert.equal(events[1].type, "telemetry");
	assert.ok(events[1].sample?.id);
	assert.equal(events[1].streamedCount, 1);
});

test("QuickActionsController: enforces maxSubscribers cap with 503 and closes streams on shutdownSignal", async (t) => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "qa-sse-cap-"));
	t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

	const store = createWorkspaceStateStore(tempDir);
	const shutdownController = new AbortController();
	const app = express();
	app.use(express.json());
	app.use(
		"/api/quick-actions",
		createQuickActionsRouter(store, {
			maxSubscribers: 1,
			shutdownSignal: shutdownController.signal,
		}),
	);

	const server = http.createServer(app);
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	t.after(async () => {
		shutdownController.abort();
		await new Promise<void>((resolve) => server.close(() => resolve()));
	});

	const addr = server.address();
	const port = typeof addr === "object" && addr ? addr.port : 0;
	const baseUrl = `http://127.0.0.1:${port}`;

	// First subscriber connects and consumes initial snapshot
	const firstRes = await fetch(
		`${baseUrl}/api/quick-actions/telemetry/stream?intervalMs=5000`,
	);
	assert.equal(firstRes.status, 200);
	const reader = firstRes.body!.getReader();
	const firstChunk = await reader.read();
	assert.equal(firstChunk.done, false);

	// Second subscriber hits capacity limit -> 503 STREAM_CAPACITY_REACHED
	const secondRes = await fetch(
		`${baseUrl}/api/quick-actions/telemetry/stream?intervalMs=5000`,
	);
	assert.equal(secondRes.status, 503);
	const capPayload = (await secondRes.json()) as { error: { code: string } };
	assert.equal(capPayload.error.code, "STREAM_CAPACITY_REACHED");

	// Aborting shutdownSignal immediately terminates the open SSE stream cleanly
	shutdownController.abort();
	const afterShutdown = await reader.read();
	assert.equal(afterShutdown.done, true);
});

test("DashboardMigrationController: supports stage cutover, work-item updates, workflow checks, and reset", async (t) => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dm-ctrl-"));
	t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

	const srv = await startTestServer(tempDir);
	t.after(async () => {
		await srv.close();
	});

	const stateRes = await fetch(`${srv.baseUrl}/api/dashboard-migration/state`);
	assert.equal(stateRes.status, 200);
	const initial = (await stateRes.json()) as DashboardMigrationStatePayload;
	assert.equal(initial.stage, "dual-write");
	assert.ok(initial.records.length > 0);

	// Invalid stage -> 400
	const badStage = await fetch(`${srv.baseUrl}/api/dashboard-migration/stage`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ stage: "v99" }),
	});
	assert.equal(badStage.status, 400);

	// Switch to stream-v2
	const v2Res = await fetch(`${srv.baseUrl}/api/dashboard-migration/stage`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ stage: "stream-v2" }),
	});
	assert.equal(v2Res.status, 200);
	const v2State = (await v2Res.json()) as DashboardMigrationStatePayload;
	assert.equal(v2State.stage, "stream-v2");
	assert.equal(v2State.deprecationDaysRemaining, 0);

	// Work item PATCH validation & 404 & valid update
	const badStatus = await fetch(
		`${srv.baseUrl}/api/dashboard-migration/work-items/${initial.workItems[0].id}`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status: "invalid" }),
		},
	);
	assert.equal(badStatus.status, 400);

	const missingItem = await fetch(
		`${srv.baseUrl}/api/dashboard-migration/work-items/does-not-exist`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status: "verified" }),
		},
	);
	assert.equal(missingItem.status, 404);

	const patchItem = await fetch(
		`${srv.baseUrl}/api/dashboard-migration/work-items/${initial.workItems[0].id}`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status: "verified" }),
		},
	);
	assert.equal(patchItem.status, 200);

	// Parity sweep & workflow trigger (404 + 200)
	const parityRes = await fetch(
		`${srv.baseUrl}/api/dashboard-migration/verify-parity`,
		{ method: "POST" },
	);
	assert.equal(parityRes.status, 200);

	const missingWf = await fetch(
		`${srv.baseUrl}/api/dashboard-migration/workflows/unknown-wf/trigger`,
		{ method: "POST" },
	);
	assert.equal(missingWf.status, 404);

	const wfId = initial.workflows[0].id;
	const triggerRes = await fetch(
		`${srv.baseUrl}/api/dashboard-migration/workflows/${wfId}/trigger`,
		{ method: "POST" },
	);
	assert.equal(triggerRes.status, 200);
	const afterTrigger =
		(await triggerRes.json()) as DashboardMigrationStatePayload;
	const updatedWf = afterTrigger.workflows.find((w) => w.id === wfId);
	assert.equal(updatedWf?.runsPassed, initial.workflows[0].runsPassed + 1);

	// Complete cutover & reset
	const cutoverRes = await fetch(
		`${srv.baseUrl}/api/dashboard-migration/complete-cutover`,
		{ method: "POST" },
	);
	assert.equal(cutoverRes.status, 200);
	const cutoverState =
		(await cutoverRes.json()) as DashboardMigrationStatePayload;
	assert.equal(cutoverState.stage, "stream-v2");
	assert.ok(cutoverState.workItems.every((w) => w.status === "verified"));

	const resetRes = await fetch(`${srv.baseUrl}/api/dashboard-migration/reset`, {
		method: "POST",
	});
	assert.equal(resetRes.status, 200);
	const resetState = (await resetRes.json()) as DashboardMigrationStatePayload;
	assert.equal(resetState.stage, "legacy-v1");
	assert.equal(resetState.deprecationDaysRemaining, 14);
});

test("DesignDocsController: scans repo services, enforces alignment gate on approval, and manages review comments", async (t) => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "dd-ctrl-"));
	t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

	const srv = await startTestServer(tempDir);
	t.after(async () => {
		await srv.close();
	});

	const stateRes = await fetch(`${srv.baseUrl}/api/design-docs/state`);
	assert.equal(stateRes.status, 200);
	const initial = (await stateRes.json()) as DesignDocsStudioPayload;
	assert.ok(initial.schemas.length > 0);
	assert.ok(initial.services.length > 0);

	const scanRes = await fetch(`${srv.baseUrl}/api/design-docs/scan`, {
		method: "POST",
	});
	assert.equal(scanRes.status, 200);

	// Invalid create (too short / unknown schema) -> 400
	const badCreate = await fetch(`${srv.baseUrl}/api/design-docs/docs`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ title: "Hi", schemaIds: [] }),
	});
	assert.equal(badCreate.status, 400);

	const badSchemaCreate = await fetch(`${srv.baseUrl}/api/design-docs/docs`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			title: "Valid Title RFC",
			schemaIds: ["nonexistent-schema"],
		}),
	});
	assert.equal(badSchemaCreate.status, 400);

	// Create valid RFC
	const createRes = await fetch(`${srv.baseUrl}/api/design-docs/docs`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			title: "Stream Parity Telemetry RFC",
			templateId: "pipeline-architecture",
			schemaIds: [initial.schemas[0].id],
			serviceIds: [initial.services[0].id],
			author: "Taylor Kim",
		}),
	});
	assert.equal(createRes.status, 201);
	const createdPayload = (await createRes.json()) as {
		doc: DesignDocRecord;
		state: DesignDocsStudioPayload;
	};
	const docId = createdPayload.doc.id;
	assert.equal(createdPayload.doc.status, "draft");

	// Introduce severe drift so approval returns 409
	await fetch(`${srv.baseUrl}/api/design-docs/docs/${docId}`, {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			overview: "Uses batch_limit and legacy_v1_payload with approve_gate.",
			contractSection: "",
		}),
	});

	const blockedApprove = await fetch(
		`${srv.baseUrl}/api/design-docs/docs/${docId}`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status: "approved" }),
		},
	);
	assert.equal(blockedApprove.status, 409);

	// Sync interfaces cleans drifted symbols and regenerates contractSection
	const syncRes = await fetch(
		`${srv.baseUrl}/api/design-docs/docs/${docId}/sync-interfaces`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({}),
		},
	);
	assert.equal(syncRes.status, 200);
	const synced = (await syncRes.json()) as { doc: DesignDocRecord };
	assert.doesNotMatch(synced.doc.overview, /\bbatch_limit\b/);
	assert.match(synced.doc.overview, /\bbatch_size\b/);

	// Now approval succeeds
	const approveRes = await fetch(
		`${srv.baseUrl}/api/design-docs/docs/${docId}`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status: "approved" }),
		},
	);
	assert.equal(approveRes.status, 200);

	// Add and resolve review comment + 404 checks
	const commentRes = await fetch(
		`${srv.baseUrl}/api/design-docs/docs/${docId}/comments`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				category: "architecture",
				body: "Check retry jitter bounds in controller.",
			}),
		},
	);
	assert.equal(commentRes.status, 201);
	const commented = (await commentRes.json()) as { doc: DesignDocRecord };
	const commentId = commented.doc.comments[0].id;
	assert.equal(commented.doc.comments[0].resolved, false);

	const resolveRes = await fetch(
		`${srv.baseUrl}/api/design-docs/docs/${docId}/comments/${commentId}`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ resolved: true }),
		},
	);
	assert.equal(resolveRes.status, 200);
	const resolved = (await resolveRes.json()) as { doc: DesignDocRecord };
	assert.equal(resolved.doc.comments[0].resolved, true);

	const missingDoc = await fetch(
		`${srv.baseUrl}/api/design-docs/docs/missing-doc`,
		{
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ title: "Nope" }),
		},
	);
	assert.equal(missingDoc.status, 404);
});

test("HfEcosystemController & 404 handler: validates, deduplicates, persists, and resets stack selections", async (t) => {
	const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "eco-ctrl-"));
	t.after(() => fs.rmSync(tempDir, { recursive: true, force: true }));

	const srv = await startTestServer(tempDir);
	t.after(async () => {
		await srv.close();
	});

	// Unknown route hits apiNotFoundHandler
	const notFoundRes = await fetch(`${srv.baseUrl}/api/does-not-exist`);
	assert.equal(notFoundRes.status, 404);

	// Invalid tool ID -> 400 INVALID_STACK
	const badPut = await fetch(`${srv.baseUrl}/api/hf/ecosystem/stack`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ selectedIds: ["hub", "totally-fake-tool"] }),
	});
	assert.equal(badPut.status, 400);
	const badPutJson = (await badPut.json()) as { error: { code: string } };
	assert.equal(badPutJson.error.code, "INVALID_STACK");

	// Deduplicates valid tool IDs and persists
	const putRes = await fetch(`${srv.baseUrl}/api/hf/ecosystem/stack`, {
		method: "PUT",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ selectedIds: ["hub", "transformers", "hub", "xet"] }),
	});
	assert.equal(putRes.status, 200);
	const putJson = (await putRes.json()) as { selectedIds: string[] };
	assert.deepEqual(putJson.selectedIds, ["hub", "transformers", "xet"]);

	// Reset restores defaults
	const resetRes = await fetch(`${srv.baseUrl}/api/hf/ecosystem/stack/reset`, {
		method: "POST",
	});
	assert.equal(resetRes.status, 200);
	const resetJson = (await resetRes.json()) as { selectedIds: string[] };
	assert.ok(resetJson.selectedIds.length > 0);
	assert.notDeepEqual(resetJson.selectedIds, ["hub", "transformers", "xet"]);
});

test("BlueprintAnalysisController: validates payload, analyzes missing/low/adequate coverage via Gemini JSON client, and propagates errors", async (t) => {
	let mockBehavior: "missing" | "low" | "adequate" | "rate-limit" = "missing";

	const app = express();
	app.use(requestContextAndSecurityHeaders);
	app.use(express.json({ limit: "256kb" }));
	app.use(
		"/api/blueprint",
		createBlueprintAnalysisRouter({
			generateJson: async <T>() => {
				if (mockBehavior === "rate-limit") {
					const err = new Error("RESOURCE_EXHAUSTED quota exceeded") as Error & {
						status?: number;
					};
					err.status = 429;
					throw err;
				}
				if (mockBehavior === "missing") {
					return {
						model: "gemini-3.1-flash-lite",
						data: {
							hasTestFile: false,
							estimatedCoveragePct: 0,
							coverageLevel: "none",
							shouldSuggestTests: true,
							uncoveredSymbols: ["validate_batch_records"],
							suggestedTestCases: [
								"Filter empty text rows",
								"Reject records exceeding max_length",
							],
							summary:
								"No corresponding pytest file exists for validate_batch_records.",
							recommendedTestPath: "ml/data/test_inspect_dataset.py",
						} as T,
					};
				}
				if (mockBehavior === "low") {
					return {
						model: "gemini-3.1-flash-lite",
						data: {
							hasTestFile: true,
							estimatedCoveragePct: 38,
							coverageLevel: "low",
							shouldSuggestTests: true,
							uncoveredSymbols: ["sanitize_batch_metadata"],
							suggestedTestCases: [
								"Verify sanitize_batch_metadata drops invalid keys",
							],
							summary:
								"Existing test suite only covers 38%; sanitize_batch_metadata has no assertions.",
							recommendedTestPath: "ml/data/test_inspect_dataset.py",
						} as T,
					};
				}
				return {
					model: "gemini-3.1-flash-lite",
					data: {
						hasTestFile: true,
						estimatedCoveragePct: 92,
						coverageLevel: "adequate",
						shouldSuggestTests: false,
						uncoveredSymbols: [],
						suggestedTestCases: [],
						summary: "Existing pytest suite covers 92% of modified task node paths.",
						recommendedTestPath: "ml/data/test_inspect_dataset.py",
					} as T,
				};
			},
		}),
	);
	app.use("/api", apiNotFoundHandler);
	app.use(apiErrorHandler);

	const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
		const s = app.listen(0, "127.0.0.1", () => resolve(s));
	});
	t.after(
		() =>
			new Promise<void>((resolve, reject) => {
				server.close((err) => (err ? reject(err) : resolve()));
			}),
	);
	const { port } = server.address() as AddressInfo;
	const baseUrl = `http://127.0.0.1:${port}`;

	// 1. Invalid payload -> 400
	const badRes = await fetch(`${baseUrl}/api/blueprint/analyze-node`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ taskId: "" }),
	});
	assert.equal(badRes.status, 400);

	// 2. Missing test file -> 200 with coverageLevel "none" & shouldSuggestTests true
	mockBehavior = "missing";
	const missingRes = await fetch(`${baseUrl}/api/blueprint/analyze-node`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			previousCode: "def main():\n    pass\n",
			currentCode:
				"def main():\n    pass\ndef validate_batch_records(records):\n    return records\n",
			existingTestPath: null,
			existingTestCode: null,
		}),
	});
	assert.equal(missingRes.status, 200);
	const missingJson = (await missingRes.json()) as BlueprintAiAnalysisResult;
	assert.equal(missingJson.hasTestFile, false);
	assert.equal(missingJson.coverageLevel, "none");
	assert.equal(missingJson.estimatedCoveragePct, 0);
	assert.equal(missingJson.shouldSuggestTests, true);
	assert.deepEqual(missingJson.uncoveredSymbols, ["validate_batch_records"]);

	// 3. Existing test file with low coverage -> 200 with coverageLevel "low" & shouldSuggestTests true
	mockBehavior = "low";
	const lowRes = await fetch(`${baseUrl}/api/blueprint/analyze-node`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			previousCode: "def validate_batch_records(records):\n    return records\n",
			currentCode:
				"def validate_batch_records(records):\n    return records\ndef sanitize_batch_metadata(meta):\n    return meta\n",
			existingTestPath: "ml/data/test_inspect_dataset.py",
			existingTestCode: "def test_validate_batch_records():\n    assert True\n",
		}),
	});
	assert.equal(lowRes.status, 200);
	const lowJson = (await lowRes.json()) as BlueprintAiAnalysisResult;
	assert.equal(lowJson.hasTestFile, true);
	assert.equal(lowJson.coverageLevel, "low");
	assert.equal(lowJson.estimatedCoveragePct, 38);
	assert.equal(lowJson.shouldSuggestTests, true);
	assert.deepEqual(lowJson.uncoveredSymbols, ["sanitize_batch_metadata"]);

	// 4. Existing test file with adequate coverage -> 200 with shouldSuggestTests false
	mockBehavior = "adequate";
	const adequateRes = await fetch(`${baseUrl}/api/blueprint/analyze-node`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			previousCode: "def validate_batch_records(records):\n    return records\n",
			currentCode: "def validate_batch_records(records):\n    return list(records)\n",
			existingTestPath: "ml/data/test_inspect_dataset.py",
			existingTestCode:
				"def test_validate_batch_records():\n    assert validate_batch_records([]) == []\n",
		}),
	});
	assert.equal(adequateRes.status, 200);
	const adequateJson = (await adequateRes.json()) as BlueprintAiAnalysisResult;
	assert.equal(adequateJson.hasTestFile, true);
	assert.equal(adequateJson.coverageLevel, "adequate");
	assert.equal(adequateJson.estimatedCoveragePct, 92);
	assert.equal(adequateJson.shouldSuggestTests, false);

	// 5. Upstream Gemini rate limit propagates 429 cleanly (never faked)
	mockBehavior = "rate-limit";
	const errRes = await fetch(`${baseUrl}/api/blueprint/analyze-node`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			previousCode: "def main():\n    pass\n",
			currentCode: "def main():\n    return 1\n",
		}),
	});
	assert.equal(errRes.status, 429);
	const errJson = (await errRes.json()) as { code: string; error: string };
	assert.equal(errJson.code, "RATE_LIMITED");
});

test("BlueprintAnalysisController: auto-fix-coverage appends Gemini unit tests and run-tests executes verified suites", async (t) => {
	const app = express();
	app.use(requestContextAndSecurityHeaders);
	app.use(express.json({ limit: "256kb" }));
	app.use(
		"/api/blueprint",
		createBlueprintAnalysisRouter({
			generateJson: async <T>() => ({
				model: "gemini-3.1-flash-lite",
				data: {
					appendedTestCode:
						'from ml.data.inspect_dataset import normalize_split_tag\n\ndef test_normalize_split_tag_handles_whitespace() -> None:\n    assert normalize_split_tag("  Train ") == "train"\n',
					coveredSymbols: ["normalize_split_tag"],
					summary: "Appended pytest assertion for normalize_split_tag.",
				} as T,
			}),
		}),
	);
	app.use("/api", apiNotFoundHandler);
	app.use(apiErrorHandler);

	const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
		const s = app.listen(0, "127.0.0.1", () => resolve(s));
	});
	t.after(
		() =>
			new Promise<void>((resolve, reject) => {
				server.close((err) => (err ? reject(err) : resolve()));
			}),
	);
	const { port } = server.address() as AddressInfo;
	const baseUrl = `http://127.0.0.1:${port}`;

	// 1. Invalid auto-fix payload -> 400
	const badFix = await fetch(`${baseUrl}/api/blueprint/auto-fix-coverage`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ taskId: "" }),
	});
	assert.equal(badFix.status, 400);

	// 2. Append missing unit test to an existing pytest file
	const fixRes = await fetch(`${baseUrl}/api/blueprint/auto-fix-coverage`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			currentCode:
				"def main():\n    pass\ndef normalize_split_tag(tag: str) -> str:\n    return tag.strip().lower()\n",
			uncoveredSymbols: ["normalize_split_tag"],
			existingTestPath: "ml/data/test_inspect_dataset.py",
			existingTestCode:
				"import pytest\nfrom ml.data.inspect_dataset import main\n\ndef test_main_callable() -> None:\n    assert callable(main)\n",
		}),
	});
	assert.equal(fixRes.status, 200);
	const fixJson = (await fixRes.json()) as BlueprintAutoFixResponse;
	assert.equal(fixJson.appended, true);
	assert.equal(fixJson.addedTestCount, 1);
	assert.match(fixJson.suite.content, /def test_main_callable/);
	assert.match(fixJson.suite.content, /def test_normalize_split_tag_handles_whitespace/);

	// 3. Run All Tests executes both pytest verification and sandboxed node:test config suite
	const runRes = await fetch(`${baseUrl}/api/blueprint/run-tests`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			suites: [
				{
					taskId: fixJson.suite.taskId,
					taskTitle: "01. Dataset Pipeline",
					sourcePath: fixJson.suite.sourcePath,
					testPath: fixJson.suite.testPath,
					language: fixJson.suite.language,
					framework: fixJson.suite.framework,
					content: fixJson.suite.content,
					sourceCode:
						"def main():\n    pass\ndef normalize_split_tag(tag: str) -> str:\n    return tag.strip().lower()\n",
				},
				{
					taskId: "task-2",
					taskTitle: "02. Training",
					sourcePath: "ml/train/config.yaml",
					testPath: "ml/train/config_yaml.test.ts",
					language: "typescript",
					framework: "node:test",
					content:
						'import test from "node:test";\nimport assert from "node:assert/strict";\nconst CFG = "save_safetensors: true";\ntest("config enforces safetensors", () => {\n  assert.match(CFG, /save_safetensors/);\n});\n',
					sourceCode: "save_safetensors: true",
				},
			],
		}),
	});
	assert.equal(runRes.status, 200);
	const runJson = (await runRes.json()) as BlueprintTestRunSummary;
	assert.equal(runJson.status, "passed");
	assert.equal(runJson.totalSuites, 2);
	assert.equal(runJson.passed, 3);
	assert.equal(runJson.failed, 0);

	// 4. Failing assertion inside sandboxed node:test is caught honestly
	const failRunRes = await fetch(`${baseUrl}/api/blueprint/run-tests`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			suites: [
				{
					taskId: "task-2",
					taskTitle: "02. Training",
					sourcePath: "ml/train/config.yaml",
					testPath: "ml/train/config_yaml.test.ts",
					language: "typescript",
					framework: "node:test",
					content:
						'import test from "node:test";\nimport assert from "node:assert/strict";\ntest("broken assertion fails", () => {\n  assert.equal(1, 2);\n});\n',
					sourceCode: "save_safetensors: true",
				},
			],
		}),
	});
	assert.equal(failRunRes.status, 200);
	const failRunJson = (await failRunRes.json()) as BlueprintTestRunSummary;
	assert.equal(failRunJson.status, "failed");
	assert.equal(failRunJson.failed, 1);
});

test("BlueprintAnalysisController: suggest-scenarios validates payload, returns deduplicated edge cases, and propagates upstream errors", async (t) => {
	let failWithMissingKey = false;

	const app = express();
	app.use(requestContextAndSecurityHeaders);
	app.use(express.json({ limit: "256kb" }));
	app.use(
		"/api/blueprint",
		createBlueprintAnalysisRouter({
			generateJson: async <T>() => {
				if (failWithMissingKey) {
					throw new Error("GEMINI_API_KEY is not configured");
				}
				return {
					model: "gemini-3.1-flash-lite",
					data: {
						scenarios: [
							{
								title: "Already queued case",
								targetSymbol: "validate_batch_records",
								category: "empty",
								sampleInput: "[]",
								expectedBehavior: "Returns empty list cleanly",
							},
							{
								title: "Reject oversized UTF-8 payload exceeding max_length",
								targetSymbol: "validate_batch_records",
								category: "boundary",
								sampleInput: '[{"text": "x" * 2049}]',
								expectedBehavior: "Drops rows whose text exceeds max_length",
							},
							{
								title: "Handle non-string text values without crashing",
								targetSymbol: "validate_batch_records",
								category: "malformed",
								sampleInput: '[{"text": None}, {"text": 42}]',
								expectedBehavior: "Coerces or filters invalid rows safely",
							},
						],
						summary: "Identified 2 new boundary and malformed input edge cases.",
					} as T,
				};
			},
		}),
	);
	app.use("/api", apiNotFoundHandler);
	app.use(apiErrorHandler);

	const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
		const s = app.listen(0, "127.0.0.1", () => resolve(s));
	});
	t.after(
		() =>
			new Promise<void>((resolve, reject) => {
				server.close((err) => (err ? reject(err) : resolve()));
			}),
	);
	const { port } = server.address() as AddressInfo;
	const baseUrl = `http://127.0.0.1:${port}`;

	// 1. Invalid payload -> 400
	const badRes = await fetch(`${baseUrl}/api/blueprint/suggest-scenarios`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ taskId: "" }),
	});
	assert.equal(badRes.status, 400);

	// 2. Valid request deduplicates against existingScenarioTitles and normalizes fields
	const okRes = await fetch(`${baseUrl}/api/blueprint/suggest-scenarios`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			currentCode:
				"def validate_batch_records(records, max_length=2048):\n    return [r for r in records if len(str(r.get('text', ''))) <= max_length]\n",
			existingScenarioTitles: ["Already queued case"],
		}),
	});
	assert.equal(okRes.status, 200);
	const okJson = (await okRes.json()) as SuggestScenariosResponse;
	assert.equal(okJson.scenarios.length, 2);
	assert.equal(okJson.scenarios[0].category, "boundary");
	assert.equal(okJson.scenarios[0].status, "pending");
	assert.equal(okJson.scenarios[1].category, "malformed");
	assert.equal(okJson.model, "gemini-3.1-flash-lite");

	// 3. Upstream missing GEMINI_API_KEY propagates 503 cleanly
	failWithMissingKey = true;
	const errRes = await fetch(`${baseUrl}/api/blueprint/suggest-scenarios`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			currentCode: "def main():\n    pass\n",
		}),
	});
	assert.equal(errRes.status, 503);
	const errJson = (await errRes.json()) as { code: string; error: string };
	assert.equal(errJson.code, "MISSING_API_KEY");
});

test("BlueprintAnalysisController: runs analyze-node, auto-fix-coverage, suggest-scenarios, and run-tests completely keyless when GEMINI_API_KEY is unset", async (t) => {
	const originalKey = process.env.GEMINI_API_KEY;
	delete process.env.GEMINI_API_KEY;
	t.after(() => {
		if (originalKey !== undefined) {
			process.env.GEMINI_API_KEY = originalKey;
		}
	});

	const app = express();
	app.use(requestContextAndSecurityHeaders);
	app.use(express.json({ limit: "256kb" }));
	app.use("/api/blueprint", createBlueprintAnalysisRouter());
	app.use("/api", apiNotFoundHandler);
	app.use(apiErrorHandler);

	const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
		const s = app.listen(0, "127.0.0.1", () => resolve(s));
	});
	t.after(
		() =>
			new Promise<void>((resolve, reject) => {
				server.close((err) => (err ? reject(err) : resolve()));
			}),
	);
	const { port } = server.address() as AddressInfo;
	const baseUrl = `http://127.0.0.1:${port}`;

	const sampleCode =
		"export function scoreDatasetBatch(rows: string[]): number {\n  return rows.filter(Boolean).length;\n}\n";

	const analyzeRes = await fetch(`${baseUrl}/api/blueprint/analyze-node`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-keyless-1",
			taskTitle: "Keyless Dataset Scorer",
			filePath: "ml/data/scorer.ts",
			previousCode: "",
			currentCode: sampleCode,
		}),
	});
	assert.equal(analyzeRes.status, 200);
	const analysis = (await analyzeRes.json()) as BlueprintAiAnalysisResult;
	assert.equal(analysis.hasTestFile, false);
	assert.equal(analysis.shouldSuggestTests, true);
	assert.ok(analysis.uncoveredSymbols.includes("scoreDatasetBatch"));

	const autoFixRes = await fetch(`${baseUrl}/api/blueprint/auto-fix-coverage`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			taskId: "task-keyless-1",
			taskTitle: "Keyless Dataset Scorer",
			filePath: "ml/data/scorer.ts",
			currentCode: sampleCode,
			uncoveredSymbols: analysis.uncoveredSymbols,
		}),
	});
	assert.equal(autoFixRes.status, 200);
	const autoFix = (await autoFixRes.json()) as BlueprintAutoFixResponse;
	assert.ok(autoFix.addedTestCount >= 1);
	assert.ok(autoFix.suite.content.includes("scoreDatasetBatch"));

	const scenariosRes = await fetch(
		`${baseUrl}/api/blueprint/suggest-scenarios`,
		{
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				taskId: "task-keyless-1",
				taskTitle: "Keyless Dataset Scorer",
				filePath: "ml/data/scorer.ts",
				currentCode: sampleCode,
			}),
		},
	);
	assert.equal(scenariosRes.status, 200);
	const scenarios = (await scenariosRes.json()) as SuggestScenariosResponse;
	assert.ok(scenarios.scenarios.length >= 3);

	const runRes = await fetch(`${baseUrl}/api/blueprint/run-tests`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			suites: [
				{
					taskId: autoFix.suite.taskId,
					taskTitle: "Keyless Dataset Scorer",
					sourcePath: autoFix.suite.sourcePath,
					testPath: autoFix.suite.testPath,
					language: autoFix.suite.language,
					framework: autoFix.suite.framework,
					content: autoFix.suite.content,
					sourceCode: sampleCode,
				},
			],
		}),
	});
	assert.equal(runRes.status, 200);
	const runSummary = (await runRes.json()) as BlueprintTestRunSummary;
	assert.equal(runSummary.status, "passed");
	assert.equal(runSummary.failed, 0);
	assert.ok(runSummary.passed >= 1);
});




