import { useMemo, useState } from "react";
import {
	CheckCircle2,
	Clock,
	Copy,
	Download,
	ExternalLink,
	FileSpreadsheet,
	FileText,
	GitBranch,
	GitFork,
	Layers,
	Link2,
	RefreshCw,
	ShieldCheck,
	Sparkles,
} from "lucide-react";
import {
	buildFamilyTreeGraph,
	buildLinkTreeByRelation,
	buildMicrosoftPlannerCsv,
	buildMicrosoftTeamsMarkdown,
	buildMicrosoftWordHtml,
	computePlanMetrics,
	exportToMicrosoftExcel,
	RELATION_METADATA,
	WORKFLOW_RELATION_ORDER,
	type LinkTreeConnection,
	type PlanTaskNode,
	type TaskStatus,
	type WorkflowRelation,
} from "../../lib/familyTreeEngine";

interface FamilyLinkTreeViewProps {
	sourceCsvPath: string;
	tasks: PlanTaskNode[];
	connections: LinkTreeConnection[];
	lastRecheckedAt: string | null;
	rechecking: boolean;
	onUpdateTaskStatus: (taskId: string, status: TaskStatus) => Promise<void>;
	onRecheckConnections: () => Promise<void>;
}

type WorkspaceTab = "family-tree" | "link-tree" | "connections-audit";

function triggerBlobDownload(
	content: string,
	mimeType: string,
	filename: string,
): void {
	const blob = new Blob([content], { type: mimeType });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	document.body.appendChild(anchor);
	anchor.click();
	document.body.removeChild(anchor);
	setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getRelationAccentClasses(relation: WorkflowRelation): {
	badge: string;
	border: string;
	text: string;
} {
	const accent = RELATION_METADATA[relation].accent;
	if (accent === "gold") {
		return {
			badge:
				"bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/55 text-[var(--accent-gold)]",
			border: "border-[var(--accent-gold-rich)]/40",
			text: "text-[var(--accent-gold)]",
		};
	}
	if (accent === "copper") {
		return {
			badge:
				"bg-[var(--surface-active)] border border-[var(--accent-copper)]/55 text-[var(--accent-copper)]",
			border: "border-[var(--accent-copper)]/45",
			text: "text-[var(--accent-copper)]",
		};
	}
	return {
		badge:
			"bg-[var(--surface-clover-secondary)] border border-[var(--accent-silver-muted)]/45 text-[var(--accent-silver)]",
		border: "border-[var(--accent-silver-muted)]/35",
		text: "text-[var(--accent-silver)]",
	};
}

function getStatusBadgeClasses(status: TaskStatus): string {
	if (status === "Done") {
		return "bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/65 text-[var(--accent-gold)]";
	}
	if (status === "In progress") {
		return "bg-[var(--surface-active)] border border-[var(--accent-copper)]/60 text-[var(--accent-copper)]";
	}
	return "bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] text-[var(--accent-silver-muted)]";
}

function formatCheckedTimestamp(iso: string | null): string {
	if (!iso) return "Not rechecked yet";
	const parsed = new Date(iso);
	if (Number.isNaN(parsed.getTime())) return iso;
	return parsed.toLocaleString(undefined, {
		year: "numeric",
		month: "short",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
	});
}

export function FamilyLinkTreeView({
	sourceCsvPath,
	tasks,
	connections,
	lastRecheckedAt,
	rechecking,
	onUpdateTaskStatus,
	onRecheckConnections,
}: FamilyLinkTreeViewProps) {
	const [activeTab, setActiveTab] = useState<WorkspaceTab>("family-tree");
	const [relationFilter, setRelationFilter] = useState<
		"all" | WorkflowRelation
	>("all");
	const [selectedTaskId, setSelectedTaskId] = useState<string>("P06");
	const [exportFeedback, setExportFeedback] = useState<string | null>(null);
	const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

	const graph = useMemo(() => buildFamilyTreeGraph(tasks), [tasks]);
	const linkGroups = useMemo(
		() => buildLinkTreeByRelation(tasks, connections),
		[tasks, connections],
	);
	const metrics = useMemo(
		() => computePlanMetrics(tasks, connections),
		[tasks, connections],
	);

	const selectedTask = useMemo(
		() => tasks.find((t) => t.id === selectedTaskId) ?? tasks[0] ?? null,
		[tasks, selectedTaskId],
	);

	const selectedTaskConnections = useMemo(() => {
		if (!selectedTask) return [];
		return connections.filter((c) => c.taskIds.includes(selectedTask.id));
	}, [connections, selectedTask]);

	const visibleLinkGroups = useMemo(
		() =>
			relationFilter === "all"
				? linkGroups
				: linkGroups.filter((g) => g.relation === relationFilter),
		[linkGroups, relationFilter],
	);

	const visibleAuditConnections = useMemo(
		() =>
			relationFilter === "all"
				? connections
				: connections.filter((c) => c.relation === relationFilter),
		[connections, relationFilter],
	);

	const matchesFilter = (task: PlanTaskNode) =>
		relationFilter === "all" || task.relation === relationFilter;

	const showExportNotice = (message: string) => {
		setExportFeedback(message);
	};

	const handleDownloadExcel = () => {
		exportToMicrosoftExcel(tasks, connections);
		showExportNotice(
			"Exported 4-sheet Microsoft Excel workbook (.xlsx): Tasks P01-P11, Family Tree Lineage, Microsoft Planner, and Connections Audit.",
		);
	};

	const handleDownloadWord = () => {
		const html = buildMicrosoftWordHtml(tasks, connections, lastRecheckedAt);
		triggerBlobDownload(
			html,
			"application/msword;charset=utf-8",
			"HuggingFace_FamilyTree_Microsoft_Handover.doc",
		);
		showExportNotice(
			"Exported Microsoft Word handover document (.doc) with Family Tree hierarchy, Definition of Done table, and P11 Connection Audit.",
		);
	};

	const handleDownloadPlannerCsv = () => {
		const csv = buildMicrosoftPlannerCsv(tasks);
		triggerBlobDownload(
			csv,
			"text/csv;charset=utf-8",
			"HuggingFace_Microsoft_Planner_Import.csv",
		);
		showExportNotice(
			"Exported Microsoft Planner / Excel UTF-8 BOM plan (.csv) with buckets, predecessors, and effort hours.",
		);
	};

	const handleCopyOrDownloadTeamsMd = async () => {
		const markdown = buildMicrosoftTeamsMarkdown(
			tasks,
			connections,
			lastRecheckedAt,
		);
		triggerBlobDownload(
			markdown,
			"text/markdown;charset=utf-8",
			"HuggingFace_OneNote_Teams_Handover.md",
		);
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(markdown);
				showExportNotice(
					"Downloaded OneNote / Teams brief (.md) and copied Markdown to clipboard.",
				);
				return;
			}
		} catch {
			// Fallback notice when clipboard access is unavailable
		}
		showExportNotice(
			"Downloaded Microsoft OneNote / Teams handover guide (.md).",
		);
	};

	const handleChangeStatus = async (taskId: string, status: TaskStatus) => {
		setUpdatingTaskId(taskId);
		try {
			await onUpdateTaskStatus(taskId, status);
		} finally {
			setUpdatingTaskId(null);
		}
	};

	const renderTreeNodeCard = (task: PlanTaskNode, isFork = false) => {
		const isSelected = selectedTask?.id === task.id;
		const isDimmed = !matchesFilter(task);
		const accent = getRelationAccentClasses(task.relation);

		return (
			<button
				key={task.id}
				type="button"
				onClick={() => setSelectedTaskId(task.id)}
				aria-pressed={isSelected}
				className={`w-full text-left rounded-xl p-4 border card-clover-interactive cursor-pointer transition-all ${
					isSelected
						? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)] shadow-[0_0_0_1px_rgba(217,167,62,0.5),0_10px_28px_-12px_rgba(217,167,62,0.35)]"
						: "surface-clover-elevated"
				} ${isDimmed ? "opacity-40" : "opacity-100"}`}
			>
				<div className="flex items-center justify-between gap-2 mb-2">
					<div className="flex items-center gap-2 min-w-0">
						<span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-[var(--surface-control)] border border-[var(--accent-gold-rich)]/45 text-[var(--accent-gold)]">
							{task.id}
						</span>
						<span
							className={`text-[11px] font-medium px-2 py-0.5 rounded ${accent.badge}`}
						>
							{RELATION_METADATA[task.relation].shortLabel}
						</span>
						{isFork && (
							<span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded bg-[var(--surface-critical)] border border-[var(--accent-copper)]/60 text-[var(--accent-copper)]">
								<GitFork className="w-3 h-3" aria-hidden="true" />
								Fork
							</span>
						)}
					</div>
					<span className="font-mono text-xs text-[var(--accent-silver-muted)] tabular-nums shrink-0">
						{task.effortHours}h
					</span>
				</div>

				<p className="text-sm font-semibold text-[var(--accent-silver)] leading-snug mb-1.5">
					{task.title}
				</p>

				<p className="text-xs text-[var(--accent-silver-muted)] line-clamp-2 mb-3">
					{task.toolsRaw}
				</p>

				<div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-clover)] text-[11px]">
					<span className="text-[var(--accent-silver-muted)] truncate">
						{task.bucket}
					</span>
					<span
						className={`px-2 py-0.5 rounded font-medium shrink-0 ${getStatusBadgeClasses(task.status)}`}
					>
						{task.status}
					</span>
				</div>
			</button>
		);
	};

	return (
		<div className="space-y-7">
			{/* Hero Header & KPI Strip */}
			<section className="relative rounded-2xl border border-[var(--border-clover-strong)] bg-[var(--surface-clover-dark)] overflow-hidden">
				<div className="h-px w-full metallic-hairline" aria-hidden="true" />
				<div className="p-6 sm:p-8 space-y-6">
					<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
						<div className="space-y-3 max-w-3xl">
							<div className="flex flex-wrap items-center gap-2 text-xs font-medium tracking-wide">
								<span className="text-[var(--accent-gold)]">
									Workflow Family Tree &amp; Link Tree
								</span>
								<span className="text-[#4B4437]" aria-hidden="true">
									&middot;
								</span>
								<span className="text-[var(--accent-copper)]">
									Use &middot; Run &middot; Train &middot; Involve &middot; Review
								</span>
								<span className="text-[#4B4437]" aria-hidden="true">
									&middot;
								</span>
								<a
									href={sourceCsvPath}
									download
									className="inline-flex items-center gap-1 text-[var(--accent-silver)] hover:text-[var(--accent-gold)] underline decoration-[var(--accent-gold-rich)]/40"
								>
									Source CSV (P01-P11)
									<Download className="w-3 h-3" aria-hidden="true" />
								</a>
							</div>

							<h1 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] font-semibold tracking-tight leading-[1.1] text-[var(--accent-gold)]">
								Project Lineage, Connected Tools &amp; Microsoft Handover
							</h1>

							<p className="text-sm sm:text-base text-[var(--accent-silver-muted)] leading-relaxed">
								Structured from the 11-step Hugging Face workflow CSV (P01–P11).
								Trace every predecessor dependency from discovery and local
								execution through the P06 evaluation fork into optional training
								or Microsoft Word, Excel, Planner, OneDrive, and Teams handover.
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-2.5 shrink-0">
							<button
								type="button"
								onClick={() => void onRecheckConnections()}
								disabled={rechecking}
								className="btn-metallic-gold inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
							>
								<RefreshCw
									className={`w-4 h-4 ${rechecking ? "animate-spin" : ""}`}
									aria-hidden="true"
								/>
								{rechecking
									? "Rechecking Connections..."
									: "Recheck All Connections (P11)"}
							</button>
						</div>
					</div>

					{/* KPI Metrics Strip */}
					<div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
						<div className="surface-clover-elevated card-clover-interactive border rounded-xl p-4">
							<p className="text-xs text-[var(--accent-silver-muted)] mb-1">
								Lineage Tasks
							</p>
							<p className="font-mono text-2xl font-semibold text-[var(--accent-gold)] tabular-nums">
								{metrics.doneTasks}/{metrics.totalTasks}
							</p>
							<p className="text-[11px] text-[var(--accent-silver-muted)] mt-1">
								{metrics.inProgressTasks} in progress &middot; Fork at{" "}
								<span className="text-[var(--accent-silver)] font-mono">
									{graph.forkNodeId}
								</span>
							</p>
						</div>

						<div className="surface-clover-elevated card-clover-interactive border rounded-xl p-4">
							<p className="text-xs text-[var(--accent-silver-muted)] mb-1">
								Effort Budget
							</p>
							<p className="font-mono text-2xl font-semibold text-[var(--accent-silver)] tabular-nums">
								{metrics.totalEffortHours}h
							</p>
							<p className="text-[11px] text-[var(--accent-silver-muted)] mt-1">
								{metrics.corePathHours}h core/deploy &middot;{" "}
								<span className="text-[var(--accent-copper)]">
									{metrics.optionalTrainHours}h optional train
								</span>
							</p>
						</div>

						<div className="surface-clover-elevated card-clover-interactive border rounded-xl p-4">
							<p className="text-xs text-[var(--accent-silver-muted)] mb-1">
								Tested vs. Listed
							</p>
							<p className="font-mono text-2xl font-semibold text-[var(--accent-copper)] tabular-nums">
								{metrics.testedConnections}
								<span className="text-sm text-[var(--accent-silver-muted)] font-normal">
									{" "}
									/ {metrics.totalConnections}
								</span>
							</p>
							<p className="text-[11px] text-[var(--accent-silver-muted)] mt-1">
								{metrics.testedConnections} Tested &middot;{" "}
								{metrics.listedConnections} Listed
							</p>
						</div>

						<div className="surface-clover-elevated card-clover-interactive border rounded-xl p-4">
							<p className="text-xs text-[var(--accent-silver-muted)] mb-1">
								Last Connection Audit
							</p>
							<p className="font-mono text-sm font-semibold text-[var(--accent-gold)] mt-1.5 leading-snug">
								{formatCheckedTimestamp(lastRecheckedAt)}
							</p>
							<p className="text-[11px] text-[var(--accent-silver-muted)] mt-1">
								P11 live link &amp; asset check
							</p>
						</div>
					</div>

					{/* Microsoft Planning & Handover Output Bar */}
					<div className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] p-4 space-y-3">
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
							<div className="flex items-center gap-2">
								<Sparkles
									className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
									aria-hidden="true"
								/>
								<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
									Microsoft Planning &amp; Handover Outputs (P10)
								</h2>
							</div>
							<span className="text-xs text-[var(--accent-silver-muted)]">
								Exports live statuses, Family Tree lineage, and P11 audit dates
							</span>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
							<button
								type="button"
								onClick={handleDownloadExcel}
								className="btn-metallic-gold inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold cursor-pointer"
							>
								<FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
								Download Excel (.xlsx)
							</button>

							<button
								type="button"
								onClick={handleDownloadWord}
								className="btn-clover-secondary inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-medium cursor-pointer"
							>
								<FileText className="w-4 h-4 shrink-0 text-[var(--accent-gold)]" aria-hidden="true" />
								Download Word (.doc)
							</button>

							<button
								type="button"
								onClick={handleDownloadPlannerCsv}
								className="btn-clover-secondary inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-medium cursor-pointer"
							>
								<Download className="w-4 h-4 shrink-0 text-[var(--accent-copper)]" aria-hidden="true" />
								Microsoft Planner (.csv)
							</button>

							<button
								type="button"
								onClick={() => void handleCopyOrDownloadTeamsMd()}
								className="btn-clover-secondary inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-xs font-medium cursor-pointer"
							>
								<Copy className="w-4 h-4 shrink-0 text-[var(--accent-silver)]" aria-hidden="true" />
								OneNote / Teams (.md)
							</button>
						</div>

						{exportFeedback && (
							<div
								role="status"
								aria-live="polite"
								className="rounded-lg border border-[var(--accent-gold-rich)]/45 bg-[var(--surface-active)] px-3.5 py-2 text-xs text-[var(--accent-gold)] flex items-center justify-between gap-3"
							>
								<span>{exportFeedback}</span>
								<button
									type="button"
									onClick={() => setExportFeedback(null)}
									className="text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] underline cursor-pointer shrink-0"
								>
									Dismiss
								</button>
							</div>
						)}
					</div>
				</div>
			</section>

			{/* View Switcher & Relation Filter Bar */}
			<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div
					role="tablist"
					aria-label="Family and Link Tree views"
					className="inline-flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-1.5"
				>
					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "family-tree"}
						onClick={() => setActiveTab("family-tree")}
						className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
							activeTab === "family-tree"
								? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
								: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
						}`}
					>
						<GitBranch className="w-4 h-4" aria-hidden="true" />
						Family Tree Lineage
					</button>

					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "link-tree"}
						onClick={() => setActiveTab("link-tree")}
						className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
							activeTab === "link-tree"
								? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
								: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
						}`}
					>
						<Link2 className="w-4 h-4" aria-hidden="true" />
						Link Tree by Relation
					</button>

					<button
						type="button"
						role="tab"
						aria-selected={activeTab === "connections-audit"}
						onClick={() => setActiveTab("connections-audit")}
						className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
							activeTab === "connections-audit"
								? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
								: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
						}`}
					>
						<ShieldCheck className="w-4 h-4" aria-hidden="true" />
						Connections &amp; Recheck Audit ({metrics.totalConnections})
					</button>
				</div>

				{/* Relation Filter */}
				<div
					role="group"
					aria-label="Filter by workflow relation"
					className="flex flex-wrap items-center gap-1.5"
				>
					<button
						type="button"
						onClick={() => setRelationFilter("all")}
						className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
							relationFilter === "all"
								? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)]/65 text-[var(--accent-gold)]"
								: "bg-[var(--surface-clover-dark)] border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
						}`}
					>
						All Relations
					</button>
					{WORKFLOW_RELATION_ORDER.map((rel) => (
						<button
							key={rel}
							type="button"
							onClick={() => setRelationFilter(rel)}
							className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
								relationFilter === rel
									? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)]/65 text-[var(--accent-gold)]"
									: "bg-[var(--surface-clover-dark)] border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
							}`}
						>
							{RELATION_METADATA[rel].shortLabel}
						</button>
					))}
				</div>
			</div>

			{/* TAB 1: FAMILY TREE LINEAGE */}
			{activeTab === "family-tree" && (
				<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
					{/* Left/Main Visual Tree */}
					<div className="xl:col-span-8 space-y-6">
						{/* Core Trunk P01 -> P06 */}
						<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-5 sm:p-6 space-y-4">
							<div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border-clover)]">
								<div>
									<h2 className="text-base font-semibold text-[var(--accent-gold)]">
										Core Lineage Trunk (P01 &rarr; P06)
									</h2>
									<p className="text-xs text-[var(--accent-silver-muted)]">
										Discover, license check, dataset prep, local pretrained
										baseline, Gradio demo, and evaluation decision gate
									</p>
								</div>
								<span className="font-mono text-xs px-2.5 py-1 rounded bg-[var(--surface-clover-elevated)] border border-[var(--border-clover)] text-[var(--accent-silver)]">
									9h Trunk Path
								</span>
							</div>

							<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
								{graph.trunkNodes.map((node) =>
									renderTreeNodeCard(node, node.id === graph.forkNodeId),
								)}
							</div>
						</div>

						{/* Visual Fork Connector Banner */}
						<div className="relative flex flex-col items-center">
							<div className="w-px h-6 bg-[var(--accent-gold-rich)]/60" aria-hidden="true" />
							<div className="px-4 py-1.5 rounded-full border border-[var(--accent-copper)]/60 bg-[var(--surface-active)] text-xs font-medium text-[var(--accent-copper)] flex items-center gap-2">
								<GitFork className="w-3.5 h-3.5" aria-hidden="true" />
								Decision Fork at {graph.forkNodeId}: Branch into Optional Train OR Direct Deploy &amp; Microsoft Handover
							</div>
							<div className="w-full max-w-2xl grid grid-cols-2 gap-6 mt-2" aria-hidden="true">
								<div className="flex justify-center">
									<div className="w-px h-5 bg-[var(--accent-copper)]/60" />
								</div>
								<div className="flex justify-center">
									<div className="w-px h-5 bg-[var(--accent-gold-rich)]/60" />
								</div>
							</div>
						</div>

						{/* Dual Fork Branches */}
						<div className="grid grid-cols-1 md:grid-cols-2 gap-5">
							{/* Branch A: Optional Train */}
							<div className="rounded-2xl border border-[var(--accent-copper)]/40 bg-[var(--surface-clover-dark)] p-5 space-y-3.5">
								<div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-clover)]">
									<div>
										<span className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-copper)]">
											Branch A &middot; Optional Train
										</span>
										<h3 className="text-sm font-semibold text-[var(--accent-silver)] mt-0.5">
											Fine-Tuning &amp; Compute Gate (P07 &rarr; P08)
										</h3>
									</div>
									<span className="font-mono text-xs px-2 py-0.5 rounded bg-[var(--surface-active)] border border-[var(--accent-copper)]/50 text-[var(--accent-copper)]">
										4h
									</span>
								</div>

								<div className="space-y-3">
									{graph.optionalTrainNodes.map((node, idx) => (
										<div key={node.id} className="space-y-2">
											{idx > 0 && (
												<div className="flex items-center gap-2 pl-4 text-[11px] text-[var(--accent-copper)] font-mono">
													<span>&darr;</span>
													<span>Predecessor: {node.predecessorId}</span>
												</div>
											)}
											{renderTreeNodeCard(node)}
										</div>
									))}
								</div>
							</div>

							{/* Branch B: Deploy, Microsoft Handover & Review */}
							<div className="rounded-2xl border border-[var(--accent-gold-rich)]/45 bg-[var(--surface-clover-dark)] p-5 space-y-3.5">
								<div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--border-clover)]">
									<div>
										<span className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-gold)]">
											Branch B &middot; Involve &amp; Review
										</span>
										<h3 className="text-sm font-semibold text-[var(--accent-silver)] mt-0.5">
											Deploy, Microsoft Handover &amp; Audit (P09 &rarr; P11)
										</h3>
									</div>
									<span className="font-mono text-xs px-2 py-0.5 rounded bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/55 text-[var(--accent-gold)]">
										3h
									</span>
								</div>

								<div className="space-y-3">
									{graph.deployHandoverNodes.map((node, idx) => (
										<div key={node.id} className="space-y-2">
											{idx > 0 && (
												<div className="flex items-center gap-2 pl-4 text-[11px] text-[var(--accent-gold)] font-mono">
													<span>&darr;</span>
													<span>Predecessor: {node.predecessorId}</span>
												</div>
											)}
											{renderTreeNodeCard(node)}
										</div>
									))}
								</div>
							</div>
						</div>
					</div>

					{/* Right Sticky Task Inspector */}
					<aside
						aria-label="Selected task details"
						className="xl:col-span-4 rounded-2xl border border-[var(--border-clover-strong)] bg-[var(--surface-clover-dark)] p-5 sm:p-6 space-y-5 xl:sticky xl:top-6"
					>
						{selectedTask ? (
							<>
								<div className="flex items-start justify-between gap-3 pb-4 border-b border-[var(--border-clover)]">
									<div className="space-y-1.5">
										<div className="flex items-center gap-2">
											<span className="font-mono text-sm font-semibold px-2.5 py-0.5 rounded bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/60 text-[var(--accent-gold)]">
												{selectedTask.id}
											</span>
											<span className="text-xs text-[var(--accent-silver-muted)]">
												{selectedTask.bucket}
											</span>
										</div>
										<h2 className="text-lg font-semibold text-[var(--accent-silver)] leading-snug">
											{selectedTask.title}
										</h2>
									</div>
									<span className="font-mono text-sm font-semibold text-[var(--accent-gold)] shrink-0">
										{selectedTask.effortHours}h
									</span>
								</div>

								{/* Status Selector */}
								<div className="space-y-2">
									<span className="block text-xs font-medium text-[var(--accent-silver-muted)]">
										Task Progress Status
									</span>
									<div className="grid grid-cols-3 gap-2">
										{(
											["Not started", "In progress", "Done"] as TaskStatus[]
										).map((statusOption) => {
											const active = selectedTask.status === statusOption;
											return (
												<button
													key={statusOption}
													type="button"
													disabled={updatingTaskId === selectedTask.id}
													onClick={() =>
														void handleChangeStatus(
															selectedTask.id,
															statusOption,
														)
													}
													className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
														active
															? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)] text-[var(--accent-gold)]"
															: "bg-[var(--surface-control)] border-[var(--border-clover)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
													}`}
												>
													{statusOption}
												</button>
											);
										})}
									</div>
								</div>

								{/* Definition of Done */}
								<div className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-4 space-y-1.5">
									<div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-gold)]">
										<CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
										Definition of Done
									</div>
									<p className="text-sm text-[var(--accent-silver)] leading-relaxed">
										{selectedTask.definitionOfDone}
									</p>
								</div>

								{/* Lineage & Metadata */}
								<div className="grid grid-cols-2 gap-3 text-xs">
									<div className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] p-3">
										<p className="text-[var(--accent-silver-muted)] mb-1">
											Predecessor
										</p>
										<p className="font-mono font-semibold text-[var(--accent-silver)]">
											{selectedTask.predecessorId ?? "Root (Start)"}
										</p>
									</div>
									<div className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] p-3">
										<p className="text-[var(--accent-silver-muted)] mb-1">
											Relation Group
										</p>
										<p className="font-semibold text-[var(--accent-copper)]">
											{RELATION_METADATA[selectedTask.relation].label}
										</p>
									</div>
								</div>

								{/* Tools Involved */}
								<div className="space-y-2">
									<h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-silver-muted)]">
										Tools Involved
									</h3>
									<div className="flex flex-wrap gap-1.5">
										{selectedTask.tools.map((tool) => (
											<span
												key={tool}
												className="px-2.5 py-1 rounded-md text-xs bg-[var(--surface-clover-elevated)] border border-[var(--border-clover)] text-[var(--accent-silver)]"
											>
												{tool}
											</span>
										))}
									</div>
								</div>

								{/* Connected Links for This Task */}
								<div className="space-y-2.5 pt-2 border-t border-[var(--border-clover)]">
									<h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-silver-muted)]">
										Connected Services &amp; Links ({selectedTaskConnections.length})
									</h3>
									<div className="space-y-2">
										{selectedTaskConnections.map((conn) => (
											<a
												key={conn.id}
												href={conn.url}
												target={
													conn.url.startsWith("http") ? "_blank" : undefined
												}
												rel={
													conn.url.startsWith("http")
														? "noopener noreferrer"
														: undefined
												}
												className="block rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] hover:border-[var(--accent-gold-rich)]/60 p-3 transition-colors"
											>
												<div className="flex items-center justify-between gap-2">
													<span className="text-xs font-semibold text-[var(--accent-silver)] flex items-center gap-1.5">
														{conn.name}
														<ExternalLink
															className="w-3 h-3 text-[var(--accent-gold)] shrink-0"
															aria-hidden="true"
														/>
													</span>
													<span
														className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded shrink-0 ${
															conn.status === "tested"
																? "bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/60 text-[var(--accent-gold)]"
																: "bg-[var(--surface-active)] border border-[var(--accent-copper)]/55 text-[var(--accent-copper)]"
														}`}
													>
														{conn.status}
													</span>
												</div>
												<p className="text-[11px] text-[var(--accent-silver-muted)] mt-1">
													{conn.notes}
												</p>
											</a>
										))}
									</div>
								</div>
							</>
						) : null}
					</aside>
				</div>
			)}

			{/* TAB 2: LINK TREE BY RELATION */}
			{activeTab === "link-tree" && (
				<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
					{visibleLinkGroups.map((group) => {
						const accent = getRelationAccentClasses(group.relation);
						return (
							<section
								key={group.relation}
								className={`rounded-2xl border ${accent.border} bg-[var(--surface-clover-dark)] p-5 flex flex-col gap-4 card-clover-interactive`}
							>
								<div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-clover)]">
									<div>
										<span
											className={`inline-block text-[11px] font-mono uppercase px-2 py-0.5 rounded mb-1.5 ${accent.badge}`}
										>
											{RELATION_METADATA[group.relation].shortLabel}
										</span>
										<h2 className="text-base font-semibold text-[var(--accent-silver)]">
											{group.label}
										</h2>
										<p className="text-xs text-[var(--accent-silver-muted)] mt-1">
											{group.subtitle}
										</p>
									</div>
									<span className="font-mono text-xs text-[var(--accent-gold)] shrink-0">
										{group.totalHours}h
									</span>
								</div>

								{/* Tasks in this relation */}
								<div className="space-y-2">
									<p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-silver-muted)] flex items-center gap-1.5">
										<Layers className="w-3.5 h-3.5" aria-hidden="true" />
										Workflow Steps ({group.tasks.length})
									</p>
									<div className="space-y-2">
										{group.tasks.map((task) => (
											<button
												key={task.id}
												type="button"
												onClick={() => {
													setSelectedTaskId(task.id);
													setActiveTab("family-tree");
												}}
												className="w-full text-left rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] hover:border-[var(--accent-gold-rich)]/55 p-3 transition-colors cursor-pointer"
											>
												<div className="flex items-center justify-between gap-2">
													<span className="font-mono text-xs font-semibold text-[var(--accent-gold)]">
														{task.id}
													</span>
													<span className="text-[11px] text-[var(--accent-silver-muted)] font-mono">
														{task.effortHours}h &middot; {task.status}
													</span>
												</div>
												<p className="text-xs font-medium text-[var(--accent-silver)] mt-1">
													{task.title}
												</p>
											</button>
										))}
									</div>
								</div>

								{/* Connected Links Tree */}
								<div className="space-y-2 pt-2 border-t border-[var(--border-clover)] mt-auto">
									<p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-silver-muted)] flex items-center gap-1.5">
										<Link2 className="w-3.5 h-3.5" aria-hidden="true" />
										Connected Tools &amp; Links ({group.connections.length})
									</p>
									<div className="space-y-2">
										{group.connections.map((conn) => (
											<a
												key={conn.id}
												href={conn.url}
												target={
													conn.url.startsWith("http") ? "_blank" : undefined
												}
												rel={
													conn.url.startsWith("http")
														? "noopener noreferrer"
														: undefined
												}
												className="block rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] hover:border-[var(--accent-gold-rich)]/60 p-3 transition-colors"
											>
												<div className="flex items-center justify-between gap-2">
													<span className="text-xs font-semibold text-[var(--accent-silver)] flex items-center gap-1.5">
														{conn.name}
														<ExternalLink
															className="w-3 h-3 text-[var(--accent-gold)] shrink-0"
															aria-hidden="true"
														/>
													</span>
													<span
														className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded shrink-0 ${
															conn.status === "tested"
																? "bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/60 text-[var(--accent-gold)]"
																: "bg-[var(--surface-active)] border border-[var(--accent-copper)]/55 text-[var(--accent-copper)]"
														}`}
													>
														{conn.status}
													</span>
												</div>
												<div className="flex flex-wrap items-center gap-1.5 mt-1.5">
													{conn.taskIds.slice(0, 5).map((tid) => (
														<span
															key={tid}
															className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-clover-elevated)] text-[var(--accent-silver-muted)]"
														>
															{tid}
														</span>
													))}
													{conn.taskIds.length > 5 && (
														<span className="font-mono text-[10px] text-[var(--accent-silver-muted)]">
															+{conn.taskIds.length - 5} more
														</span>
													)}
												</div>
											</a>
										))}
									</div>
								</div>
							</section>
						);
					})}
				</div>
			)}

			{/* TAB 3: CONNECTIONS & RECHECK AUDIT (P11) */}
			{activeTab === "connections-audit" && (
				<section className="rounded-2xl border border-[var(--border-clover-strong)] bg-[var(--surface-clover-dark)] p-5 sm:p-6 space-y-5">
					<div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[var(--border-clover)]">
						<div>
							<h2 className="text-lg font-semibold text-[var(--accent-gold)]">
								P11 Connection Audit: Tested vs. Listed Status
							</h2>
							<p className="text-xs sm:text-sm text-[var(--accent-silver-muted)] mt-1">
								Live verification tests local CSV assets, Express backend APIs,
								and HTTPS reachability of official Hugging Face and Microsoft
								documentation while preserving account-gated services as Listed.
							</p>
						</div>
						<div className="flex items-center gap-3 shrink-0">
							<div className="text-right">
								<p className="text-[11px] text-[var(--accent-silver-muted)]">
									Last Rechecked
								</p>
								<p
									data-testid="audit-last-checked"
									className="font-mono text-xs font-semibold text-[var(--accent-silver)]"
								>
									{formatCheckedTimestamp(lastRecheckedAt)}
								</p>
							</div>
							<button
								type="button"
								onClick={() => void onRecheckConnections()}
								disabled={rechecking}
								className="btn-metallic-gold inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-60"
							>
								<RefreshCw
									className={`w-3.5 h-3.5 ${rechecking ? "animate-spin" : ""}`}
									aria-hidden="true"
								/>
								{rechecking ? "Checking..." : "Run Live Recheck"}
							</button>
						</div>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse text-xs">
							<thead>
								<tr className="border-b border-[var(--border-clover)] text-[var(--accent-gold)] font-mono uppercase text-[11px]">
									<th className="py-3 pr-4">Connection / Tool</th>
									<th className="py-3 pr-4">Relation</th>
									<th className="py-3 pr-4">Tasks</th>
									<th className="py-3 pr-4">Verification</th>
									<th className="py-3 pr-4">HTTP / Latency</th>
									<th className="py-3 pr-4">Checked At</th>
									<th className="py-3">Audit Notes</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#1D1B17]">
								{visibleAuditConnections.map((conn) => (
									<tr
										key={conn.id}
										className="hover:bg-[var(--surface-clover-secondary)] transition-colors"
									>
										<td className="py-3.5 pr-4 align-top">
											<a
												href={conn.url}
												target={
													conn.url.startsWith("http") ? "_blank" : undefined
												}
												rel={
													conn.url.startsWith("http")
														? "noopener noreferrer"
														: undefined
												}
												className="font-semibold text-[var(--accent-silver)] hover:text-[var(--accent-gold)] inline-flex items-center gap-1.5"
											>
												{conn.name}
												<ExternalLink
													className="w-3 h-3 text-[var(--accent-gold-rich)] shrink-0"
													aria-hidden="true"
												/>
											</a>
											<p className="text-[11px] text-[var(--accent-silver-muted)] mt-0.5">
												{conn.category}
											</p>
										</td>
										<td className="py-3.5 pr-4 align-top">
											<span
												className={`inline-block px-2 py-0.5 rounded text-[11px] font-medium ${getRelationAccentClasses(conn.relation).badge}`}
											>
												{RELATION_METADATA[conn.relation].shortLabel}
											</span>
										</td>
										<td className="py-3.5 pr-4 align-top font-mono text-[11px] text-[var(--accent-silver-muted)]">
											{conn.taskIds.join(", ")}
										</td>
										<td className="py-3.5 pr-4 align-top">
											<span
												className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-mono text-[11px] font-semibold uppercase ${
													conn.status === "tested"
														? "bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/65 text-[var(--accent-gold)]"
														: conn.status === "unreachable"
															? "bg-[var(--surface-critical)] border border-[var(--accent-copper)] text-[var(--accent-copper)]"
															: "bg-[var(--surface-clover-secondary)] border border-[var(--accent-silver-muted)]/40 text-[var(--accent-silver)]"
												}`}
											>
												{conn.status === "tested"
													? "Tested"
													: conn.status === "unreachable"
														? "Unreachable"
														: "Listed"}
											</span>
										</td>
										<td className="py-3.5 pr-4 align-top font-mono text-[11px] text-[var(--accent-silver-muted)] tabular-nums">
											{conn.httpStatus !== null
												? `HTTP ${conn.httpStatus} · ${conn.latencyMs ?? 0}ms`
												: "Manual / N/A"}
										</td>
										<td className="py-3.5 pr-4 align-top font-mono text-[11px] text-[var(--accent-silver-muted)] whitespace-nowrap">
											<span className="inline-flex items-center gap-1">
												<Clock className="w-3 h-3" aria-hidden="true" />
												{formatCheckedTimestamp(conn.checkedAt)}
											</span>
										</td>
										<td className="py-3.5 align-top text-[var(--accent-silver-muted)] max-w-xs leading-relaxed">
											{conn.notes}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</section>
			)}
		</div>
	);
}
