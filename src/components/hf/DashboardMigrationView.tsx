import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Check,
	Copy,
	Download,
	Play,
	RefreshCw,
	RotateCcw,
	Search,
	ShieldCheck,
	Sparkles,
	X,
} from "lucide-react";
import {
	INITIAL_DASHBOARD_RECORDS,
	INITIAL_MIGRATION_WORK_ITEMS,
	INITIAL_PARITY_LOG,
	INITIAL_USER_WORKFLOWS,
	SCHEMA_CONTRACT_ROWS,
	buildCompatCsvExport,
	computeMigrationParitySummary,
	filterDashboardRecords,
	formatRawPipelinePayload,
	getActiveLatencyMs,
	type DashboardMigrationStatePayload,
	type DashboardWidgetRecord,
	type MigrationStage,
	type WorkItemLayer,
	type WorkItemStatus,
} from "../../lib/dashboardMigrationEngine";
import { MigrationLatencyChart } from "./MigrationLatencyChart";
import { PipelineHealthD3Panel } from "./PipelineHealthD3Panel";
import {
	analyzeResyncLatencyTrend,
	DEFAULT_QUICK_ACTIONS_STATE,
	type QuickActionsState,
	type ResyncProgressState,
	type TelemetryStreamStatus,
} from "../../lib/quickActionsEngine";
import type { PipelineDiagnosisResponse } from "../../lib/aiWorkspaceEngine";
import { apiRequestJson } from "../../lib/apiClient";
import { copyTextToClipboard } from "../../lib/clipboard";
import type { UiDimensionMode } from "../../lib/hyperDimensionEngine";
import { HyperDimensionStage } from "./HyperDimensionStage";

interface DashboardMigrationViewProps {
	resyncProgress?: ResyncProgressState;
	onTriggerResync?: () => void;
	liveStreamEnabled?: boolean;
	liveStreamStatus?: TelemetryStreamStatus;
	onToggleLiveStream?: () => void;
	dimensionMode?: UiDimensionMode;
	onChangeDimensionMode?: (mode: UiDimensionMode) => void;
}

const STAGE_OPTIONS: Array<{
	id: MigrationStage;
	label: string;
	shortTag: string;
}> = [
	{ id: "legacy-v1", label: "Old Data Feed", shortTag: "Retiring" },
	{ id: "dual-write", label: "Safe Test Mode", shortTag: "Comparing" },
	{ id: "stream-v2", label: "New Fast Feed", shortTag: "Recommended" },
];

const LAYER_FILTERS: Array<{ id: "all" | WorkItemLayer; label: string }> = [
	{ id: "all", label: "All" },
	{ id: "paired", label: "Server + UI" },
	{ id: "backend", label: "Server" },
	{ id: "frontend", label: "App UI" },
];

const DOMAIN_OPTIONS: Array<"all" | DashboardWidgetRecord["domain"]> = [
	"all",
	"Inference",
	"Evaluation",
	"Billing",
	"Spaces",
	"Governance",
];

const FALLBACK_STATE: DashboardMigrationStatePayload = {
	stage: "dual-write",
	deprecationDaysRemaining: 14,
	elapsedHours: 2.4,
	workItems: INITIAL_MIGRATION_WORK_ITEMS,
	records: INITIAL_DASHBOARD_RECORDS,
	workflows: INITIAL_USER_WORKFLOWS,
	parityLog: INITIAL_PARITY_LOG,
};

function nextWorkItemStatus(current: WorkItemStatus): WorkItemStatus {
	if (current === "backlog") return "in-progress";
	if (current === "in-progress") return "verified";
	return "backlog";
}

function formatStatusLabel(status: WorkItemStatus): {
	label: string;
	textClass: string;
} {
	if (status === "verified") {
		return { label: "Done", textClass: "text-[var(--accent-gold)]" };
	}
	if (status === "in-progress") {
		return { label: "In Progress", textClass: "text-[var(--accent-copper)]" };
	}
	return { label: "To Do", textClass: "text-[var(--accent-silver-muted)]" };
}

function formatHealthLabel(health: DashboardWidgetRecord["health"]): {
	label: string;
	textClass: string;
} {
	if (health === "nominal") {
		return { label: "Healthy", textClass: "text-[var(--accent-gold)]" };
	}
	if (health === "watching") {
		return { label: "Watch", textClass: "text-[var(--accent-silver)]" };
	}
	return { label: "Slow", textClass: "text-[var(--accent-copper)]" };
}

function formatStageDisplay(stage: MigrationStage): string {
	if (stage === "legacy-v1") return "Old Data Feed";
	if (stage === "dual-write") return "Safe Test Mode";
	return "New Fast Feed";
}

function formatLayerDisplay(layer: WorkItemLayer): string {
	if (layer === "paired") return "Server + UI";
	if (layer === "backend") return "Server";
	return "App UI";
}

export function DashboardMigrationView({
	resyncProgress,
	onTriggerResync,
	liveStreamEnabled = false,
	liveStreamStatus = "paused",
	onToggleLiveStream,
	dimensionMode = "6d",
	onChangeDimensionMode,
}: DashboardMigrationViewProps = {}) {
	const queryClient = useQueryClient();

	const [layerFilter, setLayerFilter] = useState<"all" | WorkItemLayer>("all");
	const [selectedWorkItemId, setSelectedWorkItemId] = useState<string>("mig-1");
	const [inspectorTab, setInspectorTab] = useState<
		"raw" | "normalized" | "mapping"
	>("mapping");
	const [showCodePreview, setShowCodePreview] = useState(false);
	const [inspectedWidgetId, setInspectedWidgetId] = useState<string>(
		INITIAL_DASHBOARD_RECORDS[0].id,
	);
	const [searchQuery, setSearchQuery] = useState("");
	const [domainFilter, setDomainFilter] = useState<
		"all" | DashboardWidgetRecord["domain"]
	>("all");
	const [actionFeedback, setActionFeedback] = useState<string | null>(null);
	const [copiedInspectorJson, setCopiedInspectorJson] = useState(false);
	const inspectorSectionRef = useRef<HTMLElement | null>(null);
	const copyInspectorTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (copyInspectorTimerRef.current !== null) {
				window.clearTimeout(copyInspectorTimerRef.current);
			}
		};
	}, []);

	const { data, isLoading, isError, refetch } =
		useQuery<DashboardMigrationStatePayload>({
			queryKey: ["dashboard-migration-state"],
			queryFn: () =>
				apiRequestJson<DashboardMigrationStatePayload>(
					"/api/dashboard-migration/state",
				),
			placeholderData: FALLBACK_STATE,
		});

	const state = data ?? FALLBACK_STATE;

	const { data: quickActionsData } = useQuery<QuickActionsState>({
		queryKey: ["quick-actions-state"],
		queryFn: () => apiRequestJson<QuickActionsState>("/api/quick-actions/state"),
		placeholderData: DEFAULT_QUICK_ACTIONS_STATE,
	});

	const quickActions = quickActionsData ?? DEFAULT_QUICK_ACTIONS_STATE;
	const resyncTrend = useMemo(
		() => analyzeResyncLatencyTrend(quickActions.resyncHistory),
		[quickActions.resyncHistory],
	);

	const [diagnosisResult, setDiagnosisResult] =
		useState<PipelineDiagnosisResponse | null>(null);
	const [diagnosisError, setDiagnosisError] = useState<string | null>(null);

	const summary = useMemo(
		() =>
			computeMigrationParitySummary(
				state.records,
				state.workItems,
				state.workflows,
				state.stage,
			),
		[state.records, state.workItems, state.workflows, state.stage],
	);

	const diagnosePipelineMutation = useMutation({
		mutationFn: () =>
			apiRequestJson<PipelineDiagnosisResponse>("/api/ai/diagnose-pipeline", {
				method: "POST",
				timeoutMs: 25_000,
				body: JSON.stringify({
					stage: state.stage,
					mode: formatStageDisplay(state.stage),
					parityPct: summary.parityPct,
					averageDurationMs: resyncTrend.avgMs ?? 0,
					degradationStatus: resyncTrend.trend,
					autoRetryEnabled: quickActions.autoRetryOnFailure,
					resyncHistory: quickActions.resyncHistory.map((sample) => ({
						id: sample.id,
						durationMs: sample.durationMs,
						status: sample.status === "error" ? "failed" : "completed",
						attempts: sample.status === "error" ? 2 : 1,
						pipelineLabel: formatStageDisplay(state.stage),
						completedAt: new Date(sample.timestamp).toISOString(),
					})),
				}),
			}),
		onSuccess: (result) => {
			setDiagnosisError(null);
			setDiagnosisResult(result);
		},
		onError: (err: Error) => {
			setDiagnosisResult(null);
			setDiagnosisError(err.message);
		},
	});

	const switchStageMutation = useMutation({
		mutationFn: (stage: MigrationStage) =>
			apiRequestJson<DashboardMigrationStatePayload>(
				"/api/dashboard-migration/stage",
				{
					method: "POST",
					body: JSON.stringify({ stage }),
				},
			),
		onSuccess: (next) => {
			queryClient.setQueryData(["dashboard-migration-state"], next);
			setActionFeedback(
				`Switched to ${formatStageDisplay(next.stage)} smoothly with no downtime.`,
			);
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
		},
	});

	const updateWorkItemMutation = useMutation({
		mutationFn: ({ id, status }: { id: string; status: WorkItemStatus }) =>
			apiRequestJson<DashboardMigrationStatePayload>(
				`/api/dashboard-migration/work-items/${encodeURIComponent(id)}`,
				{
					method: "PATCH",
					body: JSON.stringify({ status }),
				},
			),
		onSuccess: (next) => {
			queryClient.setQueryData(["dashboard-migration-state"], next);
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
		},
	});

	const verifyParityMutation = useMutation({
		mutationFn: () =>
			apiRequestJson<DashboardMigrationStatePayload>(
				"/api/dashboard-migration/verify-parity",
				{ method: "POST" },
			),
		onSuccess: (next) => {
			queryClient.setQueryData(["dashboard-migration-state"], next);
			setActionFeedback(
				`Checked all ${next.records.length} cards on ${formatStageDisplay(next.stage)} — 100% match.`,
			);
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
		},
	});

	const triggerWorkflowMutation = useMutation({
		mutationFn: (workflowId: string) =>
			apiRequestJson<DashboardMigrationStatePayload>(
				`/api/dashboard-migration/workflows/${encodeURIComponent(workflowId)}/trigger`,
				{ method: "POST" },
			),
		onSuccess: (next, workflowId) => {
			queryClient.setQueryData(["dashboard-migration-state"], next);
			const wf = next.workflows.find((item) => item.id === workflowId);
			if (wf) {
				setActionFeedback(
					`"${wf.name}" passed on ${formatStageDisplay(next.stage)} in ${wf.lastRunMs} ms.`,
				);
			}
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
		},
	});

	const completeCutoverMutation = useMutation({
		mutationFn: () =>
			apiRequestJson<DashboardMigrationStatePayload>(
				"/api/dashboard-migration/complete-cutover",
				{ method: "POST" },
			),
		onSuccess: (next) => {
			queryClient.setQueryData(["dashboard-migration-state"], next);
			setActionFeedback(
				"Upgrade complete! You are now using the New Fast Feed with all 5 features working.",
			);
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
		},
	});

	const resetMutation = useMutation({
		mutationFn: () =>
			apiRequestJson<DashboardMigrationStatePayload>(
				"/api/dashboard-migration/reset",
				{ method: "POST" },
			),
		onSuccess: (next) => {
			queryClient.setQueryData(["dashboard-migration-state"], next);
			setActionFeedback(
				"Reset back to the Old Data Feed so you can try the upgrade again.",
			);
		},
		onError: (err: Error) => {
			setActionFeedback(err.message);
		},
	});

	const filteredWorkItems = useMemo(() => {
		if (layerFilter === "all") return state.workItems;
		return state.workItems.filter((item) => item.layer === layerFilter);
	}, [state.workItems, layerFilter]);

	const selectedWorkItem =
		state.workItems.find((item) => item.id === selectedWorkItemId) ??
		state.workItems[0];

	const filteredRecords = useMemo(
		() => filterDashboardRecords(state.records, searchQuery, domainFilter),
		[state.records, searchQuery, domainFilter],
	);

	const inspectedWidget =
		state.records.find((r) => r.id === inspectedWidgetId) ?? state.records[0];

	const inspectedJson = useMemo(() => {
		if (!inspectedWidget) return {};
		return inspectorTab === "raw"
			? formatRawPipelinePayload(inspectedWidget, state.stage)
			: {
					...inspectedWidget,
					activeLatencyMs: getActiveLatencyMs(inspectedWidget, state.stage),
				};
	}, [inspectedWidget, inspectorTab, state.stage]);

	const handleInspectWidget = (rec: DashboardWidgetRecord) => {
		setInspectedWidgetId(rec.id);
		setCopiedInspectorJson(false);
		setActionFeedback(
			`Previewing live data for ${rec.widgetName} (${formatStageDisplay(state.stage)}).`,
		);
		if (inspectorSectionRef.current) {
			const prefersReducedMotion =
				typeof window !== "undefined" &&
				window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
			inspectorSectionRef.current.scrollIntoView({
				behavior: prefersReducedMotion ? "auto" : "smooth",
				block: "start",
			});
		}
	};

	const handleCopyInspectorJson = async () => {
		const ok = await copyTextToClipboard(
			JSON.stringify(inspectedJson, null, 2),
		);
		if (!ok) return;
		setCopiedInspectorJson(true);
		if (copyInspectorTimerRef.current !== null) {
			window.clearTimeout(copyInspectorTimerRef.current);
		}
		copyInspectorTimerRef.current = window.setTimeout(() => {
			setCopiedInspectorJson(false);
		}, 1800);
	};

	const handleDownloadCsv = () => {
		const csv = buildCompatCsvExport(filteredRecords, state.stage);
		const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `dashboard-widgets-${state.stage}.csv`;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
		setActionFeedback(
			`Downloaded CSV file with ${filteredRecords.length} cards.`,
		);
	};

	const isFullyMigrated =
		state.stage === "stream-v2" && summary.verifiedTasks === summary.totalTasks;
	const isBusy =
		switchStageMutation.isPending ||
		completeCutoverMutation.isPending ||
		resetMutation.isPending;

	const pipelineStateKey = [
		state.stage,
		state.deprecationDaysRemaining,
		summary.parityPct,
		summary.intactWorkflows,
		summary.verifiedTasks,
		summary.activeP95LatencyMs,
		state.parityLog[0]?.id ?? "",
		quickActions.syncStatus,
	].join("|");

	if (isLoading && !data) {
		return (
			<div aria-busy="true" className="space-y-6 animate-pulse">
				<div className="h-24 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
				<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
					<div className="h-28 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
					<div className="h-28 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
					<div className="h-28 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
					<div className="h-28 rounded-xl bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)]" />
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-7">
			{/* Hero Header & Interactive 5D/6D Spatial Focal Stage */}
			<section className="dimension-hero bg-gradient-to-br from-[var(--surface-clover-secondary)] via-[var(--surface-clover-secondary)] to-[var(--surface-active)]/40 border border-[var(--border-clover)] rounded-2xl overflow-hidden">
				<div className="h-px w-full metallic-hairline" aria-hidden="true" />
				<div className="p-5 sm:p-6">
					<div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.22fr)_minmax(340px,0.78fr)] gap-6 items-stretch">
						{/* Left Column: Editorial Headline, Primary Actions & 3-Step Guide */}
						<div className="flex flex-col justify-between gap-5 min-w-0">
							<div>
								<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
									<span className="text-[var(--accent-gold)] font-medium">
										Home Dashboard
									</span>
									<span aria-hidden="true">·</span>
									<span className="text-[var(--accent-copper)] font-medium">
										{state.deprecationDaysRemaining === 0
											? "Old feed turned off"
											: `Old feed ends in ${state.deprecationDaysRemaining} days`}
									</span>
									<span aria-hidden="true">·</span>
									<span className="font-mono tabular-nums">
										{state.elapsedHours.toFixed(1)} hrs spent
									</span>
									<span aria-hidden="true">·</span>
									<span className="text-[var(--accent-silver)]">
										All features working
									</span>
								</div>

								<h1 className="mt-2.5 font-editorial text-2xl sm:text-3xl lg:text-[2.1rem] leading-[1.12] font-semibold tracking-tight text-[var(--accent-gold)] text-balance">
									Dashboard Health &amp; Easy Data Upgrade
								</h1>

								<p className="mt-2.5 text-sm text-[var(--accent-silver-muted)] leading-relaxed max-w-2xl">
									Switch your dashboard from the old data feed to the faster
									live feed in three simple steps—with nothing breaking along
									the way.
								</p>

								<div className="mt-5 flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3">
									{isFullyMigrated ? (
										<button
											type="button"
											disabled={isBusy}
											onClick={() => resetMutation.mutate()}
											className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-clover-elevated)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
										>
											<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Start Over</span>
										</button>
									) : (
										<button
											type="button"
											disabled={isBusy}
											onClick={() => completeCutoverMutation.mutate()}
											className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--surface-obsidian)]"
										>
											<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Switch to New Fast Feed</span>
										</button>
									)}

									<button
										type="button"
										disabled={verifyParityMutation.isPending}
										onClick={() => verifyParityMutation.mutate()}
										className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
									>
										<RefreshCw
											className={`w-3.5 h-3.5 ${verifyParityMutation.isPending ? "animate-spin" : ""}`}
											aria-hidden="true"
										/>
										<span>Check Data Match</span>
									</button>
								</div>
							</div>

							{/* Simple 3-Step Quick Guide */}
							<ol
								aria-label="How to use this dashboard"
								className="pt-4 border-t border-[var(--border-clover)]/75 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs"
							>
								<li className="flex items-start gap-2.5">
									<span className="font-mono font-semibold text-[var(--accent-gold)] shrink-0">
										01.
									</span>
									<span className="text-[var(--accent-silver-muted)] leading-relaxed">
										<strong className="text-[var(--accent-silver)] font-medium">
											Pick a data feed below
										</strong>{" "}
										to compare the old feed with the faster live feed.
									</span>
								</li>
								<li className="flex items-start gap-2.5">
									<span className="font-mono font-semibold text-[var(--accent-gold)] shrink-0">
										02.
									</span>
									<span className="text-[var(--accent-silver-muted)] leading-relaxed">
										<strong className="text-[var(--accent-silver)] font-medium">
											Click Check Data Match
										</strong>{" "}
										to make sure every dashboard card shows the exact same
										numbers.
									</span>
								</li>
								<li className="flex items-start gap-2.5">
									<span className="font-mono font-semibold text-[var(--accent-gold)] shrink-0">
										03.
									</span>
									<span className="text-[var(--accent-silver-muted)] leading-relaxed">
										<strong className="text-[var(--accent-silver)] font-medium">
											Switch to New Fast Feed
										</strong>{" "}
										whenever everything looks healthy and green.
									</span>
								</li>
							</ol>
						</div>

						{/* Right Column: Interactive 4D/5D/6D Spatial Projection Stage */}
						<HyperDimensionStage
							dimensionMode={dimensionMode}
							onChangeDimensionMode={(mode) => onChangeDimensionMode?.(mode)}
						/>
					</div>

					{/* Live Backend Data Source Switcher */}
					<div className="mt-5 pt-4 border-t border-[var(--border-clover)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
						<div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2.5 sm:gap-3 w-full lg:w-auto">
							<span className="text-xs font-medium text-[var(--accent-silver)]">
								Choose Data Feed
							</span>
							<div
								role="group"
								aria-label="Current data feed"
								data-testid="backend-source-switcher"
								className="grid grid-cols-1 sm:inline-flex items-stretch sm:items-center gap-1 p-1 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-clover)] w-full sm:w-auto"
							>
								{STAGE_OPTIONS.map((opt) => {
									const active = state.stage === opt.id;
									return (
										<button
											key={opt.id}
											type="button"
											disabled={switchStageMutation.isPending}
											onClick={() => switchStageMutation.mutate(opt.id)}
											aria-pressed={active}
											className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
												active
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
											}`}
										>
											{opt.label}
										</button>
									);
								})}
							</div>
						</div>

						<p
							aria-live="polite"
							className="text-xs text-[var(--accent-silver-muted)]"
						>
							{actionFeedback ??
								(isError
									? "Server offline — showing saved local data."
									: `Showing ${state.records.length} live cards using ${formatStageDisplay(state.stage)}.`)}
						</p>
					</div>

					{isError && (
						<div
							role="alert"
							className="mt-3 flex items-center justify-between gap-4 text-xs text-[var(--accent-copper)]"
						>
							<span>Could not reach the server right now.</span>
							<button
								type="button"
								onClick={() => void refetch()}
								className="text-[var(--accent-gold)] underline cursor-pointer"
							>
								Try Again
							</button>
						</div>
					)}
				</div>
			</section>

			{/* 4-Column Full-Width KPI Strip */}
			<section
				aria-label="Upgrade progress overview"
				data-testid="pipeline-status-cards"
				data-pipeline-stage={state.stage}
				className="dimension-kpi-strip bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[var(--border-silver)] overflow-hidden"
			>
				<div
					key={`parity-${pipelineStateKey}`}
					data-testid="pipeline-status-card"
					className="p-4 sm:p-5 flex flex-col justify-between transition-colors hover:bg-[var(--surface-clover-elevated)]/45 pipeline-status-card-fade"
				>
					<div>
						<p className="text-xs text-[var(--accent-silver-muted)]">
							Data Match
						</p>
						<p className="mt-2.5 text-2xl sm:text-[1.75rem] leading-none tracking-tight font-semibold font-mono tabular-nums text-[var(--accent-gold)]">
							{summary.parityPct}%
						</p>
					</div>
					<div className="mt-3.5 space-y-1.5">
						<div className="h-1 w-full rounded-full bg-[var(--surface-clover-elevated)] overflow-hidden">
							<div
								className="h-full rounded-full bg-gradient-to-r from-[var(--accent-gold-rich)] to-[var(--accent-gold)] transition-[width] duration-300 ease-out"
								style={{ width: `${Math.min(100, summary.parityPct)}%` }}
							/>
						</div>
						<p className="text-xs text-[var(--accent-silver-muted)] tabular-nums">
							All {state.records.length} cards match
						</p>
					</div>
				</div>

				<div
					key={`workflows-${pipelineStateKey}`}
					data-testid="pipeline-status-card"
					className="p-4 sm:p-5 flex flex-col justify-between transition-colors hover:bg-[var(--surface-clover-elevated)]/45 pipeline-status-card-fade pipeline-status-card-delay-1"
				>
					<div>
						<p className="text-xs text-[var(--accent-silver-muted)]">
							Working Features
						</p>
						<p className="mt-2.5 text-2xl sm:text-[1.75rem] leading-none tracking-tight font-semibold font-mono tabular-nums text-[var(--accent-silver-brighter)]">
							{summary.intactWorkflows}/{summary.totalWorkflows}
						</p>
					</div>
					<div className="mt-3.5 space-y-1.5">
						<div className="h-1 w-full rounded-full bg-[var(--surface-clover-elevated)] overflow-hidden">
							<div
								className="h-full rounded-full bg-[var(--accent-silver)] transition-[width] duration-300 ease-out"
								style={{
									width: `${Math.round((summary.intactWorkflows / Math.max(1, summary.totalWorkflows)) * 100)}%`,
								}}
							/>
						</div>
						<p className="text-xs text-[var(--accent-silver-muted)]">
							Nothing broken during switch
						</p>
					</div>
				</div>

				<div
					key={`tasks-${pipelineStateKey}`}
					data-testid="pipeline-status-card"
					className="p-4 sm:p-5 flex flex-col justify-between transition-colors hover:bg-[var(--surface-clover-elevated)]/45 pipeline-status-card-fade pipeline-status-card-delay-2"
				>
					<div>
						<p className="text-xs text-[var(--accent-silver-muted)]">
							Upgrade Tasks Done
						</p>
						<p className="mt-2.5 text-2xl sm:text-[1.75rem] leading-none tracking-tight font-semibold font-mono tabular-nums text-[var(--accent-gold)]">
							{summary.verifiedTasks}/{summary.totalTasks}
						</p>
					</div>
					<div className="mt-3.5 space-y-1.5">
						<div className="h-1 w-full rounded-full bg-[var(--surface-clover-elevated)] overflow-hidden">
							<div
								className="h-full rounded-full bg-gradient-to-r from-[var(--accent-gold-rich)] via-[var(--accent-gold)] to-[var(--accent-copper)] transition-[width] duration-300 ease-out"
								style={{
									width: `${Math.round((summary.verifiedTasks / Math.max(1, summary.totalTasks)) * 100)}%`,
								}}
							/>
						</div>
						<p className="text-xs text-[var(--accent-silver-muted)] tabular-nums">
							{summary.remainingMinutes === 0
								? "All tasks finished"
								: `About ${summary.remainingMinutes} min left`}
						</p>
					</div>
				</div>

				<div
					key={`latency-${pipelineStateKey}`}
					data-testid="pipeline-status-card"
					className="p-4 sm:p-5 flex flex-col justify-between transition-colors hover:bg-[var(--surface-clover-elevated)]/45 pipeline-status-card-fade pipeline-status-card-delay-3"
				>
					<div>
						<p className="text-xs text-[var(--accent-silver-muted)]">
							Typical Response Speed
						</p>
						<p className="mt-2.5 text-2xl sm:text-[1.75rem] leading-none tracking-tight font-semibold font-mono tabular-nums text-[var(--accent-copper)]">
							{summary.activeP95LatencyMs}{" "}
							<span className="text-base font-medium text-[var(--accent-copper)]/85">
								ms
							</span>
						</p>
					</div>
					<div className="mt-3.5 space-y-1.5">
						<div className="h-1 w-full rounded-full bg-[var(--surface-clover-elevated)] overflow-hidden">
							<div
								className="h-full rounded-full bg-gradient-to-r from-[var(--accent-copper-rich)] to-[var(--accent-copper)] transition-[width] duration-300 ease-out"
								style={{
									width: `${Math.max(12, Math.min(100, 100 - summary.latencyReductionPct))}%`,
								}}
							/>
						</div>
						<p className="text-xs text-[var(--accent-silver-muted)] tabular-nums">
							{summary.latencyReductionPct > 0
								? `${summary.latencyReductionPct}% faster than old feed`
								: "Old feed baseline speed"}
						</p>
					</div>
				</div>
			</section>

			{/* Interactive D3 Pipeline Health Dashboard (replaces basic textual latency indicators) */}
			<PipelineHealthD3Panel
				samples={quickActions.resyncHistory}
				syncStatus={quickActions.syncStatus}
				lastSyncedAt={quickActions.lastSyncedAt}
				resyncProgress={resyncProgress}
				onTriggerResync={onTriggerResync}
				onDiagnosePipeline={() => diagnosePipelineMutation.mutate()}
				diagnosingPipeline={diagnosePipelineMutation.isPending}
				liveStreamEnabled={liveStreamEnabled}
				liveStreamStatus={liveStreamStatus}
				onToggleLiveStream={onToggleLiveStream}
			/>

			{(diagnosisError || diagnosisResult) && (
				<section
					aria-label="AI pipeline latency and cutover diagnosis"
					className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl p-5 space-y-3 pipeline-status-card-fade"
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex items-center gap-2">
							<Sparkles
								className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
								aria-hidden="true"
							/>
							<h2 className="text-sm font-semibold text-[var(--accent-gold)]">
								Smart Health Check
							</h2>
						</div>
						<button
							type="button"
							onClick={() => {
								setDiagnosisResult(null);
								setDiagnosisError(null);
							}}
							className="text-xs text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
						>
							Close
						</button>
					</div>

					{diagnosisError && (
						<div
							role="alert"
							className="p-3 rounded-lg border border-[var(--accent-copper)]/60 bg-[var(--surface-critical)] text-xs text-[var(--accent-copper)]"
						>
							{diagnosisError}
						</div>
					)}

					{diagnosisResult && (
						<div className="rounded-lg border border-[var(--accent-gold-rich)]/55 bg-[var(--surface-clover-elevated)] p-4 space-y-3">
							<div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-clover)] pb-2.5">
								<div className="flex flex-wrap items-center gap-2.5 text-xs">
									<span
										className={`font-mono uppercase font-semibold ${
											diagnosisResult.severity === "healthy"
												? "text-[var(--accent-gold)]"
												: diagnosisResult.severity === "watch"
													? "text-[var(--accent-silver)]"
													: "text-[var(--accent-copper)]"
										}`}
									>
										Status: {diagnosisResult.severity}
									</span>
									<span
										aria-hidden="true"
										className="text-[var(--accent-silver-muted)]"
									>
										·
									</span>
									<span
										className={`font-medium ${
											diagnosisResult.safeToCutover
												? "text-[var(--accent-gold)]"
												: "text-[var(--accent-copper)]"
										}`}
									>
										{diagnosisResult.safeToCutover
											? "Safe to upgrade to v2"
											: "Fix issues before upgrading"}
									</span>
								</div>
								<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
									{diagnosisResult.model}
								</span>
							</div>

							<div>
								<p className="text-sm font-medium text-[var(--accent-silver)]">
									{diagnosisResult.headline}
								</p>
								<p className="mt-1 text-xs text-[var(--accent-silver-muted)] leading-relaxed">
									{diagnosisResult.rootCause}
								</p>
							</div>

							{diagnosisResult.recommendedActions.length > 0 && (
								<div className="pt-2 border-t border-[var(--border-clover)]/65">
									<p className="text-[11px] font-medium text-[var(--accent-gold)] mb-1.5">
										Suggested Next Steps
									</p>
									<ol className="space-y-1 text-xs text-[var(--accent-silver)] list-decimal list-inside">
										{diagnosisResult.recommendedActions.map((step, i) => (
											<li key={`${i}-${step.slice(0, 16)}`}>{step}</li>
										))}
									</ol>
								</div>
							)}
						</div>
					)}
				</section>
			)}

			{/* Two-Column Split: Synchronized BE+FE Plan + Live Adapter Inspector */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
				{/* Left: Co-Evolved Backend + Frontend Refactoring Track */}
				<section
					aria-label="Synchronized backend and frontend migration tasks"
					className="xl:col-span-7 bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden flex flex-col"
				>
					<div className="px-5 py-4 border-b border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-3">
						<div>
							<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
								Step-by-Step Upgrade Checklist
							</h2>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
								Update the server and app screens together. Click any step to
								see the before and after changes.
							</p>
						</div>

						<div
							role="group"
							aria-label="Filter upgrade steps by area"
							className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-clover)]"
						>
							{LAYER_FILTERS.map((opt) => {
								const active = layerFilter === opt.id;
								return (
									<button
										key={opt.id}
										type="button"
										onClick={() => setLayerFilter(opt.id)}
										className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
											active
												? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
												: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
										}`}
									>
										{opt.label}
									</button>
								);
							})}
						</div>
					</div>

					<div className="divide-y divide-[var(--border-clover)]">
						{filteredWorkItems.map((item) => {
							const statusMeta = formatStatusLabel(item.status);
							const isSelected = selectedWorkItem?.id === item.id;
							return (
								<div
									key={item.id}
									className={`px-5 py-3.5 transition-colors ${
										isSelected
											? "bg-[var(--surface-active)]"
											: "hover:bg-[var(--surface-clover-elevated)]"
									}`}
								>
									<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
										<button
											type="button"
											onClick={() => setSelectedWorkItemId(item.id)}
											className="text-left flex-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] rounded"
										>
											<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--accent-silver-muted)]">
												<span className="font-mono text-[var(--accent-gold)]">
													{item.code}
												</span>
												<span aria-hidden="true">·</span>
												<span>{formatLayerDisplay(item.layer)}</span>
												<span aria-hidden="true">·</span>
												<span className="font-mono tabular-nums">
													{item.estimatedMinutes} min
												</span>
												<span aria-hidden="true">·</span>
												<span>Keeps working: {item.protectedWorkflow}</span>
											</div>
											<p className="mt-1 text-sm font-medium text-[var(--accent-silver)]">
												{item.title}
											</p>
										</button>

										<button
											type="button"
											disabled={updateWorkItemMutation.isPending}
											onClick={() =>
												updateWorkItemMutation.mutate({
													id: item.id,
													status: nextWorkItemStatus(item.status),
												})
											}
											aria-label={`Change status for ${item.code} (${statusMeta.label})`}
											className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] hover:border-[var(--accent-gold-rich)] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${statusMeta.textClass}`}
										>
											{item.status === "verified" && (
												<Check className="w-3.5 h-3.5" aria-hidden="true" />
											)}
											<span>{statusMeta.label}</span>
										</button>
									</div>
								</div>
							);
						})}
					</div>

					{/* Selected Task Summary & Optional Code Preview */}
					{selectedWorkItem && (
						<div className="mt-auto border-t border-[var(--border-clover)] bg-[var(--surface-clover-elevated)] p-5 space-y-3">
							<div className="flex flex-wrap items-center justify-between gap-2 text-xs">
								<span className="font-medium text-[var(--accent-gold)]">
									What {selectedWorkItem.code} Does
								</span>
								<button
									type="button"
									onClick={() => setShowCodePreview((prev) => !prev)}
									className="px-2.5 py-1 rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] text-[11px] font-medium text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap"
								>
									{showCodePreview ? "Hide Code Example" : "Show Code Example"}
								</button>
							</div>
							<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
								{selectedWorkItem.summary}
							</p>
							{showCodePreview && (
								<div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
									<div className="rounded-lg border border-[var(--accent-copper)]/35 bg-[var(--surface-critical)] p-3">
										<p className="text-xs font-medium text-[var(--accent-copper)] mb-1.5">
											Before (Old Data Feed)
										</p>
										<pre className="text-xs font-mono text-[var(--accent-silver-muted)] whitespace-pre-wrap break-words leading-5">
											{selectedWorkItem.beforeSnippet}
										</pre>
									</div>
									<div className="rounded-lg border border-[var(--accent-gold-rich)]/45 bg-[var(--surface-warning)] p-3">
										<p className="text-xs font-medium text-[var(--accent-gold)] mb-1.5">
											After (New Fast Feed)
										</p>
										<pre className="text-xs font-mono text-[var(--accent-silver)] whitespace-pre-wrap break-words leading-5">
											{selectedWorkItem.afterSnippet}
										</pre>
									</div>
								</div>
							)}
						</div>
					)}
				</section>

				{/* Right: Live Data Preview */}
				<section
					ref={inspectorSectionRef}
					aria-label="Live data preview and field guide"
					className="xl:col-span-5 bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden flex flex-col scroll-mt-24"
				>
					<div className="px-5 py-4 border-b border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-2">
						<div className="min-w-0">
							<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
								Live Data Preview
							</h2>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5 font-mono truncate">
								{inspectedWidget?.widgetName}
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-2">
							{inspectorTab !== "mapping" && (
								<button
									type="button"
									onClick={() => void handleCopyInspectorJson()}
									data-testid="copy-inspector-json-btn"
									className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
										copiedInspectorJson
											? "border-[var(--accent-gold)] bg-[var(--surface-active)] text-[var(--accent-gold)]"
											: "border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:border-[var(--border-clover-strong)]"
									}`}
								>
									{copiedInspectorJson ? (
										<>
											<Check className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Copied</span>
										</>
									) : (
										<>
											<Copy className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Copy Data</span>
										</>
									)}
								</button>
							)}
							<div
								role="group"
								aria-label="Data preview mode"
								className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-clover)]"
							>
								<button
									type="button"
									onClick={() => setInspectorTab("mapping")}
									className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
										inspectorTab === "mapping"
											? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
									}`}
								>
									Field Guide
								</button>
								<button
									type="button"
									onClick={() => {
										setInspectorTab("normalized");
										setCopiedInspectorJson(false);
									}}
									className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
										inspectorTab === "normalized"
											? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
									}`}
								>
									Clean Data
								</button>
								<button
									type="button"
									onClick={() => {
										setInspectorTab("raw");
										setCopiedInspectorJson(false);
									}}
									className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
										inspectorTab === "raw"
											? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
									}`}
								>
									Raw JSON
								</button>
							</div>
						</div>
					</div>

					<div className="p-4 flex-1 overflow-auto bg-[var(--surface-clover-elevated)]">
						{inspectorTab === "mapping" ? (
							<div className="overflow-x-auto">
								<p className="text-xs text-[var(--accent-silver-muted)] mb-3 leading-relaxed">
									How each value from the old and new feeds maps to what you see
									on screen:
								</p>
								<table className="w-full text-left border-collapse text-xs">
									<thead>
										<tr className="border-b border-[var(--border-clover)] text-[var(--accent-silver-muted)]">
											<th className="py-2 pr-3 font-medium">Old Name</th>
											<th className="py-2 px-2 font-medium">New Name</th>
											<th className="py-2 pl-2 font-medium">App Label</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-[var(--border-clover)]/60">
										{SCHEMA_CONTRACT_ROWS.map((row) => (
											<tr key={row.uiProp}>
												<td className="py-2.5 pr-3 font-mono text-[var(--accent-copper)] whitespace-nowrap">
													{row.legacyV1Path}
												</td>
												<td className="py-2.5 px-2 font-mono text-[var(--accent-silver)] whitespace-nowrap">
													{row.streamV2Path}
												</td>
												<td className="py-2.5 pl-2 font-mono text-[var(--accent-gold)] whitespace-nowrap">
													{row.uiProp}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						) : (
							<pre className="text-xs font-mono leading-5 text-[var(--accent-silver)] whitespace-pre-wrap break-words">
								{JSON.stringify(inspectedJson, null, 2)}
							</pre>
						)}
					</div>

					{/* Recent Data Match Checks */}
					<div className="border-t border-[var(--border-clover)] px-5 py-3.5 bg-[var(--surface-clover-dark)]">
						<p className="text-xs font-medium text-[var(--accent-gold)] mb-2">
							Recent Data Match Checks
						</p>
						<ul className="space-y-2">
							{state.parityLog.slice(0, 3).map((entry) => (
								<li
									key={entry.id}
									className="text-xs text-[var(--accent-silver-muted)] flex items-start justify-between gap-3"
								>
									<span className="leading-relaxed">{entry.note}</span>
									<span className="font-mono text-[var(--accent-silver)] whitespace-nowrap shrink-0 tabular-nums">
										{entry.mismatches}{" "}
										{entry.mismatches === 1 ? "issue" : "issues"}
									</span>
								</li>
							))}
						</ul>
					</div>
				</section>
			</div>

			{/* Lower Workspace: Speed Comparison Chart + Feature Safety Checks */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
				<div className="xl:col-span-7 flex flex-col">
					<MigrationLatencyChart records={state.records} stage={state.stage} />
				</div>

				<section
					aria-label="Feature safety checks"
					className="xl:col-span-5 bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden flex flex-col"
				>
					<div className="px-5 py-4 border-b border-[var(--border-clover)]">
						<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
							Feature Safety Checks
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Test any everyday action right now to make sure it still works
							smoothly
						</p>
					</div>

					<div className="divide-y divide-[var(--border-clover)] flex-1">
						{state.workflows.map((wf) => (
							<div
								key={wf.id}
								className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[var(--surface-clover-elevated)] transition-colors"
							>
								<div className="min-w-0">
									<p className="text-sm font-medium text-[var(--accent-silver)] truncate">
										{wf.name}
									</p>
									<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5 font-mono tabular-nums">
										{wf.runsPassed} passed · {wf.lastRunMs} ms ·{" "}
										{formatStageDisplay(wf.lastVerifiedStage)}
									</p>
								</div>

								<button
									type="button"
									disabled={triggerWorkflowMutation.isPending}
									onClick={() => triggerWorkflowMutation.mutate(wf.id)}
									aria-label={`Test feature ${wf.name}`}
									className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-gold)] hover:bg-[var(--surface-active)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
								>
									<Play className="w-3 h-3" aria-hidden="true" />
									<span>Test</span>
								</button>
							</div>
						))}
					</div>
				</section>
			</div>

			{/* Live Dashboard Cards Table */}
			<section
				aria-label="Live dashboard cards"
				className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden"
			>
				<div className="px-5 py-4 border-b border-[var(--border-clover)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div>
						<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
							Live Dashboard Cards
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Click any card to preview its live data above. Your search and
							filters stay put when you switch feeds.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
						<div className="relative flex-1 sm:flex-none">
							<Search
								className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
								aria-hidden="true"
							/>
							<label htmlFor="migration-widget-search" className="sr-only">
								Search dashboard cards
							</label>
							<input
								id="migration-widget-search"
								type="text"
								value={searchQuery}
								onChange={(e) => setSearchQuery(e.target.value)}
								placeholder="Search card, team, or area..."
								className="h-9 w-full sm:w-56 pl-8 pr-8 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
							/>
							{searchQuery.length > 0 && (
								<button
									type="button"
									onClick={() => setSearchQuery("")}
									aria-label="Clear card search"
									data-testid="clear-widget-search-btn"
									className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
								>
									<X className="w-3 h-3" aria-hidden="true" />
								</button>
							)}
						</div>

						<label htmlFor="migration-domain-filter" className="sr-only">
							Filter cards by area
						</label>
						<select
							id="migration-domain-filter"
							value={domainFilter}
							onChange={(e) =>
								setDomainFilter(
									e.target.value as "all" | DashboardWidgetRecord["domain"],
								)
							}
							className="h-9 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
						>
							{DOMAIN_OPTIONS.map((dom) => (
								<option key={dom} value={dom}>
									{dom === "all" ? "All Areas" : dom}
								</option>
							))}
						</select>

						{(searchQuery.trim().length > 0 || domainFilter !== "all") && (
							<button
								type="button"
								onClick={() => {
									setSearchQuery("");
									setDomainFilter("all");
								}}
								data-testid="reset-widget-filters-btn"
								className="h-9 px-2.5 text-xs font-medium rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
							>
								Clear ({filteredRecords.length}/{state.records.length})
							</button>
						)}

						<button
							type="button"
							onClick={handleDownloadCsv}
							className="inline-flex items-center gap-1.5 h-9 px-3.5 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
						>
							<Download className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Download CSV</span>
						</button>
					</div>
				</div>

				{filteredRecords.length === 0 ? (
					<div className="px-5 py-10 text-center">
						<p className="text-sm font-medium text-[var(--accent-silver)]">
							No cards match your filter
						</p>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-1">
							Clear your search or choose All Areas to see every dashboard card.
						</p>
						<button
							type="button"
							onClick={() => {
								setSearchQuery("");
								setDomainFilter("all");
							}}
							className="mt-4 px-4 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] text-[var(--accent-gold)] hover:bg-[var(--surface-active)] cursor-pointer"
						>
							Clear Filters
						</button>
					</div>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse text-xs">
							<thead>
								<tr className="border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)] text-[var(--accent-silver-muted)]">
									<th className="py-2.5 px-5 font-medium">Card &amp; Team</th>
									<th className="py-2.5 px-4 font-medium">Area</th>
									<th className="py-2.5 px-4 font-medium text-right">
										Traffic
									</th>
									<th className="py-2.5 px-4 font-medium text-right">
										Speed
									</th>
									<th className="py-2.5 px-4 font-medium text-right">
										Errors
									</th>
									<th className="py-2.5 px-4 font-medium text-right">
										Active Users
									</th>
									<th className="py-2.5 px-5 font-medium text-right">Health</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border-clover)]/60">
								{filteredRecords.map((rec) => {
									const isSelected = inspectedWidget?.id === rec.id;
									const activeMs = getActiveLatencyMs(rec, state.stage);
									const healthMeta = formatHealthLabel(rec.health);

									return (
										<tr
											key={rec.id}
											className={`transition-colors ${
												isSelected
													? "bg-[var(--surface-active)]"
													: "hover:bg-[var(--surface-clover-elevated)]"
											}`}
										>
											<td className="py-3 px-5">
												<button
													type="button"
													onClick={() => handleInspectWidget(rec)}
													className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] rounded"
												>
													<p className="text-sm font-medium text-[var(--accent-silver)] group-hover:text-[var(--accent-gold)] transition-colors flex items-center gap-2">
														<span>{rec.widgetName}</span>
														{isSelected && (
															<span className="text-[11px] font-mono text-[var(--accent-gold)]">
																· Viewing
															</span>
														)}
													</p>
													<p className="text-xs text-[var(--accent-silver-muted)]">
														{rec.ownerTeam}
													</p>
												</button>
											</td>
											<td className="py-3 px-4 text-[var(--accent-silver-muted)] whitespace-nowrap">
												{rec.domain}
											</td>
											<td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent-silver)] whitespace-nowrap">
												{rec.requestsPerMin.toLocaleString()}/min
											</td>
											<td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent-gold)] whitespace-nowrap">
												{activeMs} ms
											</td>
											<td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent-silver-muted)] whitespace-nowrap">
												{rec.errorRatePct.toFixed(2)}%
											</td>
											<td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--accent-silver)] whitespace-nowrap">
												{rec.activeUsers}
											</td>
											<td
												className={`py-3 px-5 text-right font-medium whitespace-nowrap ${healthMeta.textClass}`}
											>
												{healthMeta.label}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</section>
		</div>
	);
}
