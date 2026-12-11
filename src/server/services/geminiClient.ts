import "dotenv/config";
import { GoogleGenAI, ThinkingLevel, Type, type Schema } from "@google/genai";
import {
	DEFAULT_FAST_MODEL,
	DEFAULT_REASONING_MODEL,
	isAllowedFreeGeminiModel,
	type FreeGeminiModelId,
} from "../../lib/aiWorkspaceEngine.ts";

export { Type, ThinkingLevel };

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

export function isGeminiConfigured(): boolean {
	return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function getGeminiClient(): GoogleGenAI {
	const apiKey = process.env.GEMINI_API_KEY?.trim();
	if (!apiKey) {
		throw new Error("GEMINI_API_KEY is not configured on the server.");
	}
	if (cachedClient && cachedKey === apiKey) {
		return cachedClient;
	}
	cachedKey = apiKey;
	cachedClient = new GoogleGenAI({
		apiKey,
		httpOptions: {
			headers: {
				"User-Agent": "aistudio-build",
			},
		},
	});
	return cachedClient;
}

function getThinkingConfigForModel(model: FreeGeminiModelId) {
	if (model === "gemini-3.1-flash-lite") {
		return { thinkingLevel: ThinkingLevel.MINIMAL };
	}
	// gemini-4-hydrogen supports LOW, MEDIUM, HIGH (not MINIMAL)
	return { thinkingLevel: ThinkingLevel.LOW };
}

function isRetryableTransientError(err: unknown): boolean {
	const status =
		typeof err === "object" &&
		err !== null &&
		"status" in err &&
		typeof (err as { status?: unknown }).status === "number"
			? (err as { status: number }).status
			: undefined;
	return status === 502 || status === 503 || status === 504;
}

export interface GeminiClientLike {
	models: Pick<
		GoogleGenAI["models"],
		"generateContent" | "generateContentStream"
	>;
}

async function withTransientRetry<T>(
	fn: () => Promise<T>,
	maxAttempts = 2,
	retryDelayMs = 450,
): Promise<T> {
	let lastErr: unknown;
	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			return await fn();
		} catch (err) {
			lastErr = err;
			if (attempt < maxAttempts && isRetryableTransientError(err)) {
				if (retryDelayMs > 0) {
					await new Promise((resolve) =>
						setTimeout(resolve, retryDelayMs * attempt),
					);
				}
				continue;
			}
			throw err;
		}
	}
	throw lastErr;
}

export async function generateFreeText(params: {
	model?: FreeGeminiModelId;
	systemInstruction: string;
	userPrompt: string;
	client?: GeminiClientLike;
	retryDelayMs?: number;
}): Promise<{ text: string; model: FreeGeminiModelId }> {
	const model = params.model ?? DEFAULT_REASONING_MODEL;
	if (!isAllowedFreeGeminiModel(model)) {
		throw new Error(`Model "${model}" is outside the free-tier allowlist.`);
	}
	const ai = params.client ?? getGeminiClient();
	const response = await withTransientRetry(
		() =>
			ai.models.generateContent({
				model,
				contents: params.userPrompt,
				config: {
					systemInstruction: params.systemInstruction,
					thinkingConfig: getThinkingConfigForModel(model),
				},
			}),
		2,
		params.retryDelayMs ?? 450,
	);

	const text = response.text?.trim() ?? "";
	if (!text) {
		throw new Error("Gemini returned an empty response.");
	}
	return { text, model };
}

export async function generateFreeJson<T>(params: {
	model?: FreeGeminiModelId;
	systemInstruction: string;
	userPrompt: string;
	responseSchema: Schema;
	client?: GeminiClientLike;
	retryDelayMs?: number;
}): Promise<{ data: T; model: FreeGeminiModelId }> {
	const model = params.model ?? DEFAULT_REASONING_MODEL;
	if (!isAllowedFreeGeminiModel(model)) {
		throw new Error(`Model "${model}" is outside the free-tier allowlist.`);
	}
	const ai = params.client ?? getGeminiClient();
	const response = await withTransientRetry(
		() =>
			ai.models.generateContent({
				model,
				contents: params.userPrompt,
				config: {
					systemInstruction: params.systemInstruction,
					responseMimeType: "application/json",
					responseSchema: params.responseSchema,
					thinkingConfig: getThinkingConfigForModel(model),
				},
			}),
		2,
		params.retryDelayMs ?? 450,
	);

	const rawText = response.text?.trim() ?? "";
	if (!rawText) {
		throw new Error("Gemini returned empty JSON output.");
	}
	return {
		data: JSON.parse(rawText) as T,
		model,
	};
}

const COMPARE_STREAM_SYSTEM_INSTRUCTION =
	"Provide a crisp, accurate, well-structured technical response.";

export async function streamFreeModel(params: {
	model: FreeGeminiModelId;
	prompt: string;
	onDelta: (delta: string) => void;
	client?: GeminiClientLike;
}): Promise<{
	ttftMs: number;
	totalLatencyMs: number;
	outputTokens: number;
}> {
	const model = params.model ?? DEFAULT_FAST_MODEL;
	if (!isAllowedFreeGeminiModel(model)) {
		throw new Error(`Model "${model}" is outside the free-tier allowlist.`);
	}
	const ai = params.client ?? getGeminiClient();
	const startedAt = Date.now();
	let ttftMs = 0;
	let accumulatedChars = 0;
	let reportedOutputTokens = 0;

	const stream = await ai.models.generateContentStream({
		model,
		contents: params.prompt,
		config: {
			systemInstruction: COMPARE_STREAM_SYSTEM_INSTRUCTION,
			thinkingConfig: getThinkingConfigForModel(model),
		},
	});

	for await (const chunk of stream) {
		const piece = chunk.text ?? "";
		if (piece.length > 0) {
			if (ttftMs === 0) {
				ttftMs = Math.max(1, Date.now() - startedAt);
			}
			accumulatedChars += piece.length;
			params.onDelta(piece);
		}
		if (chunk.usageMetadata?.candidatesTokenCount) {
			reportedOutputTokens = chunk.usageMetadata.candidatesTokenCount;
		}
	}

	const totalLatencyMs = Math.max(1, Date.now() - startedAt);
	if (ttftMs === 0) {
		ttftMs = totalLatencyMs;
	}
	const outputTokens =
		reportedOutputTokens > 0
			? reportedOutputTokens
			: Math.max(1, Math.round(accumulatedChars / 4));

	return {
		ttftMs,
		totalLatencyMs,
		outputTokens,
	};
}
