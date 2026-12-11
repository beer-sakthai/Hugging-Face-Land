import test from "node:test";
import assert from "node:assert/strict";
import {
	generateFreeJson,
	generateFreeText,
	getGeminiClient,
	isGeminiConfigured,
	streamFreeModel,
	ThinkingLevel,
	Type,
	type GeminiClientLike,
} from "./geminiClient.ts";
import type { FreeGeminiModelId } from "../../lib/aiWorkspaceEngine.ts";

function createFakeClient(handlers: {
	generateContent?: (req: Record<string, unknown>) => Promise<{ text?: string }>;
	generateContentStream?: (
		req: Record<string, unknown>,
	) => Promise<
		AsyncIterable<{
			text?: string;
			usageMetadata?: { candidatesTokenCount?: number };
		}>
	>;
}): GeminiClientLike {
	return {
		models: {
			generateContent: (async (req: unknown) => {
				if (!handlers.generateContent) {
					throw new Error("Unexpected generateContent call");
				}
				return handlers.generateContent(req as Record<string, unknown>);
			}) as unknown as GeminiClientLike["models"]["generateContent"],
			generateContentStream: (async (req: unknown) => {
				if (!handlers.generateContentStream) {
					throw new Error("Unexpected generateContentStream call");
				}
				return handlers.generateContentStream(req as Record<string, unknown>);
			}) as unknown as GeminiClientLike["models"]["generateContentStream"],
		},
	};
}

test("isGeminiConfigured and getGeminiClient validate env key and cache by key", (t) => {
	const originalKey = process.env.GEMINI_API_KEY;
	t.after(() => {
		if (originalKey === undefined) {
			delete process.env.GEMINI_API_KEY;
		} else {
			process.env.GEMINI_API_KEY = originalKey;
		}
	});

	delete process.env.GEMINI_API_KEY;
	assert.equal(isGeminiConfigured(), false);
	assert.throws(
		() => getGeminiClient(),
		/GEMINI_API_KEY is not configured/i,
	);

	process.env.GEMINI_API_KEY = "   ";
	assert.equal(isGeminiConfigured(), false);

	process.env.GEMINI_API_KEY = "test-key-alpha";
	assert.equal(isGeminiConfigured(), true);
	const clientA1 = getGeminiClient();
	const clientA2 = getGeminiClient();
	assert.equal(clientA1, clientA2);

	process.env.GEMINI_API_KEY = "test-key-beta";
	const clientB = getGeminiClient();
	assert.notEqual(clientB, clientA1);
});

test("generateFreeText enforces model allowlist, thinking config, transient retry, and empty-output guard", async () => {
	const seenConfigs: Array<Record<string, unknown>> = [];
	let attempts = 0;

	const retryingClient = createFakeClient({
		generateContent: async (req) => {
			attempts += 1;
			seenConfigs.push(req);
			if (attempts === 1) {
				const transient = new Error("Service Unavailable") as Error & {
					status: number;
				};
				transient.status = 503;
				throw transient;
			}
			return { text: "  Concise engineering summary.  " };
		},
	});

	const fastResult = await generateFreeText({
		model: "gemini-3.1-flash-lite",
		systemInstruction: "Be concise.",
		userPrompt: "Summarize changes.",
		client: retryingClient,
		retryDelayMs: 0,
	});
	assert.equal(attempts, 2);
	assert.equal(fastResult.model, "gemini-3.1-flash-lite");
	assert.equal(fastResult.text, "Concise engineering summary.");
	const fastConfig = seenConfigs[0].config as {
		thinkingConfig: { thinkingLevel: ThinkingLevel };
	};
	assert.equal(fastConfig.thinkingConfig.thinkingLevel, ThinkingLevel.MINIMAL);

	// Default reasoning model uses ThinkingLevel.LOW
	const reasoningConfigs: Array<Record<string, unknown>> = [];
	const reasoningClient = createFakeClient({
		generateContent: async (req) => {
			reasoningConfigs.push(req);
			return { text: "Reasoning response" };
		},
	});
	const reasoningResult = await generateFreeText({
		systemInstruction: "Reason carefully.",
		userPrompt: "Analyze drift.",
		client: reasoningClient,
		retryDelayMs: 0,
	});
	assert.equal(reasoningResult.model, "gemini-4-hydrogen");
	const reasoningConfig = reasoningConfigs[0].config as {
		thinkingConfig: { thinkingLevel: ThinkingLevel };
	};
	assert.equal(reasoningConfig.thinkingConfig.thinkingLevel, ThinkingLevel.LOW);

	// Disallowed model is rejected immediately
	await assert.rejects(
		() =>
			generateFreeText({
				model: "gemini-1.5-pro" as FreeGeminiModelId,
				systemInstruction: "x",
				userPrompt: "y",
				client: reasoningClient,
			}),
		/outside the free-tier allowlist/i,
	);

	// Non-retryable 400 error is NOT retried
	let nonRetryAttempts = 0;
	const failingClient = createFakeClient({
		generateContent: async () => {
			nonRetryAttempts += 1;
			const badReq = new Error("Bad Request") as Error & { status: number };
			badReq.status = 400;
			throw badReq;
		},
	});
	await assert.rejects(
		() =>
			generateFreeText({
				model: "gemini-3.1-flash-lite",
				systemInstruction: "x",
				userPrompt: "y",
				client: failingClient,
				retryDelayMs: 0,
			}),
		/Bad Request/,
	);
	assert.equal(nonRetryAttempts, 1);

	// Empty response throws
	const emptyClient = createFakeClient({
		generateContent: async () => ({ text: "   " }),
	});
	await assert.rejects(
		() =>
			generateFreeText({
				model: "gemini-3.1-flash-lite",
				systemInstruction: "x",
				userPrompt: "y",
				client: emptyClient,
				retryDelayMs: 0,
			}),
		/empty response/i,
	);
});

test("generateFreeJson validates allowlist, sends JSON schema config, parses JSON, and rejects empty output", async () => {
	let capturedReq: Record<string, unknown> | null = null;
	const jsonClient = createFakeClient({
		generateContent: async (req) => {
			capturedReq = req;
			return { text: JSON.stringify({ status: "ok", count: 3 }) };
		},
	});

	const schema = {
		type: Type.OBJECT,
		properties: {
			status: { type: Type.STRING },
			count: { type: Type.NUMBER },
		},
		required: ["status", "count"],
	};

	const res = await generateFreeJson<{ status: string; count: number }>({
		model: "gemini-3.1-flash-lite",
		systemInstruction: "Return JSON.",
		userPrompt: "Check status.",
		responseSchema: schema,
		client: jsonClient,
		retryDelayMs: 0,
	});
	assert.deepEqual(res, {
		data: { status: "ok", count: 3 },
		model: "gemini-3.1-flash-lite",
	});
	assert.ok(capturedReq);
	const cfg = (capturedReq as Record<string, unknown>).config as Record<
		string,
		unknown
	>;
	assert.equal(cfg.responseMimeType, "application/json");
	assert.equal(cfg.responseSchema, schema);

	await assert.rejects(
		() =>
			generateFreeJson({
				model: "gpt-4o" as FreeGeminiModelId,
				systemInstruction: "x",
				userPrompt: "y",
				responseSchema: schema,
				client: jsonClient,
			}),
		/outside the free-tier allowlist/i,
	);

	const emptyJsonClient = createFakeClient({
		generateContent: async () => ({ text: "" }),
	});
	await assert.rejects(
		() =>
			generateFreeJson({
				model: "gemini-3.1-flash-lite",
				systemInstruction: "x",
				userPrompt: "y",
				responseSchema: schema,
				client: emptyJsonClient,
				retryDelayMs: 0,
			}),
		/empty JSON output/i,
	);
});

test("streamFreeModel emits deltas, reports token metrics, falls back to char estimate, and validates allowlist", async () => {
	const deltas: string[] = [];
	const usageClient = createFakeClient({
		generateContentStream: async () =>
			(async function* () {
				yield { text: "Hello " };
				yield { text: "world!", usageMetadata: { candidatesTokenCount: 42 } };
			})(),
	});

	const metrics = await streamFreeModel({
		model: "gemini-3.1-flash-lite",
		prompt: "Say hello",
		onDelta: (d) => deltas.push(d),
		client: usageClient,
	});

	assert.deepEqual(deltas, ["Hello ", "world!"]);
	assert.equal(metrics.outputTokens, 42);
	assert.ok(metrics.ttftMs >= 1);
	assert.ok(metrics.totalLatencyMs >= metrics.ttftMs);

	// Fallback char-based token estimation when usageMetadata is absent
	const noUsageDeltas: string[] = [];
	const noUsageClient = createFakeClient({
		generateContentStream: async () =>
			(async function* () {
				yield { text: "" };
				yield { text: "1234567890123456" }; // 16 chars -> ~4 tokens
			})(),
	});
	const fallbackMetrics = await streamFreeModel({
		model: "gemini-4-hydrogen",
		prompt: "Count chars",
		onDelta: (d) => noUsageDeltas.push(d),
		client: noUsageClient,
	});
	assert.deepEqual(noUsageDeltas, ["1234567890123456"]);
	assert.equal(fallbackMetrics.outputTokens, 4);

	// Empty stream still yields valid positive ttftMs and min 1 output token
	const emptyStreamClient = createFakeClient({
		generateContentStream: async () =>
			(async function* () {
				yield { text: "" };
			})(),
	});
	const emptyMetrics = await streamFreeModel({
		model: "gemini-3.1-flash-lite",
		prompt: "Empty",
		onDelta: () => {},
		client: emptyStreamClient,
	});
	assert.ok(emptyMetrics.ttftMs >= 1);
	assert.equal(emptyMetrics.outputTokens, 1);

	await assert.rejects(
		() =>
			streamFreeModel({
				model: "disallowed-model" as FreeGeminiModelId,
				prompt: "Test",
				onDelta: () => {},
				client: usageClient,
			}),
		/outside the free-tier allowlist/i,
	);
});
