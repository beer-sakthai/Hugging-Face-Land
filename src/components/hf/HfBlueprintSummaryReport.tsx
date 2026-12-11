import { useMemo, useState } from "react";
import {
	AlertTriangle,
	ArrowUpRight,
	CheckCircle2,
	Download,
	FileText,
	Filter,
	Printer,
	ShieldAlert,
	X,
} from "lucide-react";
import {
	BLUEPRINT_SEVERITY_CRITERIA,
	countRowsBySeverity,
	filterBlueprintReportRows,
	formatBlueprintReportMarkdown,
	getCriticalSeverityAlertSummary,
	toggleSeveritySelection,
	type BlueprintCoverageReport,
	type BlueprintInterventionLevel,
	type BlueprintReportInterventionFilter,
	type BlueprintReportTaskRow,
	type BlueprintSeverityLevel,
} from "../../lib/blueprintCoverageReport";
import {
	BlueprintSeverityBadge,
	BlueprintSeverityCountTag,
	BlueprintSeverityFilterToggle,
	BlueprintSeverityLegend,
} from "./BlueprintSeverityLegend";

type ReportFilterMode = BlueprintReportInterventionFilter;

interface HfBlueprintSummaryReportProps {
	report: BlueprintCoverageReport;
	onInspectTaskNode: (taskId: string) => void;
	onExportSuccess?: (fileName: string) => void;
}

function formatReportDate(iso: string): string {
	const parsed = new Date(iso);
	if (Number.isNaN(parsed.getTime())) return iso;
	return parsed.toLocaleString("en-US", {
		year: "numeric",
		month: "short",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
	});
}

function getStatusMeta(level: BlueprintInterventionLevel): {
	label: string;
	textClass: string;
	barClass: string;
} {
	if (level === "immediate") {
		return {
			label: "Immediate Intervention",
			textClass: "text-red-700 font-semibold",
			barClass: "bg-red-600",
		};
	}
	if (level === "monitor") {
		return {
			label: "Monitor (50–85%)",
			textClass: "text-amber-700 font-semibold",
			barClass: "bg-amber-600",
		};
	}
	return {
		label: "Healthy (>85%)",
		textClass: "text-emerald-700 font-semibold",
		barClass: "bg-emerald-600",
	};
}



export function HfBlueprintSummaryReport({
	report,
	onInspectTaskNode,
	onExportSuccess,
}: HfBlueprintSummaryReportProps) {
	const [filterMode, setFilterMode] = useState<ReportFilterMode>("all");
	const [selectedSeverities, setSelectedSeverities] = useState<
		BlueprintSeverityLevel[]
	>([]);

	const coveredCount = report.monitorCount + report.healthyCount;

	const interventionScopedRows = useMemo(
		() =>
			filterBlueprintReportRows(report.rows, {
				interventionFilter: filterMode,
				selectedSeverities: [],
			}),
		[report.rows, filterMode],
	);

	const severityFilterCounts = useMemo(
		() => countRowsBySeverity(interventionScopedRows),
		[interventionScopedRows],
	);

	const visibleRows: BlueprintReportTaskRow[] = useMemo(
		() =>
			filterBlueprintReportRows(report.rows, {
				interventionFilter: filterMode,
				selectedSeverities,
			}),
		[report.rows, filterMode, selectedSeverities],
	);

	const visibleImmediateNodes: BlueprintReportTaskRow[] = useMemo(
		() =>
			filterBlueprintReportRows(report.immediateNodes, {
				interventionFilter: "all",
				selectedSeverities,
			}),
		[report.immediateNodes, selectedSeverities],
	);

	const selectedSeverityLabels = useMemo(
		() =>
			BLUEPRINT_SEVERITY_CRITERIA.filter((item) =>
				selectedSeverities.includes(item.severity),
			).map((item) => item.label),
		[selectedSeverities],
	);

	const criticalAlert = useMemo(
		() => getCriticalSeverityAlertSummary(report),
		[report],
	);

	const isFilteredToCriticalOnly =
		selectedSeverities.length === 1 && selectedSeverities[0] === "critical";

	const handleToggleSeverity = (severity: BlueprintSeverityLevel) => {
		setSelectedSeverities((prev) => toggleSeveritySelection(prev, severity));
	};

	const handleFocusCriticalTasks = () => {
		setFilterMode("all");
		setSelectedSeverities((prev) =>
			prev.length === 1 && prev[0] === "critical" ? [] : ["critical"],
		);
	};

	const handleClearSeverityFilter = () => {
		setSelectedSeverities([]);
	};

	const handleResetAllFilters = () => {
		setFilterMode("all");
		setSelectedSeverities([]);
	};

	const handleDownloadMarkdown = () => {
		const markdown = formatBlueprintReportMarkdown(report);
		const fileName = `blueprint-coverage-report-${report.reportId.toLowerCase()}.md`;
		const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const anchor = document.createElement("a");
		anchor.href = url;
		anchor.download = fileName;
		document.body.appendChild(anchor);
		anchor.click();
		document.body.removeChild(anchor);
		URL.revokeObjectURL(url);
		onExportSuccess?.(fileName);
	};

	const handlePrintPdf = () => {
		window.print();
	};

	return (
		<div className="space-y-5">
			{/* Report Toolbar (hidden when printing to PDF) */}
			<div className="print:hidden space-y-2.5 max-w-[980px] mx-auto">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div
						role="group"
						aria-label="Filter report task nodes by intervention status"
						className="flex flex-wrap sm:inline-flex max-w-full items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-silver)]"
					>
						<button
							type="button"
							data-testid="report-filter-all"
							aria-pressed={filterMode === "all"}
							onClick={() => setFilterMode("all")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
								filterMode === "all"
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
									: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
							}`}
						>
							All Nodes ({report.totalTasks})
						</button>
						<button
							type="button"
							data-testid="report-filter-immediate"
							aria-pressed={filterMode === "immediate"}
							onClick={() => setFilterMode("immediate")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
								filterMode === "immediate"
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
									: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
							}`}
						>
							Needs Intervention ({report.immediateCount})
						</button>
						<button
							type="button"
							data-testid="report-filter-covered"
							aria-pressed={filterMode === "covered"}
							onClick={() => setFilterMode("covered")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
								filterMode === "covered"
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
									: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
							}`}
						>
							Covered &ge;50% ({coveredCount})
						</button>
					</div>

					<div className="flex items-center gap-2 shrink-0">
						<button
							type="button"
							data-testid="report-download-md-btn"
							onClick={handleDownloadMarkdown}
							className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
						>
							<Download className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Download Report (.md)</span>
						</button>
						<button
							type="button"
							data-testid="report-print-pdf-btn"
							onClick={handlePrintPdf}
							className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
						>
							<Printer className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Print / Save PDF</span>
						</button>
					</div>
				</div>

				{/* Multi-Select Severity Level Filter Bar */}
				<div
					data-testid="report-severity-filter-bar"
					className="flex flex-wrap items-center justify-between gap-2.5"
				>
					<div className="flex flex-wrap items-center gap-2">
						<span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--accent-silver-muted)] whitespace-nowrap shrink-0">
							<Filter className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Severity</span>
						</span>

						<div
							role="group"
							aria-label="Filter tasks by severity level"
							className="inline-flex max-w-full flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-silver)]"
						>
							<button
								type="button"
								data-testid="report-severity-filter-all"
								aria-pressed={selectedSeverities.length === 0}
								onClick={handleClearSeverityFilter}
								className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
									selectedSeverities.length === 0
										? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/55"
										: "border-transparent text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] hover:bg-[var(--surface-clover-hover)]/60"
								}`}
							>
								All
							</button>

							{BLUEPRINT_SEVERITY_CRITERIA.map((item) => (
								<BlueprintSeverityFilterToggle
									key={item.severity}
									severity={item.severity}
									label={item.label}
									count={severityFilterCounts[item.severity]}
									active={selectedSeverities.includes(item.severity)}
									onToggle={handleToggleSeverity}
								/>
							))}
						</div>
					</div>

					<div className="flex items-center gap-2.5 text-xs font-mono tabular-nums text-[var(--accent-silver-muted)] shrink-0">
						<span data-testid="report-severity-filter-status">
							{selectedSeverityLabels.length > 0
								? `Showing ${visibleRows.length} of ${interventionScopedRows.length} · ${selectedSeverityLabels.join(" + ")}`
								: `All severities (${visibleRows.length} of ${report.totalTasks})`}
						</span>
						{selectedSeverities.length > 0 && (
							<button
								type="button"
								data-testid="report-severity-filter-clear"
								onClick={handleClearSeverityFilter}
								className="inline-flex items-center gap-1 px-2 py-1 text-xs font-sans font-medium rounded-md border border-[var(--border-silver)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
							>
								<X className="w-3 h-3" aria-hidden="true" />
								<span>Clear</span>
							</button>
						)}
					</div>
				</div>
			</div>

			{/* Authentic PDF-Style Archival Paper Document Sheet */}
			<article
				aria-label="Blueprint Task Coverage PDF Summary Report"
				data-testid="blueprint-pdf-report-sheet"
				className="blueprint-pdf-sheet max-w-[980px] mx-auto rounded-lg bg-[#FAF9F5] text-stone-900 border border-stone-300 dark:border-stone-700/80 shadow-[0_18px_42px_-20px_rgba(0,0,0,0.55)] px-7 py-8 sm:px-11 sm:py-10 print:shadow-none print:border-0 print:rounded-none print:max-w-none print:px-0 print:py-0"
			>
				{/* Top-of-Report Critical Severity Summary Alert */}
				{criticalAlert && (
					<div
						role="alert"
						data-testid="report-critical-summary-alert"
						className="mb-7 rounded-md border border-red-300 bg-red-50/95 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:border-red-400 print:bg-red-50"
					>
						<div className="flex items-start gap-3 min-w-0">
							<ShieldAlert
								className="w-4 h-4 text-red-700 shrink-0 mt-0.5"
								aria-hidden="true"
							/>
							<div className="min-w-0">
								<p className="text-sm font-semibold text-red-950">
									{criticalAlert.headline}
								</p>
								<p className="mt-1 text-xs text-red-900/90 leading-5">
									{criticalAlert.prompt}
								</p>
							</div>
						</div>

						<div className="print:hidden flex flex-wrap items-center gap-2 shrink-0">
							<button
								type="button"
								data-testid="report-critical-alert-filter-btn"
								aria-pressed={isFilteredToCriticalOnly}
								onClick={handleFocusCriticalTasks}
								className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 ${
									isFilteredToCriticalOnly
										? "border-red-400 bg-red-100 text-red-950 hover:bg-red-200/75"
										: "border-red-300 bg-white text-red-800 hover:bg-red-100/70"
								}`}
							>
								<span>
									{isFilteredToCriticalOnly
										? "Showing Critical · Show All"
										: `Filter Critical (${criticalAlert.criticalCount})`}
								</span>
							</button>
							<button
								type="button"
								data-testid="report-critical-alert-inspect-btn"
								onClick={() => onInspectTaskNode(criticalAlert.leadTaskId)}
								className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-red-700 text-white hover:bg-red-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-800"
							>
								<span>Address {criticalAlert.leadPhaseLabel}</span>
								<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
							</button>
						</div>
					</div>
				)}

				{/* Document Masthead */}
				<header className="flex flex-col md:flex-row md:items-start justify-between gap-6 pb-6 border-b border-stone-300">
					<div className="space-y-2 max-w-2xl">
						<div className="flex flex-wrap items-center gap-2 text-xs font-mono text-stone-600">
							<FileText className="w-3.5 h-3.5 text-stone-700" aria-hidden="true" />
							<span>Blueprint Verification Summary</span>
							<span aria-hidden="true">·</span>
							<span>{report.reportId}</span>
							<span aria-hidden="true">·</span>
							<span>{report.totalTasks} Task Nodes</span>
						</div>

						<h2 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-stone-950">
							Execution Blueprint Coverage Audit
						</h2>

						<p className="text-sm text-stone-700 leading-6">
							Comprehensive test readiness summary for{" "}
							<span className="font-mono font-medium text-stone-950">
								{report.baseModelId}
							</span>{" "}
							on dataset{" "}
							<span className="font-mono font-medium text-stone-950">
								{report.datasetId}
							</span>{" "}
							({report.fineTuneMethod} · {report.servingMode} serving).
						</p>
					</div>

					<dl className="grid grid-cols-2 md:grid-cols-1 gap-x-6 gap-y-2 text-xs md:text-right shrink-0 border-t md:border-t-0 pt-4 md:pt-0 border-stone-200">
						<div>
							<dt className="text-stone-500">Generated</dt>
							<dd className="font-mono tabular-nums font-medium text-stone-900 mt-0.5">
								{formatReportDate(report.generatedAt)}
							</dd>
						</div>
						<div>
							<dt className="text-stone-500">Workspace</dt>
							<dd className="font-mono font-medium text-stone-900 mt-0.5">
								{report.hubNamespace}
							</dd>
						</div>
					</dl>
				</header>

				{/* Executive Summary Metrics Strip */}
				<section
					aria-label="Executive coverage summary"
					className="grid grid-cols-2 lg:grid-cols-4 gap-6 py-6 border-b border-stone-200"
				>
					<div>
						<p className="text-xs font-medium text-stone-500">
							Aggregate Coverage
						</p>
						<p
							data-testid="report-overall-coverage"
							className={`mt-1.5 text-2xl font-mono font-bold tabular-nums ${
								report.overallTier === "red"
									? "text-red-700"
									: report.overallTier === "yellow"
										? "text-amber-700"
										: "text-emerald-700"
							}`}
						>
							{report.overallCoveragePct}%
						</p>
						<p className="mt-1 text-xs text-stone-600">
							{report.overallTier === "red"
								? "Below 50% critical floor"
								: report.overallTier === "yellow"
									? "Moderate · target >85%"
									: "Exceeds 85% target"}
						</p>
					</div>

					<div>
						<p className="text-xs font-medium text-stone-500">
							Immediate Intervention
						</p>
						<p
							data-testid="report-immediate-count"
							className={`mt-1.5 text-2xl font-mono font-bold tabular-nums ${
								report.immediateCount > 0 ? "text-red-700" : "text-emerald-700"
							}`}
						>
							{report.immediateCount} / {report.totalTasks}
						</p>
						<p className="mt-1 text-xs text-stone-600">
							{report.immediateCount === 0
								? "No urgent coverage gaps"
								: `${report.immediateCount === 1 ? "Node" : "Nodes"} below 50% coverage`}
						</p>
					</div>

					<div>
						<p className="text-xs font-medium text-stone-500">
							Testable File Coverage
						</p>
						<p className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-stone-950">
							{report.totalCoveredFiles} / {report.totalTestableFiles}
						</p>
						<p className="mt-1 text-xs text-stone-600 font-mono tabular-nums">
							{report.totalGeneratedSuites}{" "}
							{report.totalGeneratedSuites === 1 ? "suite" : "suites"} ·{" "}
							{report.totalPendingScenarios} queued
						</p>
					</div>

					<div>
						<p className="text-xs font-medium text-stone-500">
							Checklist &amp; Test Run
						</p>
						<p className="mt-1.5 text-2xl font-mono font-bold tabular-nums text-stone-950">
							{report.checklistCompleted} / {report.checklistTotal}
						</p>
						<p className="mt-1 text-xs text-stone-600 font-mono tabular-nums">
							{report.lastTestRun && report.lastTestRun.status !== "empty"
								? `Tests ${report.lastTestRun.passed}/${report.lastTestRun.totalTests} passed`
								: `${report.checklistPct}% verified · Run pending`}
						</p>
					</div>
				</section>

				{/* Section 1: Immediate Coverage Intervention Callout */}
				<section
					aria-label="Task nodes requiring immediate test coverage intervention"
					data-testid="report-immediate-intervention-section"
					className="py-7 border-b border-stone-200"
				>
					<div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
						<h3 className="text-base font-semibold text-stone-950">
							01. Immediate Test Coverage Intervention
						</h3>
						<span className="text-xs font-mono tabular-nums text-stone-600">
							Threshold: &lt;50% coverage
						</span>
					</div>

					{report.immediateNodes.length === 0 ? (
						<div className="rounded-md border border-emerald-200 bg-emerald-50/75 px-5 py-4 flex items-start gap-3">
							<CheckCircle2
								className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
								aria-hidden="true"
							/>
							<div className="text-sm text-emerald-950">
								<p className="font-semibold">
									No task nodes require immediate coverage intervention.
								</p>
								<p className="text-xs text-emerald-800 mt-1">
									Every blueprint phase currently meets or exceeds the 50%
									minimum test coverage threshold.
								</p>
							</div>
						</div>
					) : (
						<div className="rounded-md border border-red-200 bg-red-50/75 overflow-hidden">
							<div className="px-5 py-3.5 border-b border-red-200/90 flex flex-wrap items-center justify-between gap-2">
								<div className="flex items-center gap-2 text-red-900">
									<AlertTriangle
										className="w-4 h-4 text-red-700 shrink-0"
										aria-hidden="true"
									/>
									<span className="text-sm font-semibold">
										{selectedSeverityLabels.length > 0
											? `${visibleImmediateNodes.length} of ${report.immediateNodes.length} flagged ${report.immediateNodes.length === 1 ? "node" : "nodes"} shown (${selectedSeverityLabels.join(" + ")})`
											: `${report.immediateNodes.length} of ${report.totalTasks} task ${report.immediateNodes.length === 1 ? "node" : "nodes"} flagged for immediate test intervention`}
									</span>
								</div>
								<div
									data-testid="report-severity-breakdown"
									className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums"
								>
									{(
										[
											["critical", report.immediateSeverityCounts.critical],
											["high", report.immediateSeverityCounts.high],
											["medium", report.immediateSeverityCounts.medium],
											["low", report.immediateSeverityCounts.low],
										] as const
									)
										.filter(([, count]) => count > 0)
										.map(([level, count]) => (
											<BlueprintSeverityCountTag
												key={level}
												severity={level}
												count={count}
											/>
										))}
								</div>
							</div>

							{visibleImmediateNodes.length === 0 ? (
								<div
									data-testid="report-urgent-empty-state"
									className="px-5 py-5 flex flex-wrap items-center justify-between gap-3 bg-white/75"
								>
									<p className="text-xs text-stone-700">
										No immediate-intervention task nodes match{" "}
										<span className="font-semibold text-stone-950">
											{selectedSeverityLabels.join(" + ")}
										</span>{" "}
										severity.
									</p>
									<button
										type="button"
										onClick={handleClearSeverityFilter}
										className="print:hidden text-xs font-semibold text-red-800 hover:text-red-950 underline underline-offset-2 cursor-pointer"
									>
										Show all severities
									</button>
								</div>
							) : (
								<ul className="divide-y divide-red-200/75">
									{visibleImmediateNodes.map((node) => (
										<li
											key={node.taskId}
											data-testid={`report-urgent-node-${node.taskId}`}
											data-severity={node.severity}
											className="px-5 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
										>
											<div className="space-y-1 min-w-0">
												<div className="flex flex-wrap items-center gap-2 text-xs font-mono">
													<BlueprintSeverityBadge
														severity={node.severity}
														reason={node.severityReason}
														testId={`report-severity-badge-${node.taskId}`}
													/>
													<span className="font-semibold text-red-800">
														Phase 0{node.phase}
													</span>
													<span aria-hidden="true" className="text-red-300">
														·
													</span>
													<span className="font-bold tabular-nums text-red-700">
														{node.coveragePct}% coverage
													</span>
													<span aria-hidden="true" className="text-red-300">
														·
													</span>
													<span className="text-stone-700 tabular-nums">
														{node.coveredFileCount}/{node.testableFileCount}{" "}
														files covered
													</span>
												</div>
												<p className="text-sm font-semibold text-stone-950">
													{node.title}
												</p>
												<p className="text-xs text-stone-700 leading-5">
													{node.recommendedAction}
												</p>
											</div>

											<button
												type="button"
												data-testid={`report-open-node-${node.taskId}`}
												onClick={() => onInspectTaskNode(node.taskId)}
												className="print:hidden inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md border border-red-300 bg-white text-red-800 hover:bg-red-100/70 transition-colors whitespace-nowrap shrink-0 self-start cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
											>
												<span>Open in Editor</span>
												<ArrowUpRight
													className="w-3.5 h-3.5"
													aria-hidden="true"
												/>
											</button>
										</li>
									))}
								</ul>
							)}
						</div>
					)}
				</section>

				{/* Section 2: All Task Nodes Coverage Matrix */}
				<section
					aria-label="All task nodes coverage matrix"
					data-testid="report-task-nodes-table"
					className="py-7 border-b border-stone-200"
				>
					<div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
						<h3 className="text-base font-semibold text-stone-950">
							02. Task Node Coverage Matrix
						</h3>
						<span className="text-xs font-mono tabular-nums text-stone-600">
							Showing {visibleRows.length} of {report.totalTasks} nodes
							{selectedSeverityLabels.length > 0
								? ` · ${selectedSeverityLabels.join(" + ")}`
								: ""}
						</span>
					</div>

					{visibleRows.length === 0 ? (
						<div
							data-testid="report-matrix-empty-state"
							className="py-6 px-4 text-center border border-stone-200 rounded-md space-y-2"
						>
							<p className="text-sm text-stone-600">
								No task nodes match the active filters.
							</p>
							<button
								type="button"
								data-testid="report-empty-reset-btn"
								onClick={handleResetAllFilters}
								className="print:hidden text-xs font-semibold text-stone-900 hover:text-stone-950 underline underline-offset-2 cursor-pointer"
							>
								Reset filters
							</button>
						</div>
					) : (
						<div className="overflow-x-auto border border-stone-200 rounded-md">
							<table className="w-full border-collapse text-left text-xs">
								<thead>
									<tr className="bg-stone-100/90 border-b border-stone-200 text-stone-600 font-semibold">
										<th scope="col" className="py-2.5 px-3.5">
											Phase &amp; Task Node
										</th>
										<th scope="col" className="py-2.5 px-3 text-right">
											Coverage
										</th>
										<th scope="col" className="py-2.5 px-3">
											Severity
										</th>
										<th scope="col" className="py-2.5 px-3">
											Intervention Status
										</th>
										<th scope="col" className="py-2.5 px-3 text-right">
											Files
										</th>
										<th scope="col" className="py-2.5 px-3 text-right">
											Queued
										</th>
										<th scope="col" className="py-2.5 px-3 text-right">
											Checklist
										</th>
										<th
											scope="col"
											className="print:hidden py-2.5 px-3.5 text-right"
										>
											Action
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-stone-200">
									{visibleRows.map((row) => {
										const statusMeta = getStatusMeta(row.intervention);
										const isImmediate = row.intervention === "immediate";

										return (
											<tr
												key={row.taskId}
												data-testid={`report-matrix-row-${row.taskId}`}
												data-intervention={row.intervention}
												className={
													isImmediate
														? "bg-red-50/55 hover:bg-red-50/90 transition-colors"
														: "bg-transparent hover:bg-stone-100/60 transition-colors"
												}
											>
												<td className="py-3 px-3.5 align-top">
													<div className="font-mono text-[11px] text-stone-500">
														Phase 0{row.phase} · {row.shortTitle}
													</div>
													<div className="font-semibold text-stone-950 mt-0.5">
														{row.title}
													</div>
												</td>
												<td className="py-3 px-3 text-right align-top">
													<div
														className={`font-mono font-bold tabular-nums ${statusMeta.textClass}`}
													>
														{row.coveragePct}%
													</div>
													<svg
														aria-hidden="true"
														viewBox="0 0 64 6"
														className="mt-1.5 ml-auto w-16 h-1.5 block"
													>
														<rect
															x="0"
															y="0"
															width="64"
															height="6"
															rx="3"
															className="fill-stone-200"
														/>
														<rect
															x="0"
															y="0"
															width={Math.round(
																(Math.max(0, Math.min(100, row.coveragePct)) /
																	100) *
																	64,
															)}
															height="6"
															rx="3"
															className={
																row.intervention === "immediate"
																	? "fill-red-600"
																	: row.intervention === "monitor"
																		? "fill-amber-600"
																		: "fill-emerald-600"
															}
														/>
													</svg>
												</td>
												<td className="py-3 px-3 align-top whitespace-nowrap">
													{isImmediate ? (
														<BlueprintSeverityBadge
															severity={row.severity}
															reason={row.severityReason}
															testId={`report-matrix-severity-${row.taskId}`}
														/>
													) : (
														<span className="text-xs font-mono text-stone-500">
															{row.severityLabel}
														</span>
													)}
												</td>
												<td className="py-3 px-3 align-top whitespace-nowrap">
													<span className={statusMeta.textClass}>
														{statusMeta.label}
													</span>
												</td>
												<td className="py-3 px-3 text-right align-top font-mono tabular-nums text-stone-800 whitespace-nowrap">
													{row.coveredFileCount}/{row.testableFileCount}
												</td>
												<td className="py-3 px-3 text-right align-top font-mono tabular-nums text-stone-800 whitespace-nowrap">
													{row.pendingScenarioCount}
												</td>
												<td className="py-3 px-3 text-right align-top font-mono tabular-nums text-stone-800 whitespace-nowrap">
													{row.checklistCompleted}/{row.checklistTotal}
												</td>
												<td className="print:hidden py-3 px-3.5 text-right align-top whitespace-nowrap">
													<button
														type="button"
														onClick={() => onInspectTaskNode(row.taskId)}
														className="text-xs font-semibold text-stone-800 hover:text-stone-950 underline underline-offset-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
													>
														Inspect
													</button>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}
				</section>

				{/* Section 3: Per-Node Artifact & Gap Audit */}
				<section
					aria-label="Detailed per-node artifact audit"
					className="py-7 border-b border-stone-200"
				>
					<div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
						<h3 className="text-base font-semibold text-stone-950">
							03. Per-Node Artifact Audit &amp; Remediation Plan
						</h3>
						<span className="text-xs font-mono text-stone-600">
							Ordered Phase 01 – 06
						</span>
					</div>

					{visibleRows.length === 0 ? (
						<p className="text-xs text-stone-600 py-4 text-center border border-stone-200 rounded-md">
							No per-node audit items match the active filters.
						</p>
					) : (
						<div className="divide-y divide-stone-200">
							{visibleRows.map((row) => {
								const statusMeta = getStatusMeta(row.intervention);
								return (
									<div
										key={row.taskId}
										data-testid={`report-audit-node-${row.taskId}`}
										className="py-4 first:pt-0 last:pb-0"
									>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div className="flex flex-wrap items-center gap-2">
											<h4 className="text-sm font-semibold text-stone-950">
												Phase 0{row.phase}. {row.title}
											</h4>
											{row.intervention === "immediate" && (
												<BlueprintSeverityBadge
													severity={row.severity}
													reason={row.severityReason}
												/>
											)}
										</div>
										<div className="flex items-center gap-2 text-xs font-mono tabular-nums">
											<span className={statusMeta.textClass}>
												{row.coveragePct}% · {statusMeta.label}
											</span>
											<span aria-hidden="true" className="text-stone-400">
												·
											</span>
											<span className="text-stone-500">
												{row.coverageSource === "ai"
													? "AI evaluated"
													: "Static scan"}
											</span>
										</div>
									</div>

									<p className="mt-1 text-xs text-stone-600">
										Spec:{" "}
										<span className="font-mono text-stone-800">
											{row.fileName}
										</span>{" "}
										· Tools: {row.hfTools.join(" · ")}
									</p>

									<p className="mt-2 text-xs text-stone-800 leading-5">
										<span className="font-semibold text-stone-950">
											Recommended Next Step:{" "}
										</span>
										{row.recommendedAction}
									</p>

									{row.uncoveredFiles.length > 0 && (
										<ul className="mt-2 space-y-1 text-xs text-stone-700">
											{row.uncoveredFiles.map((file) => (
												<li
													key={file.path}
													className="flex flex-wrap items-baseline gap-2 font-mono text-[11px]"
												>
													<span className="text-stone-900 font-medium">
														{file.path}
													</span>
													<span aria-hidden="true" className="text-stone-400">
														—
													</span>
													<span
														className={
															file.coveragePct < 50
																? "text-red-700 font-semibold tabular-nums"
																: "text-amber-700 font-semibold tabular-nums"
														}
													>
														{file.coveragePct}%
													</span>
													{!file.hasTestFile && (
														<span className="text-red-700">
															(No test file)
														</span>
													)}
													{file.uncoveredSymbols.length > 0 && (
														<span className="text-stone-600">
															Uncovered:{" "}
															{file.uncoveredSymbols.slice(0, 4).join(", ")}
														</span>
													)}
												</li>
											))}
										</ul>
									)}
									</div>
								);
							})}
						</div>
					)}
				</section>

				{/* Document Folio Footer */}
				<footer className="pt-5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-stone-500">
					<span>
						{report.projectName} · Blueprint Verification Summary
					</span>
					<span className="tabular-nums">
						{report.reportId} · Page 1 of 1
					</span>
				</footer>
			</article>

			{/* Dedicated Severity Criteria Legend below PDF Summary Report */}
			<BlueprintSeverityLegend
				severityCounts={report.immediateSeverityCounts}
				selectedSeverities={selectedSeverities}
				onToggleSeverity={handleToggleSeverity}
			/>
		</div>
	);
}
