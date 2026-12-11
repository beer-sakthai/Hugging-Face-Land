export type FreeGeminiModelId = "gemini-3.1-flash-lite" | "gemini-4-hydrogen";

export interface FreeGeminiModelInfo {
	id: FreeGeminiModelId;
	label: string;
	shortLabel: string;
	tierLabel: string;
	description: string;
}

export const FREE_GEMINI_MODELS: readonly FreeGeminiModelInfo[] = [
	{
		id: "gemini-3.1-flash-lite",
		label: "Gemini 3.1 Flash-Lite",
		shortLabel: "3.1 Flash-Lite",
		tierLabel: "Free Tier · Ultra-Fast",
		description:
			"Low-latency free-tier model suited for instant explanations, triage, and live streaming checks.",
	},
	{
		id: "gemini-4-hydrogen",
		label: "Gemini 4 Flash",
		shortLabel: "4 Flash",
		tierLabel: "Free Tier · Reasoning",
		description:
			"Free-tier general reasoning model suited for RFC authoring, drift analysis, and structured stack recommendations.",
	},
] as const;

export const DEFAULT_FAST_MODEL: FreeGeminiModelId = "gemini-3.1-flash-lite";
export const DEFAULT_REASONING_MODEL: FreeGeminiModelId = "gemini-4-hydrogen";

export function isAllowedFreeGeminiModel(
	model: string,
): model is FreeGeminiModelId {
	return model === "gemini-3.1-flash-lite" || model === "gemini-4-hydrogen";
}

export interface AiStatusResponse {
	configured: boolean;
	freeTierOnly: true;
	mode?: "gemini" | "local-keyless";
	keylessReady?: boolean;
	models: readonly FreeGeminiModelInfo[];
}

export type DesignDocAiAction =
	| "draft-section"
	| "explain-drift"
	| "summarize-review";

export interface DesignDocAiRequest {
	action: DesignDocAiAction;
	docTitle: string;
	serviceName: string;
	targetSection?: "overview" | "architecture";
	currentOverview: string;
	currentArchitecture: string;
	protoSummary: string;
	endpointSummary: string;
	driftSummary: string;
	reviewCommentsSummary: string;
	customInstruction?: string;
}

export interface DesignDocAiResponse {
	action: DesignDocAiAction;
	model: FreeGeminiModelId;
	content: string;
	suggestedTarget?: "overview" | "architecture";
	generatedAt: string;
}

export interface PipelineResyncSampleInput {
	id: string;
	durationMs: number;
	status: "completed" | "failed";
	attempts: number;
	pipelineLabel: string;
	completedAt: string;
}

export interface PipelineDiagnosisRequest {
	stage: string;
	mode: string;
	parityPct: number;
	resyncHistory: PipelineResyncSampleInput[];
	averageDurationMs: number;
	degradationStatus: string;
	autoRetryEnabled: boolean;
}

export type PipelineSeverity = "healthy" | "watch" | "degraded" | "critical";

export interface PipelineDiagnosisResponse {
	severity: PipelineSeverity;
	headline: string;
	rootCause: string;
	recommendedActions: string[];
	safeToCutover: boolean;
	model: FreeGeminiModelId;
	generatedAt: string;
}

export interface StackAdvisorRequest {
	requirements: string;
	currentStackIds: string[];
	catalogSummary: Array<{
		id: string;
		name: string;
		category: string;
		runtime: string;
		description: string;
	}>;
}

export interface StackAdvisorResponse {
	summary: string;
	recommendedToolIds: string[];
	suggestedHubModels: string[];
	vramEstimateNote: string;
	model: FreeGeminiModelId;
	generatedAt: string;
}

export interface CompareStreamRequest {
	prompt: string;
}

export type CompareStreamEvent =
	| {
			type: "start";
			models: FreeGeminiModelId[];
			startedAt: string;
	  }
	| {
			type: "delta";
			model: FreeGeminiModelId;
			delta: string;
	  }
	| {
			type: "model-done";
			model: FreeGeminiModelId;
			ttftMs: number;
			totalLatencyMs: number;
			outputTokens: number;
			tokensPerSec: number;
	  }
	| {
			type: "model-error";
			model: FreeGeminiModelId;
			error: string;
			statusCode: number;
	  }
	| {
			type: "done";
			completedAt: string;
	  };

export type OpsTriageAction =
	| "summarize-flakes"
	| "draft-cleanup-pr"
	| "audit-blockers";

export interface OpsTriageRequest {
	action: OpsTriageAction;
	openFlakes: Array<{
		id: string;
		testName: string;
		suite: string;
		failureRatePct: number;
		suspectedCause: string;
		status: string;
	}>;
	legacyCallers: Array<{
		filePath: string;
		symbol: string;
		migrated: boolean;
	}>;
	mobileRunsSummary: string;
	customFocus?: string;
}

export interface OpsTriageResponse {
	action: OpsTriageAction;
	model: FreeGeminiModelId;
	title: string;
	content: string;
	generatedAt: string;
}

export interface QuizTutorRequest {
	questionPrompt: string;
	selectedOptionLabel: string;
	correctOptionLabel: string;
	isCorrect: boolean;
	baseExplanation: string;
	learnerQuestion?: string;
}

export interface QuizTutorResponse {
	model: FreeGeminiModelId;
	explanation: string;
	keyTakeaway: string;
	generatedAt: string;
}

export interface ClassifiedGeminiError {
	status: number;
	code:
		| "MISSING_API_KEY"
		| "INVALID_API_KEY"
		| "RATE_LIMITED"
		| "UPSTREAM_UNAVAILABLE"
		| "BAD_REQUEST"
		| "INTERNAL_ERROR";
	message: string;
}

export function buildDesignDocAiPrompt(req: DesignDocAiRequest): {
	systemInstruction: string;
	userPrompt: string;
} {
	const systemInstruction = [
		"You are a principal distributed-systems engineer co-authoring repository-grounded RFCs.",
		"Stay strictly faithful to the provided Protobuf schemas, Express routes, and drift facts.",
		"Never invent proto fields or routes not listed in the input.",
		"Write crisp, concrete technical prose with clear bullet points when helpful.",
	].join(" ");

	const baseContext = [
		`Document: ${req.docTitle} (Service: ${req.serviceName})`,
		`Bound Protobuf Schemas:\n${req.protoSummary || "None bound."}`,
		`Bound API Endpoints:\n${req.endpointSummary || "None bound."}`,
		`Detected Contract Drift:\n${req.driftSummary || "No active drift detected."}`,
		`Current Overview:\n${req.currentOverview || "(empty)"}`,
		`Current Architecture:\n${req.currentArchitecture || "(empty)"}`,
		`Team Review Comments:\n${req.reviewCommentsSummary || "No open review comments."}`,
	].join("\n\n");

	if (req.action === "draft-section") {
		const target = req.targetSection === "overview" ? "Overview" : "Architecture";
		return {
			systemInstruction,
			userPrompt: [
				`Draft or refine the "${target}" section for this engineering design document so it aligns tightly with the bound Protobuf schemas and endpoints.`,
				req.customInstruction
					? `Author instruction: ${req.customInstruction}`
					: "Keep it concise (2-3 crisp paragraphs or tight subsections) and ready to paste directly into the RFC editor.",
				"",
				baseContext,
			].join("\n"),
		};
	}

	if (req.action === "explain-drift") {
		return {
			systemInstruction,
			userPrompt: [
				"Analyze the contract drift and breaking-change risk between this design document and the live repository interfaces.",
				"Return: (1) concise risk assessment, (2) exact schema/endpoint mismatches, and (3) concrete remediation steps.",
				req.customInstruction ? `Extra focus: ${req.customInstruction}` : "",
				"",
				baseContext,
			]
				.filter(Boolean)
				.join("\n"),
		};
	}

	return {
		systemInstruction,
		userPrompt: [
			"Summarize the team review threads into a prioritized action checklist for the RFC author.",
			"Group into Blocking Decisions vs. Quick Polish items, referencing the specific schemas or endpoints mentioned.",
			req.customInstruction ? `Extra focus: ${req.customInstruction}` : "",
			"",
			baseContext,
		]
			.filter(Boolean)
			.join("\n"),
	};
}

export function buildPipelineDiagnosisPrompt(req: PipelineDiagnosisRequest): {
	systemInstruction: string;
	userPrompt: string;
} {
	const systemInstruction = [
		"You are an SRE diagnosing backend data pipeline re-sync latency and REST-to-Stream migration safety.",
		"Base your assessment strictly on the provided latency samples, failure counts, stage, and parity percentage.",
		"Return structured JSON matching the requested schema.",
	].join(" ");

	const historyLines =
		req.resyncHistory.length > 0
			? req.resyncHistory
					.map(
						(item, idx) =>
							`${idx + 1}. ${item.pipelineLabel} | ${item.durationMs}ms | status=${item.status} | attempts=${item.attempts} | at=${item.completedAt}`,
					)
					.join("\n")
			: "No re-sync samples recorded yet.";

	const userPrompt = [
		`Migration Stage: ${req.stage}`,
		`Active Mode: ${req.mode}`,
		`Parity Check: ${req.parityPct}%`,
		`Rolling Average Re-Sync Duration: ${req.averageDurationMs}ms`,
		`Sparkline Degradation Classification: ${req.degradationStatus}`,
		`Auto-Retry on Failure Enabled: ${req.autoRetryEnabled ? "yes" : "no"}`,
		"",
		"Recent Re-Sync Operations (oldest to newest):",
		historyLines,
		"",
		"Evaluate whether network/pipeline degradation or retry loops threaten cutover safety, and provide 3 concrete operational actions.",
	].join("\n");

	return { systemInstruction, userPrompt };
}

export function buildStackAdvisorPrompt(req: StackAdvisorRequest): {
	systemInstruction: string;
	userPrompt: string;
} {
	const systemInstruction = [
		"You are a Hugging Face ML systems architect.",
		"Given user workload constraints, select 3 to 6 matching tool IDs ONLY from the provided catalog list.",
		"Also suggest 2 to 4 real, well-known Hugging Face Hub model repository IDs (in owner/model-name format) suited to the task.",
		"Provide a practical VRAM / hardware sizing note.",
	].join(" ");

	const catalogText = req.catalogSummary
		.map(
			(item) =>
				`- ${item.id} (${item.name} | ${item.category} | ${item.runtime}): ${item.description}`,
		)
		.join("\n");

	const userPrompt = [
		`User Workload Requirements:\n${req.requirements.trim()}`,
		"",
		`Currently Selected Stack IDs: ${req.currentStackIds.length > 0 ? req.currentStackIds.join(", ") : "none"}`,
		"",
		"Available Ecosystem Catalog (choose recommendedToolIds ONLY from these exact IDs):",
		catalogText,
	].join("\n");

	return { systemInstruction, userPrompt };
}

export function buildOpsTriagePrompt(req: OpsTriageRequest): {
	systemInstruction: string;
	userPrompt: string;
} {
	const systemInstruction = [
		"You are a release & QA engineering lead.",
		"Produce concise, high-signal engineering output based strictly on the provided flaky tests, legacy callers, and mobile run telemetry.",
	].join(" ");

	const flakesText =
		req.openFlakes.length > 0
			? req.openFlakes
					.map(
						(f) =>
							`- [${f.id}] ${f.testName} (${f.suite}) | ${f.failureRatePct}% flake | status=${f.status} | cause=${f.suspectedCause}`,
					)
					.join("\n")
			: "No open flaky test tickets.";

	const callersText =
		req.legacyCallers.length > 0
			? req.legacyCallers
					.map(
						(c) =>
							`- ${c.filePath} :: ${c.symbol} (${c.migrated ? "migrated" : "pending"})`,
					)
					.join("\n")
			: "No legacy callers remaining.";

	const taskDirective =
		req.action === "summarize-flakes"
			? "Group the flaky test failures by root cause, highlight the highest-impact cluster first, and recommend deterministic fixes."
			: req.action === "draft-cleanup-pr"
				? "Draft a concise, merge-ready Pull Request description (Summary, Changes, Verification Checklist, Rollback Plan) for cleaning up the unmigrated legacy callers and stabilizing the flagged tests."
				: "Audit the remaining ship blockers across flaky tests, mobile runs, and unmigrated legacy callers, giving a Go / No-Go readiness verdict with exact unblock steps.";

	const userPrompt = [
		taskDirective,
		req.customFocus ? `Additional focus: ${req.customFocus}` : "",
		"",
		"Flaky Test Tickets:",
		flakesText,
		"",
		"Legacy Caller References:",
		callersText,
		"",
		`Mobile & QA Telemetry Summary:\n${req.mobileRunsSummary}`,
	]
		.filter(Boolean)
		.join("\n");

	return { systemInstruction, userPrompt };
}

export function buildQuizTutorPrompt(req: QuizTutorRequest): {
	systemInstruction: string;
	userPrompt: string;
} {
	const systemInstruction = [
		"You are an encouraging Hugging Face LLM Course tutor.",
		"Give a crisp, intuitive explanation (max 140 words) tailored to what the learner answered, plus a single one-sentence key takeaway.",
		"Avoid jargon overload and focus on practical Transformer / inference / bias concepts.",
	].join(" ");

	const userPrompt = [
		`Quiz Question: ${req.questionPrompt}`,
		`Learner Selected: ${req.selectedOptionLabel} (${req.isCorrect ? "Correct" : "Incorrect"})`,
		`Correct Answer: ${req.correctOptionLabel}`,
		`Reference Note: ${req.baseExplanation}`,
		req.learnerQuestion
			? `Learner Follow-Up Question: ${req.learnerQuestion}`
			: "Explain why the correct answer works and clear up any misconception from the selected choice.",
	].join("\n");

	return { systemInstruction, userPrompt };
}

export function filterValidEcosystemToolIds(
	candidateIds: readonly string[],
	validIds: readonly string[],
	maxCount = 6,
): string[] {
	const validSet = new Set(validIds);
	const seen = new Set<string>();
	const result: string[] = [];

	for (const rawId of candidateIds) {
		const normalized = rawId.trim().toLowerCase();
		if (validSet.has(normalized) && !seen.has(normalized)) {
			seen.add(normalized);
			result.push(normalized);
			if (result.length >= maxCount) break;
		}
	}

	return result;
}

export function sanitizeHubModelIds(
	candidateIds: readonly string[],
	maxCount = 4,
): string[] {
	const seen = new Set<string>();
	const result: string[] = [];
	const hubPattern = /^[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+$/;

	for (const rawId of candidateIds) {
		const cleaned = rawId.trim().replace(/^https?:\/\/huggingface\.co\//i, "");
		if (hubPattern.test(cleaned) && !seen.has(cleaned.toLowerCase())) {
			seen.add(cleaned.toLowerCase());
			result.push(cleaned);
			if (result.length >= maxCount) break;
		}
	}

	return result;
}

export function computeTokensPerSec(
	outputTokens: number,
	totalLatencyMs: number,
): number {
	if (outputTokens <= 0 || totalLatencyMs <= 0) return 0;
	return Number(((outputTokens / totalLatencyMs) * 1000).toFixed(1));
}

export function classifyGeminiApiError(err: unknown): ClassifiedGeminiError {
	const rawMessage =
		err instanceof Error
			? err.message
			: typeof err === "string"
				? err
				: "Unexpected Gemini API error.";

	const statusFromObj =
		typeof err === "object" &&
		err !== null &&
		"status" in err &&
		typeof (err as { status?: unknown }).status === "number"
			? (err as { status: number }).status
			: undefined;

	const lower = rawMessage.toLowerCase();

	if (
		lower.includes("gemini_api_key is not configured") ||
		lower.includes("missing gemini_api_key")
	) {
		return {
			status: 503,
			code: "MISSING_API_KEY",
			message:
				"GEMINI_API_KEY is not configured on the server. Add your free-tier Gemini API key in Settings > Secrets and retry.",
		};
	}

	if (
		statusFromObj === 401 ||
		statusFromObj === 403 ||
		lower.includes("api_key_invalid") ||
		lower.includes("api key not valid") ||
		lower.includes("permission_denied") ||
		lower.includes("unauthenticated")
	) {
		return {
			status: 403,
			code: "INVALID_API_KEY",
			message:
				"Gemini API rejected the configured key (403/invalid key). Verify GEMINI_API_KEY in Settings > Secrets.",
		};
	}

	if (
		statusFromObj === 429 ||
		lower.includes("resource_exhausted") ||
		lower.includes("quota") ||
		lower.includes("rate limit") ||
		lower.includes("too many requests")
	) {
		return {
			status: 429,
			code: "RATE_LIMITED",
			message:
				"Free-tier Gemini rate limit or daily quota reached (429). Wait a few seconds and retry.",
		};
	}

	if (
		statusFromObj === 400 ||
		lower.includes("invalid_argument") ||
		lower.includes("bad request")
	) {
		return {
			status: 400,
			code: "BAD_REQUEST",
			message: `Gemini API rejected the request: ${rawMessage.slice(0, 220)}`,
		};
	}

	if (
		statusFromObj === 502 ||
		statusFromObj === 503 ||
		statusFromObj === 504 ||
		lower.includes("unavailable") ||
		lower.includes("deadline_exceeded") ||
		lower.includes("overloaded")
	) {
		return {
			status: 503,
			code: "UPSTREAM_UNAVAILABLE",
			message:
				"Gemini free-tier service is temporarily busy. Please retry in a moment.",
		};
	}

	return {
		status: 500,
		code: "INTERNAL_ERROR",
		message: `Gemini request failed: ${rawMessage.slice(0, 220)}`,
	};
}
