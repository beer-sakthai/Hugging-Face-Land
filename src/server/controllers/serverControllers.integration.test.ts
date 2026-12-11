import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { afterEach, describe, it } from "node:test";
import express from "express";
import {
	DEFAULT_FAST_MODEL,
	DEFAULT_REASONING_MODEL,
	FREE_GEMINI_MODELS,
	type CompareStreamEvent,
} from "../../lib/aiWorkspaceEngine.ts";
import { requireRole, type AuthRequest } from "../../middleware/auth.ts";
import {
	PUBLIC_HF_DESIGN_SHOWCASE,
	type AuthUserProfile,
	type HfDesignFeatureDto,
	type HfDesignProjectDto,
	type HfReviewNoteDto,
	type UserRole,
} from "../../shared/hfDesignContracts.ts";
import { DomainError, type hfDesignService } from "../services/hfDesignService.ts";
import {
	createAiAssistantRouter,
	type AiAssistantControllerDeps,
} from "./aiAssistantController.ts";
import { createHfDesignRouter } from "./hfDesignController.ts";
import {
	createHfLiveHubRouter,
	type HfLiveHubControllerDeps,
} from "./hfLiveHubController.ts";

interface EphemeralServer {
	baseUrl: string;
	close: () => Promise<void>;
}

async function startRouter(
	mountPath: string,
	router: express.Router,
): Promise<EphemeralServer> {
	const app = express();
	app.use(express.json());
	app.use(mountPath, router);

	const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
		const s = app.listen(0, "127.0.0.1", () => resolve(s));
	});
	const { port } = server.address() as AddressInfo;

	return {
		baseUrl: `http://127.0.0.1:${port}${mountPath}`,
		close: () =>
			new Promise<void>((resolve, reject) => {
				server.close((err) => (err ? reject(err) : resolve()));
			}),
	};
}

function parseSseEvents(rawBody: string): CompareStreamEvent[] {
	return rawBody
		.split("\n\n")
		.map((block) => block.trim())
		.filter((block) => block.startsWith("data: "))
		.map((block) => JSON.parse(block.slice("data: ".length)) as CompareStreamEvent);
}

describe("createAiAssistantRouter HTTP integration", () => {
	it("returns configuration status and free-tier model catalog on GET /status", async () => {
		const srv = await startRouter(
			"/api/ai",
			createAiAssistantRouter({
				isGeminiConfigured: () => true,
			}),
		);
		try {
			const res = await fetch(`${srv.baseUrl}/status`);
			assert.equal(res.status, 200);
			const body = (await res.json()) as {
				configured: boolean;
				freeTierOnly: boolean;
				models: unknown[];
			};
			assert.equal(body.configured, true);
			assert.equal(body.freeTierOnly, true);
			assert.equal(body.models.length, FREE_GEMINI_MODELS.length);
		} finally {
			await srv.close();
		}
	});

	it("validates, routes models by action, and maps Gemini errors on POST /design-doc", async () => {
		const capturedModels: string[] = [];
		let shouldFail = false;

		const srv = await startRouter(
			"/api/ai",
			createAiAssistantRouter({
				generateFreeText: async (opts) => {
					const resolvedModel = opts.model ?? DEFAULT_FAST_MODEL;
					capturedModels.push(resolvedModel);
					if (shouldFail) {
						throw new Error("429 RESOURCE_EXHAUSTED quota limit");
					}
					return {
						model: resolvedModel,
						text: `Drafted content for ${resolvedModel}`,
					};
				},
			}),
		);

		try {
			const invalidRes = await fetch(`${srv.baseUrl}/design-doc`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "invalid", docTitle: "" }),
			});
			assert.equal(invalidRes.status, 400);

			const reviewRes = await fetch(`${srv.baseUrl}/design-doc`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "summarize-review",
					docTitle: "Inference Gateway RFC",
					serviceName: "inference-gateway",
					reviewCommentsSummary: "Check timeout propagation.",
				}),
			});
			assert.equal(reviewRes.status, 200);
			const reviewBody = (await reviewRes.json()) as {
				action: string;
				model: string;
				content: string;
			};
			assert.equal(reviewBody.action, "summarize-review");
			assert.equal(reviewBody.model, DEFAULT_FAST_MODEL);

			const draftRes = await fetch(`${srv.baseUrl}/design-doc`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "draft-section",
					docTitle: "Inference Gateway RFC",
					serviceName: "inference-gateway",
					targetSection: "architecture",
				}),
			});
			assert.equal(draftRes.status, 200);
			const draftBody = (await draftRes.json()) as {
				model: string;
				suggestedTarget?: string;
			};
			assert.equal(draftBody.model, DEFAULT_REASONING_MODEL);
			assert.equal(draftBody.suggestedTarget, "architecture");
			assert.deepEqual(capturedModels, [
				DEFAULT_FAST_MODEL,
				DEFAULT_REASONING_MODEL,
			]);

			shouldFail = true;
			const errRes = await fetch(`${srv.baseUrl}/design-doc`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "explain-drift",
					docTitle: "Inference Gateway RFC",
					serviceName: "inference-gateway",
				}),
			});
			assert.equal(errRes.status, 429);
			const errBody = (await errRes.json()) as { code: string };
			assert.equal(errBody.code, "RATE_LIMITED");
		} finally {
			await srv.close();
		}
	});

	it("validates payload, caps recommendedActions to 5, and handles errors on POST /diagnose-pipeline", async () => {
		let failMode = false;
		const srv = await startRouter(
			"/api/ai",
			createAiAssistantRouter({
				generateFreeJson: (async (opts) => {
					if (failMode) {
						throw new Error("503 UNAVAILABLE upstream overloaded");
					}
					return {
						model: opts.model,
						data: {
							severity: "degraded",
							headline: "Canary parity dipped",
							rootCause: "Batch timeout spike on shard-2",
							recommendedActions: ["a1", "a2", "a3", "a4", "a5", "a6", "a7"],
							safeToCutover: false,
						},
					};
				}) as AiAssistantControllerDeps["generateFreeJson"],
			}),
		);

		try {
			const badRes = await fetch(`${srv.baseUrl}/diagnose-pipeline`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ parityPct: 140 }),
			});
			assert.equal(badRes.status, 400);

			const validPayload = {
				stage: "canary",
				mode: "shadow",
				parityPct: 91.2,
				averageDurationMs: 420,
				degradationStatus: "degraded",
				autoRetryEnabled: true,
				resyncHistory: [
					{
						id: "run-1",
						durationMs: 410,
						status: "failed",
						attempts: 2,
						pipelineLabel: "shard-sync",
						completedAt: "2026-12-08T00:00:00.000Z",
					},
				],
			};

			const okRes = await fetch(`${srv.baseUrl}/diagnose-pipeline`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(validPayload),
			});
			assert.equal(okRes.status, 200);
			const okBody = (await okRes.json()) as {
				severity: string;
				recommendedActions: string[];
				safeToCutover: boolean;
				model: string;
			};
			assert.equal(okBody.severity, "degraded");
			assert.equal(okBody.recommendedActions.length, 5);
			assert.equal(okBody.safeToCutover, false);
			assert.equal(okBody.model, DEFAULT_REASONING_MODEL);

			failMode = true;
			const errRes = await fetch(`${srv.baseUrl}/diagnose-pipeline`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(validPayload),
			});
			assert.equal(errRes.status, 503);
		} finally {
			await srv.close();
		}
	});

	it("filters unknown ecosystem IDs and sanitizes Hub model IDs on POST /recommend-stack", async () => {
		let failMode = false;
		const srv = await startRouter(
			"/api/ai",
			createAiAssistantRouter({
				generateFreeJson: (async (opts) => {
					if (failMode) {
						throw new Error("GEMINI_API_KEY is not configured");
					}
					return {
						model: opts.model,
						data: {
							summary: "Use Transformers with PEFT and TEI.",
							recommendedToolIds: [
								"transformers",
								"not-a-real-tool",
								"peft",
								"transformers",
							],
							suggestedHubModels: [
								"meta-llama/Llama-3.1-8B-Instruct",
								"invalid model id!!",
								"BAAI/bge-large-en-v1.5",
							],
							vramEstimateNote: "Fits comfortably on 1x L4 24GB.",
						},
					};
				}) as AiAssistantControllerDeps["generateFreeJson"],
			}),
		);

		try {
			const badRes = await fetch(`${srv.baseUrl}/recommend-stack`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ requirements: "hi" }),
			});
			assert.equal(badRes.status, 400);

			const okRes = await fetch(`${srv.baseUrl}/recommend-stack`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					requirements: "Fine-tune an 8B instruct model with LoRA and embeddings.",
					currentStackIds: ["transformers"],
				}),
			});
			assert.equal(okRes.status, 200);
			const body = (await okRes.json()) as {
				recommendedToolIds: string[];
				suggestedHubModels: string[];
				vramEstimateNote: string;
			};
			assert.deepEqual(body.recommendedToolIds, ["transformers", "peft"]);
			assert.deepEqual(body.suggestedHubModels, [
				"meta-llama/Llama-3.1-8B-Instruct",
				"BAAI/bge-large-en-v1.5",
			]);

			failMode = true;
			const errRes = await fetch(`${srv.baseUrl}/recommend-stack`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					requirements: "Serve whisper speech-to-text at low latency.",
				}),
			});
			assert.equal(errRes.status, 503);
		} finally {
			await srv.close();
		}
	});

	it("streams dual-model SSE events including partial model-error recovery on POST /compare-stream", async () => {
		let configured = false;
		const srv = await startRouter(
			"/api/ai",
			createAiAssistantRouter({
				isGeminiConfigured: () => configured,
				streamFreeModel: async (opts) => {
					if (opts.model === DEFAULT_REASONING_MODEL) {
						throw new Error("429 RESOURCE_EXHAUSTED rate limit");
					}
					opts.onDelta("Chunk 1 ");
					opts.onDelta("Chunk 2");
					return {
						model: opts.model,
						text: "Chunk 1 Chunk 2",
						ttftMs: 42,
						totalLatencyMs: 500,
						outputTokens: 25,
					};
				},
			}),
		);

		try {
			const badRes = await fetch(`${srv.baseUrl}/compare-stream`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt: "x" }),
			});
			assert.equal(badRes.status, 400);

			const keylessRes = await fetch(`${srv.baseUrl}/compare-stream`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt: "Compare flash and pro latency." }),
			});
			assert.equal(keylessRes.status, 200);
			assert.match(
				keylessRes.headers.get("content-type") ?? "",
				/text\/event-stream/,
			);
			const keylessEvents = parseSseEvents(await keylessRes.text());
			assert.equal(keylessEvents[0]?.type, "start");
			assert.equal(keylessEvents[keylessEvents.length - 1]?.type, "done");
			assert.ok(
				keylessEvents.filter((e) => e.type === "model-done").length === 2,
			);

			configured = true;
			const sseRes = await fetch(`${srv.baseUrl}/compare-stream`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt: "Compare flash and pro latency." }),
			});
			assert.equal(sseRes.status, 200);
			assert.match(
				sseRes.headers.get("content-type") ?? "",
				/text\/event-stream/,
			);
			const events = parseSseEvents(await sseRes.text());
			assert.equal(events[0]?.type, "start");
			assert.equal(events[events.length - 1]?.type, "done");

			const deltas = events.filter((e) => e.type === "delta");
			assert.equal(deltas.length, 2);

			const modelDone = events.find((e) => e.type === "model-done");
			assert.ok(modelDone && modelDone.type === "model-done");
			assert.equal(modelDone.model, DEFAULT_FAST_MODEL);
			assert.equal(modelDone.tokensPerSec, 50);

			const modelError = events.find((e) => e.type === "model-error");
			assert.ok(modelError && modelError.type === "model-error");
			assert.equal(modelError.model, DEFAULT_REASONING_MODEL);
			assert.equal(modelError.statusCode, 429);
		} finally {
			await srv.close();
		}
	});

	it("handles model routing, title mapping, and validation on POST /ops-triage and POST /quiz-tutor", async () => {
		let failTriage = false;
		let failTutor = false;
		const srv = await startRouter(
			"/api/ai",
			createAiAssistantRouter({
				generateFreeText: async (opts) => {
					if (failTriage) throw new Error("500 internal error");
					return {
						model: opts.model ?? DEFAULT_FAST_MODEL,
						text: "Triage report body",
					};
				},
				generateFreeJson: (async (opts) => {
					if (failTutor) throw new Error("500 tutor error");
					return {
						model: opts.model,
						data: {
							explanation: "Safetensors prevents arbitrary pickle execution.",
							keyTakeaway: "Prefer safetensors over pickle checkpoints.",
						},
					};
				}) as AiAssistantControllerDeps["generateFreeJson"],
			}),
		);

		try {
			const badTriage = await fetch(`${srv.baseUrl}/ops-triage`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "unknown" }),
			});
			assert.equal(badTriage.status, 400);

			const triageBase = {
				openFlakes: [
					{
						id: "flk-1",
						testName: "SSE reconnect test",
						suite: "integration",
						failureRatePct: 18,
						suspectedCause: "Timer race",
						status: "open",
					},
				],
				legacyCallers: [
					{
						filePath: "src/legacy.ts",
						symbol: "oldFetch",
						migrated: false,
					},
				],
			};

			const prRes = await fetch(`${srv.baseUrl}/ops-triage`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "draft-cleanup-pr", ...triageBase }),
			});
			assert.equal(prRes.status, 200);
			const prBody = (await prRes.json()) as { title: string; model: string };
			assert.equal(prBody.title, "Cleanup & Stabilization PR Draft");
			assert.equal(prBody.model, DEFAULT_REASONING_MODEL);

			const flakeRes = await fetch(`${srv.baseUrl}/ops-triage`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "summarize-flakes", ...triageBase }),
			});
			assert.equal(flakeRes.status, 200);
			const flakeBody = (await flakeRes.json()) as {
				title: string;
				model: string;
			};
			assert.equal(flakeBody.title, "Flake Cluster Root-Cause Brief");
			assert.equal(flakeBody.model, DEFAULT_FAST_MODEL);

			failTriage = true;
			const triageErr = await fetch(`${srv.baseUrl}/ops-triage`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ action: "audit-blockers", ...triageBase }),
			});
			assert.equal(triageErr.status, 500);

			const badQuiz = await fetch(`${srv.baseUrl}/quiz-tutor`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ questionPrompt: "a" }),
			});
			assert.equal(badQuiz.status, 400);

			const quizPayload = {
				questionPrompt: "Why should checkpoints use Safetensors?",
				selectedOptionLabel: "Faster disk compression",
				correctOptionLabel: "Zero-copy safe deserialization without pickle",
				isCorrect: false,
			};
			const quizOk = await fetch(`${srv.baseUrl}/quiz-tutor`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(quizPayload),
			});
			assert.equal(quizOk.status, 200);
			const quizBody = (await quizOk.json()) as {
				model: string;
				explanation: string;
				keyTakeaway: string;
			};
			assert.equal(quizBody.model, DEFAULT_FAST_MODEL);
			assert.match(quizBody.explanation, /pickle/i);

			failTutor = true;
			const quizErr = await fetch(`${srv.baseUrl}/quiz-tutor`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(quizPayload),
			});
			assert.equal(quizErr.status, 500);
		} finally {
			await srv.close();
		}
	});

	it("runs all /api/ai/* endpoints keyless (200 OK) when GEMINI_API_KEY is unset", async () => {
		const originalKey = process.env.GEMINI_API_KEY;
		delete process.env.GEMINI_API_KEY;
		const srv = await startRouter("/api/ai", createAiAssistantRouter());
		try {
			const statusRes = await fetch(`${srv.baseUrl}/status`);
			assert.equal(statusRes.status, 200);
			const statusBody = (await statusRes.json()) as {
				configured: boolean;
				mode: string;
				keylessReady: boolean;
			};
			assert.equal(statusBody.configured, false);
			assert.equal(statusBody.mode, "local-keyless");
			assert.equal(statusBody.keylessReady, true);

			const docRes = await fetch(`${srv.baseUrl}/design-doc`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "draft-section",
					docTitle: "Keyless Gateway RFC",
					serviceName: "gateway-svc",
					targetSection: "architecture",
				}),
			});
			assert.equal(docRes.status, 200);
			const docBody = (await docRes.json()) as { content: string };
			assert.match(docBody.content, /gateway-svc/);

			const diagRes = await fetch(`${srv.baseUrl}/diagnose-pipeline`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					stage: "dual-write",
					mode: "Dual-Write Shadow",
					parityPct: 100,
					averageDurationMs: 1120,
					degradationStatus: "nominal",
					autoRetryEnabled: true,
					resyncHistory: [],
				}),
			});
			assert.equal(diagRes.status, 200);
			const diagBody = (await diagRes.json()) as {
				severity: string;
				safeToCutover: boolean;
				recommendedActions: string[];
			};
			assert.equal(diagBody.severity, "healthy");
			assert.equal(diagBody.safeToCutover, true);
			assert.ok(diagBody.recommendedActions.length >= 1);

			const stackRes = await fetch(`${srv.baseUrl}/recommend-stack`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					requirements: "Fine-tune an 8B model with QLoRA and RAG embeddings",
				}),
			});
			assert.equal(stackRes.status, 200);
			const stackBody = (await stackRes.json()) as {
				recommendedToolIds: string[];
				suggestedHubModels: string[];
			};
			assert.ok(stackBody.recommendedToolIds.length >= 3);
			assert.ok(stackBody.suggestedHubModels.length >= 1);

			const compareRes = await fetch(`${srv.baseUrl}/compare-stream`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt: "Compare QLoRA vs full fine-tuning" }),
			});
			assert.equal(compareRes.status, 200);
			const compareEvents = parseSseEvents(await compareRes.text());
			assert.equal(compareEvents[0]?.type, "start");
			assert.equal(compareEvents[compareEvents.length - 1]?.type, "done");

			const triageRes = await fetch(`${srv.baseUrl}/ops-triage`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action: "audit-blockers",
					openFlakes: [],
					legacyCallers: [],
				}),
			});
			assert.equal(triageRes.status, 200);
			const triageBody = (await triageRes.json()) as { content: string };
			assert.match(triageBody.content, /GO/i);

			const quizRes = await fetch(`${srv.baseUrl}/quiz-tutor`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					questionPrompt: "What does Safetensors protect against?",
					selectedOptionLabel: "Arbitrary pickle execution",
					correctOptionLabel: "Arbitrary pickle execution",
					isCorrect: true,
				}),
			});
			assert.equal(quizRes.status, 200);
			const quizBody = (await quizRes.json()) as {
				explanation: string;
				keyTakeaway: string;
			};
			assert.ok(quizBody.explanation.length > 10);
			assert.ok(quizBody.keyTakeaway.length > 5);
		} finally {
			if (originalKey !== undefined) {
				process.env.GEMINI_API_KEY = originalKey;
			}
			await srv.close();
		}
	});
});

describe("createHfDesignRouter HTTP integration", () => {
	const sampleProject: HfDesignProjectDto = PUBLIC_HF_DESIGN_SHOWCASE[0]!;
	const sampleFeature: HfDesignFeatureDto = sampleProject.features[0]!;
	const sampleReview: HfReviewNoteDto = sampleProject.reviewNotes[0]!;

	function createTestAuthMiddleware() {
		return (
			req: AuthRequest,
			res: express.Response,
			next: express.NextFunction,
		): void => {
			const roleHeader = req.headers["x-test-role"];
			if (roleHeader === "none") {
				res.status(401).json({
					error: { code: "UNAUTHORIZED", message: "Sign in required." },
				});
				return;
			}
			const role: UserRole =
				roleHeader === "viewer" || roleHeader === "admin"
					? roleHeader
					: "architect";
			const user: AuthUserProfile = {
				id: 1,
				uid: `uid-${role}`,
				email: `${role}@hf-land.test`,
				displayName: `Test ${role}`,
				role,
				orgId: "org-test",
			};
			req.authUser = user;
			next();
		};
	}

	it("serves public showcase, authenticated workspace, CRUD routes, RBAC, ID validation, and error envelopes", async () => {
		let workspaceFailure: unknown = null;
		let updateFailure: unknown = null;
		let deleteFailure: unknown = null;

		const fakeService: typeof hfDesignService = {
			getPublicShowcase: () => ({
				authenticated: false,
				user: null,
				projects: [sampleProject],
			}),
			getWorkspaceForUser: async (user) => {
				if (workspaceFailure !== null) throw workspaceFailure;
				return {
					authenticated: true,
					user,
					projects: [sampleProject],
				};
			},
			createProject: async (_user, input) => ({
				...sampleProject,
				id: 42,
				title: input.title,
				hfRepoId: input.hfRepoId,
			}),
			updateProject: async (_user, projectId, input) => {
				if (updateFailure !== null) throw updateFailure;
				return {
					...sampleProject,
					id: projectId,
					title: input.title ?? sampleProject.title,
				};
			},
			deleteProject: async () => {
				if (deleteFailure !== null) throw deleteFailure;
			},
			addFeature: async (_user, projectId, input) => ({
				...sampleFeature,
				id: 77,
				projectId,
				title: input.title,
			}),
			updateFeature: async (_user, projectId, featureId, input) => ({
				...sampleFeature,
				id: featureId,
				projectId,
				title: input.title ?? sampleFeature.title,
			}),
			deleteFeature: async () => {},
			addReviewNote: async (user, projectId, input) => ({
				...sampleReview,
				id: 88,
				projectId,
				authorUid: user.uid,
				authorEmail: user.email,
				body: input.body,
				verdict: input.verdict,
			}),
		};

		const srv = await startRouter(
			"/api/hf-design",
			createHfDesignRouter({
				service: fakeService,
				authMiddleware: createTestAuthMiddleware(),
				roleMiddleware: requireRole,
			}),
		);

		try {
			// Public showcase requires no auth
			const showcaseRes = await fetch(`${srv.baseUrl}/showcase`);
			assert.equal(showcaseRes.status, 200);
			const showcaseBody = (await showcaseRes.json()) as {
				authenticated: boolean;
				projects: HfDesignProjectDto[];
			};
			assert.equal(showcaseBody.authenticated, false);
			assert.equal(showcaseBody.projects.length, 1);

			// Authenticated workspace + 500 error mapping (Error and non-Error)
			const wsOk = await fetch(`${srv.baseUrl}/projects`);
			assert.equal(wsOk.status, 200);
			const wsBody = (await wsOk.json()) as { authenticated: boolean };
			assert.equal(wsBody.authenticated, true);

			workspaceFailure = new Error("DB connection timed out");
			const wsErr = await fetch(`${srv.baseUrl}/projects`);
			assert.equal(wsErr.status, 500);
			const wsErrBody = (await wsErr.json()) as {
				error: { code: string; message: string };
			};
			assert.equal(wsErrBody.error.code, "INTERNAL_ERROR");
			assert.equal(wsErrBody.error.message, "DB connection timed out");

			workspaceFailure = "raw-non-error-throw";
			const wsNonErr = await fetch(`${srv.baseUrl}/projects`);
			assert.equal(wsNonErr.status, 500);
			const wsNonErrBody = (await wsNonErr.json()) as {
				error: { code: string; message: string };
			};
			assert.equal(
				wsNonErrBody.error.message,
				"An unexpected error occurred. Please try again.",
			);
			workspaceFailure = null;

			// POST /projects: RBAC viewer blocked (403), Zod validation (400), architect success (201)
			const validProjectPayload = {
				title: "Qwen2.5 Coder Serving Blueprint",
				hfRepoId: "Qwen/Qwen2.5-Coder-7B-Instruct",
				summary:
					"Low-latency vLLM and Safetensors architecture specification.",
			};
			const viewerForbidden = await fetch(`${srv.baseUrl}/projects`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"x-test-role": "viewer",
				},
				body: JSON.stringify(validProjectPayload),
			});
			assert.equal(viewerForbidden.status, 403);

			const badProject = await fetch(`${srv.baseUrl}/projects`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					title: "No",
					hfRepoId: "bad-repo-format",
					summary: "short",
				}),
			});
			assert.equal(badProject.status, 400);
			const badProjectBody = (await badProject.json()) as {
				error: { code: string; details: Record<string, string[]> };
			};
			assert.equal(badProjectBody.error.code, "VALIDATION_ERROR");
			assert.ok(badProjectBody.error.details.hfRepoId);

			const createdProject = await fetch(`${srv.baseUrl}/projects`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(validProjectPayload),
			});
			assert.equal(createdProject.status, 201);
			const createdBody = (await createdProject.json()) as {
				project: HfDesignProjectDto;
			};
			assert.equal(createdBody.project.id, 42);

			// PATCH /projects/:id: invalid ID, DomainError 409, and 200 success
			const badPatchId = await fetch(`${srv.baseUrl}/projects/0`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ title: "Updated Title" }),
			});
			assert.equal(badPatchId.status, 400);
			assert.equal(
				((await badPatchId.json()) as { error: { code: string } }).error.code,
				"INVALID_ID",
			);

			updateFailure = new DomainError(409, "CONFLICT", "Slug already taken.");
			const patchConflict = await fetch(`${srv.baseUrl}/projects/42`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ title: "Updated Title" }),
			});
			assert.equal(patchConflict.status, 409);
			assert.equal(
				((await patchConflict.json()) as { error: { code: string } }).error
					.code,
				"CONFLICT",
			);
			updateFailure = null;

			const patchOk = await fetch(`${srv.baseUrl}/projects/42`, {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ title: "Updated Title" }),
			});
			assert.equal(patchOk.status, 200);

			// DELETE /projects/:id: invalid ID, DomainError 404, and 200 success
			const badDelId = await fetch(`${srv.baseUrl}/projects/abc`, {
				method: "DELETE",
			});
			assert.equal(badDelId.status, 400);

			deleteFailure = new DomainError(404, "NOT_FOUND", "Project not found.");
			const delMissing = await fetch(`${srv.baseUrl}/projects/42`, {
				method: "DELETE",
			});
			assert.equal(delMissing.status, 404);
			deleteFailure = null;

			const delOk = await fetch(`${srv.baseUrl}/projects/42`, {
				method: "DELETE",
			});
			assert.equal(delOk.status, 200);
			assert.deepEqual(await delOk.json(), { deletedId: 42 });

			// Features: POST, PATCH, DELETE (invalid IDs + valid flows)
			const badFeatProjectId = await fetch(
				`${srv.baseUrl}/projects/notanint/features`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({}),
				},
			);
			assert.equal(badFeatProjectId.status, 400);

			const createFeatOk = await fetch(`${srv.baseUrl}/projects/42/features`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					category: "model-card",
					title: "YAML License Banner",
					specification:
						"Render Apache-2.0 and safetensors compliance metadata.",
				}),
			});
			assert.equal(createFeatOk.status, 201);

			const badPatchFeat = await fetch(
				`${srv.baseUrl}/projects/42/features/0`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ status: "verified" }),
				},
			);
			assert.equal(badPatchFeat.status, 400);

			const patchFeatOk = await fetch(
				`${srv.baseUrl}/projects/42/features/77`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ status: "verified" }),
				},
			);
			assert.equal(patchFeatOk.status, 200);

			const badDelFeat = await fetch(
				`${srv.baseUrl}/projects/0/features/77`,
				{ method: "DELETE" },
			);
			assert.equal(badDelFeat.status, 400);

			const delFeatOk = await fetch(
				`${srv.baseUrl}/projects/42/features/77`,
				{ method: "DELETE" },
			);
			assert.equal(delFeatOk.status, 200);
			assert.deepEqual(await delFeatOk.json(), { deletedFeatureId: 77 });

			// Reviews: viewer IS allowed to post reviews, invalid ID & Zod rejected
			const badReviewId = await fetch(`${srv.baseUrl}/projects/bad/reviews`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"x-test-role": "viewer",
				},
				body: JSON.stringify({ body: "Looks solid!", verdict: "approved" }),
			});
			assert.equal(badReviewId.status, 400);

			const badReviewPayload = await fetch(
				`${srv.baseUrl}/projects/42/reviews`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
						"x-test-role": "viewer",
					},
					body: JSON.stringify({ body: "ok" }),
				},
			);
			assert.equal(badReviewPayload.status, 400);

			const reviewOk = await fetch(`${srv.baseUrl}/projects/42/reviews`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"x-test-role": "viewer",
				},
				body: JSON.stringify({
					body: "Contrast tokens and VRAM telemetry look verified.",
					verdict: "approved",
				}),
			});
			assert.equal(reviewOk.status, 201);
			const reviewBody = (await reviewOk.json()) as {
				reviewNote: HfReviewNoteDto;
			};
			assert.equal(reviewBody.reviewNote.authorUid, "uid-viewer");
		} finally {
			await srv.close();
		}
	});
});

describe("createHfLiveHubRouter HTTP integration", () => {
	const originalHfToken = process.env.HF_TOKEN;

	afterEach(() => {
		if (originalHfToken === undefined) {
			delete process.env.HF_TOKEN;
		} else {
			process.env.HF_TOKEN = originalHfToken;
		}
	});

	it("validates query params, normalizes models, caches hits, honors refresh=1, and forwards HF_TOKEN", async () => {
		process.env.HF_TOKEN = "hf_test_secret_token";
		const requests: Array<{ url: string; authHeader?: string }> = [];
		let currentTime = 1_700_000_000_000;

		const fetchImpl: HfLiveHubControllerDeps["fetchImpl"] = async (
			input,
			init,
		) => {
			const headers = (init?.headers ?? {}) as Record<string, string>;
			requests.push({
				url: String(input),
				authHeader: headers.Authorization,
			});
			return new Response(
				JSON.stringify([
					null,
					{
						id: "meta-llama/Llama-3.1-8B-Instruct",
						likes: 4200,
						downloads: 950000,
						pipeline_tag: "text-generation",
						library_name: "transformers",
						tags: ["transformers", "safetensors"],
						lastModified: "2026-12-01T12:00:00.000Z",
					},
				]),
				{ status: 200, headers: { "Content-Type": "application/json" } },
			);
		};

		const srv = await startRouter(
			"/api/hf-live",
			createHfLiveHubRouter({
				fetchImpl,
				now: () => currentTime,
			}),
		);

		try {
			const invalidRes = await fetch(
				`${srv.baseUrl}/hub?kind=models&search=${encodeURIComponent("bad<script>")}`,
			);
			assert.equal(invalidRes.status, 400);
			assert.equal(
				((await invalidRes.json()) as { error: { code: string } }).error.code,
				"INVALID_HUB_QUERY",
			);

			const firstRes = await fetch(
				`${srv.baseUrl}/hub?kind=models&sort=downloads&search=llama&filter=transformers&limit=5`,
			);
			assert.equal(firstRes.status, 200);
			const firstBody = (await firstRes.json()) as {
				cached: boolean;
				items: Array<{ id: string }>;
			};
			assert.equal(firstBody.cached, false);
			assert.equal(firstBody.items.length, 1);
			assert.equal(firstBody.items[0]?.id, "meta-llama/Llama-3.1-8B-Instruct");
			assert.equal(requests.length, 1);
			assert.equal(requests[0]?.authHeader, "Bearer hf_test_secret_token");
			assert.match(
				requests[0]?.url ?? "",
				/^https:\/\/huggingface\.co\/api\/models\?sort=downloads&direction=-1&limit=5&search=llama&filter=transformers$/,
			);

			// Second identical request within TTL hits cache without calling fetch
			currentTime += 10_000;
			const cachedRes = await fetch(
				`${srv.baseUrl}/hub?kind=models&sort=downloads&search=llama&filter=transformers&limit=5`,
			);
			assert.equal(cachedRes.status, 200);
			const cachedBody = (await cachedRes.json()) as { cached: boolean };
			assert.equal(cachedBody.cached, true);
			assert.equal(requests.length, 1);

			// refresh=1 bypasses cache
			const refreshedRes = await fetch(
				`${srv.baseUrl}/hub?kind=models&sort=downloads&search=llama&filter=transformers&limit=5&refresh=1`,
			);
			assert.equal(refreshedRes.status, 200);
			const refreshedBody = (await refreshedRes.json()) as { cached: boolean };
			assert.equal(refreshedBody.cached, false);
			assert.equal(requests.length, 2);
		} finally {
			await srv.close();
		}
	});

	it("handles datasets, spaces sort remap (downloads->likes), papers search/sort/limit, and 502 upstream errors", async () => {
		delete process.env.HF_TOKEN;
		const seenUrls: string[] = [];
		let failUpstream = false;

		const fetchImpl: HfLiveHubControllerDeps["fetchImpl"] = async (input) => {
			const urlStr = String(input);
			seenUrls.push(urlStr);
			if (failUpstream) {
				return new Response("Upstream Down", { status: 503 });
			}
			if (urlStr.includes("/api/datasets")) {
				return new Response(
					JSON.stringify([
						{
							id: "HuggingFaceFW/fineweb",
							likes: 1200,
							downloads: 340000,
							tags: ["parquet"],
							lastModified: "2026-12-01T00:00:00.000Z",
						},
					]),
					{ status: 200 },
				);
			}
			if (urlStr.includes("/api/spaces")) {
				return new Response(
					JSON.stringify([
						{
							id: "black-forest-labs/FLUX.1-dev",
							likes: 900,
							sdk: "gradio",
							tags: ["gradio"],
							lastModified: "2026-12-01T00:00:00.000Z",
						},
					]),
					{ status: 200 },
				);
			}
			// daily_papers
			return new Response(
				JSON.stringify([
					{
						publishedAt: "2026-12-01T08:00:00.000Z",
						paper: {
							id: "2612.00001",
							title: "FlashAttention v4 Kernel",
							summary: "Fast attention kernel for Hopper GPUs.",
							upvotes: 120,
							authors: [{ name: "Tri Dao" }],
						},
					},
					{
						publishedAt: "2026-12-02T08:00:00.000Z",
						paper: {
							id: "2612.00002",
							title: "Sparse Attention Routing",
							summary: "Sub-quadratic routing for long context.",
							upvotes: 350,
							authors: [{ name: "Jane Researcher" }],
						},
					},
					{
						publishedAt: "2026-11-30T08:00:00.000Z",
						paper: {
							id: "2611.99999",
							title: "Audio Codec Quantization",
							summary: "Unrelated speech paper.",
							upvotes: 500,
							authors: [{ name: "Audio Lab" }],
						},
					},
				]),
				{ status: 200 },
			);
		};

		const srv = await startRouter(
			"/api/hf-live",
			createHfLiveHubRouter({ fetchImpl }),
		);

		try {
			const dsRes = await fetch(`${srv.baseUrl}/hub?kind=datasets&limit=3`);
			assert.equal(dsRes.status, 200);
			const dsBody = (await dsRes.json()) as {
				kind: string;
				items: Array<{ id: string }>;
			};
			assert.equal(dsBody.kind, "datasets");
			assert.equal(dsBody.items[0]?.id, "HuggingFaceFW/fineweb");

			const spRes = await fetch(
				`${srv.baseUrl}/hub?kind=spaces&sort=downloads&limit=2`,
			);
			assert.equal(spRes.status, 200);
			assert.match(seenUrls[1] ?? "", /\/api\/spaces\?sort=likes&/);

			const papersByLikes = await fetch(
				`${srv.baseUrl}/hub?kind=papers&sort=likes&search=attention&limit=1`,
			);
			assert.equal(papersByLikes.status, 200);
			const likesBody = (await papersByLikes.json()) as {
				items: Array<{ id: string; likes: number }>;
			};
			assert.equal(likesBody.items.length, 1);
			assert.equal(likesBody.items[0]?.id, "2612.00002");

			const papersByDate = await fetch(
				`${srv.baseUrl}/hub?kind=papers&sort=lastModified&search=attention&limit=2`,
			);
			assert.equal(papersByDate.status, 200);
			const dateBody = (await papersByDate.json()) as {
				items: Array<{ id: string }>;
			};
			assert.deepEqual(
				dateBody.items.map((i) => i.id),
				["2612.00002", "2612.00001"],
			);

			failUpstream = true;
			const errRes = await fetch(
				`${srv.baseUrl}/hub?kind=datasets&limit=3&refresh=1`,
			);
			assert.equal(errRes.status, 502);
			assert.equal(
				((await errRes.json()) as { error: { code: string } }).error.code,
				"HF_HUB_UPSTREAM_ERROR",
			);
		} finally {
			await srv.close();
		}
	});

	it("validates toolId, resolves mapped Hub query, and maps network errors to 502 on GET /tool/:toolId", async () => {
		let shouldReject = false;
		const srv = await startRouter(
			"/api/hf-live",
			createHfLiveHubRouter({
				fetchImpl: async () => {
					if (shouldReject) {
						throw new Error("ECONNRESET");
					}
					return new Response(
						JSON.stringify([
							{
								id: "Qwen/Qwen2.5-7B-Instruct",
								likes: 2000,
								downloads: 500000,
								pipeline_tag: "text-generation",
								library_name: "transformers",
								tags: ["transformers"],
							},
						]),
						{ status: 200 },
					);
				},
			}),
		);

		try {
			const badTool = await fetch(`${srv.baseUrl}/tool/INVALID_TOOL!`);
			assert.equal(badTool.status, 400);
			assert.equal(
				((await badTool.json()) as { error: { code: string } }).error.code,
				"INVALID_TOOL_ID",
			);

			const okTool = await fetch(`${srv.baseUrl}/tool/transformers`);
			assert.equal(okTool.status, 200);
			const okBody = (await okTool.json()) as {
				toolId: string;
				label: string;
				items: Array<{ id: string }>;
			};
			assert.equal(okBody.toolId, "transformers");
			assert.ok(okBody.label.length > 0);
			assert.equal(okBody.items.length, 1);

			shouldReject = true;
			const errTool = await fetch(`${srv.baseUrl}/tool/diffusers`);
			assert.equal(errTool.status, 502);
			assert.equal(
				((await errTool.json()) as { error: { code: string } }).error.code,
				"HF_HUB_UPSTREAM_ERROR",
			);
		} finally {
			await srv.close();
		}
	});
});
