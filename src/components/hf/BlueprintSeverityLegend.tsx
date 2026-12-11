import { AlertCircle, AlertTriangle, Info, ShieldAlert } from "lucide-react";
import {
	BLUEPRINT_SEVERITY_CRITERIA,
	type BlueprintSeverityCounts,
	type BlueprintSeverityLevel,
} from "../../lib/blueprintCoverageReport";

type SeverityBadgeSurface = "paper" | "dashboard";

function getSeverityBadgeMeta(
	severity: BlueprintSeverityLevel,
	surface: SeverityBadgeSurface = "paper",
): {
	label: "Critical" | "High" | "Medium" | "Low";
	containerClass: string;
	iconClass: string;
} {
	if (severity === "critical") {
		return {
			label: "Critical",
			containerClass:
				surface === "dashboard"
					? "border-red-300 bg-red-100/90 text-red-900 dark:border-red-500/45 dark:bg-red-500/15 dark:text-red-300 print:border-red-300 print:bg-red-100 print:text-red-900"
					: "border-red-300 bg-red-100/95 text-red-900",
			iconClass:
				surface === "dashboard"
					? "text-red-700 dark:text-red-400 print:text-red-700"
					: "text-red-700",
		};
	}
	if (severity === "high") {
		return {
			label: "High",
			containerClass:
				surface === "dashboard"
					? "border-orange-300 bg-orange-100/90 text-orange-900 dark:border-orange-500/45 dark:bg-orange-500/15 dark:text-orange-300 print:border-orange-300 print:bg-orange-100 print:text-orange-900"
					: "border-orange-300 bg-orange-100/95 text-orange-900",
			iconClass:
				surface === "dashboard"
					? "text-orange-700 dark:text-orange-400 print:text-orange-700"
					: "text-orange-700",
		};
	}
	if (severity === "medium") {
		return {
			label: "Medium",
			containerClass:
				surface === "dashboard"
					? "border-amber-300 bg-amber-100/90 text-amber-900 dark:border-amber-500/45 dark:bg-amber-500/15 dark:text-amber-300 print:border-amber-300 print:bg-amber-100 print:text-amber-900"
					: "border-amber-300 bg-amber-100/95 text-amber-900",
			iconClass:
				surface === "dashboard"
					? "text-amber-700 dark:text-amber-400 print:text-amber-700"
					: "text-amber-700",
		};
	}
	return {
		label: "Low",
		containerClass:
			surface === "dashboard"
				? "border-sky-300 bg-sky-100/85 text-sky-900 dark:border-sky-500/45 dark:bg-sky-500/15 dark:text-sky-300 print:border-sky-300 print:bg-sky-100 print:text-sky-900"
				: "border-sky-300 bg-sky-100/90 text-sky-900",
		iconClass:
			surface === "dashboard"
				? "text-sky-700 dark:text-sky-400 print:text-sky-700"
				: "text-sky-700",
	};
}

export function BlueprintSeverityCountTag({
	severity,
	count,
}: {
	severity: BlueprintSeverityLevel;
	count: number;
}) {
	const meta = getSeverityBadgeMeta(severity, "paper");
	return (
		<span
			className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-semibold ${meta.containerClass}`}
		>
			<span>
				{count} {meta.label}
			</span>
		</span>
	);
}

export function BlueprintSeverityBadge({
	severity,
	reason,
	surface = "paper",
	testId,
}: {
	severity: BlueprintSeverityLevel;
	reason?: string;
	surface?: SeverityBadgeSurface;
	testId?: string;
}) {
	const meta = getSeverityBadgeMeta(severity, surface);
	return (
		<span
			data-testid={testId}
			data-severity={severity}
			title={
				reason ? `${meta.label} severity: ${reason}` : `${meta.label} severity`
			}
			aria-label={`Severity: ${meta.label}`}
			className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded border text-[11px] font-mono font-semibold leading-4 whitespace-nowrap shrink-0 ${meta.containerClass}`}
		>
			{severity === "critical" ? (
				<ShieldAlert
					className={`w-3 h-3 shrink-0 ${meta.iconClass}`}
					aria-hidden="true"
				/>
			) : severity === "high" ? (
				<AlertTriangle
					className={`w-3 h-3 shrink-0 ${meta.iconClass}`}
					aria-hidden="true"
				/>
			) : severity === "medium" ? (
				<AlertCircle
					className={`w-3 h-3 shrink-0 ${meta.iconClass}`}
					aria-hidden="true"
				/>
			) : (
				<Info
					className={`w-3 h-3 shrink-0 ${meta.iconClass}`}
					aria-hidden="true"
				/>
			)}
			<span>{meta.label}</span>
		</span>
	);
}

export function BlueprintSeverityFilterToggle({
	severity,
	label,
	count,
	active,
	onToggle,
}: {
	severity: BlueprintSeverityLevel;
	label: "Critical" | "High" | "Medium" | "Low";
	count: number;
	active: boolean;
	onToggle: (severity: BlueprintSeverityLevel) => void;
}) {
	const meta = getSeverityBadgeMeta(severity, "dashboard");
	return (
		<button
			type="button"
			data-testid={`report-severity-filter-${severity}`}
			aria-pressed={active}
			onClick={() => onToggle(severity)}
			className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
				active
					? `${meta.containerClass} font-semibold`
					: count === 0
						? "border-transparent text-[var(--accent-silver-muted)]/75 hover:text-[var(--accent-silver)] hover:bg-[var(--surface-clover-hover)]/60"
						: "border-transparent text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] hover:bg-[var(--surface-clover-hover)]/60"
			}`}
		>
			{severity === "critical" ? (
				<ShieldAlert
					className={`w-3.5 h-3.5 shrink-0 ${active ? meta.iconClass : "text-red-600/80 dark:text-red-400/80"}`}
					aria-hidden="true"
				/>
			) : severity === "high" ? (
				<AlertTriangle
					className={`w-3.5 h-3.5 shrink-0 ${active ? meta.iconClass : "text-orange-600/80 dark:text-orange-400/80"}`}
					aria-hidden="true"
				/>
			) : severity === "medium" ? (
				<AlertCircle
					className={`w-3.5 h-3.5 shrink-0 ${active ? meta.iconClass : "text-amber-600/80 dark:text-amber-400/80"}`}
					aria-hidden="true"
				/>
			) : (
				<Info
					className={`w-3.5 h-3.5 shrink-0 ${active ? meta.iconClass : "text-sky-600/80 dark:text-sky-400/80"}`}
					aria-hidden="true"
				/>
			)}
			<span>{label}</span>
			<span className="font-mono text-[11px] tabular-nums opacity-85">
				({count})
			</span>
		</button>
	);
}

interface BlueprintSeverityLegendProps {
	severityCounts?: BlueprintSeverityCounts;
	selectedSeverities?: readonly BlueprintSeverityLevel[];
	onToggleSeverity?: (severity: BlueprintSeverityLevel) => void;
}

export function BlueprintSeverityLegend({
	severityCounts,
	selectedSeverities = [],
	onToggleSeverity,
}: BlueprintSeverityLegendProps) {
	const hasActiveFilter = selectedSeverities.length > 0;

	return (
		<section
			aria-label="Severity badge classification legend"
			data-testid="blueprint-severity-legend"
			className="max-w-[980px] mx-auto surface-clover-secondary border border-[var(--border-clover)] rounded-xl overflow-hidden print:break-inside-avoid print:mt-6 print:border-stone-300 print:bg-white print:text-stone-900"
		>
			<div className="px-5 py-4 border-b border-[var(--border-clover)] print:border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
				<div>
					<h3 className="text-sm font-semibold text-[var(--accent-silver-brighter)] print:text-stone-950">
						Severity Badge Criteria Legend
					</h3>
					<p className="mt-0.5 text-xs text-[var(--accent-silver-muted)] print:text-stone-600">
						Rules governing Critical, High, Medium, and Low severity badges
						across blueprint coverage audits.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)] print:text-stone-600 shrink-0">
					<span>Immediate floor: &lt;50%</span>
					<span aria-hidden="true">·</span>
					<span>Healthy target: &gt;85%</span>
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-px bg-[var(--border-silver)]/50 print:bg-stone-200">
				{BLUEPRINT_SEVERITY_CRITERIA.map((item) => {
					const activeCount = severityCounts?.[item.severity];
					const isSelected = selectedSeverities.includes(item.severity);
					const isDimmed = hasActiveFilter && !isSelected;

					return (
						<div
							key={item.severity}
							data-testid={`severity-legend-item-${item.severity}`}
							data-filter-active={isSelected ? "true" : "false"}
							className={`bg-[var(--surface-clover-secondary)] print:bg-white p-5 flex flex-col justify-between gap-3 transition-opacity ${
								isDimmed ? "opacity-55 print:opacity-100" : "opacity-100"
							}`}
						>
							<div>
								<div className="flex items-center justify-between gap-2">
									{onToggleSeverity ? (
										<button
											type="button"
											onClick={() => onToggleSeverity(item.severity)}
											aria-pressed={isSelected}
											aria-label={`Toggle ${item.label} severity filter`}
											title={`Toggle ${item.label} severity filter`}
											className="cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
										>
											<BlueprintSeverityBadge
												severity={item.severity}
												surface="dashboard"
												testId={`severity-legend-badge-${item.severity}`}
											/>
										</button>
									) : (
										<BlueprintSeverityBadge
											severity={item.severity}
											surface="dashboard"
											testId={`severity-legend-badge-${item.severity}`}
										/>
									)}
									{typeof activeCount === "number" && (
										<span
											data-testid={`severity-legend-count-${item.severity}`}
											className={`text-[11px] font-mono tabular-nums ${
												activeCount > 0
													? "font-semibold text-[var(--accent-gold)] print:text-stone-900"
													: "text-[var(--accent-silver-muted)] print:text-stone-500"
											}`}
										>
											{activeCount} flagged
										</span>
									)}
								</div>

								<p className="mt-3 text-[11px] font-mono font-semibold tabular-nums text-[var(--accent-silver-brighter)] print:text-stone-900">
									{item.thresholdRule}
								</p>

								<p className="mt-1.5 text-xs leading-5 text-[var(--accent-silver)] print:text-stone-700">
									{item.criteria}
								</p>
							</div>

							<p className="pt-2.5 border-t border-[var(--border-silver)]/45 print:border-stone-200 text-[11px] leading-4 text-[var(--accent-silver-muted)] print:text-stone-600">
								<span className="font-semibold text-[var(--accent-silver)] print:text-stone-800">
									Action:{" "}
								</span>
								{item.recommendedAction}
							</p>
						</div>
					);
				})}
			</div>
		</section>
	);
}
