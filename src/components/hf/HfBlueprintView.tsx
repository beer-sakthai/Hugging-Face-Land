import { useMemo, useState } from "react";
import {
	BookOpen,
	Check,
	CheckSquare,
	Code2,
	Copy,
	FileCode2,
	FileText,
	FlaskConical,
	ListChecks,
	Loader2,
	Pencil,
	Play,
	Plus,
	RotateCcw,
	Save,
	Sparkles,
	Square,
	X,
} from "lucide-react";
import {
	computeBlueprintProgress,
	generateTaskArtifacts,
	HF_TASKS,
	type GeneratedCodeFile,
	type HfProjectIdentity,
	type HfServingMode,
	type HfTrainingConfig,
} from "../../lib/hfLandEngine";
import {
	buildSampleHelperSnippet,
	buildUnitTestsFromPendingScenarios,
	computeTaskNodeCoverageSummary,
	deriveSuggestedTestPath,
	detectAddedTaskNodeLogic,
	enqueuePendingScenarios,
	formatBlueprintTestRunToastSummary,
	generateUnitTestSuiteForTaskNode,
	inferLanguageFromPath,
	markScenariosGenerated,
	shouldTriggerProactiveTestToast,
	type BlueprintAiAnalysisResult,
	type BlueprintAutoFixResponse,
	type BlueprintCoverageTier,
	type BlueprintTestRunSummary,
	type GeneratedUnitTestArtifact,
	type PendingTestScenario,
	type SuggestScenariosResponse,
	type TaskNodeCoverageSummary,
} from "../../lib/blueprintTestSuggester";
import { buildBlueprintCoverageReport } from "../../lib/blueprintCoverageReport";
import { buildDocBuilderPackage } from "../../lib/hfDocBuilderEngine";
import { copyTextToClipboard } from "../../lib/clipboard";
import { HfBlueprintSummaryReport } from "./HfBlueprintSummaryReport";
import { HfDocBuilderView } from "./HfDocBuilderView";
import type { UxToastItem } from "./UxToastRack";

const NODE_OVERRIDES_STORAGE_KEY = "hf-land-blueprint-node-overrides-v1";
const GENERATED_TESTS_STORAGE_KEY = "hf-land-blueprint-generated-tests-v1";
const PENDING_SCENARIOS_STORAGE_KEY = "hf-land-blueprint-pending-scenarios-v1";

interface BlueprintDisplayFile extends GeneratedCodeFile {
	isGeneratedTest?: boolean;
	framework?: "pytest" | "node:test";
	sourcePath?: string;
}

interface HfBlueprintViewProps {
	activeTaskId: string;
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	servingMode: HfServingMode;
	checklistState: Record<string, boolean>;
	onSelectTask: (taskId: string) => void;
	onToggleChecklist: (itemId: string, done: boolean) => Promise<void>;
	onToast?: (toast: Omit<UxToastItem, "id">) => void;
}

function readStoredRecord<T>(storageKey: string): Record<string, T> {
	try {
		const raw = window.localStorage.getItem(storageKey);
		if (!raw) return {};
		const parsed = JSON.parse(raw) as unknown;
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			return parsed as Record<string, T>;
		}
	} catch {
		// Ignore malformed or unavailable localStorage
	}
	return {};
}

function writeStoredRecord<T>(storageKey: string, value: Record<string, T>) {
	try {
		if (Object.keys(value).length === 0) {
			window.localStorage.removeItem(storageKey);
		} else {
			window.localStorage.setItem(storageKey, JSON.stringify(value));
		}
	} catch {
		// Ignore quota or private-mode restrictions
	}
}

function makeNodeFileKey(taskId: string, path: string): string {
	return `${taskId}::${path}`;
}

function getCoverageBadgeStyles(tier: BlueprintCoverageTier): {
	badgeClass: string;
	dotClass: string;
	tierLabel: string;
} {
	if (tier === "green") {
		return {
			badgeClass:
				"border-emerald-600/35 bg-emerald-600/10 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-500/12 dark:text-emerald-400",
			dotClass: "bg-emerald-600 dark:bg-emerald-400",
			tierLabel: "Healthy (>85%)",
		};
	}
	if (tier === "yellow") {
		return {
			badgeClass:
				"border-amber-600/40 bg-amber-500/12 text-amber-800 dark:border-amber-400/40 dark:bg-amber-400/12 dark:text-amber-300",
			dotClass: "bg-amber-600 dark:bg-amber-300",
			tierLabel: "Moderate (50–85%)",
		};
	}
	return {
		badgeClass:
			"border-red-600/35 bg-red-600/10 text-red-700 dark:border-red-500/40 dark:bg-red-500/12 dark:text-red-400",
		dotClass: "bg-red-600 dark:bg-red-400",
		tierLabel: "Low (<50%)",
	};
}

export function HfBlueprintView({
	activeTaskId,
	identity,
	trainingConfig,
	servingMode,
	checklistState,
	onSelectTask,
	onToggleChecklist,
	onToast,
}: HfBlueprintViewProps) {
	const [activeViewTab, setActiveViewTab] = useState<
		"editor" | "report" | "doc-builder"
	>("editor");
	const [activeFilePath, setActiveFilePath] = useState<string | null>(null);
	const [copiedPath, setCopiedPath] = useState<string | null>(null);
	const [isEditing, setIsEditing] = useState(false);

	const [savedOverrides, setSavedOverrides] = useState<Record<string, string>>(
		() => readStoredRecord<string>(NODE_OVERRIDES_STORAGE_KEY),
	);
	const [drafts, setDrafts] = useState<Record<string, string>>({});
	const [generatedTestsByTask, setGeneratedTestsByTask] = useState<
		Record<string, GeneratedUnitTestArtifact[]>
	>(() => readStoredRecord<GeneratedUnitTestArtifact[]>(GENERATED_TESTS_STORAGE_KEY));
	const [analyzingFileKey, setAnalyzingFileKey] = useState<string | null>(null);
	const [autoFixingFileKey, setAutoFixingFileKey] = useState<string | null>(
		null,
	);
	const [suggestingFileKey, setSuggestingFileKey] = useState<string | null>(
		null,
	);
	const [pendingScenariosByTask, setPendingScenariosByTask] = useState<
		Record<string, PendingTestScenario[]>
	>(() => readStoredRecord<PendingTestScenario[]>(PENDING_SCENARIOS_STORAGE_KEY));
	const [analysisByKey, setAnalysisByKey] = useState<
		Record<string, BlueprintAiAnalysisResult>
	>({});
	const [isRunningAllTests, setIsRunningAllTests] = useState(false);
	const [lastTestRun, setLastTestRun] =
		useState<BlueprintTestRunSummary | null>(null);

	const activeTask =
		HF_TASKS.find((t) => t.id === activeTaskId) ?? HF_TASKS[0];

	const progress = useMemo(
		() => computeBlueprintProgress(checklistState),
		[checklistState],
	);

	const baseArtifacts = useMemo(
		() =>
			generateTaskArtifacts(
				activeTask.id,
				identity,
				trainingConfig,
				servingMode,
			),
		[activeTask.id, identity, trainingConfig, servingMode],
	);

	const taskGeneratedTests = useMemo(
		() => generatedTestsByTask[activeTask.id] ?? [],
		[generatedTestsByTask, activeTask.id],
	);

	const coverageByTask = useMemo(() => {
		const map: Record<string, TaskNodeCoverageSummary> = {};
		for (const task of HF_TASKS) {
			const artifacts = generateTaskArtifacts(
				task.id,
				identity,
				trainingConfig,
				servingMode,
			).map((file) => {
				const key = makeNodeFileKey(task.id, file.path);
				return {
					path: file.path,
					content: savedOverrides[key] ?? file.content,
				};
			});

			const aiAnalysisByPath: Record<string, BlueprintAiAnalysisResult> = {};
			for (const file of artifacts) {
				const key = makeNodeFileKey(task.id, file.path);
				const found = analysisByKey[key];
				if (found) {
					aiAnalysisByPath[file.path] = found;
				}
			}

			map[task.id] = computeTaskNodeCoverageSummary({
				sourceFiles: artifacts,
				generatedTests: generatedTestsByTask[task.id] ?? [],
				aiAnalysisByPath,
			});
		}
		return map;
	}, [
		identity,
		trainingConfig,
		servingMode,
		savedOverrides,
		generatedTestsByTask,
		analysisByKey,
	]);

	const allFiles: BlueprintDisplayFile[] = useMemo(() => {
		const sourceFiles: BlueprintDisplayFile[] = baseArtifacts.map((file) => {
			const key = makeNodeFileKey(activeTask.id, file.path);
			const overridden = savedOverrides[key];
			return {
				...file,
				content: overridden ?? file.content,
			};
		});

		const testFiles: BlueprintDisplayFile[] = taskGeneratedTests.map((suite) => ({
			path: suite.testPath,
			language: suite.language,
			content: suite.content,
			isGeneratedTest: true,
			framework: suite.framework,
			sourcePath: suite.sourcePath,
		}));

		return [...sourceFiles, ...testFiles];
	}, [baseArtifacts, savedOverrides, activeTask.id, taskGeneratedTests]);

	const selectedFile =
		allFiles.find((file) => file.path === activeFilePath) ?? allFiles[0];

	const activeKey = selectedFile
		? makeNodeFileKey(activeTask.id, selectedFile.path)
		: "";
	const savedContent = selectedFile?.content ?? "";
	const currentContent =
		selectedFile && activeKey in drafts ? drafts[activeKey] : savedContent;
	const isDirty = Boolean(
		selectedFile && !selectedFile.isGeneratedTest && currentContent !== savedContent,
	);
	const hasCustomOverride = Boolean(
		selectedFile && !selectedFile.isGeneratedTest && activeKey in savedOverrides,
	);

	const selectedLanguage = selectedFile
		? inferLanguageFromPath(selectedFile.path)
		: "text";
	const isAnalyzingActiveFile = Boolean(
		selectedFile && analyzingFileKey === activeKey,
	);
	const isAutoFixingActiveFile = Boolean(
		selectedFile && autoFixingFileKey === activeKey,
	);
	const isSuggestingActiveFile = Boolean(
		selectedFile && suggestingFileKey === activeKey,
	);
	const activeAnalysis =
		selectedFile && !selectedFile.isGeneratedTest
			? analysisByKey[activeKey]
			: undefined;

	const activeTaskScenarios = useMemo(
		() => pendingScenariosByTask[activeTask.id] ?? [],
		[pendingScenariosByTask, activeTask.id],
	);
	const pendingActiveTaskScenarios = useMemo(
		() => activeTaskScenarios.filter((item) => item.status === "pending"),
		[activeTaskScenarios],
	);

	const totalBlueprintTestSuites = useMemo(
		() =>
			HF_TASKS.reduce(
				(sum, task) => sum + (generatedTestsByTask[task.id]?.length ?? 0),
				0,
			),
		[generatedTestsByTask],
	);

	const coverageReport = useMemo(
		() =>
			buildBlueprintCoverageReport({
				identity,
				trainingConfig,
				servingMode,
				checklistState,
				savedOverrides,
				generatedTestsByTask,
				pendingScenariosByTask,
				analysisByKey,
				lastTestRun,
			}),
		[
			identity,
			trainingConfig,
			servingMode,
			checklistState,
			savedOverrides,
			generatedTestsByTask,
			pendingScenariosByTask,
			analysisByKey,
			lastTestRun,
		],
	);

	const docBuilderPackage = useMemo(() => {
		const taskSourcesByTask: Record<
			string,
			Array<{ path: string; content: string }>
		> = {};
		for (const task of HF_TASKS) {
			taskSourcesByTask[task.id] = generateTaskArtifacts(
				task.id,
				identity,
				trainingConfig,
				servingMode,
			).map((file) => {
				const key = makeNodeFileKey(task.id, file.path);
				return {
					path: file.path,
					content: savedOverrides[key] ?? file.content,
				};
			});
		}
		return buildDocBuilderPackage({
			report: coverageReport,
			taskSourcesByTask,
		});
	}, [coverageReport, identity, trainingConfig, servingMode, savedOverrides]);

	const handleSelectTask = (taskId: string) => {
		setActiveFilePath(null);
		setIsEditing(false);
		onSelectTask(taskId);
	};

	const handleInspectNodeFromReport = (taskId: string) => {
		handleSelectTask(taskId);
		setActiveViewTab("editor");
	};

	const handleSelectFile = (file: BlueprintDisplayFile) => {
		setActiveFilePath(file.path);
		if (file.isGeneratedTest) {
			setIsEditing(false);
		}
	};

	const handleCopy = async (path: string, content: string) => {
		const ok = await copyTextToClipboard(content);
		if (ok) {
			setCopiedPath(path);
			window.setTimeout(() => setCopiedPath(null), 1800);
		}
	};

	const persistGeneratedSuite = (
		taskId: string,
		suite: GeneratedUnitTestArtifact,
		options?: { silentToast?: boolean },
	) => {
		setGeneratedTestsByTask((prev) => {
			const existing = prev[taskId] ?? [];
			const filtered = existing.filter(
				(item) => item.testPath !== suite.testPath,
			);
			const next = {
				...prev,
				[taskId]: [...filtered, suite],
			};
			writeStoredRecord(GENERATED_TESTS_STORAGE_KEY, next);
			return next;
		});
		const sourceKey = makeNodeFileKey(taskId, suite.sourcePath);
		setAnalysisByKey((prev) => {
			if (!(sourceKey in prev)) return prev;
			const next = { ...prev };
			delete next[sourceKey];
			return next;
		});
		onSelectTask(taskId);
		setActiveFilePath(suite.testPath);
		setIsEditing(false);
		if (!options?.silentToast) {
			onToast?.({
				message: `Generated ${suite.framework} suite: ${suite.testPath}`,
				tone: "gold",
				durationMs: 4200,
			});
		}
	};

	const handleAutoFixCoverage = async (params: {
		taskId: string;
		taskTitle: string;
		filePath: string;
		currentCode: string;
		uncoveredSymbols: string[];
		suggestedTestCases?: string[];
		existingTestPath?: string | null;
		existingTestCode?: string | null;
	}) => {
		const targetKey = makeNodeFileKey(params.taskId, params.filePath);
		setAutoFixingFileKey(targetKey);
		try {
			const response = await fetch("/api/blueprint/auto-fix-coverage", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(params),
			});

			const payload = (await response.json().catch(() => null)) as
				| BlueprintAutoFixResponse
				| { error?: string; code?: string }
				| null;

			if (!response.ok || !payload || !("suite" in payload)) {
				const errMsg =
					payload && "error" in payload && typeof payload.error === "string"
						? payload.error
						: `HTTP ${response.status} from Auto-Fix Coverage endpoint.`;
				onToast?.({
					title: "Auto-Fix Coverage Failed",
					message: errMsg,
					tone: "copper",
					durationMs: 9000,
				});
				return;
			}

			persistGeneratedSuite(params.taskId, payload.suite, { silentToast: true });
			onToast?.({
				title: payload.appended
					? "Auto-Fix Coverage · Tests Appended"
					: "Auto-Fix Coverage · Suite Generated",
				message: `${payload.summary} (${payload.addedTestCount} ${payload.addedTestCount === 1 ? "test" : "tests"} in ${payload.suite.testPath})`,
				tone: "gold",
				durationMs: 6500,
			});
		} catch (err) {
			const msg =
				err instanceof Error
					? err.message
					: "Network error while requesting Auto-Fix Coverage.";
			onToast?.({
				title: "Auto-Fix Coverage Failed",
				message: msg,
				tone: "copper",
				durationMs: 9000,
			});
		} finally {
			setAutoFixingFileKey((prev) => (prev === targetKey ? null : prev));
		}
	};

	const handleRunAllTests = async () => {
		if (isRunningAllTests) return;

		const suitesPayload: Array<{
			taskId: string;
			taskTitle: string;
			sourcePath: string;
			testPath: string;
			language: GeneratedUnitTestArtifact["language"];
			framework: GeneratedUnitTestArtifact["framework"];
			content: string;
			sourceCode: string;
		}> = [];

		for (const task of HF_TASKS) {
			const taskTests = generatedTestsByTask[task.id] ?? [];
			if (taskTests.length === 0) continue;

			const taskArtifacts = generateTaskArtifacts(
				task.id,
				identity,
				trainingConfig,
				servingMode,
			);
			const sourceMap = new Map<string, string>();
			for (const artifact of taskArtifacts) {
				const key = makeNodeFileKey(task.id, artifact.path);
				sourceMap.set(artifact.path, savedOverrides[key] ?? artifact.content);
			}

			for (const suite of taskTests) {
				suitesPayload.push({
					taskId: task.id,
					taskTitle: task.title,
					sourcePath: suite.sourcePath,
					testPath: suite.testPath,
					language: suite.language,
					framework: suite.framework,
					content: suite.content,
					sourceCode: sourceMap.get(suite.sourcePath) ?? "",
				});
			}
		}

		setIsRunningAllTests(true);
		try {
			const response = await fetch("/api/blueprint/run-tests", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ suites: suitesPayload }),
			});

			const payload = (await response.json().catch(() => null)) as
				| BlueprintTestRunSummary
				| { error?: string }
				| null;

			if (!response.ok || !payload || !("status" in payload)) {
				const errMsg =
					payload && "error" in payload && typeof payload.error === "string"
						? payload.error
						: `HTTP ${response.status} while executing blueprint tests.`;
				onToast?.({
					title: "Blueprint Test Run Failed",
					message: errMsg,
					tone: "copper",
					durationMs: 7000,
				});
				return;
			}

			setLastTestRun(payload);
			const toastSummary = formatBlueprintTestRunToastSummary(payload);
			onToast?.({
				title: toastSummary.title,
				message: toastSummary.message,
				tone: toastSummary.tone,
				durationMs: 7000,
			});
		} catch (err) {
			const msg =
				err instanceof Error
					? err.message
					: "Network error while executing blueprint tests.";
			onToast?.({
				title: "Blueprint Test Run Failed",
				message: msg,
				tone: "copper",
				durationMs: 7000,
			});
		} finally {
			setIsRunningAllTests(false);
		}
	};

	const handleGenerateTestsForFile = (
		taskId: string,
		taskTitle: string,
		filePath: string,
		code: string,
		detectedSymbols: string[],
		suggestedTestCases?: string[],
	) => {
		const suite = generateUnitTestSuiteForTaskNode({
			taskId,
			taskTitle,
			sourcePath: filePath,
			code,
			detectedSymbols,
			suggestedTestCases,
		});
		persistGeneratedSuite(taskId, suite);
	};

	const handleSuggestScenarios = async () => {
		if (!selectedFile || selectedFile.isGeneratedTest) return;
		const capturedTaskId = activeTask.id;
		const capturedTaskTitle = activeTask.title;
		const capturedFilePath = selectedFile.path;
		const capturedCode = currentContent;
		const capturedKey = activeKey;

		if (suggestingFileKey === capturedKey) return;

		const expectedTestPath = deriveSuggestedTestPath(
			capturedFilePath,
			inferLanguageFromPath(capturedFilePath),
		);
		const existingSuites = generatedTestsByTask[capturedTaskId] ?? [];
		const matchingTestSuite = existingSuites.find(
			(suite) =>
				suite.sourcePath === capturedFilePath ||
				suite.testPath === expectedTestPath,
		);
		const existingTaskQueue = pendingScenariosByTask[capturedTaskId] ?? [];
		const existingScenarioTitles = existingTaskQueue
			.filter((item) => item.filePath === capturedFilePath)
			.map((item) => item.title);

		setSuggestingFileKey(capturedKey);
		try {
			const response = await fetch("/api/blueprint/suggest-scenarios", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					taskId: capturedTaskId,
					taskTitle: capturedTaskTitle,
					filePath: capturedFilePath,
					currentCode: capturedCode,
					existingTestCode: matchingTestSuite?.content ?? null,
					existingScenarioTitles,
				}),
			});

			const payload = (await response.json().catch(() => null)) as
				| SuggestScenariosResponse
				| { error?: string; code?: string }
				| null;

			if (!response.ok || !payload || !("scenarios" in payload)) {
				const errMsg =
					payload && "error" in payload && typeof payload.error === "string"
						? payload.error
						: `HTTP ${response.status} from Suggest Scenarios endpoint.`;
				onToast?.({
					title: "Suggest Scenarios Failed",
					message: errMsg,
					tone: "copper",
					durationMs: 9000,
				});
				return;
			}

			const previewMerge = enqueuePendingScenarios(
				existingTaskQueue,
				payload.scenarios,
			);
			const addedCount = previewMerge.addedCount;

			setPendingScenariosByTask((prev) => {
				const currentQueue = prev[capturedTaskId] ?? [];
				const merged = enqueuePendingScenarios(currentQueue, payload.scenarios);
				const next = {
					...prev,
					[capturedTaskId]: merged.queue,
				};
				writeStoredRecord(PENDING_SCENARIOS_STORAGE_KEY, next);
				return next;
			});

			if (addedCount > 0) {
				onToast?.({
					title: "Edge-Case Scenarios Queued",
					message: `Added ${addedCount} edge-case ${addedCount === 1 ? "scenario" : "scenarios"} for ${capturedFilePath} to the pending unit test queue.`,
					tone: "gold",
					durationMs: 6500,
				});
			} else {
				onToast?.({
					message: `No new edge-case scenarios to queue for ${capturedFilePath}.`,
					tone: "silver",
				});
			}
		} catch (err) {
			const msg =
				err instanceof Error
					? err.message
					: "Network error while requesting scenario suggestions.";
			onToast?.({
				title: "Suggest Scenarios Failed",
				message: msg,
				tone: "copper",
				durationMs: 9000,
			});
		} finally {
			setSuggestingFileKey((prev) => (prev === capturedKey ? null : prev));
		}
	};

	const handleGenerateQueuedTests = () => {
		const taskId = activeTask.id;
		const taskTitle = activeTask.title;
		const pending = (pendingScenariosByTask[taskId] ?? []).filter(
			(item) => item.status === "pending",
		);
		if (pending.length === 0) return;

		const groupedByFile = new Map<string, PendingTestScenario[]>();
		for (const item of pending) {
			const list = groupedByFile.get(item.filePath) ?? [];
			list.push(item);
			groupedByFile.set(item.filePath, list);
		}

		const sourceLookup = new Map<string, string>();
		for (const artifact of baseArtifacts) {
			const key = makeNodeFileKey(taskId, artifact.path);
			sourceLookup.set(
				artifact.path,
				drafts[key] ?? savedOverrides[key] ?? artifact.content,
			);
		}

		const existingSuites = [...(generatedTestsByTask[taskId] ?? [])];
		let totalAddedTests = 0;
		let lastGeneratedSuite: GeneratedUnitTestArtifact | null = null;
		const clearedSourceKeys: string[] = [];

		for (const [filePath, scenarios] of groupedByFile.entries()) {
			const expectedTestPath = deriveSuggestedTestPath(
				filePath,
				inferLanguageFromPath(filePath),
			);
			const existingIndex = existingSuites.findIndex(
				(suite) =>
					suite.sourcePath === filePath || suite.testPath === expectedTestPath,
			);
			const existingSuite =
				existingIndex >= 0 ? existingSuites[existingIndex] : undefined;

			const merged = buildUnitTestsFromPendingScenarios({
				taskId,
				taskTitle,
				sourcePath: filePath,
				sourceCode: sourceLookup.get(filePath) ?? "",
				scenarios,
				existingTestCode: existingSuite?.content ?? null,
			});

			if (existingIndex >= 0) {
				existingSuites[existingIndex] = merged.suite;
			} else {
				existingSuites.push(merged.suite);
			}
			totalAddedTests += merged.addedTestCount;
			lastGeneratedSuite = merged.suite;
			clearedSourceKeys.push(makeNodeFileKey(taskId, filePath));
		}

		setGeneratedTestsByTask((prev) => {
			const next = {
				...prev,
				[taskId]: existingSuites,
			};
			writeStoredRecord(GENERATED_TESTS_STORAGE_KEY, next);
			return next;
		});

		setAnalysisByKey((prev) => {
			let changed = false;
			const next = { ...prev };
			for (const key of clearedSourceKeys) {
				if (key in next) {
					delete next[key];
					changed = true;
				}
			}
			return changed ? next : prev;
		});

		const processedIds = pending.map((item) => item.id);
		setPendingScenariosByTask((prev) => {
			const updated = markScenariosGenerated(prev[taskId] ?? [], processedIds);
			const next = {
				...prev,
				[taskId]: updated,
			};
			writeStoredRecord(PENDING_SCENARIOS_STORAGE_KEY, next);
			return next;
		});

		if (lastGeneratedSuite) {
			setActiveFilePath(lastGeneratedSuite.testPath);
			setIsEditing(false);
		}

		onToast?.({
			title: "Queued Scenario Tests Generated",
			message: `Generated ${totalAddedTests} edge-case ${totalAddedTests === 1 ? "test" : "tests"} from ${pending.length} queued ${pending.length === 1 ? "scenario" : "scenarios"}${lastGeneratedSuite ? ` in ${lastGeneratedSuite.testPath}` : ""}.`,
			tone: "gold",
			durationMs: 6500,
		});
	};

	const handleRemovePendingScenario = (taskId: string, scenarioId: string) => {
		setPendingScenariosByTask((prev) => {
			const filtered = (prev[taskId] ?? []).filter(
				(item) => item.id !== scenarioId,
			);
			const next = { ...prev };
			if (filtered.length === 0) {
				delete next[taskId];
			} else {
				next[taskId] = filtered;
			}
			writeStoredRecord(PENDING_SCENARIOS_STORAGE_KEY, next);
			return next;
		});
	};

	const handleClearTaskScenarios = (taskId: string) => {
		setPendingScenariosByTask((prev) => {
			if (!(taskId in prev)) return prev;
			const next = { ...prev };
			delete next[taskId];
			writeStoredRecord(PENDING_SCENARIOS_STORAGE_KEY, next);
			return next;
		});
	};

	const handleDraftChange = (nextValue: string) => {
		if (!selectedFile || selectedFile.isGeneratedTest) return;
		setDrafts((prev) => ({
			...prev,
			[activeKey]: nextValue,
		}));
	};

	const handleInsertHelperSnippet = () => {
		if (!selectedFile || selectedFile.isGeneratedTest) return;
		const snippet = buildSampleHelperSnippet(selectedLanguage);
		const nextValue = `${currentContent.trimEnd()}${snippet}`;
		setIsEditing(true);
		setDrafts((prev) => ({
			...prev,
			[activeKey]: nextValue,
		}));
	};

	const handleDiscardDraft = () => {
		if (!selectedFile) return;
		setDrafts((prev) => {
			const next = { ...prev };
			delete next[activeKey];
			return next;
		});
	};

	const handleResetDefault = () => {
		if (!selectedFile || selectedFile.isGeneratedTest) return;
		setSavedOverrides((prev) => {
			const next = { ...prev };
			delete next[activeKey];
			writeStoredRecord(NODE_OVERRIDES_STORAGE_KEY, next);
			return next;
		});
		setDrafts((prev) => {
			const next = { ...prev };
			delete next[activeKey];
			return next;
		});
		setAnalysisByKey((prev) => {
			if (!(activeKey in prev)) return prev;
			const next = { ...prev };
			delete next[activeKey];
			return next;
		});
		onToast?.({
			message: `Restored default logic for ${selectedFile.path}`,
			tone: "silver",
		});
	};

	const handleSaveTaskNode = async () => {
		if (!selectedFile || selectedFile.isGeneratedTest) return;

		const previousSaved = savedContent;
		const nextSaved = currentContent;
		const capturedTaskId = activeTask.id;
		const capturedTaskTitle = activeTask.title;
		const capturedFilePath = selectedFile.path;
		const capturedKey = activeKey;

		if (previousSaved === nextSaved) {
			onToast?.({
				message: `No unsaved changes in ${capturedFilePath}`,
				tone: "silver",
			});
			return;
		}

		setSavedOverrides((prev) => {
			const next = {
				...prev,
				[capturedKey]: nextSaved,
			};
			writeStoredRecord(NODE_OVERRIDES_STORAGE_KEY, next);
			return next;
		});

		setDrafts((prev) => {
			const next = { ...prev };
			delete next[capturedKey];
			return next;
		});

		const localDiff = detectAddedTaskNodeLogic(
			previousSaved,
			nextSaved,
			capturedFilePath,
		);
		const expectedTestPath = deriveSuggestedTestPath(
			capturedFilePath,
			inferLanguageFromPath(capturedFilePath),
		);
		const existingSuites = generatedTestsByTask[capturedTaskId] ?? [];
		const matchingTestSuite = existingSuites.find(
			(suite) =>
				suite.sourcePath === capturedFilePath ||
				suite.testPath === expectedTestPath,
		);

		setAnalyzingFileKey(capturedKey);
		try {
			const response = await fetch("/api/blueprint/analyze-node", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					taskId: capturedTaskId,
					taskTitle: capturedTaskTitle,
					filePath: capturedFilePath,
					previousCode: previousSaved,
					currentCode: nextSaved,
					existingTestPath: matchingTestSuite?.testPath ?? null,
					existingTestCode: matchingTestSuite?.content ?? null,
				}),
			});

			const payload = (await response.json().catch(() => null)) as
				| BlueprintAiAnalysisResult
				| { error?: string; code?: string }
				| null;

			if (!response.ok || !payload || !("coverageLevel" in payload)) {
				const errMsg =
					payload && "error" in payload && typeof payload.error === "string"
						? payload.error
						: `HTTP ${response.status} from AI analysis endpoint.`;
				onToast?.({
					title: "Saved · AI Coverage Analysis Unavailable",
					message: `Saved ${capturedFilePath}, but AI analysis returned an error: ${errMsg}`,
					tone: "copper",
					durationMs: 9000,
				});
				return;
			}

			setAnalysisByKey((prev) => ({
				...prev,
				[capturedKey]: payload,
			}));

			if (shouldTriggerProactiveTestToast(payload)) {
				const targetSymbols =
					payload.uncoveredSymbols.length > 0
						? payload.uncoveredSymbols
						: localDiff.detectedSymbols;
				const toastTitle = !payload.hasTestFile
					? "No Test File Found"
					: `Low Test Coverage (${payload.estimatedCoveragePct}%)`;

				onToast?.({
					kind: "test-suggestion",
					tone: "gold",
					title: toastTitle,
					message: `${payload.summary} Target suite: ${payload.recommendedTestPath}.`,
					actionLabel: "Generate Tests",
					secondaryActionLabel: "Auto-Fix Coverage",
					durationMs: 16000,
					onAction: () => {
						handleGenerateTestsForFile(
							capturedTaskId,
							capturedTaskTitle,
							capturedFilePath,
							nextSaved,
							targetSymbols,
							payload.suggestedTestCases,
						);
					},
					onSecondaryAction: () => {
						void handleAutoFixCoverage({
							taskId: capturedTaskId,
							taskTitle: capturedTaskTitle,
							filePath: capturedFilePath,
							currentCode: nextSaved,
							uncoveredSymbols: targetSymbols,
							suggestedTestCases: payload.suggestedTestCases,
							existingTestPath: matchingTestSuite?.testPath ?? payload.recommendedTestPath,
							existingTestCode: matchingTestSuite?.content ?? null,
						});
					},
				});
			} else {
				onToast?.({
					message: payload.hasTestFile
						? `Saved ${capturedFilePath} · AI coverage ${payload.estimatedCoveragePct}% (adequate)`
						: `Saved task node ${capturedFilePath}`,
					tone: "silver",
				});
			}
		} catch (err) {
			const msg =
				err instanceof Error
					? err.message
					: "Network error while requesting AI coverage analysis.";
			onToast?.({
				title: "Saved · AI Analysis Failed",
				message: `Saved ${capturedFilePath}, but could not reach AI analysis: ${msg}`,
				tone: "copper",
				durationMs: 9000,
			});
		} finally {
			setAnalyzingFileKey((prev) => (prev === capturedKey ? null : prev));
		}
	};

	const lineCount = useMemo(
		() => currentContent.split("\n").length,
		[currentContent],
	);

	return (
		<div className="space-y-6">
			{/* Page Header */}
			<div className="print:hidden flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--border-clover)]">
				<div>
					<h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[var(--accent-silver-brighter)]">
						Six-Task Execution Blueprint
					</h1>
					<p className="mt-1.5 text-sm text-[var(--accent-silver)] max-w-3xl">
						Edit and save task node logic for{" "}
						<span className="font-mono text-[var(--accent-gold)]">
							{identity.baseModelId}
						</span>
						. Saving modified logic runs AI coverage analysis and suggests unit
						tests when coverage is missing or low.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 shrink-0">
					<div className="text-xs text-[var(--accent-silver-muted)] flex items-center gap-2">
						<span>Overall Progress</span>
						<span aria-hidden="true">·</span>
						<span className="font-mono font-semibold tabular-nums text-[var(--accent-gold)]">
							{progress.completed} / {progress.total} checks ({progress.percent}%)
						</span>
						{lastTestRun && lastTestRun.status !== "empty" && (
							<>
								<span aria-hidden="true">·</span>
								<span
									data-testid="blueprint-last-test-run"
									className={`font-mono font-semibold tabular-nums ${
										lastTestRun.status === "passed"
											? "text-emerald-700 dark:text-emerald-400"
											: "text-red-700 dark:text-red-400"
									}`}
								>
									Tests {lastTestRun.passed}/{lastTestRun.totalTests}
								</span>
							</>
						)}
					</div>

					<button
						type="button"
						data-testid="blueprint-run-all-tests-btn"
						disabled={isRunningAllTests}
						onClick={() => void handleRunAllTests()}
						className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] disabled:opacity-55 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
					>
						{isRunningAllTests ? (
							<>
								<Loader2
									className="w-3.5 h-3.5 animate-spin"
									aria-hidden="true"
								/>
								<span>Running Tests…</span>
							</>
						) : (
							<>
								<Play className="w-3.5 h-3.5" aria-hidden="true" />
								<span>
									Run All Tests
									{totalBlueprintTestSuites > 0
										? ` (${totalBlueprintTestSuites})`
										: ""}
								</span>
							</>
						)}
					</button>
				</div>
			</div>

			{/* Blueprint Mode Tabs: Task Node Editor vs PDF Coverage Summary Report */}
			<div className="print:hidden flex flex-wrap items-center justify-between gap-3">
				<div
					role="tablist"
					aria-label="Blueprint workspace views"
					className="flex flex-wrap sm:inline-flex max-w-full items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-silver)]"
				>
					<button
						type="button"
						role="tab"
						aria-selected={activeViewTab === "editor"}
						data-testid="blueprint-tab-editor"
						onClick={() => setActiveViewTab("editor")}
						className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
							activeViewTab === "editor"
								? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
								: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
						}`}
					>
						<Code2 className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Task Node Editor</span>
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={activeViewTab === "report"}
						data-testid="blueprint-tab-report"
						onClick={() => setActiveViewTab("report")}
						className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
							activeViewTab === "report"
								? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
								: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
						}`}
					>
						<FileText className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Summary Report</span>
						{coverageReport.immediateCount > 0 && (
							<>
								<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
									·
								</span>
								<span
									data-testid="blueprint-report-urgent-count"
									className="font-mono tabular-nums font-semibold text-red-700 dark:text-red-400"
								>
									{coverageReport.immediateCount} urgent
								</span>
							</>
						)}
					</button>
					<button
						type="button"
						role="tab"
						aria-selected={activeViewTab === "doc-builder"}
						data-testid="blueprint-tab-doc-builder"
						onClick={() => setActiveViewTab("doc-builder")}
						className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
							activeViewTab === "doc-builder"
								? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
								: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
						}`}
					>
						<BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Doc-Builder</span>
					</button>
				</div>

				<div className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)] flex flex-wrap items-center gap-x-2 gap-y-1">
					<span className="whitespace-nowrap">
						Aggregate Coverage: {coverageReport.overallCoveragePct}%
					</span>
					<span aria-hidden="true">·</span>
					<span className="whitespace-nowrap">
						{coverageReport.totalCoveredFiles}/{coverageReport.totalTestableFiles}{" "}
						testable files covered
					</span>
				</div>
			</div>

			{activeViewTab === "report" ? (
				<HfBlueprintSummaryReport
					report={coverageReport}
					onInspectTaskNode={handleInspectNodeFromReport}
					onExportSuccess={(fileName) => {
						onToast?.({
							message: `Downloaded blueprint report: ${fileName}`,
							tone: "gold",
							durationMs: 4200,
						});
					}}
				/>
			) : activeViewTab === "doc-builder" ? (
				<HfDocBuilderView
					docPackage={docBuilderPackage}
					onInspectTaskNode={handleInspectNodeFromReport}
					onToast={(message) => {
						onToast?.({
							message,
							tone: "gold",
							durationMs: 3800,
						});
					}}
				/>
			) : (
			/* Two-column Task Navigator + Active Phase Workspace */
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left rail: Task 1–6 selector */}
				<aside
					aria-label="Blueprint task list"
					className="xl:col-span-4 surface-clover-secondary border border-[var(--border-clover)] rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-[var(--border-clover)]">
						<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
							Task Nodes (01 – 06)
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Select a task node to inspect checklists or edit node logic
						</p>
					</div>

					<div className="divide-y divide-[var(--border-silver)]/60">
						{HF_TASKS.map((task) => {
							const active = task.id === activeTask.id;
							const counts = progress.perTask[task.id] ?? {
								completed: 0,
								total: task.checklist.length,
							};
							const allDone =
								counts.total > 0 && counts.completed === counts.total;
							const taskTestCount = (generatedTestsByTask[task.id] ?? []).length;
							const coverage = coverageByTask[task.id] ?? {
								coveragePct: 0,
								tier: "red" as BlueprintCoverageTier,
								testableFileCount: 0,
								coveredFileCount: 0,
								source: "static" as const,
							};
							const coverageStyle = getCoverageBadgeStyles(coverage.tier);

							return (
								<button
									key={task.id}
									type="button"
									aria-current={active ? "true" : undefined}
									onClick={() => handleSelectTask(task.id)}
									className={`w-full text-left px-5 py-4 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)]"
											: "hover:bg-[var(--surface-clover-hover)]"
									}`}
								>
									<div className="flex items-center justify-between gap-2 text-xs">
										<span
											className={`font-mono font-medium truncate ${
												active
													? "text-[var(--accent-gold)]"
													: "text-[var(--accent-silver-muted)]"
											}`}
										>
											Phase 0{task.phase} · {task.shortTitle}
										</span>
										<div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
											<span
												data-testid={`task-node-coverage-${task.id}`}
												data-coverage-tier={coverage.tier}
												data-coverage-pct={coverage.coveragePct}
												title={`Test coverage: ${coverage.coveragePct}% (${coverage.coveredFileCount}/${coverage.testableFileCount} testable files covered · ${coverageStyle.tierLabel})`}
												aria-label={`Test coverage ${coverage.coveragePct} percent (${coverageStyle.tierLabel})`}
												className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[11px] font-semibold leading-none ${coverageStyle.badgeClass}`}
											>
												<span
													aria-hidden="true"
													className={`w-1.5 h-1.5 rounded-full shrink-0 ${coverageStyle.dotClass}`}
												/>
												<span>{coverage.coveragePct}%</span>
											</span>
											{taskTestCount > 0 && (
												<span
													title={`${taskTestCount} generated test ${taskTestCount === 1 ? "suite" : "suites"}`}
													className="inline-flex items-center gap-1 text-[11px] text-[var(--accent-gold)]"
												>
													<FlaskConical
														className="w-3 h-3"
														aria-hidden="true"
													/>
													<span>{taskTestCount}</span>
												</span>
											)}
											<span
												className={`font-medium ${
													allDone
														? "text-[var(--accent-gold)]"
														: "text-[var(--accent-silver-muted)]"
												}`}
											>
												{counts.completed}/{counts.total}
											</span>
										</div>
									</div>
									<p className="mt-1 text-sm font-medium text-[var(--accent-silver-brighter)]">
										{task.title.replace(/^0\d\.\s*/, "")}
									</p>
									<p className="mt-1 text-xs font-mono text-[var(--accent-silver-muted)] truncate">
										{task.fileName}
									</p>
								</button>
							);
						})}
					</div>
				</aside>

				{/* Right panel: Task details, verification checklist, and interactive code artifact editor */}
				<div className="xl:col-span-8 space-y-6">
					<section className="surface-clover-secondary border border-[var(--border-clover)] rounded-xl p-6">
						<div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--accent-silver-muted)]">
							<span className="font-mono text-[var(--accent-gold)] font-medium">
								Phase {activeTask.phase} of 6 · {activeTask.fileName}
							</span>
							<span>{activeTask.hfTools.join(" · ")}</span>
						</div>

						<h2 className="mt-2 font-editorial text-xl font-bold tracking-tight text-[var(--accent-silver-brighter)]">
							{activeTask.title}
						</h2>
						<p className="mt-2 text-sm leading-6 text-[var(--accent-silver)]">
							{activeTask.summary}
						</p>

						<div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-[var(--border-silver)]/70">
							<div>
								<h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--accent-silver-muted)]">
									Step-by-Step Requirements
								</h3>
								<ol className="mt-3 space-y-2.5 text-sm text-[var(--accent-silver)] list-decimal list-inside">
									{activeTask.requirements.map((req) => (
										<li key={req} className="leading-6">
											{req}
										</li>
									))}
								</ol>
							</div>

							<div>
								<h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--accent-silver-muted)]">
									Verification Checklist
								</h3>
								<div className="mt-3 space-y-2">
									{activeTask.checklist.map((item) => {
										const checked = Boolean(checklistState[item.id]);
										return (
											<button
												key={item.id}
												type="button"
												onClick={() =>
													void onToggleChecklist(item.id, !checked)
												}
												className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
											>
												{checked ? (
													<CheckSquare
														className="w-4 h-4 text-[var(--accent-gold)] shrink-0 mt-0.5"
														aria-hidden="true"
													/>
												) : (
													<Square
														className="w-4 h-4 text-[var(--accent-silver-muted)] shrink-0 mt-0.5"
														aria-hidden="true"
													/>
												)}
												<span
													className={`text-xs leading-5 ${
														checked
															? "line-through text-[var(--accent-silver-muted)]"
															: "text-[var(--accent-silver-brighter)]"
													}`}
												>
													{item.label}
												</span>
											</button>
										);
									})}
								</div>
							</div>
						</div>
					</section>

					{/* Interactive Task Node Logic Editor & Generated Unit Tests */}
					<section
						aria-label="Task node logic editor"
						data-testid="blueprint-node-editor"
						className="surface-clover-secondary border border-[var(--border-clover)] rounded-xl overflow-hidden"
					>
						{/* Top File Tabs & Primary Actions */}
						<div className="px-5 py-3.5 border-b border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-3">
							<div
								role="tablist"
								aria-label="Task node artifacts"
								className="flex flex-wrap items-center gap-1 p-1 bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg"
							>
								{allFiles.map((file) => {
									const active = selectedFile?.path === file.path;
									const fileKey = makeNodeFileKey(activeTask.id, file.path);
									const fileDirty =
										!file.isGeneratedTest &&
										fileKey in drafts &&
										drafts[fileKey] !== file.content;

									return (
										<button
											key={file.path}
											type="button"
											role="tab"
											aria-selected={active}
											data-testid={
												file.isGeneratedTest
													? "blueprint-generated-test-tab"
													: "blueprint-artifact-tab"
											}
											onClick={() => handleSelectFile(file)}
											className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
												active
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] hover:bg-[var(--surface-clover-hover)] border border-transparent"
											}`}
										>
											{file.isGeneratedTest ? (
												<FlaskConical
													className="w-3.5 h-3.5 text-[var(--accent-gold)]"
													aria-hidden="true"
												/>
											) : (
												<FileCode2
													className="w-3.5 h-3.5 text-[var(--accent-silver-muted)]"
													aria-hidden="true"
												/>
											)}
											<span>{file.path}</span>
											{fileDirty && (
												<span
													className="text-[var(--accent-copper)] font-bold"
													aria-label="Unsaved edits"
												>
													*
												</span>
											)}
										</button>
									);
								})}
							</div>

							{selectedFile && (
								<div className="flex flex-wrap items-center gap-2">
									{!selectedFile.isGeneratedTest && (
										<>
											<button
												type="button"
												data-testid="blueprint-edit-toggle-btn"
												onClick={() => setIsEditing((prev) => !prev)}
												className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
													isEditing
														? "border-[var(--accent-gold)]/70 bg-[var(--surface-active)] text-[var(--accent-gold)]"
														: "border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--accent-gold)]/60"
												}`}
											>
												{isEditing ? (
													<>
														<Code2 className="w-3.5 h-3.5" aria-hidden="true" />
														<span>Preview</span>
													</>
												) : (
													<>
														<Pencil className="w-3.5 h-3.5" aria-hidden="true" />
														<span>Edit Logic</span>
													</>
												)}
											</button>

											{isEditing && (
												<button
													type="button"
													data-testid="blueprint-insert-helper-btn"
													onClick={handleInsertHelperSnippet}
													className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
												>
													<Plus className="w-3.5 h-3.5" aria-hidden="true" />
													<span>Add Helper Logic</span>
												</button>
											)}

											<button
												type="button"
												data-testid="blueprint-suggest-scenarios-btn"
												disabled={isSuggestingActiveFile}
												onClick={() => void handleSuggestScenarios()}
												className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/60 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
											>
												{isSuggestingActiveFile ? (
													<>
														<Loader2
															className="w-3.5 h-3.5 animate-spin text-[var(--accent-gold)]"
															aria-hidden="true"
														/>
														<span>Suggesting…</span>
													</>
												) : (
													<>
														<Sparkles
															className="w-3.5 h-3.5 text-[var(--accent-gold)]"
															aria-hidden="true"
														/>
														<span>Suggest Scenarios</span>
													</>
												)}
											</button>

											<button
												type="button"
												data-testid="blueprint-save-node-btn"
												disabled={!isDirty || isAnalyzingActiveFile}
												onClick={() => void handleSaveTaskNode()}
												className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg border border-[var(--accent-gold)]/80 bg-[var(--surface-active)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
											>
												{isAnalyzingActiveFile ? (
													<>
														<Loader2
															className="w-3.5 h-3.5 animate-spin"
															aria-hidden="true"
														/>
														<span>Analyzing…</span>
													</>
												) : (
													<>
														<Save className="w-3.5 h-3.5" aria-hidden="true" />
														<span>Save Task Node</span>
													</>
												)}
											</button>
										</>
									)}

									<button
										type="button"
										data-testid="blueprint-copy-file-btn"
										onClick={() =>
											void handleCopy(selectedFile.path, currentContent)
										}
										className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--accent-silver)] hover:text-[var(--accent-gold)] border border-[var(--border-silver)] bg-[var(--surface-control)] hover:border-[var(--accent-gold)]/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
									>
										{copiedPath === selectedFile.path ? (
											<>
												<Check
													className="w-3.5 h-3.5 text-[var(--accent-gold)]"
													aria-hidden="true"
												/>
												<span>Copied</span>
											</>
										) : (
											<>
												<Copy className="w-3.5 h-3.5" aria-hidden="true" />
												<span>Copy File</span>
											</>
										)}
									</button>
								</div>
							)}
						</div>

						{/* Secondary Context Bar */}
						{selectedFile && (
							<div className="px-5 py-2 border-b border-[var(--border-silver)]/70 bg-[var(--surface-clover-dark)]/40 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--accent-silver-muted)]">
								<div className="flex flex-wrap items-center gap-3">
									<span>{selectedFile.path}</span>
									<span aria-hidden="true">·</span>
									<span className="tabular-nums">{lineCount} lines</span>
									{selectedFile.isGeneratedTest && selectedFile.framework && (
										<>
											<span aria-hidden="true">·</span>
											<span className="text-[var(--accent-gold)]">
												Generated {selectedFile.framework} suite
											</span>
										</>
									)}
									{isDirty && (
										<>
											<span aria-hidden="true">·</span>
											<span className="text-[var(--accent-copper)] font-semibold">
												Unsaved changes
											</span>
										</>
									)}
									{!isDirty && hasCustomOverride && (
										<>
											<span aria-hidden="true">·</span>
											<span className="text-[var(--accent-gold)]">
												Custom node logic saved
											</span>
										</>
									)}
									{isAnalyzingActiveFile && (
										<>
											<span aria-hidden="true">·</span>
											<span
												data-testid="blueprint-ai-analyzing"
												className="inline-flex items-center gap-1.5 text-[var(--accent-gold)]"
											>
												<Loader2
													className="w-3 h-3 animate-spin"
													aria-hidden="true"
												/>
												<span>AI analyzing logic &amp; coverage…</span>
											</span>
										</>
									)}
									{isAutoFixingActiveFile && (
										<>
											<span aria-hidden="true">·</span>
											<span
												data-testid="blueprint-ai-autofixing"
												className="inline-flex items-center gap-1.5 text-[var(--accent-gold)]"
											>
												<Sparkles
													className="w-3 h-3 animate-pulse"
													aria-hidden="true"
												/>
												<span>Gemini auto-fixing coverage…</span>
											</span>
										</>
									)}
									{isSuggestingActiveFile && (
										<>
											<span aria-hidden="true">·</span>
											<span
												data-testid="blueprint-ai-suggesting"
												className="inline-flex items-center gap-1.5 text-[var(--accent-gold)]"
											>
												<Loader2
													className="w-3 h-3 animate-spin"
													aria-hidden="true"
												/>
												<span>AI suggesting edge-case scenarios…</span>
											</span>
										</>
									)}
									{!isAnalyzingActiveFile &&
										!isAutoFixingActiveFile &&
										!isSuggestingActiveFile &&
										activeAnalysis && (
										<>
											<span aria-hidden="true">·</span>
											<span
												data-testid="blueprint-ai-coverage-status"
												className={`tabular-nums ${
													activeAnalysis.coverageLevel === "adequate"
														? "text-[var(--accent-gold)]"
														: "text-[var(--accent-copper)] font-medium"
												}`}
											>
												AI Coverage: {activeAnalysis.estimatedCoveragePct}% (
												{activeAnalysis.coverageLevel === "none"
													? "No test file"
													: activeAnalysis.coverageLevel === "low"
														? "Low"
														: "Adequate"}
												)
											</span>
										</>
									)}
								</div>

								<div className="flex items-center gap-3">
									{isDirty && (
										<button
											type="button"
											onClick={handleDiscardDraft}
											className="text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] underline cursor-pointer"
										>
											Discard
										</button>
									)}
									{hasCustomOverride && (
										<button
											type="button"
											onClick={handleResetDefault}
											className="inline-flex items-center gap-1 text-[var(--accent-silver-muted)] hover:text-[var(--accent-copper)] cursor-pointer"
										>
											<RotateCcw className="w-3 h-3" aria-hidden="true" />
											<span>Reset Default</span>
										</button>
									)}
									{!selectedFile.isGeneratedTest && (
										<button
											type="button"
											data-testid="blueprint-manual-generate-tests-btn"
											onClick={() => {
												const contentToTest = currentContent;
												const detected = detectAddedTaskNodeLogic(
													"",
													contentToTest,
													selectedFile.path,
												);
												handleGenerateTestsForFile(
													activeTask.id,
													activeTask.title,
													selectedFile.path,
													contentToTest,
													detected.detectedSymbols,
												);
											}}
											className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:underline cursor-pointer"
										>
											<FlaskConical className="w-3 h-3" aria-hidden="true" />
											<span>Scaffold Tests</span>
										</button>
									)}
								</div>
							</div>
						)}

						{/* Code Surface: Editable Textarea vs Read-Only Preview */}
						{selectedFile &&
							(isEditing && !selectedFile.isGeneratedTest ? (
								<div className="bg-[var(--surface-clover-dark)] p-4">
									<label
										htmlFor="blueprint-code-editor"
										className="sr-only"
									>
										Edit task node logic for {selectedFile.path}
									</label>
									<textarea
										id="blueprint-code-editor"
										data-testid="blueprint-code-textarea"
										value={currentContent}
										onChange={(e) => handleDraftChange(e.target.value)}
										onKeyDown={(e) => {
											if (
												(e.metaKey || e.ctrlKey) &&
												e.key.toLowerCase() === "s"
											) {
												e.preventDefault();
												void handleSaveTaskNode();
											}
										}}
										spellCheck={false}
										rows={Math.min(28, Math.max(14, lineCount + 2))}
										className="w-full rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] p-4 text-[13px] font-mono leading-6 text-[var(--accent-silver-brighter)] focus:outline-none focus:border-[var(--accent-gold)] resize-y"
									/>
									<div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--accent-silver-muted)]">
										<span>
											Modify task node logic and click{" "}
											<strong className="text-[var(--accent-silver)]">
												Save Task Node
											</strong>{" "}
											to run AI coverage analysis and surface a Generate Tests
											suggestion when tests are missing or coverage is low.
										</span>
										<span className="font-mono">⌘S / Ctrl+S to save</span>
									</div>
								</div>
							) : (
								<div className="bg-[var(--surface-clover-dark)] overflow-x-auto">
									<pre
										data-testid="blueprint-code-preview"
										className="p-5 text-[13px] font-mono leading-6 text-[var(--accent-silver-brighter)]"
									>
										<code>{currentContent}</code>
									</pre>
								</div>
							))}
					</section>

					{/* Pending Edge-Case Test Scenarios Queue */}
					{activeTaskScenarios.length > 0 && (
						<section
							aria-label="Pending edge-case test scenarios queue"
							data-testid="blueprint-pending-scenarios-queue"
							className="surface-clover-secondary border border-[var(--border-clover)] rounded-xl overflow-hidden"
						>
							<div className="px-5 py-3.5 border-b border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-3">
								<div className="flex items-center gap-2.5 min-w-0">
									<ListChecks
										className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
										aria-hidden="true"
									/>
									<div>
										<h3 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
											Pending Test Scenarios Queue
										</h3>
										<p className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
											{pendingActiveTaskScenarios.length} pending ·{" "}
											{activeTaskScenarios.length} total for {activeTask.shortTitle}
										</p>
									</div>
								</div>

								<div className="flex items-center gap-2 shrink-0">
									<button
										type="button"
										data-testid="blueprint-generate-queued-tests-btn"
										disabled={pendingActiveTaskScenarios.length === 0}
										onClick={handleGenerateQueuedTests}
										className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
									>
										<FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
										<span>
											Generate Queued Tests
											{pendingActiveTaskScenarios.length > 0
												? ` (${pendingActiveTaskScenarios.length})`
												: ""}
										</span>
									</button>
									<button
										type="button"
										data-testid="blueprint-clear-scenarios-btn"
										onClick={() => handleClearTaskScenarios(activeTask.id)}
										className="px-2.5 py-1.5 text-xs font-medium text-[var(--accent-silver-muted)] hover:text-[var(--accent-copper)] transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
									>
										Clear Queue
									</button>
								</div>
							</div>

							<ul className="divide-y divide-[var(--border-silver)]/60">
								{activeTaskScenarios.map((scenario) => {
									const isGenerated = scenario.status === "generated";
									return (
										<li
											key={scenario.id}
											data-testid="blueprint-scenario-row"
											data-scenario-status={scenario.status}
											className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-[var(--surface-clover-hover)]/50 transition-colors"
										>
											<div className="min-w-0 flex-1 space-y-1">
												<div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
													<span className="px-1.5 py-0.5 rounded border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-gold)] uppercase tracking-wide">
														{scenario.category}
													</span>
													<span className="text-[var(--accent-silver-brighter)] font-medium">
														{scenario.targetSymbol}
													</span>
													<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
														·
													</span>
													<span className="text-[var(--accent-silver-muted)] truncate">
														{scenario.filePath}
													</span>
													<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
														·
													</span>
													<span
														className={
															isGenerated
																? "text-emerald-700 dark:text-emerald-400 font-semibold"
																: "text-[var(--accent-copper)] font-medium"
														}
													>
														{isGenerated ? "Generated" : "Pending"}
													</span>
												</div>
												<p className="text-sm font-medium text-[var(--accent-silver-brighter)]">
													{scenario.title}
												</p>
												<div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 pt-0.5 text-xs">
													<p className="text-[var(--accent-silver-muted)] font-mono break-all">
														<span className="text-[var(--accent-silver)] font-sans font-medium mr-1.5">
															Input:
														</span>
														{scenario.sampleInput}
													</p>
													<p className="text-[var(--accent-silver)]">
														<span className="text-[var(--accent-silver-muted)] font-medium mr-1.5">
															Expected:
														</span>
														{scenario.expectedBehavior}
													</p>
												</div>
											</div>
											<button
												type="button"
												aria-label={`Remove scenario ${scenario.title}`}
												onClick={() =>
													handleRemovePendingScenario(activeTask.id, scenario.id)
												}
												className="p-1.5 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-copper)] hover:bg-[var(--surface-control)] transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
											>
												<X className="w-3.5 h-3.5" aria-hidden="true" />
											</button>
										</li>
									);
								})}
							</ul>
						</section>
					)}
				</div>
			</div>
			)}
		</div>
	);
}
