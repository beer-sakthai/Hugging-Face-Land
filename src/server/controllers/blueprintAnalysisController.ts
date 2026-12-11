import assert from "node:assert/strict";
import vm from "node:vm";
import express from "express";
import { z } from "zod";
import {
	classifyGeminiApiError,
	DEFAULT_FAST_MODEL,
	type FreeGeminiModelId,
} from "../../lib/aiWorkspaceEngine.ts";
import {
	buildAutoFixCoveragePrompt,
	buildBlueprintNodeAnalysisPrompt,
	buildSuggestScenariosPrompt,
	detectAddedTaskNodeLogic,
	evaluateExistingTestCoverage,
	mergeAppendedUnitTests,
	normalizeBlueprintAiAnalysis,
	normalizeSuggestedScenarios,
	summarizeBlueprintTestRun,
	verifyBlueprintTestSuite,
	type BlueprintAiAnalysisResult,
	type BlueprintArtifactLanguage,
	type BlueprintAutoFixResponse,
	type BlueprintSuiteExecutionResult,
	type BlueprintTestCaseResult,
	type RawBlueprintAiAnalysis,
	type RawSuggestedScenario,
	type SuggestScenariosResponse,
} from "../../lib/blueprintTestSuggester.ts";
import {
	generateFreeJson,
	isGeminiConfigured,
	Type,
} from "../services/geminiClient.ts";
import {
	generateLocalBlueprintAnalysis,
	generateLocalBlueprintAutoFix,
	generateLocalBlueprintScenarios,
} from "../services/localKeylessEngine.ts";

const analyzeNodeSchema = z.object({
	taskId: z.string().min(1).max(80),
	taskTitle: z.string().min(1).max(200),
	filePath: z.string().min(1).max(240),
	previousCode: z.string().max(40_000).default(""),
	currentCode: z.string().min(1).max(40_000),
	existingTestPath: z.string().max(240).nullable().optional(),
	existingTestCode: z.string().max(40_000).nullable().optional(),
});

const autoFixCoverageSchema = z.object({
	taskId: z.string().min(1).max(80),
	taskTitle: z.string().min(1).max(200),
	filePath: z.string().min(1).max(240),
	currentCode: z.string().min(1).max(40_000),
	uncoveredSymbols: z.array(z.string().max(120)).max(24).default([]),
	suggestedTestCases: z.array(z.string().max(240)).max(8).optional(),
	existingTestPath: z.string().max(240).nullable().optional(),
	existingTestCode: z.string().max(40_000).nullable().optional(),
});

const runTestsSchema = z.object({
	suites: z
		.array(
			z.object({
				taskId: z.string().min(1).max(80),
				taskTitle: z.string().min(1).max(200),
				sourcePath: z.string().min(1).max(240),
				testPath: z.string().min(1).max(240),
				language: z.enum([
					"python",
					"typescript",
					"javascript",
					"yaml",
					"markdown",
					"dockerfile",
					"text",
				]),
				framework: z.enum(["pytest", "node:test"]),
				content: z.string().min(1).max(40_000),
				sourceCode: z.string().max(40_000).default(""),
			}),
		)
		.max(60),
});

const suggestScenariosSchema = z.object({
	taskId: z.string().min(1).max(80),
	taskTitle: z.string().min(1).max(200),
	filePath: z.string().min(1).max(240),
	currentCode: z.string().min(1).max(40_000),
	existingTestCode: z.string().max(40_000).nullable().optional(),
	existingScenarioTitles: z.array(z.string().max(160)).max(40).optional(),
});

interface RawAutoFixPayload {
	appendedTestCode?: string;
	coveredSymbols?: string[];
	summary?: string;
}

interface RawSuggestScenariosPayload {
	scenarios?: RawSuggestedScenario[];
	summary?: string;
}

/**
 * Safely executes self-contained `node:test` suites (suites without relative module imports)
 * inside a locked-down `node:vm` context with real `node:assert/strict` assertions.
 */
function tryRunSandboxedNodeTestSuite(suite: {
	taskId: string;
	taskTitle: string;
	sourcePath: string;
	testPath: string;
	framework: "pytest" | "node:test";
	content: string;
}): BlueprintSuiteExecutionResult | null {
	if (suite.framework !== "node:test") return null;
	// Skip sandbox execution if suite imports local relative source modules that aren't on disk
	if (/import\s+[\s\S]*?\s+from\s+["']\.\/[^"']+["']/.test(suite.content)) {
		return null;
	}
	// Strip standard node:test / node:assert ESM imports for sandbox harness execution
	const runnableCode = suite.content
		.replace(/^\s*import\s+test\s+from\s+["']node:test["'];?\s*$/gm, "")
		.replace(/^\s*import\s+assert\s+from\s+["']node:assert\/strict["'];?\s*$/gm, "")
		.trim();

	// Disallow any remaining import/require statements for strict isolation
	if (/\b(import\s+|require\s*\(|process\.|fs\.|child_process)\b/.test(runnableCode)) {
		return null;
	}

	const registered: Array<{ name: string; fn: () => void }> = [];
	const sandbox = vm.createContext({
		assert,
		test: (name: string, fn: () => void) => {
			if (typeof name === "string" && typeof fn === "function") {
				registered.push({ name, fn });
			}
		},
		it: (name: string, fn: () => void) => {
			if (typeof name === "string" && typeof fn === "function") {
				registered.push({ name, fn });
			}
		},
	});

	try {
		vm.runInContext(runnableCode, sandbox, { timeout: 250 });
	} catch (err) {
		const msg = err instanceof Error ? err.message : "Failed to load suite in sandbox.";
		return {
			taskId: suite.taskId,
			taskTitle: suite.taskTitle,
			sourcePath: suite.sourcePath,
			testPath: suite.testPath,
			framework: suite.framework,
			verified: true,
			passed: 0,
			failed: 1,
			total: 1,
			durationMs: 1,
			cases: [
				{
					name: `${suite.testPath}::load`,
					status: "failed",
					durationMs: 1,
					error: msg,
				},
			],
		};
	}

	if (registered.length === 0) return null;

	const cases: BlueprintTestCaseResult[] = registered.map((item) => {
		const t0 = Date.now();
		try {
			item.fn();
			return {
				name: item.name,
				status: "passed",
				durationMs: Math.max(1, Date.now() - t0),
			};
		} catch (err) {
			return {
				name: item.name,
				status: "failed",
				durationMs: Math.max(1, Date.now() - t0),
				error: err instanceof Error ? err.message : String(err),
			};
		}
	});

	const passed = cases.filter((c) => c.status === "passed").length;
	const failed = cases.length - passed;
	const durationMs = Math.max(
		1,
		cases.reduce((acc, c) => acc + c.durationMs, 0),
	);

	return {
		taskId: suite.taskId,
		taskTitle: suite.taskTitle,
		sourcePath: suite.sourcePath,
		testPath: suite.testPath,
		framework: suite.framework,
		verified: true,
		passed,
		failed,
		total: cases.length,
		durationMs,
		cases,
	};
}

export interface BlueprintAnalysisRouterOptions {
	generateJson?: typeof generateFreeJson;
	isGeminiConfigured?: typeof isGeminiConfigured;
	model?: FreeGeminiModelId;
}

export function createBlueprintAnalysisRouter(
	options: BlueprintAnalysisRouterOptions = {},
): express.Router {
	const router = express.Router();
	const runJsonModel = options.generateJson ?? generateFreeJson;
	const checkGeminiConfigured =
		options.isGeminiConfigured ?? isGeminiConfigured;
	const hasCustomGenerator = Boolean(options.generateJson);
	const model = options.model ?? DEFAULT_FAST_MODEL;

	router.post("/analyze-node", async (req, res) => {
		const parsed = analyzeNodeSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid Blueprint task node analysis payload.",
				code: "INVALID_BLUEPRINT_ANALYSIS_PAYLOAD",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}

		const payload = parsed.data;
		const diff = detectAddedTaskNodeLogic(
			payload.previousCode,
			payload.currentCode,
			payload.filePath,
		);
		const staticContext = evaluateExistingTestCoverage(
			payload.currentCode,
			payload.existingTestCode,
			payload.filePath,
		);
		const { systemInstruction, userPrompt } = buildBlueprintNodeAnalysisPrompt(
			payload,
			staticContext,
			diff,
		);

		try {
			if (!hasCustomGenerator && !checkGeminiConfigured()) {
				const localRaw = generateLocalBlueprintAnalysis(
					staticContext,
					diff,
					payload.filePath,
				);
				const normalized: BlueprintAiAnalysisResult =
					normalizeBlueprintAiAnalysis(localRaw, {
						staticContext,
						diff,
						model,
					});
				res.json(normalized);
				return;
			}

			const { data, model: usedModel } =
				await runJsonModel<RawBlueprintAiAnalysis>({
					model,
					systemInstruction,
					userPrompt,
					responseSchema: {
						type: Type.OBJECT,
						properties: {
							hasTestFile: { type: Type.BOOLEAN },
							estimatedCoveragePct: { type: Type.INTEGER },
							coverageLevel: {
								type: Type.STRING,
								enum: ["none", "low", "adequate"],
							},
							shouldSuggestTests: { type: Type.BOOLEAN },
							uncoveredSymbols: {
								type: Type.ARRAY,
								items: { type: Type.STRING },
							},
							suggestedTestCases: {
								type: Type.ARRAY,
								items: { type: Type.STRING },
							},
							summary: { type: Type.STRING },
							recommendedTestPath: { type: Type.STRING },
						},
						required: [
							"hasTestFile",
							"estimatedCoveragePct",
							"coverageLevel",
							"shouldSuggestTests",
							"uncoveredSymbols",
							"suggestedTestCases",
							"summary",
							"recommendedTestPath",
						],
					},
				});

			const normalized: BlueprintAiAnalysisResult =
				normalizeBlueprintAiAnalysis(data, {
					staticContext,
					diff,
					model: usedModel,
				});

			res.json(normalized);
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	router.post("/auto-fix-coverage", async (req, res) => {
		const parsed = autoFixCoverageSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid Auto-Fix Coverage request payload.",
				code: "INVALID_AUTO_FIX_PAYLOAD",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}

		const payload = parsed.data;
		const { systemInstruction, userPrompt, language, framework, testPath } =
			buildAutoFixCoveragePrompt(payload);

		try {
			const { data, model: usedModel } =
				!hasCustomGenerator && !checkGeminiConfigured()
					? {
							model,
							data: generateLocalBlueprintAutoFix({
								filePath: payload.filePath,
								currentCode: payload.currentCode,
								uncoveredSymbols: payload.uncoveredSymbols,
								language,
								framework,
								testPath,
							}),
						}
					: await runJsonModel<RawAutoFixPayload>({
							model,
							systemInstruction,
							userPrompt,
							responseSchema: {
								type: Type.OBJECT,
								properties: {
									appendedTestCode: {
										type: Type.STRING,
										description:
											"Clean runnable unit test code targeting the uncovered logic block, ready to append to the test file.",
									},
									coveredSymbols: {
										type: Type.ARRAY,
										items: { type: Type.STRING },
									},
									summary: { type: Type.STRING },
								},
								required: ["appendedTestCode", "coveredSymbols", "summary"],
							},
						});

			const generatedCode = data.appendedTestCode?.trim() ?? "";
			if (!generatedCode) {
				res.status(502).json({
					error: "Gemini returned empty unit test code for Auto-Fix Coverage.",
					code: "EMPTY_AUTO_FIX_OUTPUT",
				});
				return;
			}

			const coveredSymbols = Array.isArray(data.coveredSymbols)
				? data.coveredSymbols.filter(
						(item): item is string => typeof item === "string" && item.trim().length > 0,
					)
				: payload.uncoveredSymbols;

			const generatedAt = new Date().toISOString();
			const merged = mergeAppendedUnitTests({
				taskId: payload.taskId,
				taskTitle: payload.taskTitle,
				sourcePath: payload.filePath,
				testPath,
				language,
				framework,
				existingTestCode: payload.existingTestCode,
				appendedTestCode: generatedCode,
				targetSymbols:
					coveredSymbols.length > 0 ? coveredSymbols : payload.uncoveredSymbols,
				generatedAt,
			});

			const responsePayload: BlueprintAutoFixResponse = {
				suite: merged.suite,
				appended: merged.appended,
				addedTestCount: merged.addedTestCount,
				coveredSymbols:
					coveredSymbols.length > 0 ? coveredSymbols : payload.uncoveredSymbols,
				summary:
					typeof data.summary === "string" && data.summary.trim().length > 0
						? data.summary.trim().slice(0, 200)
						: merged.appended
							? `Appended ${merged.addedTestCount} unit tests to ${testPath}.`
							: `Generated ${merged.addedTestCount} unit tests in ${testPath}.`,
				model: usedModel,
				generatedAt,
			};

			res.json(responsePayload);
		} catch (err) {
			const classified = classifyGeminiApiError(err);
			res.status(classified.status).json({
				error: classified.message,
				code: classified.code,
			});
		}
	});

	router.post("/run-tests", (req, res) => {
		const parsed = runTestsSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid Blueprint test execution payload.",
				code: "INVALID_RUN_TESTS_PAYLOAD",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}

		const results: BlueprintSuiteExecutionResult[] = parsed.data.suites.map(
			(suite) => {
				const sandboxed = tryRunSandboxedNodeTestSuite(suite);
				if (sandboxed) {
					return sandboxed;
				}
				return verifyBlueprintTestSuite({
					taskId: suite.taskId,
					taskTitle: suite.taskTitle,
					sourcePath: suite.sourcePath,
					testPath: suite.testPath,
					language: suite.language as BlueprintArtifactLanguage,
					framework: suite.framework,
					content: suite.content,
					sourceCode: suite.sourceCode,
				});
			},
		);

		res.json(summarizeBlueprintTestRun(results));
	});

	router.post("/suggest-scenarios", async (req, res) => {
		const parsed = suggestScenariosSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: "Invalid Suggest Scenarios request payload.",
				code: "INVALID_SUGGEST_SCENARIOS_PAYLOAD",
				details: parsed.error.flatten().fieldErrors,
			});
			return;
		}

		const payload = parsed.data;
		const { systemInstruction, userPrompt } = buildSuggestScenariosPrompt(payload);

		try {
			const { data, model: usedModel } =
				!hasCustomGenerator && !checkGeminiConfigured()
					? {
							model,
							data: generateLocalBlueprintScenarios({
								filePath: payload.filePath,
								currentCode: payload.currentCode,
							}),
						}
					: await runJsonModel<RawSuggestScenariosPayload>({
							model,
							systemInstruction,
							userPrompt,
							responseSchema: {
								type: Type.OBJECT,
								properties: {
									scenarios: {
										type: Type.ARRAY,
										items: {
											type: Type.OBJECT,
											properties: {
												title: { type: Type.STRING },
												targetSymbol: { type: Type.STRING },
												category: {
													type: Type.STRING,
													enum: [
														"boundary",
														"malformed",
														"empty",
														"concurrency",
														"security",
														"regression",
													],
												},
												sampleInput: { type: Type.STRING },
												expectedBehavior: { type: Type.STRING },
											},
											required: [
												"title",
												"targetSymbol",
												"category",
												"sampleInput",
												"expectedBehavior",
											],
										},
									},
									summary: { type: Type.STRING },
								},
								required: ["scenarios", "summary"],
							},
						});

			const generatedAt = new Date().toISOString();
			const scenarios = normalizeSuggestedScenarios(data.scenarios ?? [], {
				taskId: payload.taskId,
				filePath: payload.filePath,
				currentCode: payload.currentCode,
				model: usedModel,
				existingTitles: payload.existingScenarioTitles,
				createdAt: generatedAt,
			});

			const responsePayload: SuggestScenariosResponse = {
				scenarios,
				summary:
					typeof data.summary === "string" && data.summary.trim().length > 0
						? data.summary.trim().slice(0, 200)
						: `Suggested ${scenarios.length} edge-case ${scenarios.length === 1 ? "scenario" : "scenarios"} for ${payload.filePath}.`,
				model: usedModel,
				generatedAt,
			};

			res.json(responsePayload);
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
