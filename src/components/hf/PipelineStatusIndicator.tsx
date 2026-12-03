import {
	formatRelativeSyncAge,
	getPipelineStatusMeta,
	type PipelineSyncStatus,
} from "../../lib/quickActionsEngine";

interface PipelineStatusIndicatorProps {
	status: PipelineSyncStatus;
	lastSyncedAt: number;
	maintenanceMode: boolean;
	onClick?: () => void;
}

export function PipelineStatusIndicator({
	status,
	lastSyncedAt,
	maintenanceMode,
	onClick,
}: PipelineStatusIndicatorProps) {
	const meta = getPipelineStatusMeta(status);
	const relativeAge = formatRelativeSyncAge(lastSyncedAt);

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

	const content = (
		<>
			<span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
				{meta.animate && (
					<span className="absolute inline-flex h-full w-full rounded-full bg-[var(--accent-copper)] opacity-60 animate-ping" />
				)}
				<span className={`relative inline-flex h-2 w-2 rounded-full ${dotClass}`} />
			</span>
			<span className={`font-medium ${labelClass}`}>{meta.label}</span>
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

	const titleText = `Data pipelines: ${meta.label} (${meta.description}) · Last synced ${relativeAge}`;

	if (onClick) {
		return (
			<button
				type="button"
				role="status"
				aria-live="polite"
				aria-label={`Pipeline status: ${meta.label}${maintenanceMode ? ", Maintenance mode active" : ""}`}
				title={titleText}
				onClick={onClick}
				className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-clover)] bg-[#070707] hover:border-[var(--border-clover-strong)] text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
			>
				{content}
			</button>
		);
	}

	return (
		<div
			role="status"
			aria-live="polite"
			title={titleText}
			className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--border-clover)] bg-[#070707] text-xs whitespace-nowrap shrink-0"
		>
			{content}
		</div>
	);
}
