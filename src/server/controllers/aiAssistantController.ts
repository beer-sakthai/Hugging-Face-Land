import express from "express";
import { z } from "zod";
import {
	buildDesignDocAiPrompt,
	buildOpsTriagePrompt,
	buildPipelineDiagnosisPrompt,
	buildQuizTutorPrompt,
	buildStackAdvisorPrompt,
	classifyGeminiApiError,
	computeTokensPerSec,
	DEFAULT_FAST_MODEL,
	DEFAULT_REASONING_MODEL,
	filterValidEcosystemToolIds,
	FREE_GEMINI_MODELS,
	sanitizeHubModelIds,
	type AiStatusResponse,
	type CompareStreamEvent,
	type DesignDocAiResponse,
	type OpsTriageResponse,
	type PipelineDiagnosisResponse,
	type PipelineSeverity,
	type QuizTutorResponse,
	type StackAdvisorResponse,
} from "../../lib/aiWorkspaceEngine.ts";
import { HF_ECOSYSTEM_PRODUCTS } from "../../lib/hfEcosystemCatalog.ts";
import {
	generateFreeJson,
	generateFreeText,
	isGeminiConfigured,
	streamFreeModel,
	Type,
} from "../services/geminiClient.ts";
import {
	generateLocalDesignDocText,
	generateLocalOpsTriageText,
	generateLocalPipelineDiagnosis,
	generateLocalQuizTutor,
	generateLocalStackRecommendation,
	streamLocalCompareResponse,
} from "../services/localKeylessEngine.ts";

const designDocSchema = z.object({
	action: z.enum(["draft-section", "explain-drift", "summarize-review"]),
	docTitle: z.string().min(1).max(200),
	serviceName: z.string().min(1).max(120),
	targetSection: z.enum(["overview", "architecture"]).optional(),
	currentOverview: z.string().max(8000).default(""),
	currentArchitecture: z.string().max(12000).default(""),
	protoSummary: z.string().max(8000).default(""),
	endpointSummary: z.string().max(4000).default(""),
	driftSummary: z.string().max(4000).default(""),
	reviewCommentsSummary: z.string().max(6000).default(""),
	customInstruction: z.string().max(600).optional(),
});

const pipelineDiagnosisSchema = z.object({
	stage: z.string().min(1).max(80),
	mode: z.string().min(1).max(80),
	parityPct: z.number().min(0).max(100),
	averageDurationMs: z.number().min(0).max(600000),
	degradationStatus: z.string().min(1).max(40),
	autoRetryEnabled: z.boolean(),
	resyncHistory: z
		.array(
			z.object({
				id: z.string().max(80),
				durationMs: z.number().min(0).max(600000),
				status: z.enum(["completed", "failed"]),
				attempts: z.number().int().min(1).max(20),
				pipelineLabel: z.string().max(120),
				completedAt: z.string().max(80),
			}),
		)
		.max(20),
});

const stackAdvisorSchema = z.object({
	requirements: z.string().min(4).max(1200),
	currentStackIds: z.array(z.string().max(64)).max(40).default([]),
});

const compareStreamSchema = z.object({
	prompt: z.string().min(2).max(2000),
});

const opsTriageSchema = z.object({
	action: z.enum(["summarize-flakes", "draft-cleanup-pr", "audit-blockers"]),
	openFlakes: z
		.array(
			z.object({
				id: z.string().max(64),
				testName: z.string().max(240),
				suite: z.string().max(120),
				failureRatePct: z.number().min(0).max(100),
				suspectedCause: z.string().max(400),
				status: z.string().max(60),
			}),
		)
		.max(100),
	legacyCallers: z
		.array(
			z.object({
				filePath: z.string().max(240),
				symbol: z.string().max(160),
				migrated: z.boolean(),
			}),
		)
		.max(100),
	mobileRunsSummary: z.string().max(2000).default(""),
	customFocus: z.string().max(400).optional(),
});

const quizTutorSchema = z.object({
	questionPrompt: z.string().min(4).max(600),
	selectedOptionLabel: z.string().min(1).max(300),
	correctOptionLabel: z.string().min(1).max(300),
	isCorrect: z.boolean(),
	baseExplanation: z.string().max(1000).default(""),
	learnerQuestion: z.string().max(400).optional(),
});

export interface AiAssistantControllerDeps {
	generateFreeJson: typeof generateFreeJson;
	generateFreeText: typeof generateFreeText;
	isGeminiConfigured: typeof isGeminiConfigured;
	streamFreeModel: typeof streamFreeModel;
}

export function createAiAssistantRouter(
	deps: Partial<AiAssistantControllerDeps> = {},
): express.Router {
	const checkGeminiConfigured = deps.isGeminiConfigured ?? isGeminiConfigured;
	const runGenerateFreeText = deps.generateFreeText ?? generateFreeText;
	const runGenerateFreeJson = deps.generateFreeJson ?? generateFreeJson;
	const runStreamFreeModel = deps.streamFreeModel ?? streamFreeModel;
	const hasCustomTextGenerator = Boolean(deps.generateFreeText);
	const hasCustomJsonGenerator = Boolean(deps.generateFreeJson);
	const router = express.Router();

	router.get("/status", (_req, res) => {
		const configured = checkGeminiConfigured();
		const payload: AiStatusResponse = {
			configured,
			mode: configured ? "gemini" : "local-keyless",
			keylessReady: true,
			freeTierOnly: true,
			models: FREE_GEMINI_MODELS,
		};
		res.json(payload);
	});

	router.post("/design-doc", async (req, res) => {
		const parsed = designDocSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid design doc AI request payload.",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}

		try {
			const model =
				parsed.data.action === "summarize-review"
					? DEFAULT_FAST_MODEL
					: DEFAULT_REASONING_MODEL;

			if (!hasCustomTextGenerator && !checkGeminiConfigured()) {
				const payload: DesignDocAiResponse = {
					action: parsed.data.action,
					model,
					content: generateLocalDesignDocText(parsed.data),
					suggestedTarget: parsed.data.targetSection,
					generatedAt: new Date().toISOString(),
				};
				res.json(payload);
				return;
			}

			const { systemInstruction, userPrompt } = buildDesignDocAiPrompt(
				parsed.data,
			);
			const result = await runGenerateFreeText({
				model,
				systemInstruction,
				userPrompt,
			});

			const payload: DesignDocAiResponse = {
				action: parsed.data.action,
				model: result.model,
				content: result.text,
				suggestedTarget: parsed.data.targetSection,
				generatedAt: new Date().toISOString(),
			};
			res.json(payload);
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	router.post("/diagnose-pipeline", async (req, res) => {
		const parsed = pipelineDiagnosisSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid pipeline diagnosis payload.",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}

		try {
			if (!hasCustomJsonGenerator && !checkGeminiConfigured()) {
				const local = generateLocalPipelineDiagnosis(parsed.data);
				const payload: PipelineDiagnosisResponse = {
					severity: local.severity,
					headline: local.headline,
					rootCause: local.rootCause,
					recommendedActions: local.recommendedActions.slice(0, 5),
					safeToCutover: local.safeToCutover,
					model: DEFAULT_REASONING_MODEL,
					generatedAt: new Date().toISOString(),
				};
				res.json(payload);
				return;
			}

			const { systemInstruction, userPrompt } = buildPipelineDiagnosisPrompt(
				parsed.data,
			);
			const { data, model } = await runGenerateFreeJson<{
				severity: PipelineSeverity;
				headline: string;
				rootCause: string;
				recommendedActions: string[];
				safeToCutover: boolean;
			}>({
				model: DEFAULT_REASONING_MODEL,
				systemInstruction,
				userPrompt,
				responseSchema: {
					type: Type.OBJECT,
					properties: {
						severity: {
							type: Type.STRING,
							enum: ["healthy", "watch", "degraded", "critical"],
						},
						headline: { type: Type.STRING },
						rootCause: { type: Type.STRING },
						recommendedActions: {
							type: Type.ARRAY,
							items: { type: Type.STRING },
						},
						safeToCutover: { type: Type.BOOLEAN },
					},
					required: [
						"severity",
						"headline",
						"rootCause",
						"recommendedActions",
						"safeToCutover",
					],
				},
			});

			const payload: PipelineDiagnosisResponse = {
				severity: data.severity,
				headline: data.headline,
				rootCause: data.rootCause,
				recommendedActions: (data.recommendedActions ?? []).slice(0, 5),
				safeToCutover: Boolean(data.safeToCutover),
				model,
				generatedAt: new Date().toISOString(),
			};
			res.json(payload);
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	router.post("/recommend-stack", async (req, res) => {
		const parsed = stackAdvisorSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Please describe your workload requirements (at least 4 characters).",
			});
			return;
		}

		try {
			const catalogSummary = HF_ECOSYSTEM_PRODUCTS.map((item) => ({
				id: item.id,
				name: item.name,
				category: item.category,
				runtime: item.runtime,
				description: item.description,
			}));
			const validIds = HF_ECOSYSTEM_PRODUCTS.map((item) => item.id);

			if (!hasCustomJsonGenerator && !checkGeminiConfigured()) {
				const local = generateLocalStackRecommendation({
					requirements: parsed.data.requirements,
					currentStackIds: parsed.data.currentStackIds,
					catalogSummary,
				});
				const payload: StackAdvisorResponse = {
					summary: local.summary,
					recommendedToolIds: filterValidEcosystemToolIds(
						local.recommendedToolIds,
						validIds,
						6,
					),
					suggestedHubModels: sanitizeHubModelIds(local.suggestedHubModels, 4),
					vramEstimateNote: local.vramEstimateNote,
					model: DEFAULT_REASONING_MODEL,
					generatedAt: new Date().toISOString(),
				};
				res.json(payload);
				return;
			}

			const { systemInstruction, userPrompt } = buildStackAdvisorPrompt({
				requirements: parsed.data.requirements,
				currentStackIds: parsed.data.currentStackIds,
				catalogSummary,
			});

			const { data, model } = await runGenerateFreeJson<{
				summary: string;
				recommendedToolIds: string[];
				suggestedHubModels: string[];
				vramEstimateNote: string;
			}>({
				model: DEFAULT_REASONING_MODEL,
				systemInstruction,
				userPrompt,
				responseSchema: {
					type: Type.OBJECT,
					properties: {
						summary: { type: Type.STRING },
						recommendedToolIds: {
							type: Type.ARRAY,
							items: { type: Type.STRING },
						},
						suggestedHubModels: {
							type: Type.ARRAY,
							items: { type: Type.STRING },
						},
						vramEstimateNote: { type: Type.STRING },
					},
					required: [
						"summary",
						"recommendedToolIds",
						"suggestedHubModels",
						"vramEstimateNote",
					],
				},
			});

			const payload: StackAdvisorResponse = {
				summary: data.summary,
				recommendedToolIds: filterValidEcosystemToolIds(
					data.recommendedToolIds ?? [],
					validIds,
					6,
				),
				suggestedHubModels: sanitizeHubModelIds(
					data.suggestedHubModels ?? [],
					4,
				),
				vramEstimateNote: data.vramEstimateNote,
				model,
				generatedAt: new Date().toISOString(),
			};
			res.json(payload);
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	router.post("/compare-stream", async (req, res) => {
		const parsed = compareStreamSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Prompt must be between 2 and 2000 characters.",
			});
			return;
		}

		const useLocalStream = !checkGeminiConfigured();

		res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
		res.setHeader("Cache-Control", "no-cache, no-transform");
		res.setHeader("Connection", "keep-alive");
		res.flushHeaders?.();

		let clientClosed = false;
		res.on("close", () => {
			if (!res.writableEnded) {
				clientClosed = true;
			}
		});

		const sendEvent = (event: CompareStreamEvent) => {
			if (!clientClosed && !res.writableEnded) {
				res.write(`data: ${JSON.stringify(event)}\n\n`);
			}
		};

		const models = [DEFAULT_FAST_MODEL, DEFAULT_REASONING_MODEL];
		sendEvent({
			type: "start",
			models,
			startedAt: new Date().toISOString(),
		});

		await Promise.all(
			models.map(async (model) => {
				try {
					const metrics = useLocalStream
						? await streamLocalCompareResponse({
								model,
								prompt: parsed.data.prompt,
								onDelta: (delta) => {
									sendEvent({
										type: "delta",
										model,
										delta,
									});
								},
							})
						: await runStreamFreeModel({
								model,
								prompt: parsed.data.prompt,
								onDelta: (delta) => {
									sendEvent({
										type: "delta",
										model,
										delta,
									});
								},
							});
					sendEvent({
						type: "model-done",
						model,
						ttftMs: metrics.ttftMs,
						totalLatencyMs: metrics.totalLatencyMs,
						outputTokens: metrics.outputTokens,
						tokensPerSec: computeTokensPerSec(
							metrics.outputTokens,
							metrics.totalLatencyMs,
						),
					});
				} catch (err) {
					const classified = classifyGeminiApiError(err);
					sendEvent({
						type: "model-error",
						model,
						error: classified.message,
						statusCode: classified.status,
					});
				}
			}),
		);

		sendEvent({
			type: "done",
			completedAt: new Date().toISOString(),
		});
		res.end();
	});

	router.post("/ops-triage", async (req, res) => {
		const parsed = opsTriageSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid Ops & QA triage payload.",
			});
			return;
		}

		try {
			const model =
				parsed.data.action === "draft-cleanup-pr"
					? DEFAULT_REASONING_MODEL
					: DEFAULT_FAST_MODEL;
			const titleMap = {
				"summarize-flakes": "Flake Cluster Root-Cause Brief",
				"draft-cleanup-pr": "Cleanup & Stabilization PR Draft",
				"audit-blockers": "Release Go / No-Go Blocker Audit",
			} as const;

			if (!hasCustomTextGenerator && !checkGeminiConfigured()) {
				const payload: OpsTriageResponse = {
					action: parsed.data.action,
					model,
					title: titleMap[parsed.data.action],
					content: generateLocalOpsTriageText(parsed.data),
					generatedAt: new Date().toISOString(),
				};
				res.json(payload);
				return;
			}

			const { systemInstruction, userPrompt } = buildOpsTriagePrompt(
				parsed.data,
			);
			const result = await runGenerateFreeText({
				model,
				systemInstruction,
				userPrompt,
			});

			const payload: OpsTriageResponse = {
				action: parsed.data.action,
				model: result.model,
				title: titleMap[parsed.data.action],
				content: result.text,
				generatedAt: new Date().toISOString(),
			};
			res.json(payload);
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	router.post("/quiz-tutor", async (req, res) => {
		const parsed = quizTutorSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid quiz tutor request payload.",
			});
			return;
		}

		try {
			if (!hasCustomJsonGenerator && !checkGeminiConfigured()) {
				const local = generateLocalQuizTutor(parsed.data);
				const payload: QuizTutorResponse = {
					model: DEFAULT_FAST_MODEL,
					explanation: local.explanation,
					keyTakeaway: local.keyTakeaway,
					generatedAt: new Date().toISOString(),
				};
				res.json(payload);
				return;
			}

			const { systemInstruction, userPrompt } = buildQuizTutorPrompt(
				parsed.data,
			);
			const { data, model } = await runGenerateFreeJson<{
				explanation: string;
				keyTakeaway: string;
			}>({
				model: DEFAULT_FAST_MODEL,
				systemInstruction,
				userPrompt,
				responseSchema: {
					type: Type.OBJECT,
					properties: {
						explanation: { type: Type.STRING },
						keyTakeaway: { type: Type.STRING },
					},
					required: ["explanation", "keyTakeaway"],
				},
			});

			const payload: QuizTutorResponse = {
				model,
				explanation: data.explanation,
				keyTakeaway: data.keyTakeaway,
				generatedAt: new Date().toISOString(),
			};
			res.json(payload);
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	return router;
}
