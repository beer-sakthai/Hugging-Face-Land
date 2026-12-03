import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	buildDesignDocAiPrompt,
	buildOpsTriagePrompt,
	buildPipelineDiagnosisPrompt,
	buildQuizTutorPrompt,
	buildStackAdvisorPrompt,
	classifyGeminiApiError,
	computeTokensPerSec,
	filterValidEcosystemToolIds,
	FREE_GEMINI_MODELS,
	isAllowedFreeGeminiModel,
	sanitizeHubModelIds,
} from "./aiWorkspaceEngine.ts";

describe("aiWorkspaceEngine", () => {
	it("enforces strict free-tier Gemini model allowlist", () => {
		assert.equal(FREE_GEMINI_MODELS.length, 2);
		assert.equal(isAllowedFreeGeminiModel("gemini-3.1-flash-lite"), true);
		assert.equal(isAllowedFreeGeminiModel("gemini-4-hydrogen"), true);
		assert.equal(isAllowedFreeGeminiModel("gemini-4-neon"), false);
		assert.equal(isAllowedFreeGeminiModel("gemini-4-carbon"), false);
		assert.equal(isAllowedFreeGeminiModel("gemini-2.5-pro"), false);
	});

	it("builds grounded Design Doc prompts with proto and drift context", () => {
		const { systemInstruction, userPrompt } = buildDesignDocAiPrompt({
			action: "explain-drift",
			docTitle: "Inference Gateway v2",
			serviceName: "gateway-svc",
			currentOverview: "Routes requests",
			currentArchitecture: "gRPC + Express",
			protoSummary: "message PredictRequest { string model_id = 1; }",
			endpointSummary: "POST /api/predict",
			driftSummary: "Field stream_mode added in proto",
			reviewCommentsSummary: "Alex: confirm timeout budget",
		});

		assert.match(systemInstruction, /Protobuf schemas/);
		assert.match(userPrompt, /Inference Gateway v2/);
		assert.match(userPrompt, /Field stream_mode added in proto/);
	});

	it("builds pipeline diagnosis prompts containing latency samples and stage", () => {
		const { userPrompt } = buildPipelineDiagnosisPrompt({
			stage: "dual-write",
			mode: "dual-write",
			parityPct: 99.4,
			averageDurationMs: 1480,
			degradationStatus: "degrading",
			autoRetryEnabled: true,
			resyncHistory: [
				{
					id: "r1",
					durationMs: 1850,
					status: "failed",
					attempts: 2,
					pipelineLabel: "Stream v2",
					completedAt: "2026-12-02T10:00:00Z",
				},
			],
		});

		assert.match(userPrompt, /Parity Check: 99.4%/);
		assert.match(userPrompt, /1850ms \| status=failed/);
	});

	it("filters recommended ecosystem tool IDs strictly against catalog allowlist", () => {
		const validIds = ["transformers", "peft", "trl", "vllm", "hub-python"];
		const filtered = filterValidEcosystemToolIds(
			["PEFT", "nonexistent-tool", "transformers", "peft", "trl"],
			validIds,
			4,
		);

		assert.deepEqual(filtered, ["peft", "transformers", "trl"]);
	});

	it("sanitizes Hub model IDs and strips full URL prefixes", () => {
		const sanitized = sanitizeHubModelIds([
			"https://huggingface.co/Qwen/Qwen2.5-7B-Instruct",
			"BAAI/bge-large-en-v1.5",
			"invalid-no-slash",
			"qwen/qwen2.5-7b-instruct",
		]);

		assert.deepEqual(sanitized, [
			"Qwen/Qwen2.5-7B-Instruct",
			"BAAI/bge-large-en-v1.5",
		]);
	});

	it("builds ops triage and quiz tutor prompts", () => {
		const ops = buildOpsTriagePrompt({
			action: "draft-cleanup-pr",
			openFlakes: [
				{
					id: "flk-1",
					testName: "mobile-checkout",
					suite: "e2e",
					failureRatePct: 18,
					suspectedCause: "stale cache",
					status: "open",
				},
			],
			legacyCallers: [
				{
					filePath: "src/legacy.ts",
					symbol: "fetchLegacyV1",
					migrated: false,
				},
			],
			mobileRunsSummary: "2 failed runs on iOS",
		});
		assert.match(ops.userPrompt, /Pull Request description/);
		assert.match(ops.userPrompt, /fetchLegacyV1/);

		const tutor = buildQuizTutorPrompt({
			questionPrompt: "What does temperature control?",
			selectedOptionLabel: "Context window size",
			correctOptionLabel: "Logit sharpness before softmax",
			isCorrect: false,
			baseExplanation: "Temperature scales logits.",
		});
		assert.match(tutor.userPrompt, /Incorrect/);
		assert.match(tutor.userPrompt, /Logit sharpness before softmax/);
	});

	it("classifies Gemini API errors accurately without masking", () => {
		const missing = classifyGeminiApiError(
			new Error("GEMINI_API_KEY is not configured"),
		);
		assert.equal(missing.status, 503);
		assert.equal(missing.code, "MISSING_API_KEY");

		const invalid = classifyGeminiApiError({
			status: 403,
			message: "API_KEY_INVALID",
		});
		assert.equal(invalid.status, 403);
		assert.equal(invalid.code, "INVALID_API_KEY");

		const quota = classifyGeminiApiError({
			status: 429,
			message: "RESOURCE_EXHAUSTED quota exceeded",
		});
		assert.equal(quota.status, 429);
		assert.equal(quota.code, "RATE_LIMITED");
	});

	it("computes tokens per second safely", () => {
		assert.equal(computeTokensPerSec(120, 1500), 80);
		assert.equal(computeTokensPerSec(0, 1500), 0);
		assert.equal(computeTokensPerSec(50, 0), 0);
	});

	it("builds stack advisor prompt with catalog entries", () => {
		const { userPrompt } = buildStackAdvisorPrompt({
			requirements: "Fine-tune a 7B model on 24GB GPU",
			currentStackIds: ["hub"],
			catalogSummary: [
				{
					id: "peft",
					name: "PEFT",
					category: "training-optimization",
					runtime: "Python",
					description: "LoRA adapters",
				},
			],
		});
		assert.match(userPrompt, /Fine-tune a 7B model/);
		assert.match(userPrompt, /- peft \(PEFT/);
	});
});
