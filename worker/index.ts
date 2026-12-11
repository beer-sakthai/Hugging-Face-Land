import {
	classifyWorkerGeminiError,
	createGeminiWorkerClient,
	createGeminiWorkerGenerator,
	GEMINI_WORKER_ALLOWED_MODELS,
	GEMINI_WORKER_DEFAULT_MODEL,
	isGeminiWorkerConfigured,
	isGeminiWorkerModel,
} from "./gemini.ts";
import type {
	GeminiGenerateJsonParams,
	GeminiGenerateTextParams,
	GeminiWorkerErrorInfo,
	GeminiWorkerGenerator,
	GeminiWorkerModelId,
} from "./gemini.ts";
import { GeminiWorkflowStore } from "./state.ts";
import type {
	WorkerStepStatus,
	WorkerWorkflowStatus,
	WorkflowApprovalPayload,
	WorkflowStateListener,
	WorkflowStateSnapshot,
} from "./state.ts";
import {
	GEMINI_WORKFLOW_STEPS,
	GeminiWorkflowRunner,
} from "./workflow.ts";
import type {
	GeminiAnalysisOutput,
	GeminiFinalOutput,
	GeminiPlanOutput,
	GeminiWorkflowRunnerOptions,
	GeminiWorkflowStartInput,
	GeminiWorkflowStepName,
} from "./workflow.ts";

export {
	classifyWorkerGeminiError,
	createGeminiWorkerClient,
	createGeminiWorkerGenerator,
	GEMINI_WORKER_ALLOWED_MODELS,
	GEMINI_WORKER_DEFAULT_MODEL,
	GEMINI_WORKFLOW_STEPS,
	GeminiWorkflowRunner,
	GeminiWorkflowStore,
	isGeminiWorkerConfigured,
	isGeminiWorkerModel,
};

export type {
	GeminiAnalysisOutput,
	GeminiFinalOutput,
	GeminiGenerateJsonParams,
	GeminiGenerateTextParams,
	GeminiPlanOutput,
	GeminiWorkerErrorInfo,
	GeminiWorkerGenerator,
	GeminiWorkerModelId,
	GeminiWorkflowRunnerOptions,
	GeminiWorkflowStartInput,
	GeminiWorkflowStepName,
	WorkerStepStatus,
	WorkerWorkflowStatus,
	WorkflowApprovalPayload,
	WorkflowStateListener,
	WorkflowStateSnapshot,
};

export interface GeminiWorkerApp {
	runner: GeminiWorkflowRunner;
	store: GeminiWorkflowStore;
	fetch(request: Request): Promise<Response>;
}

/**
 * Creates a standard Web Fetch-compatible Gemini worker with workflow endpoints
 * and Server-Sent Events (SSE) streaming.
 *
 * Routes:
 * - GET  /api/worker/health       - Gemini worker runtime status
 * - POST /api/workflow/start      - Start a Gemini-powered workflow instance
 * - GET  /api/workflow/status/:id - Get current workflow state and step outputs
 * - POST /api/workflow/event/:id  - Submit user-approval event to a waiting workflow
 * - GET  /api/workflow/stream/:id - SSE stream of live workflow state updates
 */
export function createGeminiWorker(
	options?: GeminiWorkflowRunnerOptions,
): GeminiWorkerApp {
	const store = options?.store ?? new GeminiWorkflowStore();
	const runner = new GeminiWorkflowRunner({ ...options, store });

	const fetchHandler = async (request: Request): Promise<Response> => {
		const url = new URL(request.url);

		if (url.pathname === "/api/worker/health" && request.method === "GET") {
			return Response.json({
				runtime: "gemini",
				configured: isGeminiWorkerConfigured(),
				defaultModel: options?.defaultModel ?? GEMINI_WORKER_DEFAULT_MODEL,
				allowedModels: GEMINI_WORKER_ALLOWED_MODELS,
			});
		}

		if (url.pathname === "/api/workflow/start" && request.method === "POST") {
			try {
				const rawBody = await request.text();
				let parsed: GeminiWorkflowStartInput = {};
				if (rawBody.trim().length > 0) {
					try {
						const decoded = JSON.parse(rawBody) as unknown;
						if (
							typeof decoded !== "object" ||
							decoded === null ||
							Array.isArray(decoded)
						) {
							return Response.json(
								{
									error: "Request body must be a JSON object.",
									code: "INVALID_JSON",
								},
								{ status: 400 },
							);
						}
						parsed = decoded as GeminiWorkflowStartInput;
					} catch {
						return Response.json(
							{
								error: "Invalid JSON payload for workflow start",
								code: "INVALID_JSON",
							},
							{ status: 400 },
						);
					}
				}

				if (parsed.model && !isGeminiWorkerModel(parsed.model)) {
					return Response.json(
						{
							error: `Unsupported Gemini model "${String(parsed.model)}". Allowed: ${GEMINI_WORKER_ALLOWED_MODELS.join(", ")}.`,
						},
						{ status: 400 },
					);
				}

				const { instanceId, snapshot } = runner.start(parsed);
				return Response.json(
					{
						instanceId,
						runtime: "gemini",
						model: snapshot.model,
						status: snapshot,
						message: "Gemini workflow started successfully",
					},
					{ status: 202 },
				);
			} catch (err) {
				const classified = classifyWorkerGeminiError(err);
				return Response.json(
					{ error: classified.message, code: classified.code },
					{ status: classified.status },
				);
			}
		}

		if (
			url.pathname.startsWith("/api/workflow/status/") &&
			request.method === "GET"
		) {
			const instanceId = decodeURIComponent(
				url.pathname.slice("/api/workflow/status/".length),
			).trim();
			if (!instanceId) {
				return Response.json(
					{ error: "Instance ID required" },
					{ status: 400 },
				);
			}

			const snapshot = runner.getStatus(instanceId);
			if (!snapshot) {
				return Response.json(
					{ error: `Workflow instance "${instanceId}" not found` },
					{ status: 404 },
				);
			}

			return Response.json(snapshot);
		}

		if (
			url.pathname.startsWith("/api/workflow/event/") &&
			request.method === "POST"
		) {
			const instanceId = decodeURIComponent(
				url.pathname.slice("/api/workflow/event/".length),
			).trim();
			if (!instanceId) {
				return Response.json(
					{ error: "Instance ID required" },
					{ status: 400 },
				);
			}

			try {
				const body = (await request.json()) as Partial<WorkflowApprovalPayload>;
				if (typeof body.approved !== "boolean") {
					return Response.json(
						{ error: 'Request body must include boolean "approved".' },
						{ status: 400 },
					);
				}

				const delivered = runner.sendApproval(instanceId, {
					approved: body.approved,
					comment:
						typeof body.comment === "string" ? body.comment.trim() : undefined,
				});

				if (!delivered) {
					return Response.json(
						{
							error: `Workflow instance "${instanceId}" is not waiting for approval.`,
						},
						{ status: 409 },
					);
				}

				return Response.json({
					success: true,
					message: "Approval event delivered to Gemini workflow",
				});
			} catch {
				return Response.json(
					{ error: "Invalid JSON payload for workflow event" },
					{ status: 400 },
				);
			}
		}

		if (
			url.pathname.startsWith("/api/workflow/stream/") &&
			request.method === "GET"
		) {
			const instanceId = decodeURIComponent(
				url.pathname.slice("/api/workflow/stream/".length),
			).trim();
			if (!instanceId) {
				return Response.json(
					{ error: "Instance ID required" },
					{ status: 400 },
				);
			}
			if (!runner.getStatus(instanceId)) {
				return Response.json(
					{ error: `Workflow instance "${instanceId}" not found` },
					{ status: 404 },
				);
			}

			const encoder = new TextEncoder();
			let unsubscribe: (() => void) | null = null;
			let closed = false;

			const stream = new ReadableStream<Uint8Array>({
				start(controller) {
					const unsub = store.subscribe(instanceId, (snapshot) => {
						if (closed) return;
						controller.enqueue(
							encoder.encode(`data: ${JSON.stringify(snapshot)}\n\n`),
						);
						if (
							snapshot.workflowStatus === "completed" ||
							snapshot.workflowStatus === "error"
						) {
							closed = true;
							unsubscribe?.();
							unsubscribe = null;
							controller.close();
						}
					});
					if (closed) {
						unsub?.();
					} else {
						unsubscribe = unsub;
					}
				},
				cancel() {
					closed = true;
					unsubscribe?.();
					unsubscribe = null;
				},
			});

			return new Response(stream, {
				status: 200,
				headers: {
					"Content-Type": "text/event-stream; charset=utf-8",
					"Cache-Control": "no-cache, no-transform",
					Connection: "keep-alive",
				},
			});
		}

		return Response.json({ error: "Not Found" }, { status: 404 });
	};

	return {
		runner,
		store,
		fetch: fetchHandler,
	};
}

const defaultGeminiWorker = createGeminiWorker();

export default defaultGeminiWorker;
