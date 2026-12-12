import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUp, Command } from "lucide-react";
import { DashboardMigrationView } from "./components/hf/DashboardMigrationView";
import { PipelineStatusIndicator } from "./components/hf/PipelineStatusIndicator";
import { PipelineResyncProgress } from "./components/hf/PipelineResyncProgress";
import { FooterResyncSparkline } from "./components/hf/FooterResyncSparkline";
import { FooterQuickActionsMenu } from "./components/hf/FooterQuickActionsMenu";
import { UxToastRack, type UxToastItem } from "./components/hf/UxToastRack";
import { WorkspaceSubBar } from "./components/hf/WorkspaceSubBar";
import {
	WorkspaceErrorBoundary,
	WorkspaceLoadingFallback,
} from "./components/hf/WorkspaceErrorBoundary";
import { apiRequestJson } from "./lib/apiClient";

const HfOverviewView = lazy(() =>
	import("./components/hf/HfOverviewView").then((m) => ({
		default: m.HfOverviewView,
	})),
);
const HfBlueprintView = lazy(() =>
	import("./components/hf/HfBlueprintView").then((m) => ({
		default: m.HfBlueprintView,
	})),
);
const HfDataTrainView = lazy(() =>
	import("./components/hf/HfDataTrainView").then((m) => ({
		default: m.HfDataTrainView,
	})),
);
const HfInferenceLabView = lazy(() =>
	import("./components/hf/HfInferenceLabView").then((m) => ({
		default: m.HfInferenceLabView,
	})),
);
const FamilyLinkTreeView = lazy(() =>
	import("./components/hf/FamilyLinkTreeView").then((m) => ({
		default: m.FamilyLinkTreeView,
	})),
);
const SpatialBlenderStudioView = lazy(() =>
	import("./components/hf/SpatialBlenderStudioView").then((m) => ({
		default: m.SpatialBlenderStudioView,
	})),
);
const HfDesignStudioView = lazy(() =>
	import("./components/hf/HfDesignStudioView").then((m) => ({
		default: m.HfDesignStudioView,
	})),
);
const DesignDocsStudioView = lazy(() =>
	import("./components/hf/DesignDocsStudioView").then((m) => ({
		default: m.DesignDocsStudioView,
	})),
);
const HfEcosystemHubView = lazy(() =>
	import("./components/hf/HfEcosystemHubView").then((m) => ({
		default: m.HfEcosystemHubView,
	})),
);
const QaAndShipView = lazy(() =>
	import("./components/qa/QaAndShipView").then((m) => ({
		default: m.QaAndShipView,
	})),
);
const HfLearnAcademyView = lazy(() =>
	import("./components/course/HfLearnAcademyView").then((m) => ({
		default: m.HfLearnAcademyView,
	})),
);
const CommandPaletteModal = lazy(() =>
	import("./components/hf/CommandPaletteModal").then((m) => ({
		default: m.CommandPaletteModal,
	})),
);
import {
	DEFAULT_CHECKLIST_STATE,
	DEFAULT_HF_IDENTITY,
	DEFAULT_HF_TRAINING_CONFIG,
	type HfCloudTarget,
	type HfInferenceRun,
	type HfLandSection,
	type HfLandStatePayload,
	type HfProjectIdentity,
	type HfServingMode,
	type HfTrainingConfig,
} from "./lib/hfLandEngine";
import {
	INITIAL_COMBINATORIAL_REPORTS,
	INITIAL_FLAKE_TICKETS,
	INITIAL_MOBILE_RUNS,
	type CombinatorialReport,
	type FlakeRootCauseId,
	type FlakeTicket,
	type MobileRunRecord,
	type QaLabStatePayload,
} from "./lib/qaLabEngine";
import {
	INITIAL_BUG_AUDIT_TICKETS,
	INITIAL_FEATURE_REMOVAL_PRS,
	INITIAL_LEGACY_CALLER_REFS,
	INITIAL_LEGACY_DECOMMISSION_PRS,
	INITIAL_SCHEDULER_PRS,
	type BugAuditTicket,
	type CleanupPrStatus,
	type CodebaseAuditStatePayload,
	type FeatureRemovalPr,
	type LegacyCallerRef,
	type LegacyDecommissionPr,
	type SchedulerPr,
} from "./lib/codebaseAuditEngine";
import {
	INITIAL_DISCREPANCY_STATE,
	INITIAL_DOC_LINT_ERRORS,
	INITIAL_MCP_BRIEFS,
	INITIAL_TERRITORY_RUNS,
	type BizOpsStatePayload,
	type DiscrepancyFixState,
	type DocLintError,
	type DocsPrStatus,
	type McpAggregatedBrief,
	type McpConnector,
	type McpSkillTemplate,
	type PaginationSyncMode,
	type TerritorySyncRunRecord,
} from "./lib/bizOpsEngine";
import {
	INITIAL_COURSE_STATE,
	type CourseLessonId,
	type LlmCourseStatePayload,
	type PipelineTaskId,
} from "./lib/llmCourseEngine";
import {
	INITIAL_LEARN_CATALOG_STATE,
	type HfCourseId,
	type HfLearnCatalogState,
} from "./lib/hfLearnCatalog";
import {
	INITIAL_CONNECTIONS,
	INITIAL_PLAN_TASKS,
	SOURCE_CSV_PUBLIC_PATH,
	type FamilyTreeStatePayload,
	type LinkTreeConnection,
	type PlanTaskNode,
	type TaskStatus,
} from "./lib/familyTreeEngine";
import {
	DEFAULT_SPATIAL_SPEC,
	SPATIAL_PRESETS,
	type SpatialLayoutStatePayload,
	type SpatialPresetId,
	type SpatialSceneObject,
} from "./lib/spatialLayoutEngine";
import {
	DEFAULT_QUICK_ACTIONS_STATE,
	ESTIMATED_RESYNC_MS,
	MAX_RESYNC_RETRIES,
	RESYNC_ERROR_LOG_STORAGE_KEY,
	TELEMETRY_STREAM_ENABLED_STORAGE_KEY,
	appendResyncErrorLog,
	applyQuickActionUpdate,
	computeInterpolatedResyncProgress,
	computeResyncRetryDecision,
	formatResyncDuration,
	mergeResyncErrorLogs,
	mergeStreamedQuickActionsState,
	normalizeResyncErrorLog,
	parseTelemetryStreamEvent,
	parseTelemetryStreamPreference,
	type PipelineSyncStatus,
	type QuickActionsState,
	type ResyncErrorLogEntry,
	type ResyncProgressState,
	type TelemetryStreamStatus,
} from "./lib/quickActionsEngine";
import type { CommandPaletteItem } from "./lib/uxNavigationEngine";
import { applySectionThemeToRoot } from "./lib/sectionThemeEngine";
import {
	applyDimensionModeToRoot,
	persistDimensionMode,
	readPersistedDimensionMode,
	type UiDimensionMode,
} from "./lib/hyperDimensionEngine";

const DEFAULT_SPATIAL_STATE: SpatialLayoutStatePayload = {
	presetId: "initial-overlaps",
	spec: DEFAULT_SPATIAL_SPEC,
	objects: SPATIAL_PRESETS["initial-overlaps"].objects,
	iteration: 0,
	history: [],
};

function App() {
	const queryClient = useQueryClient();
	const footerRef = useRef<HTMLElement | null>(null);
	const [activeSection, setActiveSection] =
		useState<HfLandSection>("dashboard-migration");
	const [dimensionMode, setDimensionMode] = useState<UiDimensionMode>(() =>
		readPersistedDimensionMode(),
	);
	const [quickActionsOpen, setQuickActionsOpen] = useState(false);
	const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
	const [ecosystemProductId, setEcosystemProductId] = useState<string>("hub");
	const [ecosystemInspectorMode, setEcosystemInspectorMode] = useState<
		"tool" | "stack"
	>("tool");
	const [ecosystemFocusNonce, setEcosystemFocusNonce] = useState(0);
	const [showBackToTop, setShowBackToTop] = useState(false);
	const [toasts, setToasts] = useState<UxToastItem[]>([]);
	const [resyncProgress, setResyncProgress] = useState<ResyncProgressState>({
		phase: "idle",
		stageId: null,
		stageLabel: "Idle",
		progressPct: 0,
		elapsedMs: 0,
		lastDurationMs: null,
		retryAttempt: 0,
		maxRetries: MAX_RESYNC_RETRIES,
		nextRetryDelayMs: null,
		errorMessage: null,
	});
	const resyncRunningRef = useRef(false);
	const resyncReportedPctRef = useRef(0);
	const resyncTimerRef = useRef<number | null>(null);
	const resyncCompleteTimerRef = useRef<number | null>(null);
	const resyncRetryTimerRef = useRef<number | null>(null);
	const autoRetryOnFailureRef = useRef(
		DEFAULT_QUICK_ACTIONS_STATE.autoRetryOnFailure,
	);
	const [activeCourseId, setActiveCourseId] = useState<HfCourseId | "catalog">(
		"catalog",
	);
	const [activeLessonId, setActiveLessonId] =
		useState<CourseLessonId>("ch1-1");
	const [activeTaskId, setActiveTaskId] = useState<string>("task-1");
	const [errorBanner, setErrorBanner] = useState<string | null>(null);

	const toastTimersRef = useRef<
		Map<string, { timerId: number; remainingMs: number; startedAt: number }>
	>(new Map());

	const dismissToast = useCallback((id: string) => {
		const entry = toastTimersRef.current.get(id);
		if (entry) {
			window.clearTimeout(entry.timerId);
			toastTimersRef.current.delete(id);
		}
		setToasts((prev) => prev.filter((item) => item.id !== id));
	}, []);

	const scheduleToastDismiss = useCallback(
		(id: string, durationMs: number) => {
			const existing = toastTimersRef.current.get(id);
			if (existing) {
				window.clearTimeout(existing.timerId);
			}
			const timerId = window.setTimeout(() => {
				toastTimersRef.current.delete(id);
				setToasts((prev) => prev.filter((item) => item.id !== id));
			}, durationMs);
			toastTimersRef.current.set(id, {
				timerId,
				remainingMs: durationMs,
				startedAt: Date.now(),
			});
		},
		[],
	);

	const pauseToastTimer = useCallback((id: string) => {
		const entry = toastTimersRef.current.get(id);
		if (!entry) return;
		window.clearTimeout(entry.timerId);
		const elapsed = Date.now() - entry.startedAt;
		const remaining = Math.max(1200, entry.remainingMs - elapsed);
		toastTimersRef.current.set(id, {
			timerId: -1,
			remainingMs: remaining,
			startedAt: Date.now(),
		});
	}, []);

	const resumeToastTimer = useCallback(
		(id: string) => {
			const entry = toastTimersRef.current.get(id);
			if (!entry || entry.timerId !== -1) return;
			scheduleToastDismiss(id, entry.remainingMs);
		},
		[scheduleToastDismiss],
	);

	const pushToast = useCallback(
		(toast: Omit<UxToastItem, "id">) => {
			const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
			setToasts((prev) => {
				const kept = prev.slice(-2);
				const keptIds = new Set(kept.map((item) => item.id));
				for (const [existingId, timerEntry] of toastTimersRef.current.entries()) {
					if (!keptIds.has(existingId)) {
						window.clearTimeout(timerEntry.timerId);
						toastTimersRef.current.delete(existingId);
					}
				}
				return [...kept, { ...toast, id }];
			});
			const durationMs =
				toast.durationMs ??
				(toast.onAction ? 11000 : toast.onUndo ? 6500 : 3800);
			scheduleToastDismiss(id, durationMs);
		},
		[scheduleToastDismiss],
	);

	useEffect(() => {
		const timers = toastTimersRef.current;
		return () => {
			for (const entry of timers.values()) {
				window.clearTimeout(entry.timerId);
			}
			timers.clear();
		};
	}, []);

	const didHydrateSectionThemeRef = useRef(false);

	useEffect(() => {
		const shouldAnimate = didHydrateSectionThemeRef.current;
		didHydrateSectionThemeRef.current = true;
		applySectionThemeToRoot(activeSection, "obsidian", undefined, {
			animate: shouldAnimate,
		});
	}, [activeSection]);

	useEffect(() => {
		applyDimensionModeToRoot(dimensionMode);
	}, [dimensionMode]);

	const handleChangeDimensionMode = useCallback(
		(next: UiDimensionMode) => {
			if (next === dimensionMode) return;
			setDimensionMode(next);
			persistDimensionMode(next);
			pushToast({
				message:
					next === "standard"
						? "Switched workspace to Standard flat depth"
						: `Switched workspace to ${next.toUpperCase()} spatial depth`,
				tone: "gold",
			});
		},
		[dimensionMode, pushToast],
	);

	useEffect(() => {
		const handleGlobalShortcut = (event: KeyboardEvent) => {
			if (
				(event.metaKey || event.ctrlKey) &&
				event.key.toLowerCase() === "k"
			) {
				event.preventDefault();
				setCommandPaletteOpen((prev) => !prev);
				return;
			}
			if (
				event.key === "/" &&
				!event.metaKey &&
				!event.ctrlKey &&
				!event.altKey
			) {
				const target = event.target as HTMLElement | null;
				const tag = target?.tagName?.toLowerCase();
				const isEditable =
					tag === "input" ||
					tag === "textarea" ||
					tag === "select" ||
					Boolean(target?.isContentEditable);
				if (!isEditable) {
					event.preventDefault();
					setCommandPaletteOpen(true);
				}
			}
		};
		window.addEventListener("keydown", handleGlobalShortcut);
		return () => window.removeEventListener("keydown", handleGlobalShortcut);
	}, []);

	useEffect(() => {
		const handleScroll = () => {
			const distanceFromBottom =
				document.documentElement.scrollHeight -
				(window.scrollY + window.innerHeight);
			setShowBackToTop(window.scrollY > 420 && distanceFromBottom > 180);
		};
		handleScroll();
		window.addEventListener("scroll", handleScroll, { passive: true });
		window.addEventListener("resize", handleScroll, { passive: true });
		return () => {
			window.removeEventListener("scroll", handleScroll);
			window.removeEventListener("resize", handleScroll);
		};
	}, []);

	const { data: quickActionsData, isError: quickActionsError } =
		useQuery<QuickActionsState>({
			queryKey: ["quick-actions-state"],
			queryFn: ({ signal }) =>
				apiRequestJson<QuickActionsState>("/api/quick-actions/state", {
					signal,
				}),
			placeholderData: DEFAULT_QUICK_ACTIONS_STATE,
		});

	const quickActionsState: QuickActionsState = quickActionsError
		? { ...(quickActionsData ?? DEFAULT_QUICK_ACTIONS_STATE), syncStatus: "offline" }
		: (quickActionsData ?? DEFAULT_QUICK_ACTIONS_STATE);

	const [liveStreamEnabled, setLiveStreamEnabled] = useState<boolean>(() => {
		try {
			return parseTelemetryStreamPreference(
				window.localStorage.getItem(TELEMETRY_STREAM_ENABLED_STORAGE_KEY),
				false,
			);
		} catch {
			return false;
		}
	});
	const [streamConnectionStatus, setStreamConnectionStatus] =
		useState<Exclude<TelemetryStreamStatus, "paused">>("connecting");

	const effectiveLiveStreamStatus: TelemetryStreamStatus = liveStreamEnabled
		? streamConnectionStatus
		: "paused";

	const handleToggleLiveStream = useCallback(() => {
		setLiveStreamEnabled((prev) => {
			const next = !prev;
			try {
				window.localStorage.setItem(
					TELEMETRY_STREAM_ENABLED_STORAGE_KEY,
					String(next),
				);
			} catch {
				// ignore storage quota errors
			}
			if (next) {
				setStreamConnectionStatus("connecting");
			}
			return next;
		});
	}, []);

	useEffect(() => {
		if (!liveStreamEnabled || typeof EventSource === "undefined") {
			return;
		}
		const source = new EventSource("/api/quick-actions/telemetry/stream");

		source.onopen = () => {
			setStreamConnectionStatus("live");
		};

		source.onmessage = (event) => {
			const parsed = parseTelemetryStreamEvent(event.data);
			if (!parsed) return;
			setStreamConnectionStatus("live");
			queryClient.setQueryData<QuickActionsState>(
				["quick-actions-state"],
				(prev) =>
					mergeStreamedQuickActionsState(
						prev ?? DEFAULT_QUICK_ACTIONS_STATE,
						parsed.state,
					),
			);
		};

		source.onerror = () => {
			setStreamConnectionStatus("reconnecting");
		};

		return () => {
			source.close();
		};
	}, [liveStreamEnabled, queryClient]);

	const [localErrorLog, setLocalErrorLog] = useState<ResyncErrorLogEntry[]>(() => {
		try {
			const raw = window.localStorage.getItem(RESYNC_ERROR_LOG_STORAGE_KEY);
			if (!raw) return [];
			return normalizeResyncErrorLog(JSON.parse(raw));
		} catch {
			return [];
		}
	});

	const persistLocalErrorLog = useCallback(
		(
			nextOrUpdater:
				| ResyncErrorLogEntry[]
				| ((prev: ResyncErrorLogEntry[]) => ResyncErrorLogEntry[]),
		) => {
			setLocalErrorLog((prev) => {
				const rawNext =
					typeof nextOrUpdater === "function"
						? nextOrUpdater(prev)
						: nextOrUpdater;
				const normalized = normalizeResyncErrorLog(rawNext);
				try {
					if (normalized.length === 0) {
						window.localStorage.removeItem(RESYNC_ERROR_LOG_STORAGE_KEY);
					} else {
						window.localStorage.setItem(
							RESYNC_ERROR_LOG_STORAGE_KEY,
							JSON.stringify(normalized),
						);
					}
				} catch {
					// Ignore storage quota or private-mode restrictions
				}
				return normalized;
			});
		},
		[],
	);

	const effectiveErrorLog = mergeResyncErrorLogs(
		quickActionsState.errorLog ?? [],
		localErrorLog,
	);

	useEffect(() => {
		autoRetryOnFailureRef.current = quickActionsState.autoRetryOnFailure;
	}, [quickActionsState.autoRetryOnFailure]);

	const pendingFailedResyncsRef = useRef<
		Array<{
			durationMs: number;
			timestamp: number;
			message: string;
			stageId?: string;
			stageLabel?: string;
			attempt?: number;
		}>
	>([]);

	const quickActionsMutation = useMutation({
		mutationFn: (patch: {
			maintenanceMode?: boolean;
			syncStatus?: PipelineSyncStatus;
			autoSyncEnabled?: boolean;
			autoRetryOnFailure?: boolean;
			resyncNow?: boolean;
			clearErrorLog?: boolean;
		}) =>
			apiRequestJson<QuickActionsState>("/api/quick-actions/state", {
				method: "PATCH",
				body: JSON.stringify(patch),
			}),
		onSuccess: (next, variables) => {
			queryClient.setQueryData(["quick-actions-state"], next);
			if (variables.clearErrorLog) {
				persistLocalErrorLog([]);
				pendingFailedResyncsRef.current = [];
				pushToast({
					message: "Error history cleared",
					tone: "silver",
				});
				return;
			}
			if (variables.resyncNow) {
				void queryClient.invalidateQueries({
					queryKey: ["dashboard-migration-state"],
				});
				void queryClient.invalidateQueries({
					queryKey: ["hf-ecosystem-stack"],
				});
				pushToast({
					message: "Dashboard data refreshed",
					tone: "gold",
				});
				return;
			}
			if (typeof variables.maintenanceMode === "boolean") {
				pushToast({
					message: variables.maintenanceMode
						? "Maintenance mode turned on"
						: "Maintenance mode turned off",
					tone: variables.maintenanceMode ? "copper" : "gold",
				});
				return;
			}
			if (variables.syncStatus) {
				const statusLabel =
					variables.syncStatus === "synced"
						? "Synced"
						: variables.syncStatus === "reconnecting"
							? "Reconnecting"
							: "Offline";
				pushToast({
					message: `Connection set to ${statusLabel}`,
					tone: variables.syncStatus === "synced" ? "gold" : "copper",
				});
				return;
			}
			if (typeof variables.autoSyncEnabled === "boolean") {
				pushToast({
					message: variables.autoSyncEnabled
						? "Auto-refresh turned on"
						: "Auto-refresh paused",
					tone: "silver",
				});
				return;
			}
			if (typeof variables.autoRetryOnFailure === "boolean") {
				pushToast({
					message: variables.autoRetryOnFailure
						? "Automatic retry turned on"
						: "Automatic retry turned off",
					tone: variables.autoRetryOnFailure ? "gold" : "silver",
				});
			}
		},
		onError: () => {
			pushToast({
				message: "Could not save setting — check your connection",
				tone: "copper",
			});
		},
	});

	const handleClearErrorLog = useCallback(() => {
		persistLocalErrorLog([]);
		pendingFailedResyncsRef.current = [];
		queryClient.setQueryData<QuickActionsState>(
			["quick-actions-state"],
			(prev) =>
				applyQuickActionUpdate(prev ?? DEFAULT_QUICK_ACTIONS_STATE, {
					clearErrorLog: true,
				}),
		);
		quickActionsMutation.mutate({ clearErrorLog: true });
	}, [persistLocalErrorLog, queryClient, quickActionsMutation]);

	useEffect(() => {
		return () => {
			if (resyncTimerRef.current !== null) {
				window.clearInterval(resyncTimerRef.current);
			}
			if (resyncCompleteTimerRef.current !== null) {
				window.clearTimeout(resyncCompleteTimerRef.current);
			}
			if (resyncRetryTimerRef.current !== null) {
				window.clearTimeout(resyncRetryTimerRef.current);
			}
		};
	}, []);

	const executePipelineResyncRef = useRef<((attempt?: number) => Promise<void>) | null>(
		null,
	);

	const runPipelineResync = useCallback(
		async (attempt = 0) => {
			if (resyncRunningRef.current) return;
			resyncRunningRef.current = true;
			resyncReportedPctRef.current = 8;

			if (resyncCompleteTimerRef.current !== null) {
				window.clearTimeout(resyncCompleteTimerRef.current);
				resyncCompleteTimerRef.current = null;
			}
			if (resyncRetryTimerRef.current !== null) {
				window.clearTimeout(resyncRetryTimerRef.current);
				resyncRetryTimerRef.current = null;
			}
			if (resyncTimerRef.current !== null) {
				window.clearInterval(resyncTimerRef.current);
			}

			const startedAt = Date.now();
			setResyncProgress((prev) => ({
				phase: "running",
				stageId: "checkpoint-cursor",
				stageLabel: "Verifying stream cursors",
				progressPct: 8,
				elapsedMs: 0,
				lastDurationMs: prev.lastDurationMs,
				retryAttempt: attempt,
				maxRetries: MAX_RESYNC_RETRIES,
				nextRetryDelayMs: null,
				errorMessage: null,
			}));

			resyncTimerRef.current = window.setInterval(() => {
				const elapsed = Date.now() - startedAt;
				setResyncProgress((prev) => {
					if (prev.phase !== "running") return prev;
					return {
						...prev,
						elapsedMs: elapsed,
						progressPct: computeInterpolatedResyncProgress(
							elapsed,
							resyncReportedPctRef.current,
							ESTIMATED_RESYNC_MS,
						),
					};
				});
			}, 50);

			let scheduledAutoRetry = false;
			let activeStage = {
				stageId: "checkpoint-cursor",
				stageLabel: "Verifying stream cursors",
			};
			try {
				const priorFailures =
					pendingFailedResyncsRef.current.length > 0
						? [...pendingFailedResyncsRef.current]
						: undefined;
				const res = await fetch("/api/quick-actions/resync", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(priorFailures ? { priorFailures } : {}),
				});
				if (!res.ok || !res.body) {
					throw new Error(
						res.status >= 400
							? `Pipeline re-sync stream failed (HTTP ${res.status})`
							: "Pipeline re-sync stream failed",
					);
				}
				pendingFailedResyncsRef.current = [];
				persistLocalErrorLog([]);

				const reader = res.body.getReader();
				const decoder = new TextDecoder();
				let buffer = "";
				let finalDurationMs: number | null = null;
				let finalState: QuickActionsState | null = null;
				let sawDone = false;

				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					buffer += decoder.decode(value, { stream: true });
					const parts = buffer.split("\n\n");
					buffer = parts.pop() ?? "";

					for (const part of parts) {
						const dataLine = part
							.split("\n")
							.find((line) => line.startsWith("data: "));
						if (!dataLine) continue;
						try {
							const evt = JSON.parse(dataLine.slice(6)) as {
								type?: string;
								stageId?: string;
								stageLabel?: string;
								progressPct?: number;
								elapsedMs?: number;
								durationMs?: number;
								state?: QuickActionsState;
							};
							if (evt.state) {
								queryClient.setQueryData(["quick-actions-state"], evt.state);
								finalState = evt.state;
							}
							if (evt.type === "start" || evt.type === "stage") {
								if (evt.stageId || evt.stageLabel) {
									activeStage = {
										stageId: evt.stageId ?? activeStage.stageId,
										stageLabel: evt.stageLabel ?? activeStage.stageLabel,
									};
								}
								if (typeof evt.progressPct === "number") {
									resyncReportedPctRef.current = Math.max(
										resyncReportedPctRef.current,
										evt.progressPct,
									);
								}
								setResyncProgress((prev) => ({
									...prev,
									phase: "running",
									stageId: evt.stageId ?? prev.stageId,
									stageLabel: evt.stageLabel ?? prev.stageLabel,
									elapsedMs: Date.now() - startedAt,
									progressPct: computeInterpolatedResyncProgress(
										Date.now() - startedAt,
										resyncReportedPctRef.current,
										ESTIMATED_RESYNC_MS,
									),
								}));
							} else if (evt.type === "done") {
								sawDone = true;
								finalDurationMs =
									typeof evt.durationMs === "number"
										? evt.durationMs
										: Date.now() - startedAt;
							}
						} catch {
							// Ignore malformed SSE chunk
						}
					}
				}

				if (!sawDone) {
					throw new Error(
						`Pipeline re-sync stream disconnected early during ${activeStage.stageLabel}`,
					);
				}

				if (resyncTimerRef.current !== null) {
					window.clearInterval(resyncTimerRef.current);
					resyncTimerRef.current = null;
				}

				const completedMs =
					finalDurationMs ?? Math.max(1, Date.now() - startedAt);
				if (finalState) {
					queryClient.setQueryData(["quick-actions-state"], finalState);
				}
				void queryClient.invalidateQueries({
					queryKey: ["dashboard-migration-state"],
				});
				void queryClient.invalidateQueries({
					queryKey: ["hf-ecosystem-stack"],
				});
				void queryClient.invalidateQueries({
					queryKey: ["hf-live-hub"],
				});
				void queryClient.invalidateQueries({
					queryKey: ["design-docs-studio"],
				});

				setResyncProgress({
					phase: "complete",
					stageId: "finalize-cache",
					stageLabel: "Re-sync complete",
					progressPct: 100,
					elapsedMs: completedMs,
					lastDurationMs: completedMs,
					retryAttempt: attempt,
					maxRetries: MAX_RESYNC_RETRIES,
					nextRetryDelayMs: null,
					errorMessage: null,
				});

				pushToast({
					message:
						attempt > 0
							? `Refresh succeeded on retry ${attempt} (${formatResyncDuration(completedMs)})`
							: `Data refreshed in ${formatResyncDuration(completedMs)}`,
					tone: "gold",
				});

				resyncCompleteTimerRef.current = window.setTimeout(() => {
					setResyncProgress((prev) =>
						prev.phase === "complete" ? { ...prev, phase: "idle" } : prev,
					);
				}, 7000);
			} catch (err) {
				if (resyncTimerRef.current !== null) {
					window.clearInterval(resyncTimerRef.current);
					resyncTimerRef.current = null;
				}
				const failedAt = Date.now();
				const failedDurationMs = Math.max(1, failedAt - startedAt);
				const failureMessage =
					err instanceof Error && err.message.trim().length > 0
						? err.message.trim()
						: "Pipeline re-sync stream failed";
				const failureRecord = {
					durationMs: failedDurationMs,
					timestamp: failedAt,
					message: failureMessage,
					stageId: activeStage.stageId,
					stageLabel: activeStage.stageLabel,
					attempt,
				};
				const entryId = `resync-err-${failedAt}`;
				pendingFailedResyncsRef.current = [
					...pendingFailedResyncsRef.current.slice(-4),
					failureRecord,
				];
				persistLocalErrorLog((prev) =>
					appendResyncErrorLog(prev, {
						id: entryId,
						timestamp: failedAt,
						message: failureMessage,
						stageId: activeStage.stageId,
						stageLabel: activeStage.stageLabel,
						durationMs: failedDurationMs,
						attempt,
					}),
				);
				queryClient.setQueryData<QuickActionsState>(
					["quick-actions-state"],
					(prev) =>
						applyQuickActionUpdate(
							prev ?? DEFAULT_QUICK_ACTIONS_STATE,
							{
								failedResyncDurationMs: failedDurationMs,
								failedResyncMessage: failureMessage,
								failedStageId: activeStage.stageId,
								failedStageLabel: activeStage.stageLabel,
								failedAttempt: attempt,
							},
							failedAt,
						),
				);
				void fetch("/api/quick-actions/state", {
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						failedResyncDurationMs: failedDurationMs,
						failedResyncMessage: failureMessage,
						failedStageId: activeStage.stageId,
						failedStageLabel: activeStage.stageLabel,
						failedAttempt: attempt,
					}),
				})
					.then(async (patchRes) => {
						if (!patchRes.ok) return;
						const persisted = (await patchRes.json()) as QuickActionsState;
						queryClient.setQueryData(["quick-actions-state"], persisted);
						pendingFailedResyncsRef.current =
							pendingFailedResyncsRef.current.filter(
								(item) => item.timestamp !== failedAt,
							);
						persistLocalErrorLog((prev) =>
							prev.filter((item) => item.id !== entryId),
						);
					})
					.catch(() => {
						// Backend unreachable; failure stays persisted in localStorage fallback until reconnected
					});
				const decision = computeResyncRetryDecision(
					attempt,
					autoRetryOnFailureRef.current,
					MAX_RESYNC_RETRIES,
				);
				if (decision.shouldRetry) {
					scheduledAutoRetry = true;
					setResyncProgress((prev) => ({
						...prev,
						phase: "retrying",
						retryAttempt: decision.nextAttempt,
						maxRetries: MAX_RESYNC_RETRIES,
						nextRetryDelayMs: decision.delayMs,
						errorMessage: `${failureMessage} — retrying automatically.`,
					}));
					pushToast({
						message: `Intermittent network error — auto-retrying (${decision.nextAttempt}/${MAX_RESYNC_RETRIES})`,
						tone: "copper",
					});
					resyncRetryTimerRef.current = window.setTimeout(() => {
						resyncRunningRef.current = false;
						void executePipelineResyncRef.current?.(decision.nextAttempt);
					}, decision.delayMs);
				} else {
					setResyncProgress((prev) => ({
						...prev,
						phase: "error",
						retryAttempt: attempt,
						maxRetries: MAX_RESYNC_RETRIES,
						nextRetryDelayMs: null,
						errorMessage: failureMessage,
					}));
					pushToast({
						message: "Pipeline re-sync failed — click Retry to try again",
						tone: "copper",
					});
				}
			} finally {
				if (!scheduledAutoRetry) {
					resyncRunningRef.current = false;
				}
			}
		},
		[persistLocalErrorLog, pushToast, queryClient],
	);

	useEffect(() => {
		executePipelineResyncRef.current = runPipelineResync;
	}, [runPipelineResync]);

	const handleSelectCommandItem = useCallback(
		(item: CommandPaletteItem) => {
			if (item.kind === "tool" && item.toolId) {
				setActiveSection("ecosystem-hub");
				setEcosystemProductId(item.toolId);
				setEcosystemInspectorMode("tool");
				setEcosystemFocusNonce((prev) => prev + 1);
				pushToast({
					message: `Opened ${item.title} details`,
					tone: "gold",
				});
				return;
			}
			if (item.kind === "workspace" && item.section) {
				setActiveSection(item.section);
				window.scrollTo({ top: 0, behavior: "smooth" });
				pushToast({
					message: `Switched to ${item.title}`,
					tone: "silver",
				});
				return;
			}
			if (item.kind === "action" && item.actionId) {
				switch (item.actionId) {
					case "toggle-maintenance":
						quickActionsMutation.mutate({
							maintenanceMode: !quickActionsState.maintenanceMode,
						});
						break;
					case "resync-pipelines":
						void runPipelineResync();
						break;
					case "status-synced":
						quickActionsMutation.mutate({ syncStatus: "synced" });
						break;
					case "status-reconnecting":
						quickActionsMutation.mutate({ syncStatus: "reconnecting" });
						break;
					case "status-offline":
						quickActionsMutation.mutate({ syncStatus: "offline" });
						break;
					case "open-quick-actions":
						setQuickActionsOpen(true);
						footerRef.current?.scrollIntoView({
							behavior: "smooth",
							block: "end",
						});
						break;
					case "jump-live-hub":
						setActiveSection("ecosystem-hub");
						window.setTimeout(() => {
							document
								.getElementById("hf-live-hub-panel")
								?.scrollIntoView({ behavior: "smooth", block: "start" });
						}, 80);
						break;
				}
			}
		},
		[
			pushToast,
			quickActionsMutation,
			quickActionsState.maintenanceMode,
			runPipelineResync,
		],
	);

	const [identity, setIdentity] =
		useState<HfProjectIdentity>(DEFAULT_HF_IDENTITY);
	const [trainingConfig, setTrainingConfig] = useState<HfTrainingConfig>(
		DEFAULT_HF_TRAINING_CONFIG,
	);
	const [servingMode, setServingMode] = useState<HfServingMode>(
		"inference-providers",
	);
	const [checklistState, setChecklistState] = useState<Record<string, boolean>>(
		DEFAULT_CHECKLIST_STATE,
	);
	const [inferenceRuns, setInferenceRuns] = useState<HfInferenceRun[]>([]);
	const [hfTokenConfigured, setHfTokenConfigured] = useState(false);

	const [flakeTickets, setFlakeTickets] = useState<FlakeTicket[]>(
		INITIAL_FLAKE_TICKETS,
	);
	const [combinatorialReports, setCombinatorialReports] = useState<
		CombinatorialReport[]
	>(INITIAL_COMBINATORIAL_REPORTS);
	const [mobileRuns, setMobileRuns] =
		useState<MobileRunRecord[]>(INITIAL_MOBILE_RUNS);

	const [bugTickets, setBugTickets] = useState<BugAuditTicket[]>(
		INITIAL_BUG_AUDIT_TICKETS,
	);
	const [featurePrs, setFeaturePrs] = useState<FeatureRemovalPr[]>(
		INITIAL_FEATURE_REMOVAL_PRS,
	);
	const [legacyRefs, setLegacyRefs] = useState<LegacyCallerRef[]>(
		INITIAL_LEGACY_CALLER_REFS,
	);
	const [legacyPrs, setLegacyPrs] = useState<LegacyDecommissionPr[]>(
		INITIAL_LEGACY_DECOMMISSION_PRS,
	);
	const [schedulerPrs, setSchedulerPrs] = useState<SchedulerPr[]>(
		INITIAL_SCHEDULER_PRS,
	);

	const [docLintErrors, setDocLintErrors] = useState<DocLintError[]>(
		INITIAL_DOC_LINT_ERRORS,
	);
	const [docsPrStatus, setDocsPrStatus] = useState<DocsPrStatus>("draft");
	const [mcpBriefs, setMcpBriefs] =
		useState<McpAggregatedBrief[]>(INITIAL_MCP_BRIEFS);
	const [discrepancyState, setDiscrepancyState] = useState<DiscrepancyFixState>(
		INITIAL_DISCREPANCY_STATE,
	);
	const [paginationMode, setPaginationMode] =
		useState<PaginationSyncMode>("offset-bug");
	const [territoryRuns, setTerritoryRuns] = useState<TerritorySyncRunRecord[]>(
		INITIAL_TERRITORY_RUNS,
	);
	const [courseState, setCourseState] =
		useState<LlmCourseStatePayload>(INITIAL_COURSE_STATE);
	const [learnCatalogState, setLearnCatalogState] =
		useState<HfLearnCatalogState>(INITIAL_LEARN_CATALOG_STATE);
	const [familyTreeTasks, setFamilyTreeTasks] =
		useState<PlanTaskNode[]>(INITIAL_PLAN_TASKS);
	const [familyTreeConnections, setFamilyTreeConnections] =
		useState<LinkTreeConnection[]>(INITIAL_CONNECTIONS);
	const [familyTreeCsvPath, setFamilyTreeCsvPath] = useState<string>(
		SOURCE_CSV_PUBLIC_PATH,
	);
	const [familyTreeLastRecheckedAt, setFamilyTreeLastRecheckedAt] = useState<
		string | null
	>(null);
	const [recheckingConnections, setRecheckingConnections] = useState(false);
	const [spatialState, setSpatialState] = useState<SpatialLayoutStatePayload>(
		DEFAULT_SPATIAL_STATE,
	);
	const [spatialBusy, setSpatialBusy] = useState(false);

	useEffect(() => {
		const controller = new AbortController();
		const { signal } = controller;

		void Promise.allSettled([
			apiRequestJson<HfLandStatePayload>("/api/hf/state", { signal }),
			apiRequestJson<QaLabStatePayload>("/api/qa/state", { signal }),
			apiRequestJson<CodebaseAuditStatePayload>("/api/audit/state", { signal }),
			apiRequestJson<BizOpsStatePayload>("/api/bizops/state", { signal }),
			apiRequestJson<LlmCourseStatePayload>("/api/course/state", { signal }),
			apiRequestJson<HfLearnCatalogState>("/api/learn/state", { signal }),
			apiRequestJson<FamilyTreeStatePayload>("/api/hf/family-tree", { signal }),
			apiRequestJson<SpatialLayoutStatePayload>("/api/hf/spatial-layout", {
				signal,
			}),
		]).then(
			([
				hfResult,
				qaResult,
				auditResult,
				bizResult,
				courseResult,
				learnResult,
				familyResult,
				spatialResult,
			]) => {
				if (signal.aborted) return;

				let failedCount = 0;

				if (hfResult.status === "fulfilled") {
					const hfData = hfResult.value;
					setIdentity(hfData.identity);
					setTrainingConfig(hfData.trainingConfig);
					setServingMode(hfData.servingMode);
					setChecklistState(hfData.checklistState);
					setInferenceRuns(hfData.inferenceRuns);
					setHfTokenConfigured(hfData.hfTokenConfigured);
				} else {
					failedCount += 1;
				}

				if (qaResult.status === "fulfilled") {
					const qaData = qaResult.value;
					setFlakeTickets(qaData.flakeTickets);
					setCombinatorialReports(qaData.combinatorialReports);
					setMobileRuns(qaData.mobileRuns);
				} else {
					failedCount += 1;
				}

				if (auditResult.status === "fulfilled") {
					const auditData = auditResult.value;
					setBugTickets(auditData.bugTickets);
					setFeaturePrs(auditData.featurePrs);
					setLegacyRefs(auditData.legacyRefs);
					setLegacyPrs(auditData.legacyPrs);
					setSchedulerPrs(auditData.schedulerPrs);
				} else {
					failedCount += 1;
				}

				if (bizResult.status === "fulfilled") {
					const bizData = bizResult.value;
					setDocLintErrors(bizData.docLintErrors);
					setDocsPrStatus(bizData.docsPrStatus);
					setMcpBriefs(bizData.mcpBriefs);
					setDiscrepancyState(bizData.discrepancyState);
					setPaginationMode(bizData.paginationMode);
					setTerritoryRuns(bizData.territoryRuns);
				} else {
					failedCount += 1;
				}

				if (courseResult.status === "fulfilled") {
					setCourseState(courseResult.value);
				} else {
					failedCount += 1;
				}

				if (learnResult.status === "fulfilled") {
					setLearnCatalogState(learnResult.value);
				} else {
					failedCount += 1;
				}

				if (familyResult.status === "fulfilled") {
					const familyData = familyResult.value;
					setFamilyTreeCsvPath(familyData.sourceCsvPath);
					setFamilyTreeTasks(familyData.tasks);
					setFamilyTreeConnections(familyData.connections);
					setFamilyTreeLastRecheckedAt(familyData.lastRecheckedAt);
				} else {
					failedCount += 1;
				}

				if (spatialResult.status === "fulfilled") {
					setSpatialState(spatialResult.value);
				} else {
					failedCount += 1;
				}

				if (failedCount === 8) {
					setErrorBanner(
						"Could not reach the local server. Showing local defaults.",
					);
				} else {
					setErrorBanner(null);
				}
			},
		);

		return () => controller.abort();
	}, []);

	const handleUpdateIdentity = async (next: Partial<HfProjectIdentity>) => {
		const res = await fetch("/api/hf/identity", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(next),
		});
		if (res.ok) {
			const data = (await res.json()) as { identity: HfProjectIdentity };
			setIdentity(data.identity);
		}
	};

	const handleUpdateTraining = async (next: Partial<HfTrainingConfig>) => {
		setTrainingConfig((prev) => ({ ...prev, ...next }));
		const res = await fetch("/api/hf/training", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(next),
		});
		if (res.ok) {
			const data = (await res.json()) as { trainingConfig: HfTrainingConfig };
			setTrainingConfig(data.trainingConfig);
		}
	};

	const handleChangeServingMode = async (mode: HfServingMode) => {
		setServingMode(mode);
		const res = await fetch("/api/hf/serving-mode", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ servingMode: mode }),
		});
		if (res.ok) {
			const data = (await res.json()) as { servingMode: HfServingMode };
			setServingMode(data.servingMode);
		}
	};

	const handleToggleChecklist = async (itemId: string, done: boolean) => {
		setChecklistState((prev) => ({ ...prev, [itemId]: done }));
		const res = await fetch("/api/hf/checklist", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ itemId, done }),
		});
		if (res.ok) {
			const data = (await res.json()) as {
				checklistState: Record<string, boolean>;
			};
			setChecklistState(data.checklistState);
		}
	};

	const handleToggleFlakeTicket = async (
		id: string,
		status: "open" | "resolved",
	) => {
		setFlakeTickets((prev) =>
			prev.map((t) => (t.id === id ? { ...t, status } : t)),
		);
		const res = await fetch(`/api/qa/flakes/${encodeURIComponent(id)}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status }),
		});
		if (res.ok) {
			const data = (await res.json()) as { flakeTickets: FlakeTicket[] };
			setFlakeTickets(data.flakeTickets);
		}
	};

	const handleBatchResolveFlakeCause = async (
		rootCauseId: FlakeRootCauseId,
		status: "open" | "resolved",
	) => {
		setFlakeTickets((prev) =>
			prev.map((t) =>
				t.rootCauseId === rootCauseId ? { ...t, status } : t,
			),
		);
		const res = await fetch("/api/qa/flakes/resolve-cause", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ rootCauseId, status }),
		});
		if (res.ok) {
			const data = (await res.json()) as { flakeTickets: FlakeTicket[] };
			setFlakeTickets(data.flakeTickets);
		}
	};

	const handleReviewCombinatorialReport = async (
		id: string,
		reviewStatus: "pending-review" | "approved" | "revision-requested",
		reviewerNote: string,
	) => {
		const res = await fetch(`/api/qa/reports/${encodeURIComponent(id)}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ reviewStatus, reviewerNote }),
		});
		if (res.ok) {
			const data = (await res.json()) as {
				combinatorialReports: CombinatorialReport[];
			};
			setCombinatorialReports(data.combinatorialReports);
		}
	};

	const handleRecordMobileRun = async (payload: {
		leaseExpired: boolean;
		recoveredAutomatically: boolean;
		durationSec: number;
	}) => {
		const res = await fetch("/api/qa/mobile/run", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
		});
		if (res.ok) {
			const data = (await res.json()) as { mobileRuns: MobileRunRecord[] };
			setMobileRuns(data.mobileRuns);
		}
	};

	const handleToggleBugTicket = async (
		id: string,
		status: "open" | "closed",
	) => {
		setBugTickets((prev) =>
			prev.map((t) => (t.id === id ? { ...t, status } : t)),
		);
		const res = await fetch(`/api/audit/bugs/${encodeURIComponent(id)}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status }),
		});
		if (res.ok) {
			const data = (await res.json()) as { bugTickets: BugAuditTicket[] };
			setBugTickets(data.bugTickets);
		}
	};

	const handleBulkCloseVerifiedBugs = async (action: "close" | "reopen") => {
		const res = await fetch("/api/audit/bugs/bulk-close", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ action }),
		});
		if (res.ok) {
			const data = (await res.json()) as { bugTickets: BugAuditTicket[] };
			setBugTickets(data.bugTickets);
		}
	};

	const handleUpdateFeaturePrStatus = async (
		id: string,
		status: CleanupPrStatus,
	) => {
		const res = await fetch(`/api/audit/feature-prs/${encodeURIComponent(id)}`, {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status }),
		});
		if (res.ok) {
			const data = (await res.json()) as { featurePrs: FeatureRemovalPr[] };
			setFeaturePrs(data.featurePrs);
		}
	};

	const handleToggleLegacyRef = async (id: string, decoupled: boolean) => {
		const res = await fetch(
			`/api/audit/decommission/refs/${encodeURIComponent(id)}`,
			{
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ decoupled }),
			},
		);
		if (res.ok) {
			const data = (await res.json()) as {
				legacyRefs: LegacyCallerRef[];
				legacyPrs: LegacyDecommissionPr[];
			};
			setLegacyRefs(data.legacyRefs);
			setLegacyPrs(data.legacyPrs);
		}
	};

	const handleUpdateLegacyPrStatus = async (
		id: string,
		status: CleanupPrStatus,
	) => {
		const res = await fetch(
			`/api/audit/decommission/prs/${encodeURIComponent(id)}`,
			{
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ status }),
			},
		);
		if (!res.ok) {
			const errData = (await res.json().catch(() => ({}))) as {
				error?: string;
			};
			throw new Error(
				errData.error || "Unable to update decommissioning PR status.",
			);
		}
		const data = (await res.json()) as { legacyPrs: LegacyDecommissionPr[] };
		setLegacyPrs(data.legacyPrs);
	};

	const handleUpdateSchedulerPrStatus = async (
		id: string,
		status: CleanupPrStatus,
	) => {
		const res = await fetch(
			`/api/audit/scheduler/prs/${encodeURIComponent(id)}`,
			{
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ status }),
			},
		);
		if (res.ok) {
			const data = (await res.json()) as { schedulerPrs: SchedulerPr[] };
			setSchedulerPrs(data.schedulerPrs);
		}
	};

	const handleToggleDocLintError = async (id: string, resolved: boolean) => {
		const res = await fetch(
			`/api/bizops/docs/lint/${encodeURIComponent(id)}`,
			{
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ resolved }),
			},
		);
		if (res.ok) {
			const data = (await res.json()) as {
				docLintErrors: DocLintError[];
				docsPrStatus: DocsPrStatus;
			};
			setDocLintErrors(data.docLintErrors);
			setDocsPrStatus(data.docsPrStatus);
		}
	};

	const handleFixAllDocLintErrors = async (resolved: boolean) => {
		const res = await fetch("/api/bizops/docs/fix-all", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ resolved }),
		});
		if (res.ok) {
			const data = (await res.json()) as {
				docLintErrors: DocLintError[];
				docsPrStatus: DocsPrStatus;
			};
			setDocLintErrors(data.docLintErrors);
			setDocsPrStatus(data.docsPrStatus);
		}
	};

	const handleUpdateDocsPrStatus = async (status: DocsPrStatus) => {
		const res = await fetch("/api/bizops/docs/pr", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ status }),
		});
		if (!res.ok) {
			const errData = (await res.json().catch(() => ({}))) as {
				error?: string;
			};
			throw new Error(errData.error || "Unable to update documentation PR.");
		}
		const data = (await res.json()) as { docsPrStatus: DocsPrStatus };
		setDocsPrStatus(data.docsPrStatus);
	};

	const handleAggregateMcp = async (payload: {
		skillId: McpSkillTemplate["id"];
		connectors: Array<McpConnector["id"]>;
		topicQuery: string;
	}) => {
		const res = await fetch("/api/bizops/mcp/aggregate", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
		});
		if (res.ok) {
			const data = (await res.json()) as { mcpBriefs: McpAggregatedBrief[] };
			setMcpBriefs(data.mcpBriefs);
		}
	};

	const handleUpdateDiscrepancyState = async (
		patch: Partial<DiscrepancyFixState>,
	) => {
		const res = await fetch("/api/bizops/discrepancy", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(patch),
		});
		if (!res.ok) {
			const errData = (await res.json().catch(() => ({}))) as {
				error?: string;
			};
			throw new Error(errData.error || "Unable to update discrepancy fix.");
		}
		const data = (await res.json()) as {
			discrepancyState: DiscrepancyFixState;
		};
		setDiscrepancyState(data.discrepancyState);
	};

	const handleChangePaginationMode = async (mode: PaginationSyncMode) => {
		setPaginationMode(mode);
		const res = await fetch("/api/bizops/capacity/pagination", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ mode }),
		});
		if (res.ok) {
			const data = (await res.json()) as { paginationMode: PaginationSyncMode };
			setPaginationMode(data.paginationMode);
		}
	};

	const handleRunWeeklyTerritoryPrep = async (mode: PaginationSyncMode) => {
		const res = await fetch("/api/bizops/capacity/run", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ mode }),
		});
		if (res.ok) {
			const data = (await res.json()) as {
				territoryRuns: TerritorySyncRunRecord[];
			};
			setTerritoryRuns(data.territoryRuns);
		}
	};

	const handleToggleCourseLesson = async (
		lessonId: CourseLessonId,
		completed: boolean,
	) => {
		const res = await fetch(
			`/api/course/lessons/${encodeURIComponent(lessonId)}`,
			{
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ completed }),
			},
		);
		if (res.ok) {
			const data = (await res.json()) as { courseState: LlmCourseStatePayload };
			setCourseState(data.courseState);
		}
	};

	const handleSubmitCourseAssessment = async (
		assessment: "quick-quiz" | "cert-exam",
		answers: Record<string, number>,
		submitted: boolean,
	) => {
		const res = await fetch("/api/course/quiz", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ assessment, answers, submitted }),
		});
		if (res.ok) {
			const data = (await res.json()) as { courseState: LlmCourseStatePayload };
			setCourseState(data.courseState);
		}
	};

	const handleToggleBiasCheck = async (id: string, checked: boolean) => {
		const res = await fetch("/api/course/bias-checklist", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ id, checked }),
		});
		if (res.ok) {
			const data = (await res.json()) as { courseState: LlmCourseStatePayload };
			setCourseState(data.courseState);
		}
	};

	const handleRecordPipelineRun = async (payload: {
		task: PipelineTaskId;
		modelId: string;
		inputPreview: string;
		topResult: string;
		latencyMs: number;
	}) => {
		const res = await fetch("/api/course/pipeline-run", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(payload),
		});
		if (res.ok) {
			const data = (await res.json()) as { courseState: LlmCourseStatePayload };
			setCourseState(data.courseState);
		}
	};

	const handleToggleCatalogUnit = async (
		unitKey: string,
		completed: boolean,
	) => {
		const res = await fetch("/api/learn/units", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ unitKey, completed }),
		});
		if (res.ok) {
			const data = (await res.json()) as {
				learnCatalogState: HfLearnCatalogState;
			};
			setLearnCatalogState(data.learnCatalogState);
		}
	};

	const handleToggleBookmarkCourse = async (courseId: HfCourseId) => {
		const res = await fetch("/api/learn/bookmark", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ courseId }),
		});
		if (res.ok) {
			const data = (await res.json()) as {
				learnCatalogState: HfLearnCatalogState;
			};
			setLearnCatalogState(data.learnCatalogState);
		}
	};

	const handleOpenTask = (taskId: string) => {
		setActiveTaskId(taskId);
		setActiveSection("blueprint");
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const handleJumpToChapterQuiz = () => {
		setActiveCourseId("llm-course");
		setActiveLessonId("ch1-7");
		setActiveSection("llm-course");
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	const handleUpdateCloudTarget = async (cloudTarget: HfCloudTarget) => {
		await handleUpdateIdentity({ cloudTarget });
	};

	const handleUpdateFamilyTaskStatus = async (
		taskId: string,
		status: TaskStatus,
	) => {
		setFamilyTreeTasks((prev) =>
			prev.map((t) => (t.id === taskId ? { ...t, status } : t)),
		);
		const res = await fetch("/api/hf/family-tree/task", {
			method: "PATCH",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ id: taskId, status }),
		});
		if (res.ok) {
			const data = (await res.json()) as { tasks: PlanTaskNode[] };
			setFamilyTreeTasks(data.tasks);
		}
	};

	const handleRecheckFamilyConnections = async () => {
		setRecheckingConnections(true);
		try {
			const res = await fetch("/api/hf/family-tree/recheck", {
				method: "POST",
			});
			if (res.ok) {
				const data = (await res.json()) as FamilyTreeStatePayload;
				setFamilyTreeTasks(data.tasks);
				setFamilyTreeConnections(data.connections);
				setFamilyTreeLastRecheckedAt(data.lastRecheckedAt);
			}
		} finally {
			setRecheckingConnections(false);
		}
	};

	const handleIterateSpatial = async (mode: "step" | "converge") => {
		setSpatialBusy(true);
		try {
			const res = await fetch("/api/hf/spatial-layout/iterate", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ mode }),
			});
			if (res.ok) {
				const data = (await res.json()) as SpatialLayoutStatePayload;
				setSpatialState(data);
			}
		} finally {
			setSpatialBusy(false);
		}
	};

	const handleLoadSpatialPreset = async (presetId: SpatialPresetId) => {
		setSpatialBusy(true);
		try {
			const res = await fetch("/api/hf/spatial-layout", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ presetId }),
			});
			if (res.ok) {
				const data = (await res.json()) as SpatialLayoutStatePayload;
				setSpatialState(data);
			}
		} finally {
			setSpatialBusy(false);
		}
	};

	const handleSaveSpatialObjects = async (
		objects: SpatialSceneObject[],
		summary?: string,
	) => {
		setSpatialState((prev) => ({ ...prev, objects }));
		const res = await fetch("/api/hf/spatial-layout", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ objects, summary }),
		});
		if (res.ok) {
			const data = (await res.json()) as SpatialLayoutStatePayload;
			setSpatialState(data);
		}
	};

	const primaryTopNav: Array<{ id: HfLandSection; label: string }> = [
		{ id: "dashboard-migration", label: "Dashboard" },
		{ id: "design-docs", label: "Design Docs" },
		{ id: "ecosystem-hub", label: "HF Tools" },
		{ id: "hf-design", label: "Design Studio" },
		{ id: "llm-course", label: "Learn Hub" },
	];

	return (
		<div className="relative min-h-screen bg-[var(--surface-obsidian)] text-[var(--accent-silver)] flex flex-col">
			<div className="spatial-depth-backdrop" aria-hidden="true" />
			<a
				href="#main-content"
				className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:px-3 focus:py-1.5 focus:rounded-lg focus:bg-[var(--cta-bg)] focus:text-[var(--cta-ink)] focus:text-xs focus:font-semibold focus:shadow-lg"
			>
				Skip to main content
			</a>
			<header className="dimension-header sticky top-0 z-40 border-b border-[var(--border-silver)] bg-[var(--surface-clover-dark)]/92 backdrop-blur-md">
				<div className="max-w-[1440px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4 md:gap-8">
					<button
						type="button"
						onClick={() => {
							setActiveSection("dashboard-migration");
							window.scrollTo({ top: 0, behavior: "smooth" });
						}}
						className="font-editorial text-base sm:text-lg font-semibold tracking-tight metallic-gold whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-gold)] rounded"
					>
						Hugging Face Land
					</button>

					<nav
						aria-label="Primary workspaces"
						className="hidden md:flex items-center gap-2 h-full"
					>
						{primaryTopNav.map((item) => {
							const active = activeSection === item.id;
							return (
								<button
									key={item.id}
									type="button"
									data-nav-section={item.id}
									aria-current={active ? "page" : undefined}
									onClick={() => {
										if (item.id === "llm-course") {
											setActiveCourseId("catalog");
										}
										setActiveSection(item.id);
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`group relative h-full inline-flex items-center px-3 text-xs tracking-[0.01em] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tab-accent)] ${
										active
											? "bg-[var(--tab-wash)] text-[var(--tab-accent)] font-semibold"
											: "font-medium text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)]/60 hover:text-[var(--tab-accent)]"
									}`}
								>
									<span>{item.label}</span>
									<span
										aria-hidden="true"
										className={`absolute inset-x-1.5 bottom-0 rounded-t-full transition-opacity ${
											active
												? "h-[2.5px] bg-gradient-to-r from-[var(--tab-accent)] to-[var(--tab-accent-rich)] opacity-100"
												: "h-[2px] bg-[var(--tab-accent-rich)] opacity-45 group-hover:opacity-95"
										}`}
									/>
								</button>
							);
						})}
					</nav>

					<div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
						<PipelineStatusIndicator
							variant="compact"
							testId="header-pipeline-health-indicator"
							status={quickActionsState.syncStatus}
							lastSyncedAt={quickActionsState.lastSyncedAt}
							maintenanceMode={quickActionsState.maintenanceMode}
							resyncHistory={quickActionsState.resyncHistory}
							errorLog={effectiveErrorLog}
							latestCiRun={quickActionsState.latestCiRun}
							resyncing={
								resyncProgress.phase === "running" ||
								resyncProgress.phase === "retrying"
							}
							clearingErrorLog={
								quickActionsMutation.isPending &&
								quickActionsMutation.variables?.clearErrorLog === true
							}
							liveStreamEnabled={liveStreamEnabled}
							liveStreamStatus={effectiveLiveStreamStatus}
							onToggleLiveStream={handleToggleLiveStream}
							onTriggerResync={() => void runPipelineResync(0)}
							onClearErrorLog={handleClearErrorLog}
							onOpenQuickActions={() => setQuickActionsOpen(true)}
						/>
						<button
							type="button"
							onClick={() => setCommandPaletteOpen(true)}
							aria-label="Open Command Palette"
							data-testid="open-command-palette-btn"
							className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] text-xs font-medium text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
						>
							<Command
								className="w-3.5 h-3.5 text-[var(--accent-gold)]"
								aria-hidden="true"
							/>
							<span className="hidden sm:inline">Search</span>
							<span className="font-mono text-[11px] text-[var(--accent-silver-muted)]">
								⌘K
							</span>
						</button>
					</div>
				</div>

				{/* Compact 1-tap mobile workspace navigation */}
				<nav
					aria-label="Mobile workspaces"
					data-testid="mobile-workspace-nav"
					className="md:hidden border-t border-[var(--border-silver)]/70 px-3 overflow-x-auto"
				>
					<div className="flex items-center gap-2 h-9 min-w-max">
						{primaryTopNav.map((item) => {
							const active = activeSection === item.id;
							return (
								<button
									key={item.id}
									type="button"
									data-nav-section={item.id}
									aria-current={active ? "page" : undefined}
									onClick={() => {
										if (item.id === "llm-course") {
											setActiveCourseId("catalog");
										}
										setActiveSection(item.id);
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`group relative h-full inline-flex items-center px-2.5 text-xs tracking-[0.01em] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tab-accent)] ${
										active
											? "bg-[var(--tab-wash)] text-[var(--tab-accent)] font-semibold"
											: "font-medium text-[var(--accent-silver-muted)] hover:text-[var(--tab-accent)]"
									}`}
								>
									<span>{item.label}</span>
									<span
										aria-hidden="true"
										className={`absolute inset-x-1 bottom-0 rounded-t-full transition-opacity ${
											active
												? "h-[2.5px] bg-gradient-to-r from-[var(--tab-accent)] to-[var(--tab-accent-rich)] opacity-100"
												: "h-[2px] bg-[var(--tab-accent-rich)] opacity-45 group-hover:opacity-95"
										}`}
									/>
								</button>
							);
						})}
					</div>
				</nav>
				<div className="h-px w-full metallic-hairline" aria-hidden="true" />
			</header>

			<main
				id="main-content"
				tabIndex={-1}
				className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-10 focus:outline-none"
			>
				{quickActionsState.maintenanceMode && (
					<div
						role="status"
						aria-live="polite"
						className="mb-6 px-4 py-2.5 rounded-xl bg-[var(--surface-critical)] border border-[var(--accent-copper)]/55 text-xs text-[var(--accent-silver)] flex flex-wrap items-center justify-between gap-3"
					>
						<span>
							<strong className="font-semibold text-[var(--accent-copper)]">
								Maintenance Mode is On
							</strong>{" "}
							· {quickActionsState.maintenanceNote}
						</span>
						<button
							type="button"
							onClick={() =>
								quickActionsMutation.mutate({ maintenanceMode: false })
							}
							className="text-[var(--accent-gold)] hover:underline font-medium cursor-pointer whitespace-nowrap shrink-0"
						>
							Turn Off
						</button>
					</div>
				)}

				{errorBanner && (
					<div
						role="alert"
						className="mb-6 px-4 py-3 rounded-xl bg-[var(--surface-critical)] border border-[var(--accent-copper)]/55 text-xs font-medium text-[var(--accent-copper)] flex items-center justify-between gap-4"
					>
						<span>{errorBanner}</span>
						<button
							type="button"
							onClick={() => setErrorBanner(null)}
							className="text-[var(--accent-gold)] hover:text-[var(--accent-silver)] underline cursor-pointer shrink-0"
						>
							Dismiss
						</button>
					</div>
				)}

				<WorkspaceSubBar
					activeSection={activeSection}
					onSelectSection={(sec) => {
						setActiveSection(sec);
						window.scrollTo({ top: 0, behavior: "smooth" });
					}}
					dimensionMode={dimensionMode}
					onChangeDimensionMode={handleChangeDimensionMode}
				/>

				<WorkspaceErrorBoundary
					scopeLabel="Workspace"
					resetKey={activeSection}
					onReturnHome={() => {
						setActiveSection("dashboard-migration");
						window.scrollTo({ top: 0, behavior: "smooth" });
					}}
				>
					<Suspense fallback={<WorkspaceLoadingFallback />}>
						<div key={activeSection} className="workspace-world-stage">
						{activeSection === "design-docs" ? (
							<DesignDocsStudioView onToast={pushToast} />
						) : activeSection === "ecosystem-hub" ? (
							<HfEcosystemHubView
								selectedProductId={ecosystemProductId}
								onSelectProductId={setEcosystemProductId}
								inspectorMode={ecosystemInspectorMode}
								onInspectorModeChange={setEcosystemInspectorMode}
								focusScrollNonce={ecosystemFocusNonce}
								onOpenCommandPalette={() => setCommandPaletteOpen(true)}
								onToast={pushToast}
								onNavigateSection={(section) => {
									setActiveSection(section);
									window.scrollTo({ top: 0, behavior: "smooth" });
								}}
							/>
						) : activeSection === "dashboard-migration" ? (
							<DashboardMigrationView
								resyncProgress={resyncProgress}
								onTriggerResync={() => void runPipelineResync(0)}
								liveStreamEnabled={liveStreamEnabled}
								liveStreamStatus={effectiveLiveStreamStatus}
								onToggleLiveStream={handleToggleLiveStream}
								dimensionMode={dimensionMode}
								onChangeDimensionMode={handleChangeDimensionMode}
							/>
						) : activeSection === "hf-design" ? (
							<HfDesignStudioView />
						) : activeSection === "spatial-studio" ? (
							<SpatialBlenderStudioView
								state={spatialState}
								busy={spatialBusy}
								onIterateStep={() => handleIterateSpatial("step")}
								onAutoConverge={() => handleIterateSpatial("converge")}
								onLoadPreset={handleLoadSpatialPreset}
								onSaveObjects={handleSaveSpatialObjects}
							/>
						) : activeSection === "family-tree" ? (
							<FamilyLinkTreeView
								sourceCsvPath={familyTreeCsvPath}
								tasks={familyTreeTasks}
								connections={familyTreeConnections}
								lastRecheckedAt={familyTreeLastRecheckedAt}
								rechecking={recheckingConnections}
								onUpdateTaskStatus={handleUpdateFamilyTaskStatus}
								onRecheckConnections={handleRecheckFamilyConnections}
							/>
						) : activeSection === "llm-course" ? (
							<HfLearnAcademyView
								activeCourseId={activeCourseId}
								onSelectCourse={setActiveCourseId}
								activeLlmLessonId={activeLessonId}
								onSelectLlmLesson={setActiveLessonId}
								llmCourseState={courseState}
								onToggleLlmLessonComplete={handleToggleCourseLesson}
								onSubmitLlmAssessment={handleSubmitCourseAssessment}
								onToggleLlmBiasCheck={handleToggleBiasCheck}
								onRecordLlmPipelineRun={handleRecordPipelineRun}
								learnCatalogState={learnCatalogState}
								onToggleCatalogUnit={handleToggleCatalogUnit}
								onToggleBookmarkCourse={handleToggleBookmarkCourse}
							/>
						) : activeSection === "blueprint" ? (
							<HfBlueprintView
								activeTaskId={activeTaskId}
								identity={identity}
								trainingConfig={trainingConfig}
								servingMode={servingMode}
								checklistState={checklistState}
								onSelectTask={setActiveTaskId}
								onToggleChecklist={handleToggleChecklist}
								onToast={pushToast}
							/>
						) : activeSection === "data-train" ? (
							<HfDataTrainView
								identity={identity}
								trainingConfig={trainingConfig}
								onUpdateTraining={handleUpdateTraining}
							/>
						) : activeSection === "overview" ? (
							<HfOverviewView
								identity={identity}
								trainingConfig={trainingConfig}
								servingMode={servingMode}
								checklistState={checklistState}
								onUpdateIdentity={handleUpdateIdentity}
								onOpenTask={handleOpenTask}
								onNavigate={(sec) => {
									setActiveSection(sec);
									window.scrollTo({ top: 0, behavior: "smooth" });
								}}
							/>
						) : activeSection === "inference-lab" ? (
							<HfInferenceLabView
								identity={identity}
								servingMode={servingMode}
								inferenceRuns={inferenceRuns}
								hfTokenConfigured={hfTokenConfigured}
								onChangeServingMode={handleChangeServingMode}
								onUpdateRuns={setInferenceRuns}
							/>
						) : (
							<div className="surface-clover-secondary border rounded-2xl p-2 sm:p-3">
								<div className="bg-[#FAF9F6] text-slate-950 rounded-xl border border-[var(--border-clover)] p-5 sm:p-7">
									<QaAndShipView
											docLintErrors={docLintErrors}
											docsPrStatus={docsPrStatus}
											mcpBriefs={mcpBriefs}
											discrepancyState={discrepancyState}
											paginationMode={paginationMode}
											territoryRuns={territoryRuns}
											onToggleDocLintError={handleToggleDocLintError}
											onFixAllDocLintErrors={handleFixAllDocLintErrors}
											onUpdateDocsPrStatus={handleUpdateDocsPrStatus}
											onAggregateMcp={handleAggregateMcp}
											onUpdateDiscrepancyState={handleUpdateDiscrepancyState}
											onChangePaginationMode={handleChangePaginationMode}
											onRunWeeklyTerritoryPrep={handleRunWeeklyTerritoryPrep}
											bugTickets={bugTickets}
											featurePrs={featurePrs}
											legacyRefs={legacyRefs}
											legacyPrs={legacyPrs}
											schedulerPrs={schedulerPrs}
											onToggleBugTicket={handleToggleBugTicket}
											onBulkCloseVerifiedBugs={handleBulkCloseVerifiedBugs}
											onUpdateFeaturePrStatus={handleUpdateFeaturePrStatus}
											onToggleLegacyRef={handleToggleLegacyRef}
											onUpdateLegacyPrStatus={handleUpdateLegacyPrStatus}
											onUpdateSchedulerPrStatus={handleUpdateSchedulerPrStatus}
											flakeTickets={flakeTickets}
											combinatorialReports={combinatorialReports}
											mobileRuns={mobileRuns}
											onToggleFlakeTicket={handleToggleFlakeTicket}
											onBatchResolveFlakeCause={handleBatchResolveFlakeCause}
											onReviewCombinatorialReport={handleReviewCombinatorialReport}
											onRecordMobileRun={handleRecordMobileRun}
											identity={identity}
											trainingConfig={trainingConfig}
											servingMode={servingMode}
											checklistState={checklistState}
											inferenceRuns={inferenceRuns}
											onUpdateCloudTarget={handleUpdateCloudTarget}
										onToggleChecklist={handleToggleChecklist}
									/>
								</div>
							</div>
						)}
						</div>
					</Suspense>
				</WorkspaceErrorBoundary>
			</main>

			<footer
				ref={footerRef}
				className="relative z-10 border-t border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/95 backdrop-blur-sm mt-12"
			>
				<div className="h-px w-full metallic-hairline" aria-hidden="true" />
				<div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-4 text-xs">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
							<span className="font-editorial text-base font-semibold tracking-tight text-[var(--accent-gold)] whitespace-nowrap shrink-0">
								Hugging Face Land
							</span>
							<PipelineStatusIndicator
								status={quickActionsState.syncStatus}
								lastSyncedAt={quickActionsState.lastSyncedAt}
								maintenanceMode={quickActionsState.maintenanceMode}
								resyncHistory={quickActionsState.resyncHistory}
								errorLog={effectiveErrorLog}
								latestCiRun={quickActionsState.latestCiRun}
								resyncing={
									resyncProgress.phase === "running" ||
									resyncProgress.phase === "retrying"
								}
								clearingErrorLog={
									quickActionsMutation.isPending &&
									quickActionsMutation.variables?.clearErrorLog === true
								}
								liveStreamEnabled={liveStreamEnabled}
								liveStreamStatus={effectiveLiveStreamStatus}
								onToggleLiveStream={handleToggleLiveStream}
								onTriggerResync={() => void runPipelineResync(0)}
								onClearErrorLog={handleClearErrorLog}
								onOpenQuickActions={() => setQuickActionsOpen(true)}
							/>
							<PipelineResyncProgress
								resync={resyncProgress}
								lastResyncDurationMs={quickActionsState.lastResyncDurationMs}
								onTriggerResync={() => void runPipelineResync()}
							/>
							<FooterResyncSparkline
								samples={quickActionsState.resyncHistory}
								resyncing={
									resyncProgress.phase === "running" ||
									resyncProgress.phase === "retrying"
								}
								liveStreamEnabled={liveStreamEnabled}
								liveStreamStatus={effectiveLiveStreamStatus}
								onToggleLiveStream={handleToggleLiveStream}
							/>
						</div>

						<div className="flex flex-wrap items-center gap-2.5">
							<FooterQuickActionsMenu
								open={quickActionsOpen}
								onOpenChange={setQuickActionsOpen}
								state={quickActionsState}
								pending={quickActionsMutation.isPending}
								resyncing={
									resyncProgress.phase === "running" ||
									resyncProgress.phase === "retrying"
								}
								onResyncNow={() => void runPipelineResync(0)}
								onUpdateState={(patch) => quickActionsMutation.mutate(patch)}
							/>
						</div>
					</div>

					<nav
						aria-label="Workspace navigation"
						className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-4 border-t border-[var(--border-silver)]"
					>
						<div className="space-y-2">
							<p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
								Core Workspaces
							</p>
							<div className="flex flex-wrap items-center gap-1.5">
								<button
									type="button"
									data-nav-section="dashboard-migration"
									onClick={() => {
										setActiveSection("dashboard-migration");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "dashboard-migration"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Dashboard
								</button>
								<button
									type="button"
									data-nav-section="design-docs"
									onClick={() => {
										setActiveSection("design-docs");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "design-docs"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Design Docs
								</button>
								<button
									type="button"
									data-nav-section="ecosystem-hub"
									onClick={() => {
										setActiveSection("ecosystem-hub");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "ecosystem-hub"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									HF Tools (38)
								</button>
								<button
									type="button"
									data-nav-section="hf-design"
									onClick={() => {
										setActiveSection("hf-design");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "hf-design"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Design Studio
								</button>
							</div>
						</div>

						<div className="space-y-2">
							<p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
								Visual &amp; Planning
							</p>
							<div className="flex flex-wrap items-center gap-1.5">
								<button
									type="button"
									data-nav-section="spatial-studio"
									onClick={() => {
										setActiveSection("spatial-studio");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "spatial-studio"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									3D Room Layout
								</button>
								<button
									type="button"
									data-nav-section="family-tree"
									onClick={() => {
										setActiveSection("family-tree");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "family-tree"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Project Roadmap
								</button>
								<button
									type="button"
									data-nav-section="overview"
									onClick={() => {
										setActiveSection("overview");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "overview"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									App Overview
								</button>
								<button
									type="button"
									data-nav-section="blueprint"
									onClick={() => {
										setActiveSection("blueprint");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "blueprint"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									6-Step Guide
								</button>
							</div>
						</div>

						<div className="space-y-2">
							<p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-gold)]">
								Build &amp; Learn
							</p>
							<div className="flex flex-wrap items-center gap-1.5">
								<button
									type="button"
									data-nav-section="llm-course"
									onClick={() => {
										setActiveCourseId("catalog");
										setActiveSection("llm-course");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "llm-course" && activeCourseId === "catalog"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Learn Hub (12)
								</button>
								<button
									type="button"
									data-nav-section="llm-course"
									onClick={handleJumpToChapterQuiz}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "llm-course" &&
										activeCourseId === "llm-course" &&
										activeLessonId === "ch1-7"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Chapter 1 Quiz
								</button>
								<button
									type="button"
									data-nav-section="data-train"
									onClick={() => {
										setActiveSection("data-train");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "data-train"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Data &amp; Training
								</button>
								<button
									type="button"
									data-nav-section="inference-lab"
									onClick={() => {
										setActiveSection("inference-lab");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "inference-lab"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Model Speed Lab
								</button>
								<button
									type="button"
									data-nav-section="ship-scale"
									onClick={() => {
										setActiveSection("ship-scale");
										window.scrollTo({ top: 0, behavior: "smooth" });
									}}
									className={`px-2.5 py-1 rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										activeSection === "ship-scale"
											? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
											: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)] hover:text-[var(--tab-accent)]"
									}`}
								>
									Launch Checks
								</button>
							</div>
						</div>
					</nav>
				</div>
			</footer>

			{showBackToTop && (
				<button
					type="button"
					onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
					aria-label="Back to top"
					className={`fixed right-5 sm:right-6 z-30 inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-popover)] text-xs font-medium text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] shadow-[var(--shadow-elevated)] transition-all cursor-pointer ${
						toasts.length > 0 ? "bottom-24" : "bottom-5"
					}`}
				>
					<ArrowUp className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
					<span>Top</span>
				</button>
			)}

			{commandPaletteOpen && (
				<Suspense fallback={null}>
					<CommandPaletteModal
						open={commandPaletteOpen}
						onClose={() => setCommandPaletteOpen(false)}
						onSelectItem={handleSelectCommandItem}
					/>
				</Suspense>
			)}

			<UxToastRack
				toasts={toasts}
				onDismiss={dismissToast}
				onPauseTimer={pauseToastTimer}
				onResumeTimer={resumeToastTimer}
			/>
		</div>
	);
}

export default App;
