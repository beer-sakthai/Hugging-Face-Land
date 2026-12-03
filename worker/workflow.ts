import crypto from "node:crypto";
import {
	createGeminiWorkerGenerator,
	GEMINI_WORKER_DEFAULT_MODEL,
	isGeminiWorkerModel,
	Type,
} from "./gemini.ts";
import type { GeminiWorkerGenerator, GeminiWorkerModelId } from "./gemini.ts";
import { GeminiWorkflowStore } from "./state.ts";
import type {
	WorkflowApprovalPayload,
	WorkflowStateSnapshot,
} from "./state.ts";

export const GEMINI_WORKFLOW_STEPS = [
	"analyze input",
	"draft execution plan",
	"wait for approval",
	"finalize with gemini",
] as const;

export type GeminiWorkflowStepName = (typeof GEMINI_WORKFLOW_STEPS)[number];

export interface GeminiWorkflowStartInput {
	task?: string;
	prompt?: string;
	context?: string;
	model?: GeminiWorkerModelId;
	approvalTimeoutMs?: number;
}

export interface GeminiAnalysisOutput {
	intent: string;
	riskLevel: "low" | "medium" | "high";
	keyConsiderations: string[];
	recommendedNextStep: string;
}

export interface GeminiPlanOutput {
	headline: string;
	steps: string[];
	verificationCriteria: string[];
}

export interface GeminiFinalOutput {
	status: "approved" | "rejected";
	summary: string;
	actionItems: string[];
	reviewerComment?: string;
}

export interface GeminiWorkflowRunnerOptions {
	store?: GeminiWorkflowStore;
	generator?: GeminiWorkerGenerator;
	defaultModel?: GeminiWorkerModelId;
	defaultApprovalTimeoutMs?: number;
}

const DEFAULT_APPROVAL_TIMEOUT_MS = 60 * 60 * 1000;

/**
 * GeminiWorkflowRunner
 *
 * Replaces the legacy Cloudflare WorkflowEntrypoint with a server-side
 * Gemini-powered multi-step orchestrator using @google/genai.
 */
export class GeminiWorkflowRunner {
	readonly store: GeminiWorkflowStore;
	private readonly generator: GeminiWorkerGenerator;
	private readonly defaultModel: GeminiWorkerModelId;
	private readonly defaultApprovalTimeoutMs: number;
	private readonly activeExecutions = new Map<string, Promise<void>>();

	constructor(options?: GeminiWorkflowRunnerOptions) {
		this.store = options?.store ?? new GeminiWorkflowStore();
		this.defaultModel = options?.defaultModel ?? GEMINI_WORKER_DEFAULT_MODEL;
		this.generator =
			options?.generator ??
			createGeminiWorkerGenerator({ defaultModel: this.defaultModel });
		this.defaultApprovalTimeoutMs =
			options?.defaultApprovalTimeoutMs ?? DEFAULT_APPROVAL_TIMEOUT_MS;
	}

	start(input: GeminiWorkflowStartInput = {}): {
		instanceId: string;
		snapshot: WorkflowStateSnapshot;
		completion: Promise<void>;
	} {
		const model = input.model ?? this.defaultModel;
		if (!isGeminiWorkerModel(model)) {
			throw new Error(`Unsupported Gemini worker model "${String(model)}".`);
		}

		const instanceId = `gw_${crypto.randomUUID()}`;
		const snapshot = this.store.createInstance({
			instanceId,
			model,
			steps: GEMINI_WORKFLOW_STEPS,
		});

		const completion = this.execute(instanceId, model, input).finally(() => {
			this.activeExecutions.delete(instanceId);
		});
		this.activeExecutions.set(instanceId, completion);

		return { instanceId, snapshot, completion };
	}

	getStatus(instanceId: string): WorkflowStateSnapshot | null {
		return this.store.getSnapshot(instanceId);
	}

	sendApproval(
		instanceId: string,
		payload: WorkflowApprovalPayload,
	): boolean {
		return this.store.sendEvent(instanceId, "user-approval", payload);
	}

	async waitForCompletion(instanceId: string): Promise<void> {
		const pending = this.activeExecutions.get(instanceId);
		if (pending) {
			await pending;
		}
	}

	private async execute(
		instanceId: string,
		model: GeminiWorkerModelId,
		input: GeminiWorkflowStartInput,
	): Promise<void> {
		const taskText =
			input.task?.trim() ||
			input.prompt?.trim() ||
			"Evaluate system rollout readiness and produce a concise release plan.";
		const contextText = input.context?.trim()
			? `\nAdditional context:\n${input.context.trim()}`
			: "";

		let currentStep: GeminiWorkflowStepName = "analyze input";
		try {
			// Step 1: Analyze input with Gemini structured JSON
			this.store.updateStep(instanceId, currentStep, "running");
			const analysisResult =
				await this.generator.generateJson<GeminiAnalysisOutput>({
					model,
					systemInstruction:
						"You are a concise engineering workflow analyst. Classify the incoming task, assess operational risk, and identify the key considerations.",
					prompt: `Analyze this workflow request:\n${taskText}${contextText}`,
					responseSchema: {
						type: Type.OBJECT,
						properties: {
							intent: { type: Type.STRING },
							riskLevel: {
								type: Type.STRING,
								enum: ["low", "medium", "high"],
							},
							keyConsiderations: {
								type: Type.ARRAY,
								items: { type: Type.STRING },
							},
							recommendedNextStep: { type: Type.STRING },
						},
						required: [
							"intent",
							"riskLevel",
							"keyConsiderations",
							"recommendedNextStep",
						],
					},
				});
			this.store.updateStep(
				instanceId,
				currentStep,
				"completed",
				analysisResult.data,
			);

			// Step 2: Draft execution plan with Gemini
			currentStep = "draft execution plan";
			this.store.updateStep(instanceId, currentStep, "running");
			const planResult = await this.generator.generateJson<GeminiPlanOutput>({
				model,
				systemInstruction:
					"You are a production engineering planner. Produce an ordered, concise execution plan with measurable verification criteria.",
				prompt: `Task: ${taskText}${contextText}\n\nPrior analysis JSON:\n${JSON.stringify(analysisResult.data)}`,
				responseSchema: {
					type: Type.OBJECT,
					properties: {
						headline: { type: Type.STRING },
						steps: {
							type: Type.ARRAY,
							items: { type: Type.STRING },
						},
						verificationCriteria: {
							type: Type.ARRAY,
							items: { type: Type.STRING },
						},
					},
					required: ["headline", "steps", "verificationCriteria"],
				},
			});
			this.store.updateStep(
				instanceId,
				currentStep,
				"completed",
				planResult.data,
			);

			// Step 3: Interactive approval gate
			currentStep = "wait for approval";
			this.store.updateStep(instanceId, currentStep, "waiting");
			const approval = await this.store.waitForEvent(
				instanceId,
				"user-approval",
				input.approvalTimeoutMs ?? this.defaultApprovalTimeoutMs,
			);
			this.store.updateStep(instanceId, currentStep, "completed", approval);

			// Step 4: Final Gemini synthesis incorporating approval decision
			currentStep = "finalize with gemini";
			this.store.updateStep(instanceId, currentStep, "running");
			const finalResult = await this.generator.generateJson<GeminiFinalOutput>({
				model,
				systemInstruction:
					"You are a release coordinator summarizing a completed Gemini workflow. Reflect the reviewer approval or rejection faithfully and list concrete next action items.",
				prompt: [
					`Task: ${taskText}`,
					`Analysis: ${JSON.stringify(analysisResult.data)}`,
					`Plan: ${JSON.stringify(planResult.data)}`,
					`Reviewer decision: ${approval.approved ? "APPROVED" : "REJECTED"}`,
					approval.comment ? `Reviewer comment: ${approval.comment}` : "",
				]
					.filter(Boolean)
					.join("\n"),
				responseSchema: {
					type: Type.OBJECT,
					properties: {
						status: {
							type: Type.STRING,
							enum: ["approved", "rejected"],
						},
						summary: { type: Type.STRING },
						actionItems: {
							type: Type.ARRAY,
							items: { type: Type.STRING },
						},
					},
					required: ["status", "summary", "actionItems"],
				},
			});

			const finalOutput: GeminiFinalOutput = {
				status: approval.approved ? "approved" : "rejected",
				summary: finalResult.data.summary,
				actionItems: finalResult.data.actionItems ?? [],
				...(approval.comment ? { reviewerComment: approval.comment } : {}),
			};
			this.store.updateStep(instanceId, currentStep, "completed", finalOutput);
		} catch (err) {
			const message = err instanceof Error ? err.message : String(err);
			this.store.updateStep(
				instanceId,
				currentStep,
				"failed",
				undefined,
				message,
			);
		}
	}
}
