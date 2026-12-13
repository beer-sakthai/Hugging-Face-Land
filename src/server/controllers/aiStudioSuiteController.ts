import "dotenv/config";
import express from "express";
import { z } from "zod";
import {
	Background,
	GoogleGenAI,
	ImageTask,
	ThinkingLevel,
	Type,
} from "@google/genai";
import { classifyGeminiApiError } from "../../lib/aiWorkspaceEngine.ts";
import {
	AI_SUITE_MODELS,
	ALLOWED_SEARCH_MEDIA_MIME_TYPES,
	DECISION_KEY_REGEX,
	estimateBase64ByteLength,
	isValidBase64Payload,
	MAX_DOC_FILE_BYTES,
	MAX_SEARCH_MEDIA_BYTES,
	rankByCosineSimilarity,
	resolveSupportedDocMimeType,
} from "../../lib/aiSuiteEngine.ts";
import { getGeminiClient, isGeminiConfigured } from "../services/geminiClient.ts";

let cachedImageBetaAi: GoogleGenAI | null = null;
let cachedImageBetaKey: string | null = null;

function getImageBetaClient(): GoogleGenAI {
	const apiKey = process.env.GEMINI_API_KEY?.trim();
	if (!apiKey) {
		throw new Error("GEMINI_API_KEY is not configured on the server.");
	}
	if (cachedImageBetaAi && cachedImageBetaKey === apiKey) {
		return cachedImageBetaAi;
	}
	cachedImageBetaKey = apiKey;
	cachedImageBetaAi = new GoogleGenAI({
		apiKey,
		httpOptions: {
			apiVersion: "v1beta",
			timeout: 300_000,
			headers: {
				"User-Agent": "aistudio-build",
			},
		},
	});
	return cachedImageBetaAi;
}

let cachedDecisionsAi: GoogleGenAI | null = null;
let cachedDecisionsKey: string | null = null;

function getDecisionsClient(): GoogleGenAI {
	const apiKey = process.env.GEMINI_API_KEY?.trim();
	if (!apiKey) {
		throw new Error("GEMINI_API_KEY is not configured on the server.");
	}
	if (cachedDecisionsAi && cachedDecisionsKey === apiKey) {
		return cachedDecisionsAi;
	}
	cachedDecisionsKey = apiKey;
	cachedDecisionsAi = new GoogleGenAI({
		apiKey,
		apiVersion: "v1beta",
		httpOptions: {
			headers: {
				"User-Agent": "aistudio-build",
			},
		},
	});
	return cachedDecisionsAi;
}

const layersRequestSchema = z.object({
	prompt: z.string().trim().min(4).max(1600),
	mode: z.enum(["svg-layers", "transparent-cutout"]).default("svg-layers"),
	aspectRatio: z
		.enum(["1:1", "4:3", "3:4", "16:9", "9:16", "3:2", "2:3"])
		.default("16:9"),
	thinkingLevel: z.enum(["MEDIUM", "HIGH"]).default("MEDIUM"),
});

const decisionQuestionSchema = z.discriminatedUnion("type", [
	z.object({
		type: z.literal("noul"),
		instructions: z.string().trim().min(4).max(600),
		criteria: z
			.object({
				true_description: z.string().max(400).optional(),
				false_description: z.string().max(400).optional(),
			})
			.optional(),
	}),
	z.object({
		type: z.literal("choice"),
		instructions: z.string().trim().min(4).max(600),
		criteria: z
			.record(z.string().min(1).max(64), z.string().max(300))
			.refine((val) => Object.keys(val).length >= 2 && Object.keys(val).length <= 32, {
				message: "Choice questions require between 2 and 32 options.",
			}),
	}),
	z.object({
		type: z.literal("score"),
		instructions: z.string().trim().min(4).max(600),
		criteria: z.array(z.string().trim().min(1).max(300)).min(2).max(12),
	}),
]);

const decideRequestSchema = z.object({
	input: z.string().trim().min(3).max(16000),
	questions: z
		.record(z.string().regex(DECISION_KEY_REGEX), decisionQuestionSchema)
		.refine((val) => Object.keys(val).length >= 1 && Object.keys(val).length <= 20, {
			message: "Provide between 1 and 20 valid decision questions.",
		}),
});

const analyzeDocSchema = z.object({
	fileName: z.string().trim().min(1).max(200),
	mimeType: z.string().trim().max(160).optional(),
	base64Data: z.string().min(16),
	question: z.string().trim().min(3).max(1200),
});

const semanticSearchSchema = z.object({
	queryText: z.string().trim().max(2000).default(""),
	media: z
		.object({
			mimeType: z.string().trim().min(3).max(100),
			base64Data: z.string().min(16),
		})
		.optional(),
	items: z
		.array(
			z.object({
				id: z.string().trim().min(1).max(80),
				title: z.string().trim().min(1).max(180),
				category: z.string().trim().min(1).max(80),
				text: z.string().trim().min(2).max(1600),
			}),
		)
		.min(1)
		.max(30),
	topK: z.number().int().min(1).max(30).optional(),
});

export function createAiStudioSuiteRouter(): express.Router {
	const router = express.Router();

	router.get("/status", (_req, res) => {
		res.json({
			configured: isGeminiConfigured(),
			models: AI_SUITE_MODELS,
		});
	});

	// 1. Create editable layers (Nano Banana 3 · v1beta · SVG_LAYERING / Transparent PNG)
	router.post("/layers", async (req, res) => {
		const parsed = layersRequestSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Please enter a clear visual prompt (4–1,600 characters).",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}
		if (!isGeminiConfigured()) {
			res.status(503).json({
				error:
					"GEMINI_API_KEY is not configured on the server. Add your paid API key to generate editable layers with gemini-nano-banana-3.",
				code: "MISSING_API_KEY",
			});
			return;
		}

		try {
			const imageBetaAi = getImageBetaClient();
			const thinkingLevel =
				parsed.data.thinkingLevel === "HIGH"
					? ThinkingLevel.HIGH
					: ThinkingLevel.MEDIUM;

			const config =
				parsed.data.mode === "svg-layers"
					? {
							imageConfig: {
								task: ImageTask.SVG_LAYERING,
								aspectRatio: parsed.data.aspectRatio,
							},
							thinkingConfig: {
								thinkingLevel,
							},
						}
					: {
							imageConfig: {
								background: Background.TRANSPARENT,
								aspectRatio: parsed.data.aspectRatio,
								imageSize: "1K" as const,
							},
							thinkingConfig: {
								thinkingLevel,
							},
						};

			const response = await imageBetaAi.models.generateContent({
				model: AI_SUITE_MODELS.editableLayers,
				contents: {
					parts: [{ text: parsed.data.prompt }],
				},
				config,
			});

			let svgCode: string | null = null;
			let previewDataUrl: string | null = null;
			const notes: string[] = [];

			for (const part of response.candidates?.[0]?.content?.parts ?? []) {
				if (part.thought) continue;
				if (part.inlineData?.data) {
					const mime = part.inlineData.mimeType ?? "image/png";
					if (mime === "image/svg+xml") {
						svgCode = Buffer.from(part.inlineData.data, "base64").toString(
							"utf-8",
						);
					} else if (!previewDataUrl) {
						previewDataUrl = `data:${mime};base64,${part.inlineData.data}`;
					}
				} else if (part.text) {
					notes.push(part.text.trim());
				}
			}

			if (!svgCode && !previewDataUrl) {
				res.status(502).json({
					error:
						"Nano Banana 3 completed without returning an SVG or image payload. Try refining the prompt.",
				});
				return;
			}

			res.json({
				model: AI_SUITE_MODELS.editableLayers,
				mode: parsed.data.mode,
				svgCode,
				previewDataUrl,
				notes: notes.filter(Boolean).join("\n"),
				generatedAt: new Date().toISOString(),
			});
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	// 2. Sort, score & decide (gemini-decision-1 · v1beta · ai.decisions.create)
	router.post("/decide", async (req, res) => {
		const parsed = decideRequestSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error:
					"Invalid Decisions API payload. Ensure input text and valid question keys ([A-Za-z0-9_-]+) are provided.",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}
		if (!isGeminiConfigured()) {
			res.status(503).json({
				error:
					"GEMINI_API_KEY is not configured on the server. Decisions API requires a live server key.",
				code: "MISSING_API_KEY",
			});
			return;
		}

		try {
			const decisionsAi = getDecisionsClient();
			const result = await decisionsAi.decisions.create({
				model: AI_SUITE_MODELS.decisions,
				input: parsed.data.input,
				questions: parsed.data.questions,
			});

			if (!result.answers || Object.keys(result.answers).length === 0) {
				res.status(400).json({
					error:
						"Decisions API returned no answers (the input may have been filtered by safety checks).",
					promptFeedback: result.prompt_feedback ?? null,
				});
				return;
			}

			res.json({
				model: AI_SUITE_MODELS.decisions,
				answers: result.answers,
				usage: result.usage ?? null,
				generatedAt: new Date().toISOString(),
			});
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	// 3. Analyze docs & files (gemini-4-hydrogen · .pdf, .docx, .xlsx, .pptx)
	router.post("/analyze-doc", async (req, res) => {
		const parsed = analyzeDocSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Upload a supported document and enter an analysis question.",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}
		if (!isGeminiConfigured()) {
			res.status(503).json({
				error:
					"GEMINI_API_KEY is not configured on the server. Document analysis requires a live server key.",
				code: "MISSING_API_KEY",
			});
			return;
		}

		const resolvedMime = resolveSupportedDocMimeType(
			parsed.data.fileName,
			parsed.data.mimeType,
		);
		if (!resolvedMime) {
			res.status(400).json({
				error:
					"Unsupported file format. Only .pdf, .docx, .xlsx, and .pptx files are accepted.",
			});
			return;
		}

		const cleanedBase64 = parsed.data.base64Data.trim().replace(/\s+/g, "");
		if (!isValidBase64Payload(cleanedBase64)) {
			res.status(400).json({
				error: "Uploaded file payload is not valid base64 data.",
			});
			return;
		}

		const estimatedBytes = estimateBase64ByteLength(cleanedBase64);
		if (estimatedBytes <= 0 || estimatedBytes > MAX_DOC_FILE_BYTES) {
			res.status(413).json({
				error: "Uploaded document exceeds the 15 MB limit.",
			});
			return;
		}

		try {
			const ai = getGeminiClient();
			const response = await ai.models.generateContent({
				model: AI_SUITE_MODELS.documentAnalysis,
				contents: [
					{
						inlineData: {
							data: cleanedBase64,
							mimeType: resolvedMime,
						},
					},
					`Analyze the attached document "${parsed.data.fileName}" strictly grounded in its actual contents. Answer the user's request: ${parsed.data.question}`,
				],
				config: {
					systemInstruction:
						"You are a precise document analyst. Extract factual findings strictly grounded in the uploaded file. Never fabricate figures or quotes not present in the document.",
					responseMimeType: "application/json",
					responseSchema: {
						type: Type.OBJECT,
						properties: {
							summary: { type: Type.STRING },
							keyPoints: {
								type: Type.ARRAY,
								items: { type: Type.STRING },
							},
							extractedData: {
								type: Type.ARRAY,
								items: {
									type: Type.OBJECT,
									properties: {
										field: { type: Type.STRING },
										value: { type: Type.STRING },
									},
									required: ["field", "value"],
								},
							},
							answer: { type: Type.STRING },
							citations: {
								type: Type.ARRAY,
								items: { type: Type.STRING },
							},
						},
						required: [
							"summary",
							"keyPoints",
							"extractedData",
							"answer",
							"citations",
						],
					},
					thinkingConfig: {
						thinkingLevel: ThinkingLevel.LOW,
					},
				},
			});

			const rawText = response.text?.trim() ?? "";
			if (!rawText) {
				res.status(502).json({
					error: "Gemini returned an empty analysis response.",
				});
				return;
			}

			const analysis = JSON.parse(rawText) as {
				summary: string;
				keyPoints: string[];
				extractedData: Array<{ field: string; value: string }>;
				answer: string;
				citations: string[];
			};

			res.json({
				model: AI_SUITE_MODELS.documentAnalysis,
				fileName: parsed.data.fileName,
				mimeType: resolvedMime,
				byteLength: estimatedBytes,
				analysis,
				generatedAt: new Date().toISOString(),
			});
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	// 4. Smart search & match (gemini-embedding-2 · multimodal semantic similarity)
	router.post("/semantic-search", async (req, res) => {
		const parsed = semanticSearchSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Provide a query and at least one candidate item to rank.",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}
		if (!parsed.data.queryText && !parsed.data.media) {
			res.status(400).json({
				error: "Enter a search query or attach an image/audio clip.",
			});
			return;
		}
		if (!isGeminiConfigured()) {
			res.status(503).json({
				error:
					"GEMINI_API_KEY is not configured on the server. Semantic embeddings require a live server key.",
				code: "MISSING_API_KEY",
			});
			return;
		}

		const queryParts: Array<
			{ text: string } | { inlineData: { data: string; mimeType: string } }
		> = [];
		if (parsed.data.queryText) {
			queryParts.push({ text: parsed.data.queryText });
		}
		if (parsed.data.media) {
			const normalizedMime = parsed.data.media.mimeType.toLowerCase();
			if (!ALLOWED_SEARCH_MEDIA_MIME_TYPES.has(normalizedMime)) {
				res.status(400).json({
					error:
						"Unsupported attachment type. Attach PNG, JPEG, WebP images or MP3, WAV, OGG, WebM, MP4 audio.",
				});
				return;
			}
			const cleanedMedia = parsed.data.media.base64Data
				.trim()
				.replace(/\s+/g, "");
			if (!isValidBase64Payload(cleanedMedia)) {
				res.status(400).json({
					error: "Media attachment is not valid base64 data.",
				});
				return;
			}
			const mediaBytes = estimateBase64ByteLength(cleanedMedia);
			if (mediaBytes <= 0 || mediaBytes > MAX_SEARCH_MEDIA_BYTES) {
				res.status(413).json({
					error: "Attached media exceeds the 8 MB limit.",
				});
				return;
			}
			queryParts.push({
				inlineData: {
					data: cleanedMedia,
					mimeType: normalizedMime,
				},
			});
		}

		try {
			const ai = getGeminiClient();

			const [queryEmbedRes, corpusEmbedRes] = await Promise.all([
				ai.models.embedContent({
					model: AI_SUITE_MODELS.embeddings,
					contents: [{ role: "user", parts: queryParts }],
				}),
				ai.models.embedContent({
					model: AI_SUITE_MODELS.embeddings,
					contents: parsed.data.items.map(
						(item) => `${item.title} (${item.category}): ${item.text}`,
					),
				}),
			]);

			const queryVector = queryEmbedRes.embeddings?.[0]?.values ?? [];
			const itemEmbeddings = corpusEmbedRes.embeddings ?? [];

			if (
				queryVector.length === 0 ||
				itemEmbeddings.length !== parsed.data.items.length
			) {
				res.status(502).json({
					error: "Embedding service returned incomplete vectors.",
				});
				return;
			}

			const ranked = rankByCosineSimilarity(
				queryVector,
				parsed.data.items.map((item, idx) => ({
					...item,
					vector: itemEmbeddings[idx]?.values ?? [],
				})),
				parsed.data.topK ?? parsed.data.items.length,
			);

			res.json({
				model: AI_SUITE_MODELS.embeddings,
				dimensions: queryVector.length,
				multimodalQuery: Boolean(parsed.data.media),
				matches: ranked,
				generatedAt: new Date().toISOString(),
			});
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
