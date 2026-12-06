import { AlertCircle, Check, RefreshCw } from "lucide-react";
import {
	formatResyncDuration,
	type ResyncProgressState,
} from "../../lib/quickActionsEngine";

interface PipelineResyncProgressProps {
	resync: ResyncProgressState;
	lastResyncDurationMs: number | null;
	onTriggerResync: () => void;
}

export function PipelineResyncProgress({
	resync,
	lastResyncDurationMs,
	onTriggerResync,
}: PipelineResyncProgressProps) {
	const resolvedLastDuration = resync.lastDurationMs ?? lastResyncDurationMs;

	if (resync.phase === "retrying") {
		return (
			<div
				id="footer-resync-progress"
				role="status"
				aria-live="polite"
				className="flex flex-col justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent-copper)]/70 bg-[var(--surface-critical)] min-w-[230px] max-w-full sm:max-w-xs shrink-0"
			>
				<div className="flex items-center justify-between gap-2.5 text-[11px]">
					<span className="inline-flex items-center gap-1.5 text-[var(--accent-copper)] truncate font-medium">
						<RefreshCw
							className="w-3 h-3 animate-spin shrink-0"
							aria-hidden="true"
						/>
						<span className="truncate">
							Network error · auto-retrying ({resync.retryAttempt}/
							{resync.maxRetries})
						</span>
					</span>
					{resync.nextRetryDelayMs !== null && (
						<span className="font-mono tabular-nums text-[var(--accent-silver-muted)] shrink-0">
							{formatResyncDuration(resync.nextRetryDelayMs)}
						</span>
					)}
				</div>
				<div className="h-[3px] w-full rounded-full bg-[var(--border-clover)] overflow-hidden">
					<div className="h-full w-1/3 rounded-full bg-[var(--accent-copper)] animate-pulse" />
				</div>
			</div>
		);
	}

	if (resync.phase === "running") {
		const retryPrefix =
			resync.retryAttempt > 0
				? `Retry ${resync.retryAttempt}/${resync.maxRetries} · `
				: "";
		return (
			<div
				id="footer-resync-progress"
				role="progressbar"
				aria-label="Backend pipeline re-sync progress"
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={resync.progressPct}
				aria-valuetext={`${retryPrefix}${resync.stageLabel} (${formatResyncDuration(resync.elapsedMs)}, ${resync.progressPct}%)`}
				className="flex flex-col justify-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--accent-gold-rich)]/70 bg-[var(--surface-active)] min-w-[230px] max-w-full sm:max-w-xs shrink-0"
			>
				<div className="flex items-center justify-between gap-2.5 text-[11px]">
					<span className="inline-flex items-center gap-1.5 text-[var(--accent-silver)] truncate">
						<RefreshCw
							className="w-3 h-3 text-[var(--accent-gold)] animate-spin shrink-0"
							aria-hidden="true"
						/>
						<span className="truncate">
							{retryPrefix}
							{resync.stageLabel}
						</span>
					</span>
					<span className="font-mono tabular-nums text-[var(--accent-gold)] font-medium shrink-0">
						{formatResyncDuration(resync.elapsedMs)} · {resync.progressPct}%
					</span>
				</div>
				<div className="h-[3px] w-full rounded-full bg-[var(--border-clover)] overflow-hidden">
					<div
						className="h-full rounded-full bg-[var(--accent-gold)] transition-[width] duration-100 ease-out"
						style={{ width: `${Math.max(4, resync.progressPct)}%` }}
					/>
				</div>
			</div>
		);
	}

	if (resync.phase === "error") {
		return (
			<div
				id="footer-resync-progress"
				role="status"
				aria-live="polite"
				className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--accent-copper)]/65 bg-[var(--surface-critical)] text-xs whitespace-nowrap shrink-0"
			>
				<AlertCircle
					className="w-3.5 h-3.5 text-[var(--accent-copper)] shrink-0"
					aria-hidden="true"
				/>
				<span className="text-[var(--accent-copper)] font-medium">
					Re-sync failed
				</span>
				<button
					type="button"
					onClick={onTriggerResync}
					className="text-[var(--accent-gold)] hover:underline font-medium cursor-pointer ml-1"
				>
					Retry
				</button>
			</div>
		);
	}

	if (resync.phase === "complete") {
		return (
			<div
				id="footer-resync-progress"
				role="status"
				aria-live="polite"
				className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-[var(--accent-gold-rich)]/55 bg-[var(--surface-active)] text-xs whitespace-nowrap shrink-0"
			>
				<Check
					className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
					aria-hidden="true"
				/>
				<span className="text-[var(--accent-silver)]">Re-synced in</span>
				<span className="font-mono tabular-nums text-[var(--accent-gold)] font-medium">
					{formatResyncDuration(resolvedLastDuration)}
				</span>
				<button
					type="button"
					onClick={onTriggerResync}
					aria-label="Re-sync backend pipelines again"
					title="Run pipeline re-sync again"
					className="ml-0.5 p-0.5 rounded text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
				>
					<RefreshCw className="w-3 h-3" aria-hidden="true" />
				</button>
			</div>
		);
	}

	return (
		<button
			id="footer-resync-progress"
			type="button"
			onClick={onTriggerResync}
			aria-label="Re-sync backend data pipelines"
			title="Trigger a live backend pipeline re-sync and track duration"
			className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] hover:border-[var(--accent-gold)] text-xs text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
		>
			<RefreshCw className="w-3 h-3 text-[var(--accent-gold)]" aria-hidden="true" />
			<span>Re-sync</span>
			{resolvedLastDuration !== null && (
				<>
					<span aria-hidden="true">·</span>
					<span className="font-mono tabular-nums text-[var(--accent-silver)]">
						{formatResyncDuration(resolvedLastDuration)}
					</span>
				</>
			)}
		</button>
	);
}
