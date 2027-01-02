import test from "node:test";
import assert from "node:assert/strict";
import {
	buildAutoFixCoveragePrompt,
	buildBlueprintNodeAnalysisPrompt,
	buildSampleHelperSnippet,
	buildSuggestScenariosPrompt,
	buildUnitTestsFromPendingScenarios,
	classifyCoverageTier,
	computeTaskNodeCoverageSummary,
	deriveSuggestedTestPath,
	detectAddedTaskNodeLogic,
	enqueuePendingScenarios,
	evaluateExistingTestCoverage,
	extractTestCaseNames,
	formatBlueprintTestRunToastSummary,
	generateUnitTestSuiteForTaskNode,
	inferLanguageFromPath,
	LOW_COVERAGE_THRESHOLD_PCT,
	markScenariosGenerated,
	mergeAppendedUnitTests,
	normalizeBlueprintAiAnalysis,
	normalizeSuggestedScenarios,
	shouldTriggerProactiveTestToast,
	summarizeBlueprintTestRun,
	verifyBlueprintTestSuite,
} from "./blueprintTestSuggester";

test("inferLanguageFromPath identifies python, typescript, javascript, yaml, dockerfile, and fallback", () => {
	assert.equal(inferLanguageFromPath("ml/data/inspect_dataset.py"), "python");
	assert.equal(inferLanguageFromPath("web/src/lib/hf-client.ts"), "typescript");
	assert.equal(inferLanguageFromPath("web/src/ui/Card.tsx"), "typescript");
	assert.equal(inferLanguageFromPath("scripts/check.mjs"), "javascript");
	assert.equal(inferLanguageFromPath("ml/train/config.yaml"), "yaml");
	assert.equal(inferLanguageFromPath("Dockerfile"), "dockerfile");
	assert.equal(inferLanguageFromPath("docs/benchmark_report.md"), "markdown");
});

test("deriveSuggestedTestPath maps source files to conventional test paths", () => {
	assert.equal(
		deriveSuggestedTestPath("ml/data/inspect_dataset.py", "python"),
		"ml/data/test_inspect_dataset.py",
	);
	assert.equal(
		deriveSuggestedTestPath("ml/data/test_inspect_dataset.py", "python"),
		"ml/data/test_inspect_dataset.py",
	);
	assert.equal(
		deriveSuggestedTestPath("web/src/lib/hf-client.ts", "typescript"),
		"web/src/lib/hf-client.test.ts",
	);
	assert.equal(
		deriveSuggestedTestPath("ml/train/config.yaml", "yaml"),
		"ml/train/config_yaml.test.ts",
	);
});

test("detectAddedTaskNodeLogic flags newly added Python functions and extracts symbol names", () => {
	const previous = `def main() -> None:\n    print("ready")\n`;
	const next = `${previous}\ndef sanitize_row(row: dict) -> dict:\n    if not row:\n        raise ValueError("empty")\n    return row\n`;

	const result = detectAddedTaskNodeLogic(
		previous,
		next,
		"ml/data/inspect_dataset.py",
	);

	assert.equal(result.hasNewLogic, true);
	assert.equal(result.language, "python");
	assert.deepEqual(result.detectedSymbols, ["sanitize_row"]);
	assert.equal(result.hasControlFlowChange, true);
	assert.equal(result.suggestedTestPath, "ml/data/test_inspect_dataset.py");
	assert.match(result.summary, /sanitize_row/);
	assert.match(result.summary, /inspect_dataset\.py/);
});

test("detectAddedTaskNodeLogic flags newly added TypeScript functions and arrow helpers", () => {
	const previous = `export function getHfClient() {\n  return { ok: true };\n}\n`;
	const next = `${previous}\nexport function validatePromptLength(prompt: string): boolean {\n  return prompt.trim().length >= 2;\n}\nexport const trimTokens = (text: string) => text.slice(0, 120);\n`;

	const result = detectAddedTaskNodeLogic(
		previous,
		next,
		"web/src/lib/hf-client.ts",
	);

	assert.equal(result.hasNewLogic, true);
	assert.equal(result.language, "typescript");
	assert.deepEqual(result.detectedSymbols, [
		"validatePromptLength",
		"trimTokens",
	]);
	assert.equal(result.suggestedTestPath, "web/src/lib/hf-client.test.ts");
});

test("detectAddedTaskNodeLogic ignores comment-only, whitespace-only, or identical saves", () => {
	const previous = `def main() -> None:\n    print("ready")\n`;
	const commentOnly = `${previous}\n# Clarify dataset inspection note\n   \n`;

	const sameResult = detectAddedTaskNodeLogic(
		previous,
		previous,
		"ml/data/inspect_dataset.py",
	);
	assert.equal(sameResult.hasNewLogic, false);
	assert.equal(sameResult.addedLineCount, 0);

	const commentResult = detectAddedTaskNodeLogic(
		previous,
		commentOnly,
		"ml/data/inspect_dataset.py",
	);
	assert.equal(commentResult.hasNewLogic, false);
	assert.equal(commentResult.addedLineCount, 0);

	const tsComment = detectAddedTaskNodeLogic(
		`export const x = 1;`,
		`export const x = 1;\n// purely documentary comment\n`,
		"web/src/lib/hf-client.ts",
	);
	assert.equal(tsComment.hasNewLogic, false);
});

test("detectAddedTaskNodeLogic ignores markdown documentation edits", () => {
	const result = detectAddedTaskNodeLogic(
		`# Report\n- baseline`,
		`# Report\n- baseline\n- added summary note`,
		"docs/benchmark_report.md",
	);
	assert.equal(result.hasNewLogic, false);
});

test("generateUnitTestSuiteForTaskNode generates pytest suite for Python artifacts", () => {
	const suite = generateUnitTestSuiteForTaskNode({
		taskId: "task-1",
		taskTitle: "01. Hub Workspace, Task Discovery & Dataset Pipeline",
		sourcePath: "ml/data/inspect_dataset.py",
		code: `def sanitize_row(row: dict) -> dict:\n    return row\n`,
		detectedSymbols: ["sanitize_row"],
		generatedAt: "2026-12-04T10:30:00.000Z",
	});

	assert.equal(suite.framework, "pytest");
	assert.equal(suite.language, "python");
	assert.equal(suite.testPath, "ml/data/test_inspect_dataset.py");
	assert.deepEqual(suite.targetSymbols, ["sanitize_row"]);
	assert.match(suite.content, /import pytest/);
	assert.match(suite.content, /from ml\.data\.inspect_dataset import sanitize_row/);
	assert.match(suite.content, /def test_sanitize_row_happy_path/);
	assert.match(suite.content, /def test_sanitize_row_rejects_invalid_input/);
});

test("generateUnitTestSuiteForTaskNode generates node:test suite for TypeScript artifacts", () => {
	const suite = generateUnitTestSuiteForTaskNode({
		taskId: "task-3",
		taskTitle: "03. Inference Serving & Backend API Layer",
		sourcePath: "web/src/lib/hf-client.ts",
		code: `export function validatePromptLength(p: string) { return p.length > 1; }`,
		detectedSymbols: ["validatePromptLength"],
		generatedAt: "2026-12-04T10:30:00.000Z",
	});

	assert.equal(suite.framework, "node:test");
	assert.equal(suite.language, "typescript");
	assert.equal(suite.testPath, "web/src/lib/hf-client.test.ts");
	assert.match(suite.content, /import test from "node:test";/);
	assert.match(suite.content, /import assert from "node:assert\/strict";/);
	assert.match(suite.content, /import \{ validatePromptLength \} from "\.\/hf-client";/);
});

test("generateUnitTestSuiteForTaskNode generates config assertions for YAML artifacts", () => {
	const suite = generateUnitTestSuiteForTaskNode({
		taskId: "task-2",
		taskTitle: "02. Model Fine-Tuning",
		sourcePath: "ml/train/config.yaml",
		code: `training:\n  gradient_checkpointing: true\n  warmup_ratio: 0.05\n`,
		detectedSymbols: ["gradient_checkpointing", "warmup_ratio"],
		generatedAt: "2026-12-04T10:30:00.000Z",
	});

	assert.equal(suite.framework, "node:test");
	assert.equal(suite.testPath, "ml/train/config_yaml.test.ts");
	assert.match(suite.content, /gradient_checkpointing/);
	assert.match(suite.content, /warmup_ratio/);
});

test("buildSampleHelperSnippet produces logic that detectAddedTaskNodeLogic detects", () => {
	const pyBase = `def main() -> None:\n    pass\n`;
	const pySnippet = buildSampleHelperSnippet("python");
	const pyDetection = detectAddedTaskNodeLogic(
		pyBase,
		`${pyBase}${pySnippet}`,
		"ml/data/inspect_dataset.py",
	);
	assert.equal(pyDetection.hasNewLogic, true);
	assert.ok(pyDetection.detectedSymbols.includes("validate_batch_records"));

	const tsBase = `export const VERSION = "1.0";\n`;
	const tsSnippet = buildSampleHelperSnippet("typescript");
	const tsDetection = detectAddedTaskNodeLogic(
		tsBase,
		`${tsBase}${tsSnippet}`,
		"web/src/lib/hf-client.ts",
	);
	assert.equal(tsDetection.hasNewLogic, true);
	assert.ok(tsDetection.detectedSymbols.includes("normalizePromptPayload"));
});

test("evaluateExistingTestCoverage computes 0% when no test file exists and partial/full ratios when tests exist", () => {
	const pySource = [
		"def load_split(name: str):",
		"    return []",
		"def validate_batch_records(records):",
		"    return records",
	].join("\n");

	const missingTest = evaluateExistingTestCoverage(
		pySource,
		null,
		"ml/data/inspect_dataset.py",
	);
	assert.equal(missingTest.hasTestFile, false);
	assert.equal(missingTest.staticCoveragePct, 0);
	assert.deepEqual(missingTest.uncoveredSymbols, [
		"load_split",
		"validate_batch_records",
	]);

	const partialTest = evaluateExistingTestCoverage(
		pySource,
		`def test_load_split():\n    assert load_split("train") == []\n`,
		"ml/data/inspect_dataset.py",
	);
	assert.equal(partialTest.hasTestFile, true);
	assert.equal(partialTest.staticCoveragePct, 50);
	assert.deepEqual(partialTest.coveredSymbols, ["load_split"]);
	assert.deepEqual(partialTest.uncoveredSymbols, ["validate_batch_records"]);

	const fullTest = evaluateExistingTestCoverage(
		pySource,
		`def test_all():\n    load_split("train")\n    validate_batch_records([])\n`,
		"ml/data/inspect_dataset.py",
	);
	assert.equal(fullTest.hasTestFile, true);
	assert.equal(fullTest.staticCoveragePct, 100);
	assert.deepEqual(fullTest.uncoveredSymbols, []);
});

test("normalizeBlueprintAiAnalysis enforces ground-truth hasTestFile, coverage thresholds, and toast eligibility", () => {
	const pySource = `def validate_batch_records(records):\n    return records\n`;
	const diff = detectAddedTaskNodeLogic("", pySource, "ml/data/inspect_dataset.py");

	// Case 1: No test file exists — even if raw model claims 90%, normalizer enforces 0% & none
	const noTestContext = evaluateExistingTestCoverage(
		pySource,
		null,
		"ml/data/inspect_dataset.py",
	);
	const noTestAnalysis = normalizeBlueprintAiAnalysis(
		{
			hasTestFile: true,
			estimatedCoveragePct: 90,
			coverageLevel: "adequate",
			shouldSuggestTests: false,
			uncoveredSymbols: [],
			suggestedTestCases: ["Test empty records list", "Test max_length filter"],
			summary: "Missing test file for validate_batch_records.",
			recommendedTestPath: "ml/data/test_inspect_dataset.py",
		},
		{ staticContext: noTestContext, diff, model: "gemini-3.1-flash-lite" },
	);
	assert.equal(noTestAnalysis.hasTestFile, false);
	assert.equal(noTestAnalysis.estimatedCoveragePct, 0);
	assert.equal(noTestAnalysis.coverageLevel, "none");
	assert.equal(noTestAnalysis.shouldSuggestTests, true);
	assert.deepEqual(noTestAnalysis.uncoveredSymbols, ["validate_batch_records"]);
	assert.equal(shouldTriggerProactiveTestToast(noTestAnalysis), true);

	// Case 2: Existing test file with low coverage (< LOW_COVERAGE_THRESHOLD_PCT)
	const existingContext = evaluateExistingTestCoverage(
		pySource,
		`def test_placeholder():\n    assert True\n`,
		"ml/data/inspect_dataset.py",
	);
	const lowAnalysis = normalizeBlueprintAiAnalysis(
		{
			hasTestFile: true,
			estimatedCoveragePct: LOW_COVERAGE_THRESHOLD_PCT - 25,
			coverageLevel: "low",
			shouldSuggestTests: true,
			uncoveredSymbols: ["validate_batch_records"],
			suggestedTestCases: ["Verify oversized text records are filtered out"],
			summary: "Existing test suite does not cover validate_batch_records.",
		},
		{ staticContext: existingContext, diff, model: "gemini-3.1-flash-lite" },
	);
	assert.equal(lowAnalysis.hasTestFile, true);
	assert.equal(lowAnalysis.coverageLevel, "low");
	assert.equal(shouldTriggerProactiveTestToast(lowAnalysis), true);

	// Case 3: Existing test file with adequate coverage (>= LOW_COVERAGE_THRESHOLD_PCT)
	const adequateAnalysis = normalizeBlueprintAiAnalysis(
		{
			hasTestFile: true,
			estimatedCoveragePct: 88,
			coverageLevel: "adequate",
			shouldSuggestTests: false,
			uncoveredSymbols: [],
			suggestedTestCases: [],
			summary: "All branches of validate_batch_records are asserted.",
		},
		{ staticContext: existingContext, diff, model: "gemini-3.1-flash-lite" },
	);
	assert.equal(adequateAnalysis.coverageLevel, "adequate");
	assert.equal(adequateAnalysis.shouldSuggestTests, false);
	assert.equal(shouldTriggerProactiveTestToast(adequateAnalysis), false);
});

test("buildBlueprintNodeAnalysisPrompt includes task metadata, diff, and test presence context", () => {
	const prev = `def main():\n    pass\n`;
	const next = `${prev}def check_schema(row):\n    return bool(row)\n`;
	const diff = detectAddedTaskNodeLogic(prev, next, "ml/data/inspect_dataset.py");
	const staticCtx = evaluateExistingTestCoverage(
		next,
		null,
		"ml/data/inspect_dataset.py",
	);
	const { systemInstruction, userPrompt } = buildBlueprintNodeAnalysisPrompt(
		{
			taskId: "task-1",
			taskTitle: "01. Dataset Pipeline",
			filePath: "ml/data/inspect_dataset.py",
			previousCode: prev,
			currentCode: next,
		},
		staticCtx,
		diff,
	);
	assert.match(systemInstruction, /estimatedCoveragePct/i);
	assert.match(userPrompt, /check_schema/);
	assert.match(userPrompt, /Existing Test File: NONE/);
});

test("generateUnitTestSuiteForTaskNode embeds AI suggestedTestCases into generated output", () => {
	const suite = generateUnitTestSuiteForTaskNode({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: "ml/data/inspect_dataset.py",
		code: `def validate_batch_records(records):\n    return records\n`,
		detectedSymbols: ["validate_batch_records"],
		suggestedTestCases: [
			"Filter records whose text exceeds max_length",
			"Strip whitespace around non-empty text fields",
		],
		generatedAt: "2026-12-04T11:00:00.000Z",
	});
	assert.match(suite.content, /AI-recommended coverage scenarios:/);
	assert.match(suite.content, /Filter records whose text exceeds max_length/);
});

test("classifyCoverageTier enforces red (<50%), yellow (50-85%), and green (>85%) boundaries", () => {
	assert.equal(classifyCoverageTier(0), "red");
	assert.equal(classifyCoverageTier(49), "red");
	assert.equal(classifyCoverageTier(50), "yellow");
	assert.equal(classifyCoverageTier(72), "yellow");
	assert.equal(classifyCoverageTier(85), "yellow");
	assert.equal(classifyCoverageTier(86), "green");
	assert.equal(classifyCoverageTier(100), "green");
	assert.equal(classifyCoverageTier(-10), "red");
	assert.equal(classifyCoverageTier(140), "green");
	assert.equal(classifyCoverageTier(Number.NaN), "red");
});

test("computeTaskNodeCoverageSummary aggregates static and AI coverage across testable task artifacts", () => {
	const sourceFiles = [
		{
			path: "ml/data/inspect_dataset.py",
			content: "def main():\n    return 1\n",
		},
		{
			path: "ml/data/prepare_dataset.py",
			content: "def build_splits():\n    return []\n",
		},
		{
			path: "ml/requirements.txt",
			content: "datasets>=3.0.0\n",
		},
	];

	// No generated tests -> 0% red (ignores non-code requirements.txt)
	const none = computeTaskNodeCoverageSummary({
		sourceFiles,
		generatedTests: [],
	});
	assert.equal(none.testableFileCount, 2);
	assert.equal(none.coveredFileCount, 0);
	assert.equal(none.coveragePct, 0);
	assert.equal(none.tier, "red");
	assert.equal(none.source, "static");

	// One of two Python files tested -> 50% yellow
	const suite1 = generateUnitTestSuiteForTaskNode({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: "ml/data/inspect_dataset.py",
		code: sourceFiles[0].content,
		detectedSymbols: ["main"],
	});
	const half = computeTaskNodeCoverageSummary({
		sourceFiles,
		generatedTests: [suite1],
	});
	assert.equal(half.coveragePct, 50);
	assert.equal(half.tier, "yellow");
	assert.equal(half.coveredFileCount, 1);

	// Both Python files tested -> 100% green
	const suite2 = generateUnitTestSuiteForTaskNode({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: "ml/data/prepare_dataset.py",
		code: sourceFiles[1].content,
		detectedSymbols: ["build_splits"],
	});
	const full = computeTaskNodeCoverageSummary({
		sourceFiles,
		generatedTests: [suite1, suite2],
	});
	assert.equal(full.coveragePct, 100);
	assert.equal(full.tier, "green");
	assert.equal(full.coveredFileCount, 2);

	// AI analysis override takes precedence for analyzed file
	const aiOverride = computeTaskNodeCoverageSummary({
		sourceFiles,
		generatedTests: [suite1, suite2],
		aiAnalysisByPath: {
			"ml/data/inspect_dataset.py": {
				hasTestFile: true,
				estimatedCoveragePct: 60,
				coverageLevel: "low",
				shouldSuggestTests: true,
				uncoveredSymbols: ["main"],
				suggestedTestCases: [],
				summary: "Low coverage",
				recommendedTestPath: "ml/data/test_inspect_dataset.py",
				model: "gemini-3.1-flash-lite",
				analyzedAt: "2026-12-04T11:00:00.000Z",
			},
		},
	});
	// (60 + 100) / 2 = 80% -> yellow
	assert.equal(aiOverride.coveragePct, 80);
	assert.equal(aiOverride.tier, "yellow");
	assert.equal(aiOverride.source, "ai");
});

test("buildAutoFixCoveragePrompt and mergeAppendedUnitTests preserve existing tests and append missing ones cleanly", () => {
	const prompt = buildAutoFixCoveragePrompt({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		filePath: "ml/data/inspect_dataset.py",
		currentCode:
			"def main():\n    pass\ndef normalize_split_tag(tag: str) -> str:\n    return tag.strip().lower()\n",
		uncoveredSymbols: ["normalize_split_tag"],
		suggestedTestCases: ["Strip whitespace and lowercase split tag"],
		existingTestPath: "ml/data/test_inspect_dataset.py",
		existingTestCode:
			'import pytest\nfrom ml.data.inspect_dataset import main\n\ndef test_main_runs() -> None:\n    assert callable(main)\n',
	});

	assert.equal(prompt.framework, "pytest");
	assert.match(prompt.systemInstruction, /APPEND cleanly/i);
	assert.match(prompt.userPrompt, /normalize_split_tag/);

	// Append onto existing suite: deduplicates redundant `import pytest` and keeps original test
	const merged = mergeAppendedUnitTests({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: "ml/data/inspect_dataset.py",
		testPath: "ml/data/test_inspect_dataset.py",
		language: "python",
		framework: "pytest",
		existingTestCode:
			'import pytest\nfrom ml.data.inspect_dataset import main\n\ndef test_main_runs() -> None:\n    assert callable(main)\n',
		appendedTestCode:
			'```python\nimport pytest\nfrom ml.data.inspect_dataset import normalize_split_tag\n\ndef test_normalize_split_tag_trims() -> None:\n    assert normalize_split_tag("  Train ") == "train"\n```',
		targetSymbols: ["main", "normalize_split_tag"],
		generatedAt: "2026-12-06T12:00:00.000Z",
	});

	assert.equal(merged.appended, true);
	assert.equal(merged.addedTestCount, 1);
	assert.match(merged.suite.content, /def test_main_runs/);
	assert.match(merged.suite.content, /Auto-Fix Coverage \(Gemini/);
	assert.match(merged.suite.content, /def test_normalize_split_tag_trims/);
	// `import pytest` should appear only once (the original line)
	const pytestImportMatches = merged.suite.content.match(/^import pytest$/gm) ?? [];
	assert.equal(pytestImportMatches.length, 1);

	// Creating a brand-new TS suite ensures node:test and assert imports are present
	const brandNewTs = mergeAppendedUnitTests({
		taskId: "task-3",
		taskTitle: "03. Inference API",
		sourcePath: "web/src/lib/hf-client.ts",
		testPath: "web/src/lib/hf-client.test.ts",
		language: "typescript",
		framework: "node:test",
		existingTestCode: null,
		appendedTestCode:
			'test("normalizePromptPayload rejects short prompt", () => {\n  assert.equal(1, 1);\n});',
		targetSymbols: ["normalizePromptPayload"],
	});
	assert.equal(brandNewTs.appended, false);
	assert.match(brandNewTs.suite.content, /import test from "node:test";/);
	assert.match(brandNewTs.suite.content, /import assert from "node:assert\/strict";/);
});

test("extractTestCaseNames, verifyBlueprintTestSuite, and summarizeBlueprintTestRun execute and summarize blueprint suites", () => {
	const pySource = "def validate_batch_records(records):\n    return records\n";
	const pySuite = generateUnitTestSuiteForTaskNode({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: "ml/data/inspect_dataset.py",
		code: pySource,
		detectedSymbols: ["validate_batch_records"],
	});

	assert.deepEqual(extractTestCaseNames(pySuite.content, "pytest"), [
		"test_validate_batch_records_happy_path",
		"test_validate_batch_records_rejects_invalid_input",
	]);

	const passResult = verifyBlueprintTestSuite({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: pySuite.sourcePath,
		testPath: pySuite.testPath,
		language: pySuite.language,
		framework: pySuite.framework,
		content: pySuite.content,
		sourceCode: pySource,
	});
	assert.equal(passResult.verified, true);
	assert.equal(passResult.passed, 2);
	assert.equal(passResult.failed, 0);

	// Removing the tested function from source causes symbol-alignment failure
	const failResult = verifyBlueprintTestSuite({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: pySuite.sourcePath,
		testPath: pySuite.testPath,
		language: pySuite.language,
		framework: pySuite.framework,
		content: pySuite.content,
		sourceCode: "def completely_different():\n    return None\n",
	});
	assert.equal(failResult.failed, 2);
	assert.match(failResult.cases[0].error ?? "", /not found in ml\/data\/inspect_dataset\.py/);

	const passSummary = summarizeBlueprintTestRun([passResult]);
	assert.equal(passSummary.status, "passed");
	const passToast = formatBlueprintTestRunToastSummary(passSummary);
	assert.equal(passToast.tone, "gold");
	assert.match(passToast.title, /2\/2 Blueprint Tests Passed/);

	const failSummary = summarizeBlueprintTestRun([passResult, failResult]);
	assert.equal(failSummary.status, "failed");
	const failToast = formatBlueprintTestRunToastSummary(failSummary);
	assert.equal(failToast.tone, "copper");
	assert.match(failToast.title, /2\/4 Passed \(2 Failed\)/);

	const emptySummary = summarizeBlueprintTestRun([]);
	assert.equal(emptySummary.status, "empty");
	assert.equal(formatBlueprintTestRunToastSummary(emptySummary).tone, "silver");
});

test("scenario suggestion helpers normalize, deduplicate, queue, and generate automated unit tests", () => {
	const pySource = [
		"def validate_batch_records(records, max_length=2048):",
		"    return records",
	].join("\n");

	const prompt = buildSuggestScenariosPrompt({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		filePath: "ml/data/inspect_dataset.py",
		currentCode: pySource,
		existingScenarioTitles: ["Already queued case"],
	});
	assert.equal(prompt.language, "python");
	assert.match(prompt.userPrompt, /validate_batch_records/);
	assert.match(prompt.userPrompt, /Already queued case/);

	const normalized = normalizeSuggestedScenarios(
		[
			{
				title: "Already queued case",
				targetSymbol: "validate_batch_records",
				category: "empty",
				sampleInput: "[]",
				expectedBehavior: "Returns empty list",
			},
			{
				title: "Reject text exceeding max_length boundary",
				targetSymbol: "validate_batch_records",
				category: "boundary",
				sampleInput: '[{"text": "a" * 2049}]',
				expectedBehavior: "Drops oversized record",
			},
			{
				title: "Handle whitespace-only text payload",
				targetSymbol: "validate_batch_records",
				category: "empty",
				sampleInput: '[{"text": "   \\n\\t  "}]',
				expectedBehavior: "Filters blank record cleanly",
			},
		],
		{
			taskId: "task-1",
			filePath: "ml/data/inspect_dataset.py",
			currentCode: pySource,
			model: "gemini-3.1-flash-lite",
			existingTitles: ["Already queued case"],
			createdAt: "2026-12-06T13:00:00.000Z",
		},
	);
	assert.equal(normalized.length, 2);
	assert.equal(normalized[0].status, "pending");
	assert.equal(normalized[0].category, "boundary");

	// Enqueue twice -> deduplicates cleanly
	const firstEnqueue = enqueuePendingScenarios([], normalized);
	assert.equal(firstEnqueue.addedCount, 2);
	const secondEnqueue = enqueuePendingScenarios(firstEnqueue.queue, normalized);
	assert.equal(secondEnqueue.addedCount, 0);
	assert.equal(secondEnqueue.queue.length, 2);

	// Generate automated pytest suite from queued scenarios
	const built = buildUnitTestsFromPendingScenarios({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: "ml/data/inspect_dataset.py",
		sourceCode: pySource,
		scenarios: firstEnqueue.queue,
		generatedAt: "2026-12-06T13:01:00.000Z",
	});
	assert.equal(built.appended, false);
	assert.equal(built.addedTestCount, 2);
	assert.match(built.suite.content, /import pytest/);
	assert.match(built.suite.content, /from ml\.data\.inspect_dataset import validate_batch_records/);
	assert.match(built.suite.content, /Reject text exceeding max_length boundary/);

	// Verify generated suite passes our blueprint test verifier!
	const verified = verifyBlueprintTestSuite({
		taskId: "task-1",
		taskTitle: "01. Dataset Pipeline",
		sourcePath: built.suite.sourcePath,
		testPath: built.suite.testPath,
		language: built.suite.language,
		framework: built.suite.framework,
		content: built.suite.content,
		sourceCode: pySource,
	});
	assert.equal(verified.passed, 2);
	assert.equal(verified.failed, 0);

	// Mark scenarios generated
	const marked = markScenariosGenerated(
		firstEnqueue.queue,
		firstEnqueue.queue.map((s) => s.id),
	);
	assert.ok(marked.every((s) => s.status === "generated"));
});

test("buildUnitTestsFromPendingScenarios escapes quotes, backslashes, and newlines in test titles", () => {
	const title = 'rejects \\" and C:\\new\nline';
	const sourceCode = "export function parsePath(value: string) {\n\treturn value;\n}\n";
	const { suite } = buildUnitTestsFromPendingScenarios({
		taskId: "task-escape",
		taskTitle: "Escape",
		sourcePath: "src/parsePath.ts",
		sourceCode,
		scenarios: [
			{
				id: "scenario-escape",
				taskId: "task-escape",
				filePath: "src/parsePath.ts",
				title,
				targetSymbol: "parsePath",
				category: "boundary",
				sampleInput: "x",
				expectedBehavior: "y",
				status: "pending",
				createdAt: "2026-12-06T13:00:00.000Z",
				model: "test",
			},
		],
		generatedAt: "2026-12-06T13:01:00.000Z",
	});
	const literal = suite.content.match(/^test\((".*"), \(\) => \{$/m)?.[1];
	assert.ok(literal, suite.content);
	assert.equal(JSON.parse(literal), `[boundary] ${title}`);
});
