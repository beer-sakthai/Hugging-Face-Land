import {
	computeTaskNodeCoverageSummary,
	deriveSuggestedTestPath,
	evaluateExistingTestCoverage,
	inferLanguageFromPath,
	isTestableBlueprintArtifact,
	type BlueprintAiAnalysisResult,
	type BlueprintCoverageTier,
	type BlueprintTestRunSummary,
	type GeneratedUnitTestArtifact,
	type PendingTestScenario,
} from "./blueprintTestSuggester.ts";
import {
	generateTaskArtifacts,
	HF_TASKS,
	type HfProjectIdentity,
	type HfServingMode,
	type HfTaskMeta,
	type HfTrainingConfig,
} from "./hfLandEngine.ts";

export type BlueprintInterventionLevel = "immediate" | "monitor" | "healthy";
export type BlueprintSeverityLevel = "critical" | "high" | "medium" | "low";

export interface BlueprintSeverityCounts {
	critical: number;
	high: number;
	medium: number;
	low: number;
}

export interface BlueprintReportUncoveredFile {
	path: string;
	language: string;
	coveragePct: number;
	hasTestFile: boolean;
	uncoveredSymbols: string[];
}

export interface BlueprintReportTaskRow {
	taskId: string;
	phase: number;
	shortTitle: string;
	title: string;
	fileName: string;
	hfTools: string[];
	coveragePct: number;
	tier: BlueprintCoverageTier;
	intervention: BlueprintInterventionLevel;
	severity: BlueprintSeverityLevel;
	severityLabel: "Critical" | "High" | "Medium" | "Low";
	severityReason: string;
	coverageSource: "ai" | "static";
	testableFileCount: number;
	coveredFileCount: number;
	generatedSuiteCount: number;
	pendingScenarioCount: number;
	generatedScenarioCount: number;
	checklistCompleted: number;
	checklistTotal: number;
	checklistPct: number;
	uncoveredFiles: BlueprintReportUncoveredFile[];
	recommendedAction: string;
}

export interface BlueprintCoverageReport {
	reportId: string;
	generatedAt: string;
	projectName: string;
	baseModelId: string;
	datasetId: string;
	hubNamespace: string;
	fineTuneMethod: string;
	servingMode: HfServingMode;
	overallCoveragePct: number;
	overallTier: BlueprintCoverageTier;
	totalTasks: number;
	immediateCount: number;
	monitorCount: number;
	healthyCount: number;
	immediateSeverityCounts: BlueprintSeverityCounts;
	totalTestableFiles: number;
	totalCoveredFiles: number;
	totalGeneratedSuites: number;
	totalPendingScenarios: number;
	checklistCompleted: number;
	checklistTotal: number;
	checklistPct: number;
	lastTestRun: BlueprintTestRunSummary | null;
	immediateNodes: BlueprintReportTaskRow[];
	rows: BlueprintReportTaskRow[];
}

export function classifyInterventionLevel(
	coveragePct: number,
): BlueprintInterventionLevel {
	if (coveragePct < 50) return "immediate";
	if (coveragePct <= 85) return "monitor";
	return "healthy";
}

export interface BlueprintSeverityCriterion {
	severity: BlueprintSeverityLevel;
	label: "Critical" | "High" | "Medium" | "Low";
	thresholdRule: string;
	criteria: string;
	recommendedAction: string;
}

export const BLUEPRINT_SEVERITY_CRITERIA: readonly BlueprintSeverityCriterion[] =
	[
		{
			severity: "critical",
			label: "Critical",
			thresholdRule: "0% (≥2 uncovered) or <15% (≥3 uncovered)",
			criteria:
				"Multiple testable artifacts lack unit tests at 0%–14% coverage, leaving core task-node pipelines unverified.",
			recommendedAction:
				"Generate or auto-fix core unit test suites immediately before merge.",
		},
		{
			severity: "high",
			label: "High",
			thresholdRule: "<25%, or 25%–34% with ≥2 gaps/queued",
			criteria:
				"Coverage sits under 25%, or 25%–34% while 2+ files remain uncovered or 2+ edge-case scenarios await generation.",
			recommendedAction:
				"Scaffold missing test files and drain queued failure-mode scenarios.",
		},
		{
			severity: "medium",
			label: "Medium",
			thresholdRule: "35%–44% urgent · 50%–70% monitor",
			criteria:
				"Partial coverage remains below the 50% intervention floor (35%–44%) or sits in the lower monitor band (50%–70%).",
			recommendedAction:
				"Expand assertions to clear the 50% floor and approach >85%.",
		},
		{
			severity: "low",
			label: "Low",
			thresholdRule: "45%–49% borderline · >70% nominal",
			criteria:
				"Borderline intervention nodes at 45%–49% needing a quick fix, or covered nodes above 70% nearing or exceeding target.",
			recommendedAction:
				"Add targeted assertions or maintain coverage on future edits.",
		},
	] as const;

const SEVERITY_ORDER: Record<BlueprintSeverityLevel, number> = {
	critical: 0,
	high: 1,
	medium: 2,
	low: 3,
};

export function classifyTaskNodeSeverity(params: {
	coveragePct: number;
	uncoveredFileCount: number;
	pendingScenarioCount?: number;
}): {
	severity: BlueprintSeverityLevel;
	label: "Critical" | "High" | "Medium" | "Low";
	reason: string;
} {
	const pct = Math.max(0, Math.min(100, Math.round(params.coveragePct)));
	const uncovered = Math.max(0, params.uncoveredFileCount);
	const pending = Math.max(0, params.pendingScenarioCount ?? 0);

	if (pct < 50) {
		if ((pct === 0 && uncovered >= 2) || (pct < 15 && uncovered >= 3)) {
			return {
				severity: "critical",
				label: "Critical",
				reason: `0%–14% coverage across ${uncovered} uncovered artifacts`,
			};
		}
		if (pct < 25 || (pct < 35 && (uncovered >= 2 || pending >= 2))) {
			return {
				severity: "high",
				label: "High",
				reason: `${pct}% coverage leaves core task logic exposed`,
			};
		}
		if (pct < 45) {
			return {
				severity: "medium",
				label: "Medium",
				reason: `${pct}% partial coverage remains below 50% floor`,
			};
		}
		return {
			severity: "low",
			label: "Low",
			reason: `${pct}% borderline coverage — quick fix to exceed 50%`,
		};
	}

	if (pct <= 70) {
		return {
			severity: "medium",
			label: "Medium",
			reason: `${pct}% moderate coverage; expand edge cases`,
		};
	}

	return {
		severity: "low",
		label: "Low",
		reason:
			pct > 85
				? `${pct}% healthy coverage above target`
				: `${pct}% coverage nearing >85% target`,
	};
}

function buildRecommendedAction(params: {
	intervention: BlueprintInterventionLevel;
	uncoveredFiles: BlueprintReportUncoveredFile[];
	pendingScenarioCount: number;
}): string {
	const { intervention, uncoveredFiles, pendingScenarioCount } = params;

	if (intervention === "healthy") {
		if (pendingScenarioCount > 0) {
			return `Coverage meets target; generate tests for ${pendingScenarioCount} queued edge-case ${pendingScenarioCount === 1 ? "scenario" : "scenarios"}.`;
		}
		return "Coverage exceeds 85% target; maintain assertions on future node edits.";
	}

	if (pendingScenarioCount > 0 && uncoveredFiles.length > 0) {
		return `Generate tests from ${pendingScenarioCount} queued ${pendingScenarioCount === 1 ? "scenario" : "scenarios"} and add coverage for ${uncoveredFiles[0].path}.`;
	}

	if (uncoveredFiles.length > 0) {
		const listed = uncoveredFiles
			.slice(0, 2)
			.map((f) => f.path)
			.join(" and ");
		const extra =
			uncoveredFiles.length > 2 ? ` (+${uncoveredFiles.length - 2} more)` : "";
		if (intervention === "immediate") {
			return `Immediate action: scaffold or auto-fix unit tests for ${listed}${extra}.`;
		}
		return `Expand assertions and edge-case tests for ${listed}${extra} to exceed 85%.`;
	}

	return intervention === "immediate"
		? "Immediate action: scaffold unit tests for this task node's core logic."
		: "Add boundary and failure-mode assertions to reach >85% coverage.";
}

export type BlueprintReportInterventionFilter =
	| "all"
	| "immediate"
	| "covered";

export function toggleSeveritySelection(
	selected: readonly BlueprintSeverityLevel[],
	severity: BlueprintSeverityLevel,
): BlueprintSeverityLevel[] {
	const hasSeverity = selected.includes(severity);
	const next = hasSeverity
		? selected.filter((item) => item !== severity)
		: [...selected, severity];
	return [...next].sort((a, b) => SEVERITY_ORDER[a] - SEVERITY_ORDER[b]);
}

export function countRowsBySeverity(
	rows: readonly BlueprintReportTaskRow[],
): BlueprintSeverityCounts {
	const counts: BlueprintSeverityCounts = {
		critical: 0,
		high: 0,
		medium: 0,
		low: 0,
	};
	for (const row of rows) {
		counts[row.severity] += 1;
	}
	return counts;
}

export function filterBlueprintReportRows(
	rows: readonly BlueprintReportTaskRow[],
	options: {
		interventionFilter: BlueprintReportInterventionFilter;
		selectedSeverities: readonly BlueprintSeverityLevel[];
	},
): BlueprintReportTaskRow[] {
	const { interventionFilter, selectedSeverities } = options;
	return rows.filter((row) => {
		if (
			interventionFilter === "immediate" &&
			row.intervention !== "immediate"
		) {
			return false;
		}
		if (interventionFilter === "covered" && row.intervention === "immediate") {
			return false;
		}
		if (
			selectedSeverities.length > 0 &&
			!selectedSeverities.includes(row.severity)
		) {
			return false;
		}
		return true;
	});
}

export interface BlueprintCriticalAlertSummary {
	criticalCount: number;
	totalTasks: number;
	uncoveredFileCount: number;
	phaseLabels: string[];
	leadTaskId: string;
	leadPhaseLabel: string;
	headline: string;
	prompt: string;
}

export function getCriticalSeverityAlertSummary(
	report: BlueprintCoverageReport,
): BlueprintCriticalAlertSummary | null {
	const criticalNodes = report.rows
		.filter((row) => row.severity === "critical")
		.sort((a, b) => a.coveragePct - b.coveragePct || a.phase - b.phase);

	if (criticalNodes.length === 0) {
		return null;
	}

	const phaseLabels = criticalNodes.map((node) => `Phase 0${node.phase}`);
	const uncoveredFileCount = criticalNodes.reduce(
		(sum, node) => sum + node.uncoveredFiles.length,
		0,
	);
	const count = criticalNodes.length;
	const lead = criticalNodes[0];

	return {
		criticalCount: count,
		totalTasks: report.totalTasks,
		uncoveredFileCount,
		phaseLabels,
		leadTaskId: lead.taskId,
		leadPhaseLabel: `Phase 0${lead.phase}`,
		headline:
			count === 1
				? `Critical Severity Alert: 1 task node requires immediate attention`
				: `Critical Severity Alert: ${count} task nodes require immediate attention`,
		prompt: `${phaseLabels.join(", ")} ${count === 1 ? "has" : "have"} ${uncoveredFileCount} uncovered ${uncoveredFileCount === 1 ? "artifact" : "artifacts"} with critical test coverage gaps. Address ${count === 1 ? "this node" : "these nodes"} immediately before merging or shipping.`,
	};
}

export interface BuildBlueprintCoverageReportInput {
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	servingMode: HfServingMode;
	tasks?: readonly HfTaskMeta[];
	checklistState: Record<string, boolean>;
	savedOverrides: Record<string, string>;
	generatedTestsByTask: Record<string, GeneratedUnitTestArtifact[]>;
	pendingScenariosByTask: Record<string, PendingTestScenario[]>;
	analysisByKey: Record<string, BlueprintAiAnalysisResult>;
	lastTestRun?: BlueprintTestRunSummary | null;
	generatedAt?: string;
}

export function buildBlueprintCoverageReport(
	input: BuildBlueprintCoverageReportInput,
): BlueprintCoverageReport {
	const tasks = input.tasks ?? HF_TASKS;
	const generatedAt = input.generatedAt ?? new Date().toISOString();
	const dateStamp = generatedAt.slice(0, 10).replace(/-/g, "");
	const reportId = `BPR-${dateStamp}-${tasks.length.toString().padStart(2, "0")}`;

	const rows: BlueprintReportTaskRow[] = [];
	let totalTestableFiles = 0;
	let totalCoveredFiles = 0;
	let totalGeneratedSuites = 0;
	let totalPendingScenarios = 0;
	let checklistCompleted = 0;
	let checklistTotal = 0;

	for (const task of tasks) {
		const baseArtifacts = generateTaskArtifacts(
			task.id,
			input.identity,
			input.trainingConfig,
			input.servingMode,
		).map((file) => {
			const key = `${task.id}::${file.path}`;
			return {
				path: file.path,
				content: input.savedOverrides[key] ?? file.content,
			};
		});

		const generatedTests = input.generatedTestsByTask[task.id] ?? [];
		const aiAnalysisByPath: Record<string, BlueprintAiAnalysisResult> = {};
		for (const file of baseArtifacts) {
			const key = `${task.id}::${file.path}`;
			const found = input.analysisByKey[key];
			if (found) {
				aiAnalysisByPath[file.path] = found;
			}
		}

		const coverage = computeTaskNodeCoverageSummary({
			sourceFiles: baseArtifacts,
			generatedTests,
			aiAnalysisByPath,
		});

		const testableArtifacts = baseArtifacts.filter((file) =>
			isTestableBlueprintArtifact(file.path),
		);
		const targetArtifacts =
			testableArtifacts.length > 0 ? testableArtifacts : baseArtifacts;

		const uncoveredFiles: BlueprintReportUncoveredFile[] = [];
		for (const file of targetArtifacts) {
			const language = inferLanguageFromPath(file.path);
			const ai = aiAnalysisByPath[file.path];
			if (ai) {
				if (ai.estimatedCoveragePct < 85 || !ai.hasTestFile) {
					uncoveredFiles.push({
						path: file.path,
						language,
						coveragePct: Math.max(
							0,
							Math.min(100, Math.round(ai.estimatedCoveragePct)),
						),
						hasTestFile: ai.hasTestFile,
						uncoveredSymbols: ai.uncoveredSymbols,
					});
				}
				continue;
			}

			const expectedTestPath = deriveSuggestedTestPath(file.path, language);
			const matchingSuite = generatedTests.find(
				(suite) =>
					suite.sourcePath === file.path || suite.testPath === expectedTestPath,
			);
			const staticCtx = evaluateExistingTestCoverage(
				file.content,
				matchingSuite?.content ?? null,
				file.path,
			);
			if (!staticCtx.hasTestFile || staticCtx.staticCoveragePct < 85) {
				uncoveredFiles.push({
					path: file.path,
					language,
					coveragePct: staticCtx.staticCoveragePct,
					hasTestFile: staticCtx.hasTestFile,
					uncoveredSymbols: staticCtx.uncoveredSymbols,
				});
			}
		}

		const scenarios = input.pendingScenariosByTask[task.id] ?? [];
		const pendingScenarioCount = scenarios.filter(
			(s) => s.status === "pending",
		).length;
		const generatedScenarioCount = scenarios.filter(
			(s) => s.status === "generated",
		).length;

		const taskChecklistTotal = task.checklist.length;
		const taskChecklistCompleted = task.checklist.filter((item) =>
			Boolean(input.checklistState[item.id]),
		).length;
		const taskChecklistPct =
			taskChecklistTotal > 0
				? Math.round((taskChecklistCompleted / taskChecklistTotal) * 100)
				: 0;

		const intervention = classifyInterventionLevel(coverage.coveragePct);
		const severityMeta = classifyTaskNodeSeverity({
			coveragePct: coverage.coveragePct,
			uncoveredFileCount: uncoveredFiles.length,
			pendingScenarioCount,
		});

		totalTestableFiles += coverage.testableFileCount;
		totalCoveredFiles += coverage.coveredFileCount;
		totalGeneratedSuites += generatedTests.length;
		totalPendingScenarios += pendingScenarioCount;
		checklistCompleted += taskChecklistCompleted;
		checklistTotal += taskChecklistTotal;

		rows.push({
			taskId: task.id,
			phase: task.phase,
			shortTitle: task.shortTitle,
			title: task.title.replace(/^0\d\.\s*/, ""),
			fileName: task.fileName,
			hfTools: [...task.hfTools],
			coveragePct: coverage.coveragePct,
			tier: coverage.tier,
			intervention,
			severity: severityMeta.severity,
			severityLabel: severityMeta.label,
			severityReason: severityMeta.reason,
			coverageSource: coverage.source,
			testableFileCount: coverage.testableFileCount,
			coveredFileCount: coverage.coveredFileCount,
			generatedSuiteCount: generatedTests.length,
			pendingScenarioCount,
			generatedScenarioCount,
			checklistCompleted: taskChecklistCompleted,
			checklistTotal: taskChecklistTotal,
			checklistPct: taskChecklistPct,
			uncoveredFiles,
			recommendedAction: buildRecommendedAction({
				intervention,
				uncoveredFiles,
				pendingScenarioCount,
			}),
		});
	}

	const overallCoveragePct =
		rows.length > 0
			? Math.round(
					rows.reduce((sum, row) => sum + row.coveragePct, 0) / rows.length,
				)
			: 0;
	const overallTier: BlueprintCoverageTier =
		overallCoveragePct < 50
			? "red"
			: overallCoveragePct <= 85
				? "yellow"
				: "green";

	const immediateNodes = rows
		.filter((row) => row.intervention === "immediate")
		.sort(
			(a, b) =>
				SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity] ||
				a.coveragePct - b.coveragePct ||
				a.phase - b.phase,
		);

	const immediateSeverityCounts: BlueprintSeverityCounts = {
		critical: immediateNodes.filter((n) => n.severity === "critical").length,
		high: immediateNodes.filter((n) => n.severity === "high").length,
		medium: immediateNodes.filter((n) => n.severity === "medium").length,
		low: immediateNodes.filter((n) => n.severity === "low").length,
	};

	const monitorCount = rows.filter((r) => r.intervention === "monitor").length;
	const healthyCount = rows.filter((r) => r.intervention === "healthy").length;

	return {
		reportId,
		generatedAt,
		projectName: input.identity.projectName,
		baseModelId: input.identity.baseModelId,
		datasetId: input.identity.datasetId,
		hubNamespace: input.identity.hfUsername,
		fineTuneMethod: `${input.trainingConfig.trainer} · ${input.trainingConfig.precision}`,
		servingMode: input.servingMode,
		overallCoveragePct,
		overallTier,
		totalTasks: rows.length,
		immediateCount: immediateNodes.length,
		monitorCount,
		healthyCount,
		immediateSeverityCounts,
		totalTestableFiles,
		totalCoveredFiles,
		totalGeneratedSuites,
		totalPendingScenarios,
		checklistCompleted,
		checklistTotal,
		checklistPct:
			checklistTotal > 0
				? Math.round((checklistCompleted / checklistTotal) * 100)
				: 0,
		lastTestRun: input.lastTestRun ?? null,
		immediateNodes,
		rows,
	};
}

export function formatBlueprintReportMarkdown(
	report: BlueprintCoverageReport,
): string {
	const criticalAlert = getCriticalSeverityAlertSummary(report);
	const lines: string[] = [
		`# Blueprint Task Coverage Summary Report`,
		``,
		...(criticalAlert
			? [
					`> **${criticalAlert.headline}** — ${criticalAlert.prompt}`,
					``,
				]
			: []),
		`- **Report ID**: ${report.reportId}`,
		`- **Generated**: ${report.generatedAt}`,
		`- **Project**: ${report.projectName} (${report.hubNamespace})`,
		`- **Base Model**: ${report.baseModelId}`,
		`- **Dataset**: ${report.datasetId}`,
		`- **Training / Serving**: ${report.fineTuneMethod} · ${report.servingMode}`,
		``,
		`## Executive Summary`,
		``,
		`- **Aggregate Test Coverage**: ${report.overallCoveragePct}% (${report.overallTier === "red" ? "Immediate Intervention" : report.overallTier === "yellow" ? "Monitor" : "Healthy"})`,
		`- **Nodes Requiring Immediate Intervention (<50%)**: ${report.immediateCount} of ${report.totalTasks}`,
		`- **Testable Files Covered**: ${report.totalCoveredFiles} / ${report.totalTestableFiles} (${report.totalGeneratedSuites} generated test suites)`,
		`- **Queued Edge-Case Scenarios**: ${report.totalPendingScenarios} pending`,
		`- **Verification Checklist**: ${report.checklistCompleted} / ${report.checklistTotal} (${report.checklistPct}%)`,
	];

	if (report.lastTestRun && report.lastTestRun.status !== "empty") {
		lines.push(
			`- **Latest Blueprint Test Run**: ${report.lastTestRun.passed}/${report.lastTestRun.totalTests} passed (${report.lastTestRun.status}, ${report.lastTestRun.durationMs}ms)`,
		);
	}

	lines.push(``, `## Immediate Coverage Intervention Required`, ``);
	if (report.immediateNodes.length === 0) {
		lines.push(
			`All ${report.totalTasks} task nodes currently exceed the 50% immediate-intervention threshold.`,
		);
	} else {
		for (const node of report.immediateNodes) {
			lines.push(
				`- **[${node.severityLabel}] Phase 0${node.phase} · ${node.title}** — **${node.coveragePct}%** (${node.coveredFileCount}/${node.testableFileCount} files covered). ${node.recommendedAction}`,
			);
		}
	}

	lines.push(
		``,
		`## All Task Nodes Coverage Matrix`,
		``,
		`| Phase | Task Node | Coverage | Severity | Status | Files Covered | Pending Scenarios | Checklist |`,
		`| :--- | :--- | ---: | :--- | :--- | ---: | ---: | ---: |`,
	);

	for (const row of report.rows) {
		const statusLabel =
			row.intervention === "immediate"
				? "Immediate Intervention"
				: row.intervention === "monitor"
					? "Monitor"
					: "Healthy";
		lines.push(
			`| 0${row.phase} | ${row.title} | ${row.coveragePct}% | ${row.severityLabel} | ${statusLabel} | ${row.coveredFileCount}/${row.testableFileCount} | ${row.pendingScenarioCount} | ${row.checklistCompleted}/${row.checklistTotal} |`,
		);
	}

	lines.push(``, `## Per-Node Audit & Recommendations`, ``);
	for (const row of report.rows) {
		lines.push(`### Phase 0${row.phase}: ${row.title}`);
		lines.push(
			`- Coverage: **${row.coveragePct}%** (${row.coverageSource} evaluation) · Spec: \`${row.fileName}\``,
		);
		lines.push(`- Recommended Action: ${row.recommendedAction}`);
		if (row.uncoveredFiles.length > 0) {
			lines.push(
				`- Uncovered Artifacts: ${row.uncoveredFiles
					.map((f) =>
						f.uncoveredSymbols.length > 0
							? `\`${f.path}\` (${f.coveragePct}%, missing: ${f.uncoveredSymbols.slice(0, 4).join(", ")})`
							: `\`${f.path}\` (${f.coveragePct}%)`,
					)
					.join("; ")}`,
			);
		}
		lines.push(``);
	}

	return lines.join("\n");
}
