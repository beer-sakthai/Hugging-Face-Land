import { useState } from "react";
import { Check, Copy, Sparkles, X } from "lucide-react";
import type {
	OpsTriageAction,
	OpsTriageResponse,
} from "../../lib/aiWorkspaceEngine";
import { CapitalModelingView } from "../bizops/CapitalModelingView";
import { DocsPrBacklogView } from "../bizops/DocsPrBacklogView";
import { McpContextAggregatorView } from "../bizops/McpContextAggregatorView";
import { PipelineDiscrepancyView } from "../bizops/PipelineDiscrepancyView";
import { TerritoryCapacitySyncView } from "../bizops/TerritoryCapacitySyncView";
import { BugBacklogAuditView } from "../audit/BugBacklogAuditView";
import { FeatureRemovalView } from "../audit/FeatureRemovalView";
import { LegacyDecommissionView } from "../audit/LegacyDecommissionView";
import { SchedulerCallGraphView } from "../audit/SchedulerCallGraphView";
import { FlakeTriageAndBenchmarks } from "./FlakeTriageAndBenchmarks";
import { CombinatorialCiView } from "./CombinatorialCiView";
import { MobileAdbRecoveryView } from "./MobileAdbRecoveryView";
import { CanvasAudioLabView } from "./CanvasAudioLabView";
import { HfShipScaleView } from "../hf/HfShipScaleView";
import type {
	HfCloudTarget,
	HfInferenceRun,
	HfProjectIdentity,
	HfServingMode,
	HfTrainingConfig,
} from "../../lib/hfLandEngine";
import type {
	CombinatorialReport,
	FlakeRootCauseId,
	FlakeTicket,
	MobileRunRecord,
} from "../../lib/qaLabEngine";
import type {
	BugAuditTicket,
	CleanupPrStatus,
	FeatureRemovalPr,
	LegacyCallerRef,
	LegacyDecommissionPr,
	SchedulerPr,
} from "../../lib/codebaseAuditEngine";
import type {
	DiscrepancyFixState,
	DocLintError,
	DocsPrStatus,
	McpAggregatedBrief,
	McpConnector,
	McpSkillTemplate,
	PaginationSyncMode,
	TerritorySyncRunRecord,
} from "../../lib/bizOpsEngine";

export type PrimaryOpsTab =
	| "capital-modeling"
	| "docs-pr"
	| "mcp-context"
	| "pipeline-audit"
	| "territory-sync"
	| "codebase-qa";

export type CodebaseQaSubTab =
	| "bug-audit"
	| "feature-removal"
	| "legacy-decommission"
	| "scheduler-graph"
	| "flakes-cli"
	| "combinatorial-ci"
	| "mobile-adb"
	| "canvas-audio"
	| "cloud-launch";

interface QaAndShipViewProps {
	docLintErrors: DocLintError[];
	docsPrStatus: DocsPrStatus;
	mcpBriefs: McpAggregatedBrief[];
	discrepancyState: DiscrepancyFixState;
	paginationMode: PaginationSyncMode;
	territoryRuns: TerritorySyncRunRecord[];
	onToggleDocLintError: (id: string, resolved: boolean) => Promise<void>;
	onFixAllDocLintErrors: (resolved: boolean) => Promise<void>;
	onUpdateDocsPrStatus: (status: DocsPrStatus) => Promise<void>;
	onAggregateMcp: (payload: {
		skillId: McpSkillTemplate["id"];
		connectors: Array<McpConnector["id"]>;
		topicQuery: string;
	}) => Promise<void>;
	onUpdateDiscrepancyState: (
		patch: Partial<DiscrepancyFixState>,
	) => Promise<void>;
	onChangePaginationMode: (mode: PaginationSyncMode) => Promise<void>;
	onRunWeeklyTerritoryPrep: (mode: PaginationSyncMode) => Promise<void>;
	bugTickets: BugAuditTicket[];
	featurePrs: FeatureRemovalPr[];
	legacyRefs: LegacyCallerRef[];
	legacyPrs: LegacyDecommissionPr[];
	schedulerPrs: SchedulerPr[];
	onToggleBugTicket: (id: string, status: "open" | "closed") => Promise<void>;
	onBulkCloseVerifiedBugs: (action: "close" | "reopen") => Promise<void>;
	onUpdateFeaturePrStatus: (
		id: string,
		status: CleanupPrStatus,
	) => Promise<void>;
	onToggleLegacyRef: (id: string, decoupled: boolean) => Promise<void>;
	onUpdateLegacyPrStatus: (
		id: string,
		status: CleanupPrStatus,
	) => Promise<void>;
	onUpdateSchedulerPrStatus: (
		id: string,
		status: CleanupPrStatus,
	) => Promise<void>;
	flakeTickets: FlakeTicket[];
	combinatorialReports: CombinatorialReport[];
	mobileRuns: MobileRunRecord[];
	onToggleFlakeTicket: (id: string, status: "open" | "resolved") => Promise<void>;
	onBatchResolveFlakeCause: (
		rootCauseId: FlakeRootCauseId,
		status: "open" | "resolved",
	) => Promise<void>;
	onReviewCombinatorialReport: (
		id: string,
		reviewStatus: "pending-review" | "approved" | "revision-requested",
		reviewerNote: string,
	) => Promise<void>;
	onRecordMobileRun: (payload: {
		leaseExpired: boolean;
		recoveredAutomatically: boolean;
		durationSec: number;
	}) => Promise<void>;
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	servingMode: HfServingMode;
	checklistState: Record<string, boolean>;
	inferenceRuns: HfInferenceRun[];
	onUpdateCloudTarget: (cloudTarget: HfCloudTarget) => Promise<void>;
	onToggleChecklist: (itemId: string, done: boolean) => Promise<void>;
}

const PRIMARY_TABS: Array<{ id: PrimaryOpsTab; label: string }> = [
	{ id: "capital-modeling", label: "Capital Modeling" },
	{ id: "docs-pr", label: "Docs PR" },
	{ id: "mcp-context", label: "MCP Context" },
	{ id: "pipeline-audit", label: "Pipeline Audit" },
	{ id: "territory-sync", label: "Territory Sync" },
	{ id: "codebase-qa", label: "Codebase & QA" },
];

const CODEBASE_QA_TABS: Array<{ id: CodebaseQaSubTab; label: string }> = [
	{ id: "bug-audit", label: "Bug Audit" },
	{ id: "feature-removal", label: "Feature Removal" },
	{ id: "legacy-decommission", label: "Legacy Decommission" },
	{ id: "scheduler-graph", label: "Scheduler Graph" },
	{ id: "flakes-cli", label: "Flake Triage & CLI" },
	{ id: "combinatorial-ci", label: "Combinatorial CI" },
	{ id: "mobile-adb", label: "Mobile ADB" },
	{ id: "canvas-audio", label: "Canvas & Audio" },
	{ id: "cloud-launch", label: "Cloud Launch" },
];

export function QaAndShipView({
	docLintErrors,
	docsPrStatus,
	mcpBriefs,
	discrepancyState,
	paginationMode,
	territoryRuns,
	onToggleDocLintError,
	onFixAllDocLintErrors,
	onUpdateDocsPrStatus,
	onAggregateMcp,
	onUpdateDiscrepancyState,
	onChangePaginationMode,
	onRunWeeklyTerritoryPrep,
	bugTickets,
	featurePrs,
	legacyRefs,
	legacyPrs,
	schedulerPrs,
	onToggleBugTicket,
	onBulkCloseVerifiedBugs,
	onUpdateFeaturePrStatus,
	onToggleLegacyRef,
	onUpdateLegacyPrStatus,
	onUpdateSchedulerPrStatus,
	flakeTickets,
	combinatorialReports,
	mobileRuns,
	onToggleFlakeTicket,
	onBatchResolveFlakeCause,
	onReviewCombinatorialReport,
	onRecordMobileRun,
	identity,
	trainingConfig,
	servingMode,
	checklistState,
	inferenceRuns,
	onUpdateCloudTarget,
	onToggleChecklist,
}: QaAndShipViewProps) {
	const [primaryTab, setPrimaryTab] =
		useState<PrimaryOpsTab>("capital-modeling");
	const [subTab, setSubTab] = useState<CodebaseQaSubTab>("bug-audit");

	// Free-tier Gemini Ops & QA Triage Brief state
	const [triageLoading, setTriageLoading] = useState(false);
	const [triageResult, setTriageResult] = useState<OpsTriageResponse | null>(
		null,
	);
	const [triageError, setTriageError] = useState<string | null>(null);
	const [triageCopied, setTriageCopied] = useState(false);

	const handleRunOpsTriage = async (action: OpsTriageAction) => {
		setTriageLoading(true);
		setTriageError(null);
		try {
			const failedMobile = mobileRuns.filter(
				(r) => r.leaseExpired && !r.recoveredAutomatically,
			).length;
			const mobileSummary = `${mobileRuns.length} mobile ADB runs logged (${failedMobile} unrecovered lease failures), ${docLintErrors.filter((d) => !d.resolved).length} open docs lint issues, ${bugTickets.filter((b) => b.status === "open").length} open bug audit tickets.`;

			const res = await fetch("/api/ai/ops-triage", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					action,
					openFlakes: flakeTickets.map((f) => ({
						id: f.id,
						testName: f.title,
						suite: f.suite,
						failureRatePct: f.flakeRatePct,
						suspectedCause: f.ciSignature,
						status: f.status,
					})),
					legacyCallers: legacyRefs.map((ref) => ({
						filePath: ref.filePath,
						symbol: ref.targetSymbol,
						migrated: ref.decoupled,
					})),
					mobileRunsSummary: mobileSummary,
				}),
			});
			const json = (await res.json()) as OpsTriageResponse & { error?: string };
			if (!res.ok) {
				throw new Error(json.error ?? "AI triage request failed.");
			}
			setTriageResult(json);
		} catch (err) {
			setTriageResult(null);
			setTriageError((err as Error).message || "Unable to complete AI triage.");
		} finally {
			setTriageLoading(false);
		}
	};

	const handleCopyTriage = async () => {
		if (!triageResult) return;
		try {
			await navigator.clipboard.writeText(triageResult.content);
			setTriageCopied(true);
			window.setTimeout(() => setTriageCopied(false), 1800);
		} catch {
			setTriageCopied(false);
		}
	};

	return (
		<div className="space-y-6">
			{/* Workspace Header + Single-Row Primary Switcher */}
			<div className="space-y-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-950">
						Capital Modeling, Business Systems & Engineering Ops
					</h1>
					<p className="mt-1 text-sm text-slate-600 max-w-3xl">
						Switch infrastructure capital scenarios across 320 indexed programs,
						resolve 12 public docs linter errors, synthesize MCP context, audit
						SQL & concurrency discrepancies, and run cursor-paginated territory
						capacity syncs.
					</p>
				</div>

				<div className="overflow-x-auto pb-0.5">
					<div
						role="group"
						aria-label="Business systems and engineering workspaces"
						className="inline-flex flex-nowrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
					>
						{PRIMARY_TABS.map((tab) => {
							const active = primaryTab === tab.id;
							return (
								<button
									key={tab.id}
									type="button"
									onClick={() => setPrimaryTab(tab.id)}
									className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										active
											? "bg-white text-slate-950 shadow-xs"
											: "text-slate-600 hover:text-slate-950"
									}`}
								>
									{tab.label}
								</button>
							);
						})}
					</div>
				</div>
			</div>

			{/* Free-Tier Gemini Automated Ops & QA Triage Brief */}
			<section
				aria-label="AI release triage and cleanup PR brief"
				className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
			>
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-2 text-xs">
						<Sparkles
							className="w-4 h-4 text-amber-700 shrink-0"
							aria-hidden="true"
						/>
						<span className="font-semibold text-slate-950">
							AI Ops &amp; QA Triage Brief
						</span>
						<span className="font-mono text-slate-500">
							Free-tier Gemini · {flakeTickets.filter((f) => f.status === "open").length}{" "}
							open flakes ·{" "}
							{legacyRefs.filter((r) => !r.decoupled).length} pending legacy refs
						</span>
					</div>

					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							disabled={triageLoading}
							onClick={() => void handleRunOpsTriage("summarize-flakes")}
							className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-950 text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
						>
							Summarize Flake Clusters
						</button>
						<button
							type="button"
							disabled={triageLoading}
							onClick={() => void handleRunOpsTriage("draft-cleanup-pr")}
							className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-amber-700 hover:text-amber-900 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
						>
							Draft Cleanup PR
						</button>
						<button
							type="button"
							disabled={triageLoading}
							onClick={() => void handleRunOpsTriage("audit-blockers")}
							className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-amber-700 hover:text-amber-900 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
						>
							Audit Ship Blockers
						</button>
					</div>
				</div>

				{triageLoading && (
					<p
						aria-live="polite"
						className="text-xs font-medium text-amber-800 animate-pulse"
					>
						Analyzing flaky CI tickets, legacy callers, and mobile runs...
					</p>
				)}

				{triageError && (
					<div
						role="alert"
						className="p-3 rounded-lg border border-orange-300 bg-orange-50 text-xs font-medium text-orange-900"
					>
						{triageError}
					</div>
				)}

				{triageResult && (
					<div className="rounded-lg border border-amber-300/80 bg-amber-50/40 p-4 space-y-2.5">
						<div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/80 pb-2">
							<div className="flex items-center gap-2 text-xs">
								<span className="font-semibold text-slate-950">
									{triageResult.title}
								</span>
								<span className="font-mono text-amber-900">
									({triageResult.model})
								</span>
							</div>
							<div className="flex items-center gap-2">
								<button
									type="button"
									onClick={() => void handleCopyTriage()}
									className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border border-slate-300 bg-white text-slate-700 hover:text-slate-950 cursor-pointer"
								>
									{triageCopied ? (
										<Check className="w-3 h-3 text-amber-700" aria-hidden="true" />
									) : (
										<Copy className="w-3 h-3" aria-hidden="true" />
									)}
									<span>{triageCopied ? "Copied" : "Copy"}</span>
								</button>
								<button
									type="button"
									aria-label="Dismiss AI triage brief"
									onClick={() => setTriageResult(null)}
									className="p-1 text-slate-500 hover:text-slate-900 cursor-pointer"
								>
									<X className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							</div>
						</div>
						<pre className="font-sans text-xs text-slate-800 whitespace-pre-wrap leading-relaxed max-h-64 overflow-y-auto">
							{triageResult.content}
						</pre>
					</div>
				)}
			</section>

			{primaryTab === "capital-modeling" ? (
				<CapitalModelingView />
			) : primaryTab === "docs-pr" ? (
				<DocsPrBacklogView
					lintErrors={docLintErrors}
					prStatus={docsPrStatus}
					onToggleLintError={onToggleDocLintError}
					onFixAllLintErrors={onFixAllDocLintErrors}
					onUpdatePrStatus={onUpdateDocsPrStatus}
				/>
			) : primaryTab === "mcp-context" ? (
				<McpContextAggregatorView
					briefs={mcpBriefs}
					onAggregate={onAggregateMcp}
				/>
			) : primaryTab === "pipeline-audit" ? (
				<PipelineDiscrepancyView
					state={discrepancyState}
					onUpdateState={onUpdateDiscrepancyState}
				/>
			) : primaryTab === "territory-sync" ? (
				<TerritoryCapacitySyncView
					paginationMode={paginationMode}
					runs={territoryRuns}
					onChangePaginationMode={onChangePaginationMode}
					onRunWeeklyPrep={onRunWeeklyTerritoryPrep}
				/>
			) : (
				<div className="space-y-6">
					<div className="overflow-x-auto pb-0.5">
						<div
							role="group"
							aria-label="Codebase maintenance and QA sub-workspaces"
							className="inline-flex flex-nowrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
						>
							{CODEBASE_QA_TABS.map((tab) => {
								const active = subTab === tab.id;
								return (
									<button
										key={tab.id}
										type="button"
										onClick={() => setSubTab(tab.id)}
										className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											active
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										{tab.label}
									</button>
								);
							})}
						</div>
					</div>

					{subTab === "bug-audit" ? (
						<BugBacklogAuditView
							tickets={bugTickets}
							onToggleTicket={onToggleBugTicket}
							onBulkCloseVerified={onBulkCloseVerifiedBugs}
						/>
					) : subTab === "feature-removal" ? (
						<FeatureRemovalView
							prs={featurePrs}
							onUpdatePrStatus={onUpdateFeaturePrStatus}
						/>
					) : subTab === "legacy-decommission" ? (
						<LegacyDecommissionView
							refs={legacyRefs}
							prs={legacyPrs}
							onToggleRef={onToggleLegacyRef}
							onUpdatePrStatus={onUpdateLegacyPrStatus}
						/>
					) : subTab === "scheduler-graph" ? (
						<SchedulerCallGraphView
							prs={schedulerPrs}
							onUpdatePrStatus={onUpdateSchedulerPrStatus}
						/>
					) : subTab === "flakes-cli" ? (
						<FlakeTriageAndBenchmarks
							tickets={flakeTickets}
							onToggleTicket={onToggleFlakeTicket}
							onBatchResolveCause={onBatchResolveFlakeCause}
						/>
					) : subTab === "combinatorial-ci" ? (
						<CombinatorialCiView
							reports={combinatorialReports}
							onReviewReport={onReviewCombinatorialReport}
						/>
					) : subTab === "mobile-adb" ? (
						<MobileAdbRecoveryView
							mobileRuns={mobileRuns}
							onRecordRun={onRecordMobileRun}
						/>
					) : subTab === "canvas-audio" ? (
						<CanvasAudioLabView />
					) : (
						<HfShipScaleView
							identity={identity}
							trainingConfig={trainingConfig}
							servingMode={servingMode}
							checklistState={checklistState}
							inferenceRuns={inferenceRuns}
							onUpdateCloudTarget={onUpdateCloudTarget}
							onToggleChecklist={onToggleChecklist}
						/>
					)}
				</div>
			)}
		</div>
	);
}
