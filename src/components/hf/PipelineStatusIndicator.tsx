import {
	evaluateResyncFailureStability,
	formatRelativeSyncAge,
	getPipelineStatusMeta,
	STABILITY_CRITICAL_FAILURE_THRESHOLD,
	STABILITY_WARNING_FAILURE_THRESHOLD,
	type PipelineSyncStatus,
	type ResyncLatencySample,
} from "../../lib/quickActionsEngine";

interface PipelineStatusIndicatorProps {
	status: PipelineSyncStatus;
	lastSyncedAt: number;
	maintenanceMode: boolean;
	resyncHistory?: ResyncLatencySample[];
	warningThreshold?: number;
	criticalThreshold?: number;
	onClick?: () => void;
}

export function PipelineStatusIndicator({
	status,
	lastSyncedAt,
	maintenanceMode,
	resyncHistory = [],
	warningThreshold = STABILITY_WARNING_FAILURE_THRESHOLD,
	criticalThreshold = STABILITY_CRITICAL_FAILURE_THRESHOLD,
	onClick,
}: PipelineStatusIndicatorProps) {
	const meta = getPipelineStatusMeta(status);
	const relativeAge = formatRelativeSyncAge(lastSyncedAt);
	const stability = evaluateResyncFailureStability(
		resyncHistory,
		warningThreshold,
		criticalThreshold,
	);

	const dotClass =
		meta.tone === "gold"
			? "bg-[var(--accent-gold)]"
			: meta.tone === "copper"
				? "bg-[var(--accent-copper)]"
				: "bg-transparent border border-[var(--accent-silver-muted)]";

	const labelClass =
		meta.tone === "gold"
			? "text-[var(--accent-gold)]"
			: meta.tone === "copper"
				? "text-[var(--accent-copper)]"
				: "text-[var(--accent-silver-muted)]";

	const containerToneClass =
		stability.tier === "critical"
			? "border-[var(--accent-copper)]/80 bg-[#1B100A] hover:border-[var(--accent-copper)]"
			: stability.tier === "warning"
				? "border-[var(--accent-gold-rich)]/70 bg-[#151108] hover:border-[var(--accent-gold)]"
				: "border-[var(--border-clover)] bg-[#070707] hover:border-[var(--border-clover-strong)]";

	const stabilityLabelClass =
		stability.tier === "critical"
			? "text-[var(--accent-copper)] font-semibold"
			: stability.tier === "warning"
				? "text-[var(--accent-gold)] font-medium"
				: "text-[var(--accent-silver-muted)]";

	const stabilityDividerClass =
		stability.tier === "critical"
			? "bg-[var(--accent-copper)]/45"
			: stability.tier === "warning"
				? "bg-[var(--accent-gold-rich)]/45"
				: "bg-[var(--border-clover)]";

	const renderSegmentClass = (segmentIndex: number): string => {
		if (stability.tier === "critical") {
			return "bg-[var(--accent-copper)] sparkline-copper-pulse";
		}
		if (stability.tier === "warning") {
			return segmentIndex < stability.filledSegments
				? "bg-[var(--accent-gold-rich)]"
				: "bg-[#2C251B]";
		}
		return "bg-[var(--accent-silver)]/40";
	};

	const content = (
		<>
			<span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
				{meta.animate && (
					<span className="absolute inline-flex h-full w-full rounded-full bg-[var(--accent-copper)] opacity-60 animate-ping" />
				)}
				<span className={`relative inline-flex h-2 w-2 rounded-full ${dotClass}`} />
			</span>
			<span className={`font-medium ${labelClass}`}>{meta.label}</span>
			<span
				className={`h-3 w-px shrink-0 ${stabilityDividerClass}`}
				aria-hidden="true"
			/>
			<span
				data-testid="stability-threshold-indicator"
				className="inline-flex items-center gap-1.5 shrink-0"
			>
				<span
					data-testid="stability-threshold-meter"
					className="inline-flex items-end gap-[2px] h-2.5"
					aria-hidden="true"
				>
					{[0, 1, 2].map((idx) => (
						<span
							key={idx}
							className={`w-1 rounded-[1px] transition-colors duration-200 ${
								idx === 0 ? "h-1.5" : idx === 1 ? "h-2" : "h-2.5"
							} ${renderSegmentClass(idx)}`}
						/>
					))}
				</span>
				<span
					data-testid="stability-threshold-label"
					className={`font-mono text-[11px] tabular-nums ${stabilityLabelClass}`}
				>
					{stability.shortReadout}
				</span>
			</span>
			{maintenanceMode && (
				<>
					<span
						className="text-[var(--accent-silver-muted)]"
						aria-hidden="true"
					>
						·
					</span>
					<span className="text-[var(--accent-copper)] font-medium">
						Maintenance
					</span>
				</>
			)}
		</>
	);

	const failureUnit = stability.failureCount === 1 ? "failure" : "failures";
	const stabilitySummary = `${stability.label} (${stability.failureCount} ${failureUnit} in last ${stability.sampleCount} runs; warning at ${stability.warningThreshold}, critical at ${stability.criticalThreshold})`;
	const titleText = `Data pipelines: ${meta.label} (${meta.description}) · Stability: ${stabilitySummary} · Last synced ${relativeAge}`;
	const ariaLabel = `Pipeline status: ${meta.label} · Stability: ${stability.label} (${stability.failureCount} ${failureUnit} in last ${stability.sampleCount} runs)${maintenanceMode ? ", Maintenance mode active" : ""}`;

	if (onClick) {
		return (
			<button
				type="button"
				role="status"
				aria-live="polite"
				aria-label={ariaLabel}
				data-testid="pipeline-status-indicator"
				data-stability-tier={stability.tier}
				data-failure-count={stability.failureCount}
				title={titleText}
				onClick={onClick}
				className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors duration-200 cursor-pointer whitespace-nowrap shrink-0 ${containerToneClass}`}
			>
				{content}
			</button>
		);
	}

	return (
		<div
			role="status"
			aria-live="polite"
			aria-label={ariaLabel}
			data-testid="pipeline-status-indicator"
			data-stability-tier={stability.tier}
			data-failure-count={stability.failureCount}
			title={titleText}
			className={`inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs transition-colors duration-200 whitespace-nowrap shrink-0 ${containerToneClass}`}
		>
			{content}
		</div>
	);
}
