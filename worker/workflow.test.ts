import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	classifyWorkerGeminiError,
	createGeminiWorker,
	createGeminiWorkerClient,
	createGeminiWorkerGenerator,
	GEMINI_WORKER_DEFAULT_MODEL,
	GEMINI_WORKFLOW_STEPS,
	GeminiWorkflowRunner,
	isGeminiWorkerConfigured,
	isGeminiWorkerModel,
} from "./index.ts";
import type {
	GeminiGenerateJsonParams,
	GeminiWorkerGenerator,
	WorkflowStateSnapshot,
} from "./index.ts";

function createMockGenerator(options?: {
	failOnCall?: number;
	errorMessage?: string;
}): {
	generator: GeminiWorkerGenerator;
	prompts: string[];
} {
	const prompts: string[] = [];
	let callCount = 0;

	const generator: GeminiWorkerGenerator = {
		async generateText(params) {
			prompts.push(params.prompt);
			return {
				text: "Mock Gemini text output",
				model: params.model ?? GEMINI_WORKER_DEFAULT_MODEL,
			};
		},
		async generateJson<T>(params: GeminiGenerateJsonParams) {
			callCount += 1;
			prompts.push(params.prompt);

			if (options?.failOnCall === callCount) {
				throw new Error(options.errorMessage ?? "Simulated Gemini 503 failure");
			}

			if (callCount === 1) {
				return {
					data: {
						intent: "Migrate worker runtime to Gemini",
						riskLevel: "low",
						keyConsiderations: [
							"Keep GEMINI_API_KEY server-side",
							"Validate approval events",
						],
						recommendedNextStep: "Draft rollout plan",
					} as T,
					model: params.model ?? GEMINI_WORKER_DEFAULT_MODEL,
				};
			}

			if (callCount === 2) {
				return {
					data: {
						headline: "Gemini Worker Cutover Plan",
						steps: ["Initialize Gemini client", "Verify SSE updates"],
						verificationCriteria: ["All worker tests pass"],
					} as T,
					model: params.model ?? GEMINI_WORKER_DEFAULT_MODEL,
				};
			}

			const rejected = params.prompt.includes("Reviewer decision: REJECTED");
			return {
				data: {
					status: rejected ? "rejected" : "approved",
					summary: rejected
						? "Workflow halted per reviewer rejection."
						: "Gemini workflow approved and finalized.",
					actionItems: rejected
						? ["Address reviewer feedback"]
						: ["Deploy Gemini worker"],
				} as T,
				model: params.model ?? GEMINI_WORKER_DEFAULT_MODEL,
			};
		},
	};

	return { generator, prompts };
}

async function waitUntilWaiting(
	runner: GeminiWorkflowRunner,
	instanceId: string,
): Promise<WorkflowStateSnapshot> {
	for (let attempt = 0; attempt < 50; attempt++) {
		const snap = runner.getStatus(instanceId);
		if (snap?.workflowStatus === "waiting") {
			return snap;
		}
		await new Promise((resolve) => setTimeout(resolve, 10));
	}
	throw new Error("Timed out waiting for workflow to pause for approval.");
}

describe("Gemini worker client and error handling", () => {
	it("throws when GEMINI_API_KEY is missing instead of returning fake output", () => {
		const previous = process.env.GEMINI_API_KEY;
		delete process.env.GEMINI_API_KEY;
		try {
			assert.throws(() => createGeminiWorkerClient(""), /GEMINI_API_KEY/);
		} finally {
			if (previous !== undefined) {
				process.env.GEMINI_API_KEY = previous;
			}
		}
	});

	it("accepts only active Gemini worker models and rejects deprecated models", async () => {
		assert.equal(isGeminiWorkerModel("gemini-3.1-flash-lite"), true);
		assert.equal(isGeminiWorkerModel("gemini-4-hydrogen"), true);
		assert.equal(isGeminiWorkerModel("gemini-2.0-flash"), false);
		assert.equal(isGeminiWorkerModel("gemini-1.5-pro"), false);

		assert.equal(isGeminiWorkerConfigured({ GEMINI_API_KEY: "  " }), false);
		assert.equal(isGeminiWorkerConfigured({ GEMINI_API_KEY: "abc" }), true);

		const generator = createGeminiWorkerGenerator({ apiKey: "test-key" });
		await assert.rejects(
			() =>
				generator.generateText({
					model: "gemini-2.0-flash" as unknown as "gemini-3.1-flash-lite",
					systemInstruction: "Test",
					prompt: "Test",
				}),
			/Unsupported Gemini worker model/,
		);
		await assert.rejects(
			() =>
				generator.generateJson({
					model: "gemini-1.5-pro" as unknown as "gemini-3.1-flash-lite",
					systemInstruction: "Test",
					prompt: "Test",
					responseSchema: {},
				}),
			/Unsupported Gemini worker model/,
		);
	});

	it("classifies Gemini errors into actionable HTTP status codes", () => {
		const missingKey = classifyWorkerGeminiError(
			new Error("GEMINI_API_KEY is not configured"),
		);
		assert.equal(missingKey.status, 503);
		assert.equal(missingKey.code, "GEMINI_NOT_CONFIGURED");

		const badReq = classifyWorkerGeminiError(new Error("API_KEY_INVALID"));
		assert.equal(badReq.status, 400);
		assert.equal(badReq.code, "GEMINI_BAD_REQUEST");

		const forbidden = classifyWorkerGeminiError({
			status: 403,
			message: "PERMISSION_DENIED",
		});
		assert.equal(forbidden.status, 403);
		assert.equal(forbidden.code, "GEMINI_PERMISSION_DENIED");

		const quotaErr = classifyWorkerGeminiError({
			status: 429,
			message: "RESOURCE_EXHAUSTED",
		});
		assert.equal(quotaErr.status, 429);
		assert.equal(quotaErr.code, "GEMINI_RATE_LIMITED");

		const notFound = classifyWorkerGeminiError({
			status: 404,
			message: "Model NOT_FOUND",
		});
		assert.equal(notFound.status, 404);
		assert.equal(notFound.code, "GEMINI_MODEL_NOT_FOUND");

		const upstream503 = classifyWorkerGeminiError({
			status: 503,
			message: "Service overloaded",
		});
		assert.equal(upstream503.status, 503);
		assert.equal(upstream503.code, "GEMINI_UPSTREAM_ERROR");

		const fallbackErr = classifyWorkerGeminiError("unexpected string failure");
		assert.equal(fallbackErr.status, 502);
		assert.equal(fallbackErr.code, "GEMINI_UPSTREAM_ERROR");
	});
});

describe("GeminiWorkflowRunner", () => {
	it("executes all 4 Gemini workflow steps and completes after user approval", async () => {
		const { generator, prompts } = createMockGenerator();
		const runner = new GeminiWorkflowRunner({
			generator,
			defaultApprovalTimeoutMs: 5000,
		});

		const { instanceId, completion } = runner.start({
			task: "Run multi-step Gemini release verification workflow",
		});

		const waitingSnap = await waitUntilWaiting(runner, instanceId);
		assert.equal(waitingSnap.runtime, "gemini");
		assert.equal(waitingSnap.model, GEMINI_WORKER_DEFAULT_MODEL);
		assert.equal(waitingSnap.currentStep, "wait for approval");
		assert.equal(waitingSnap.stepStatuses["analyze input"], "completed");
		assert.equal(waitingSnap.stepStatuses["draft execution plan"], "completed");
		assert.equal(waitingSnap.stepStatuses["wait for approval"], "waiting");

		const delivered = runner.sendApproval(instanceId, {
			approved: true,
			comment: "Ship it",
		});
		assert.equal(delivered, true);

		await completion;

		const finalSnap = runner.getStatus(instanceId);
		assert.ok(finalSnap);
		assert.equal(finalSnap.workflowStatus, "completed");
		assert.equal(finalSnap.currentStep, null);
		for (const stepName of GEMINI_WORKFLOW_STEPS) {
			assert.equal(finalSnap.stepStatuses[stepName], "completed");
		}
		assert.deepEqual(finalSnap.stepOutputs["finalize with gemini"], {
			status: "approved",
			summary: "Gemini workflow approved and finalized.",
			actionItems: ["Deploy Gemini worker"],
			reviewerComment: "Ship it",
		});
		assert.equal(prompts.length, 3);
	});

	it("records rejected status when reviewer rejects approval", async () => {
		const { generator } = createMockGenerator();
		const runner = new GeminiWorkflowRunner({
			generator,
			defaultApprovalTimeoutMs: 5000,
		});

		const { instanceId, completion } = runner.start({
			task: "Deploy canary",
		});
		await waitUntilWaiting(runner, instanceId);

		runner.sendApproval(instanceId, {
			approved: false,
			comment: "Wait for load test",
		});
		await completion;

		const finalSnap = runner.getStatus(instanceId);
		assert.equal(finalSnap?.workflowStatus, "completed");
		assert.deepEqual(finalSnap?.stepOutputs["finalize with gemini"], {
			status: "rejected",
			summary: "Workflow halted per reviewer rejection.",
			actionItems: ["Address reviewer feedback"],
			reviewerComment: "Wait for load test",
		});
	});

	it("propagates Gemini step errors without masking failures", async () => {
		const { generator } = createMockGenerator({
			failOnCall: 2,
			errorMessage: "Upstream Gemini unavailable",
		});
		const runner = new GeminiWorkflowRunner({ generator });

		const { instanceId, completion } = runner.start({
			task: "Trigger failure on step 2",
		});
		await completion;

		const snap = runner.getStatus(instanceId);
		assert.ok(snap);
		assert.equal(snap.workflowStatus, "error");
		assert.equal(snap.stepStatuses["analyze input"], "completed");
		assert.equal(snap.stepStatuses["draft execution plan"], "failed");
		assert.equal(snap.error, "Upstream Gemini unavailable");
	});

	it("marks workflow as error when approval wait times out", async () => {
		const { generator } = createMockGenerator();
		const runner = new GeminiWorkflowRunner({
			generator,
			defaultApprovalTimeoutMs: 25,
		});

		const { instanceId, completion } = runner.start({
			task: "Timeout test",
		});
		await completion;

		const snap = runner.getStatus(instanceId);
		assert.equal(snap?.workflowStatus, "error");
		assert.equal(snap?.stepStatuses["wait for approval"], "failed");
		assert.match(snap?.error ?? "", /Timed out waiting/);
	});
});

describe("createGeminiWorker HTTP & SSE handler", () => {
	it("serves health, workflow lifecycle, and live SSE stream over standard Web APIs", async () => {
		const { generator } = createMockGenerator();
		const worker = createGeminiWorker({
			generator,
			defaultApprovalTimeoutMs: 5000,
		});

		// 1. Health check
		const healthRes = await worker.fetch(
			new Request("http://localhost/api/worker/health"),
		);
		assert.equal(healthRes.status, 200);
		const healthJson = (await healthRes.json()) as {
			runtime: string;
			defaultModel: string;
		};
		assert.equal(healthJson.runtime, "gemini");
		assert.equal(healthJson.defaultModel, GEMINI_WORKER_DEFAULT_MODEL);

		// 2. Start workflow
		const startRes = await worker.fetch(
			new Request("http://localhost/api/workflow/start", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					task: "Verify HTTP and SSE worker routes",
					model: "gemini-4-hydrogen",
				}),
			}),
		);
		assert.equal(startRes.status, 202);
		const startJson = (await startRes.json()) as {
			instanceId: string;
			runtime: string;
			model: string;
		};
		assert.equal(startJson.runtime, "gemini");
		assert.equal(startJson.model, "gemini-4-hydrogen");

		await waitUntilWaiting(worker.runner, startJson.instanceId);

		// 3. Open SSE stream and approve
		const streamRes = await worker.fetch(
			new Request(
				`http://localhost/api/workflow/stream/${encodeURIComponent(startJson.instanceId)}`,
			),
		);
		assert.equal(streamRes.status, 200);
		assert.match(
			streamRes.headers.get("Content-Type") ?? "",
			/text\/event-stream/,
		);

		const approveRes = await worker.fetch(
			new Request(
				`http://localhost/api/workflow/event/${encodeURIComponent(startJson.instanceId)}`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ approved: true, comment: "LGTM" }),
				},
			),
		);
		assert.equal(approveRes.status, 200);

		await worker.runner.waitForCompletion(startJson.instanceId);

		// Consume SSE stream to completion
		const sseBody = await streamRes.text();
		assert.match(sseBody, /"workflowStatus":"completed"/);

		// 4. Status endpoint reflects completed workflow
		const statusRes = await worker.fetch(
			new Request(
				`http://localhost/api/workflow/status/${encodeURIComponent(startJson.instanceId)}`,
			),
		);
		assert.equal(statusRes.status, 200);
		const statusJson = (await statusRes.json()) as WorkflowStateSnapshot;
		assert.equal(statusJson.workflowStatus, "completed");

		// 5. Reject unsupported model with 400
		const badModelRes = await worker.fetch(
			new Request("http://localhost/api/workflow/start", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ model: "gemini-2.0-flash" }),
			}),
		);
		assert.equal(badModelRes.status, 400);
	});

	it("returns proper HTTP errors for invalid routes, missing IDs, malformed JSON, and cleans up canceled SSE streams", async () => {
		const { generator } = createMockGenerator();
		const worker = createGeminiWorker({
			generator,
			defaultApprovalTimeoutMs: 5000,
		});

		// Malformed JSON on start -> 400 INVALID_JSON
		const badStart = await worker.fetch(
			new Request("http://localhost/api/workflow/start", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: "{not-json",
			}),
		);
		assert.equal(badStart.status, 400);

		// Empty and unknown status IDs
		assert.equal(
			(await worker.fetch(new Request("http://localhost/api/workflow/status/")))
				.status,
			400,
		);
		assert.equal(
			(
				await worker.fetch(
					new Request("http://localhost/api/workflow/status/missing-id"),
				)
			).status,
			404,
		);

		// Event validation errors: empty ID, invalid JSON, non-boolean approved, unknown workflow (409)
		assert.equal(
			(
				await worker.fetch(
					new Request("http://localhost/api/workflow/event/", {
						method: "POST",
					}),
				)
			).status,
			400,
		);
		assert.equal(
			(
				await worker.fetch(
					new Request("http://localhost/api/workflow/event/wf-x", {
						method: "POST",
						body: "not-json",
					}),
				)
			).status,
			400,
		);
		assert.equal(
			(
				await worker.fetch(
					new Request("http://localhost/api/workflow/event/wf-x", {
						method: "POST",
						body: JSON.stringify({ approved: "yes" }),
					}),
				)
			).status,
			400,
		);
		assert.equal(
			(
				await worker.fetch(
					new Request("http://localhost/api/workflow/event/wf-x", {
						method: "POST",
						body: JSON.stringify({ approved: true }),
					}),
				)
			).status,
			409,
		);

		// Stream empty ID -> 400, unknown ID -> 404, unknown route -> 404
		assert.equal(
			(await worker.fetch(new Request("http://localhost/api/workflow/stream/")))
				.status,
			400,
		);
		assert.equal(
			(
				await worker.fetch(
					new Request("http://localhost/api/workflow/stream/missing-id"),
				)
			).status,
			404,
		);
		assert.equal(
			(await worker.fetch(new Request("http://localhost/api/unknown"))).status,
			404,
		);

		// Open SSE stream and cancel reader early to exercise cleanup branch
		const startRes = await worker.fetch(
			new Request("http://localhost/api/workflow/start", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ task: "Cancel stream early" }),
			}),
		);
		const { instanceId } = (await startRes.json()) as { instanceId: string };
		await waitUntilWaiting(worker.runner, instanceId);

		const streamRes = await worker.fetch(
			new Request(
				`http://localhost/api/workflow/stream/${encodeURIComponent(instanceId)}`,
			),
		);
		const reader = streamRes.body?.getReader();
		assert.ok(reader);
		const firstChunk = await reader.read();
		assert.equal(firstChunk.done, false);
		await reader.cancel();

		// Cleanly complete workflow so no pending approval timer lingers
		worker.runner.sendApproval(instanceId, { approved: true });
		await worker.runner.waitForCompletion(instanceId);

		// Streaming an already-completed workflow should emit the final snapshot and close cleanly
		const completedStreamRes = await worker.fetch(
			new Request(
				`http://localhost/api/workflow/stream/${encodeURIComponent(instanceId)}`,
			),
		);
		assert.equal(completedStreamRes.status, 200);
		const completedStreamText = await completedStreamRes.text();
		assert.ok(completedStreamText.includes('"workflowStatus":"completed"'));
	});
});
