import test from "node:test";
import assert from "node:assert/strict";
import {
	BLUEPRINT_SEVERITY_CRITERIA,
	buildBlueprintCoverageReport,
	classifyInterventionLevel,
	classifyTaskNodeSeverity,
	countRowsBySeverity,
	filterBlueprintReportRows,
	formatBlueprintReportMarkdown,
	getCriticalSeverityAlertSummary,
	toggleSeveritySelection,
} from "./blueprintCoverageReport.ts";
import {
	DEFAULT_HF_IDENTITY,
	DEFAULT_HF_TRAINING_CONFIG,
	generateTaskArtifacts,
	HF_TASKS,
} from "./hfLandEngine.ts";
import {
	detectAddedTaskNodeLogic,
	generateUnitTestSuiteForTaskNode,
	type BlueprintAiAnalysisResult,
	type GeneratedUnitTestArtifact,
	type PendingTestScenario,
} from "./blueprintTestSuggester.ts";

test("classifyInterventionLevel maps coverage percentages to immediate, monitor, and healthy tiers", () => {
	assert.equal(classifyInterventionLevel(0), "immediate");
	assert.equal(classifyInterventionLevel(49), "immediate");
	assert.equal(classifyInterventionLevel(50), "monitor");
	assert.equal(classifyInterventionLevel(85), "monitor");
	assert.equal(classifyInterventionLevel(86), "healthy");
	assert.equal(classifyInterventionLevel(100), "healthy");
});

test("classifyTaskNodeSeverity distinguishes Critical, High, Medium, and Low intervention severities", () => {
	assert.equal(
		classifyTaskNodeSeverity({ coveragePct: 0, uncoveredFileCount: 2 }).severity,
		"critical",
	);
	assert.equal(
		classifyTaskNodeSeverity({ coveragePct: 0, uncoveredFileCount: 1 }).severity,
		"high",
	);
	assert.equal(
		classifyTaskNodeSeverity({ coveragePct: 36, uncoveredFileCount: 1 }).severity,
		"medium",
	);
	assert.equal(
		classifyTaskNodeSeverity({ coveragePct: 48, uncoveredFileCount: 1 }).severity,
		"low",
	);
	assert.equal(
		classifyTaskNodeSeverity({ coveragePct: 92, uncoveredFileCount: 0 }).severity,
		"low",
	);
});

test("BLUEPRINT_SEVERITY_CRITERIA defines all four severity levels in descending order with non-empty criteria", () => {
	assert.deepEqual(
		BLUEPRINT_SEVERITY_CRITERIA.map((item) => item.severity),
		["critical", "high", "medium", "low"],
	);
	assert.deepEqual(
		BLUEPRINT_SEVERITY_CRITERIA.map((item) => item.label),
		["Critical", "High", "Medium", "Low"],
	);
	for (const item of BLUEPRINT_SEVERITY_CRITERIA) {
		assert.ok(item.thresholdRule.trim().length > 0);
		assert.ok(item.criteria.trim().length > 0);
		assert.ok(item.recommendedAction.trim().length > 0);
	}
});

test("buildBlueprintCoverageReport flags uncovered nodes for immediate intervention and updates when tests exist", () => {
	// Generate complete unit test suites for all testable files in task-1 so task-1 becomes healthy (100%)
	const task1Artifacts = generateTaskArtifacts(
		"task-1",
		DEFAULT_HF_IDENTITY,
		DEFAULT_HF_TRAINING_CONFIG,
		"inference-providers",
	);
	const task1Suites: GeneratedUnitTestArtifact[] = task1Artifacts
		.filter((f) => f.path.endsWith(".py"))
		.map((file) => {
			const detected = detectAddedTaskNodeLogic("", file.content, file.path);
			return generateUnitTestSuiteForTaskNode({
				taskId: "task-1",
				taskTitle: "01. Hub Workspace, Task Discovery & Dataset Pipeline",
				sourcePath: file.path,
				code: file.content,
				detectedSymbols: detected.detectedSymbols,
			});
		});

	// Give task-2 a single AI analysis reporting 68% (monitor tier) across its files
	const task2Artifacts = generateTaskArtifacts(
		"task-2",
		DEFAULT_HF_IDENTITY,
		DEFAULT_HF_TRAINING_CONFIG,
		"inference-providers",
	);
	const analysisByKey: Record<string, BlueprintAiAnalysisResult> = {};
	for (const file of task2Artifacts) {
		analysisByKey[`task-2::${file.path}`] = {
			hasTestFile: true,
			estimatedCoveragePct: 68,
			coverageLevel: "low",
			shouldSuggestTests: true,
			uncoveredSymbols: ["compute_metrics"],
			suggestedTestCases: ["Check eval loss edge cases"],
			summary: "Moderate coverage on task-2.",
			recommendedTestPath: "ml/train/test_train_sft.py",
			model: "gemini-3.1-flash-lite",
			analyzedAt: "2026-12-06T12:00:00.000Z",
		};
	}

	const pendingScenariosByTask: Record<string, PendingTestScenario[]> = {
		"task-3": [
			{
				id: "scn-1",
				taskId: "task-3",
				filePath: "ml/serve/client.ts",
				title: "Handle 429 rate-limit response cleanly",
				targetSymbol: "callInference",
				category: "concurrency",
				sampleInput: "status=429",
				expectedBehavior: "Retries with exponential backoff",
				status: "pending",
				createdAt: "2026-12-06T12:00:00.000Z",
				model: "gemini-3.1-flash-lite",
			},
		],
	};

	const report = buildBlueprintCoverageReport({
		identity: DEFAULT_HF_IDENTITY,
		trainingConfig: DEFAULT_HF_TRAINING_CONFIG,
		servingMode: "inference-providers",
		checklistState: {
			[HF_TASKS[0].checklist[0].id]: true,
			[HF_TASKS[0].checklist[1].id]: true,
		},
		savedOverrides: {},
		generatedTestsByTask: { "task-1": task1Suites },
		pendingScenariosByTask,
		analysisByKey,
		generatedAt: "2026-12-06T13:10:00.000Z",
	});

	assert.equal(report.reportId, "BPR-20261206-06");
	assert.equal(report.totalTasks, 6);
	assert.equal(report.healthyCount, 1);
	assert.equal(report.monitorCount, 1);
	assert.equal(report.immediateCount, 4);
	assert.equal(report.totalPendingScenarios, 1);
	assert.equal(report.checklistCompleted, 2);

	const task1Row = report.rows.find((r) => r.taskId === "task-1");
	assert.ok(task1Row);
	assert.equal(task1Row.intervention, "healthy");
	assert.equal(task1Row.coveragePct, 100);

	const task2Row = report.rows.find((r) => r.taskId === "task-2");
	assert.ok(task2Row);
	assert.equal(task2Row.intervention, "monitor");
	assert.equal(task2Row.coveragePct, 68);

	const task3Row = report.rows.find((r) => r.taskId === "task-3");
	assert.ok(task3Row);
	assert.equal(task3Row.intervention, "immediate");
	assert.equal(task3Row.pendingScenarioCount, 1);
	assert.match(task3Row.recommendedAction, /1 queued scenario/i);

	// immediateNodes contains only tasks with <50% coverage, sorted by severity (critical -> high -> medium -> low) then phase
	assert.deepEqual(
		report.immediateNodes.map((n) => n.taskId),
		["task-3", "task-4", "task-5", "task-6"],
	);
	assert.equal(report.immediateSeverityCounts.critical, 2);
	assert.equal(report.immediateSeverityCounts.high, 2);
	assert.equal(report.immediateNodes[0].severity, "critical");
	assert.equal(report.immediateNodes[2].severity, "high");
});

test("formatBlueprintReportMarkdown outputs structured executive summary, intervention list, and markdown matrix", () => {
	const report = buildBlueprintCoverageReport({
		identity: DEFAULT_HF_IDENTITY,
		trainingConfig: DEFAULT_HF_TRAINING_CONFIG,
		servingMode: "inference-providers",
		checklistState: {},
		savedOverrides: {},
		generatedTestsByTask: {},
		pendingScenariosByTask: {},
		analysisByKey: {},
		generatedAt: "2026-12-06T13:10:00.000Z",
	});

	const md = formatBlueprintReportMarkdown(report);
	assert.match(md, /# Blueprint Task Coverage Summary Report/);
	assert.match(md, /BPR-20261206-06/);
	assert.match(md, /## Immediate Coverage Intervention Required/);
	assert.match(md, /## All Task Nodes Coverage Matrix/);
	assert.match(md, /\[Critical\]/);
	assert.match(md, /\[High\]/);
	assert.match(md, /Immediate Intervention/);
	assert.match(md, /Phase 01/);
	assert.match(md, /Phase 06/);
});

test("toggleSeveritySelection toggles levels in canonical severity order and resets cleanly", () => {
	const step1 = toggleSeveritySelection([], "high");
	assert.deepEqual(step1, ["high"]);

	// Adding critical sorts critical before high
	const step2 = toggleSeveritySelection(step1, "critical");
	assert.deepEqual(step2, ["critical", "high"]);

	// Toggling critical off leaves high
	const step3 = toggleSeveritySelection(step2, "critical");
	assert.deepEqual(step3, ["high"]);

	// Toggling last active severity off returns empty (all visible)
	const step4 = toggleSeveritySelection(step3, "high");
	assert.deepEqual(step4, []);
});

test("filterBlueprintReportRows and countRowsBySeverity support single, multi-severity, and combined intervention filtering", () => {
	const report = buildBlueprintCoverageReport({
		identity: DEFAULT_HF_IDENTITY,
		trainingConfig: DEFAULT_HF_TRAINING_CONFIG,
		servingMode: "inference-providers",
		checklistState: {},
		savedOverrides: {},
		generatedTestsByTask: {},
		pendingScenariosByTask: {},
		analysisByKey: {},
		generatedAt: "2026-12-06T13:10:00.000Z",
	});

	// Default fresh blueprint has 4 Critical (tasks 1-4) and 2 High (tasks 5-6)
	const counts = countRowsBySeverity(report.rows);
	assert.deepEqual(counts, { critical: 4, high: 2, medium: 0, low: 0 });

	// Empty selectedSeverities returns all rows
	const allVisible = filterBlueprintReportRows(report.rows, {
		interventionFilter: "all",
		selectedSeverities: [],
	});
	assert.equal(allVisible.length, 6);

	// Critical only -> 4 rows
	const criticalOnly = filterBlueprintReportRows(report.rows, {
		interventionFilter: "all",
		selectedSeverities: ["critical"],
	});
	assert.deepEqual(
		criticalOnly.map((r) => r.taskId),
		["task-1", "task-2", "task-3", "task-4"],
	);

	// Critical + High -> all 6 rows
	const criticalAndHigh = filterBlueprintReportRows(report.rows, {
		interventionFilter: "all",
		selectedSeverities: ["critical", "high"],
	});
	assert.equal(criticalAndHigh.length, 6);

	// High only -> 2 rows
	const highOnly = filterBlueprintReportRows(report.rows, {
		interventionFilter: "immediate",
		selectedSeverities: ["high"],
	});
	assert.deepEqual(
		highOnly.map((r) => r.taskId),
		["task-5", "task-6"],
	);

	// Medium only when no nodes are medium -> 0 rows
	const mediumOnly = filterBlueprintReportRows(report.rows, {
		interventionFilter: "all",
		selectedSeverities: ["medium"],
	});
	assert.equal(mediumOnly.length, 0);

	// Covered + Critical -> 0 rows because all nodes are immediate
	const coveredAndCritical = filterBlueprintReportRows(report.rows, {
		interventionFilter: "covered",
		selectedSeverities: ["critical"],
	});
	assert.equal(coveredAndCritical.length, 0);
});

test("getCriticalSeverityAlertSummary returns actionable alert when Critical nodes exist and null when none exist", () => {
	const freshReport = buildBlueprintCoverageReport({
		identity: DEFAULT_HF_IDENTITY,
		trainingConfig: DEFAULT_HF_TRAINING_CONFIG,
		servingMode: "inference-providers",
		checklistState: {},
		savedOverrides: {},
		generatedTestsByTask: {},
		pendingScenariosByTask: {},
		analysisByKey: {},
		generatedAt: "2026-12-06T13:10:00.000Z",
	});

	const alert = getCriticalSeverityAlertSummary(freshReport);
	assert.ok(alert);
	assert.equal(alert.criticalCount, 4);
	assert.deepEqual(alert.phaseLabels, [
		"Phase 01",
		"Phase 02",
		"Phase 03",
		"Phase 04",
	]);
	assert.equal(alert.leadTaskId, "task-1");
	assert.equal(alert.leadPhaseLabel, "Phase 01");
	assert.match(alert.headline, /4 task nodes require immediate attention/i);
	assert.match(alert.prompt, /Address these nodes immediately/i);

	const mdWithAlert = formatBlueprintReportMarkdown(freshReport);
	assert.match(mdWithAlert, /> \*\*Critical Severity Alert:/);

	// When all nodes have >=60% AI coverage, no Critical nodes exist -> null alert
	const analysisByKey: Record<string, BlueprintAiAnalysisResult> = {};
	for (const task of HF_TASKS) {
		const artifacts = generateTaskArtifacts(
			task.id,
			DEFAULT_HF_IDENTITY,
			DEFAULT_HF_TRAINING_CONFIG,
			"inference-providers",
		);
		for (const file of artifacts) {
			analysisByKey[`${task.id}::${file.path}`] = {
				hasTestFile: true,
				estimatedCoveragePct: 75,
				coverageLevel: "low",
				shouldSuggestTests: false,
				uncoveredSymbols: [],
				suggestedTestCases: [],
				summary: "Covered",
				recommendedTestPath: `${file.path}.test`,
				model: "gemini-3.1-flash-lite",
				analyzedAt: "2026-12-06T12:00:00.000Z",
			};
		}
	}

	const healthyReport = buildBlueprintCoverageReport({
		identity: DEFAULT_HF_IDENTITY,
		trainingConfig: DEFAULT_HF_TRAINING_CONFIG,
		servingMode: "inference-providers",
		checklistState: {},
		savedOverrides: {},
		generatedTestsByTask: {},
		pendingScenariosByTask: {},
		analysisByKey,
		generatedAt: "2026-12-06T13:10:00.000Z",
	});

	assert.equal(getCriticalSeverityAlertSummary(healthyReport), null);
});
