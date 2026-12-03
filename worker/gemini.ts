import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import type { Schema } from "@google/genai";

export { Type, ThinkingLevel };

export const GEMINI_WORKER_ALLOWED_MODELS = [
	"gemini-3.1-flash-lite",
	"gemini-4-hydrogen",
] as const;

export type GeminiWorkerModelId = (typeof GEMINI_WORKER_ALLOWED_MODELS)[number];

export const GEMINI_WORKER_DEFAULT_MODEL: GeminiWorkerModelId =
	"gemini-3.1-flash-lite";

export interface GeminiWorkerErrorInfo {
	status: number;
	code: string;
	message: string;
}

export interface GeminiGenerateTextParams {
	model?: GeminiWorkerModelId;
	systemInstruction: string;
	prompt: string;
}

export interface GeminiGenerateJsonParams {
	model?: GeminiWorkerModelId;
	systemInstruction: string;
	prompt: string;
	responseSchema: Schema;
}

export interface GeminiWorkerGenerator {
	generateText(
		params: GeminiGenerateTextParams,
	): Promise<{ text: string; model: GeminiWorkerModelId }>;
	generateJson<T>(
		params: GeminiGenerateJsonParams,
	): Promise<{ data: T; model: GeminiWorkerModelId }>;
}

export function isGeminiWorkerModel(value: string): value is GeminiWorkerModelId {
	return (GEMINI_WORKER_ALLOWED_MODELS as readonly string[]).includes(value);
}

export function isGeminiWorkerConfigured(
	env: NodeJS.ProcessEnv = process.env,
): boolean {
	return Boolean(env.GEMINI_API_KEY?.trim());
}

export function createGeminiWorkerClient(apiKey?: string): GoogleGenAI {
	const resolvedKey = (apiKey ?? process.env.GEMINI_API_KEY ?? "").trim();
	if (!resolvedKey) {
		throw new Error("GEMINI_API_KEY is not configured for the Gemini worker.");
	}

	return new GoogleGenAI({
		apiKey: resolvedKey,
		httpOptions: {
			headers: {
				"User-Agent": "aistudio-build",
			},
		},
	});
}

function getThinkingConfig(model: GeminiWorkerModelId) {
	if (model === "gemini-3.1-flash-lite") {
		return { thinkingLevel: ThinkingLevel.MINIMAL };
	}
	return { thinkingLevel: ThinkingLevel.LOW };
}

function isRetryableStatusError(err: unknown): boolean {
	if (typeof err !== "object" || err === null || !("status" in err)) {
		return false;
	}
	const status = (err as { status?: unknown }).status;
	return status === 502 || status === 503 || status === 504;
}

async function withExponentialBackoff<T>(
	fn: () => Promise<T>,
	maxAttempts = 3,
	baseDelayMs = 300,
): Promise<T> {
	let lastError: unknown;
	for (let attempt = 1; attempt <= maxAttempts; attempt++) {
		try {
			return await fn();
		} catch (err) {
			lastError = err;
			if (attempt < maxAttempts && isRetryableStatusError(err)) {
				const delayMs = baseDelayMs * 2 ** (attempt - 1);
				await new Promise((resolve) => setTimeout(resolve, delayMs));
				continue;
			}
			throw err;
		}
	}
	throw lastError;
}

export function classifyWorkerGeminiError(err: unknown): GeminiWorkerErrorInfo {
	const rawMessage = err instanceof Error ? err.message : String(err);
	const status =
		typeof err === "object" &&
		err !== null &&
		"status" in err &&
		typeof (err as { status?: unknown }).status === "number"
			? (err as { status: number }).status
			: undefined;

	if (rawMessage.includes("GEMINI_API_KEY")) {
		return {
			status: 503,
			code: "GEMINI_NOT_CONFIGURED",
			message:
				"GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets.",
		};
	}
	if (status === 400 || rawMessage.includes("API_KEY_INVALID")) {
		return {
			status: 400,
			code: "GEMINI_BAD_REQUEST",
			message: rawMessage || "Gemini rejected the worker request.",
		};
	}
	if (status === 403 || rawMessage.includes("PERMISSION_DENIED")) {
		return {
			status: 403,
			code: "GEMINI_PERMISSION_DENIED",
			message:
				"Gemini API permission denied. Check your API key in Settings > Secrets.",
		};
	}
	if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
		return {
			status: 429,
			code: "GEMINI_RATE_LIMITED",
			message:
				"Gemini rate limit or quota reached. Retry shortly or check your API tier.",
		};
	}
	if (status === 404 || rawMessage.includes("NOT_FOUND")) {
		return {
			status: 404,
			code: "GEMINI_MODEL_NOT_FOUND",
			message: rawMessage || "Requested Gemini model was not found.",
		};
	}
	return {
		status: status && status >= 400 && status < 600 ? status : 502,
		code: "GEMINI_UPSTREAM_ERROR",
		message: rawMessage || "Gemini worker request failed.",
	};
}

export function createGeminiWorkerGenerator(options?: {
	apiKey?: string;
	defaultModel?: GeminiWorkerModelId;
}): GeminiWorkerGenerator {
	const defaultModel = options?.defaultModel ?? GEMINI_WORKER_DEFAULT_MODEL;
	let cachedClient: GoogleGenAI | null = null;

	const getClient = () => {
		if (!cachedClient) {
			cachedClient = createGeminiWorkerClient(options?.apiKey);
		}
		return cachedClient;
	};

	return {
		async generateText(params) {
			const model = params.model ?? defaultModel;
			if (!isGeminiWorkerModel(model)) {
				throw new Error(
					`Unsupported Gemini worker model "${String(model)}". Allowed: ${GEMINI_WORKER_ALLOWED_MODELS.join(", ")}.`,
				);
			}

			const ai = getClient();
			const response = await withExponentialBackoff(() =>
				ai.models.generateContent({
					model,
					contents: params.prompt,
					config: {
						systemInstruction: params.systemInstruction,
						thinkingConfig: getThinkingConfig(model),
					},
				}),
			);

			const text = response.text?.trim() ?? "";
			if (!text) {
				throw new Error("Gemini worker returned an empty text response.");
			}
			return { text, model };
		},

		async generateJson<T>(params: GeminiGenerateJsonParams) {
			const model = params.model ?? defaultModel;
			if (!isGeminiWorkerModel(model)) {
				throw new Error(
					`Unsupported Gemini worker model "${String(model)}". Allowed: ${GEMINI_WORKER_ALLOWED_MODELS.join(", ")}.`,
				);
			}

			const ai = getClient();
			const response = await withExponentialBackoff(() =>
				ai.models.generateContent({
					model,
					contents: params.prompt,
					config: {
						systemInstruction: params.systemInstruction,
						responseMimeType: "application/json",
						responseSchema: params.responseSchema,
						thinkingConfig: getThinkingConfig(model),
					},
				}),
			);

			const rawText = response.text?.trim() ?? "";
			if (!rawText) {
				throw new Error("Gemini worker returned an empty JSON response.");
			}
			return {
				data: JSON.parse(rawText) as T,
				model,
			};
		},
	};
}
