import { useEffect, useRef } from "react";
import { RefreshCw, RotateCcw, SlidersHorizontal, Wrench, X } from "lucide-react";
import {
	formatRelativeSyncAge,
	getPipelineStatusMeta,
	type PipelineSyncStatus,
	type QuickActionsState,
} from "../../lib/quickActionsEngine";

interface FooterQuickActionsMenuProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	state: QuickActionsState;
	pending: boolean;
	resyncing?: boolean;
	onResyncNow?: () => void;
	onUpdateState: (patch: {
		maintenanceMode?: boolean;
		syncStatus?: PipelineSyncStatus;
		autoSyncEnabled?: boolean;
		autoRetryOnFailure?: boolean;
		resyncNow?: boolean;
	}) => void;
}

const SYNC_OPTIONS: Array<{ id: PipelineSyncStatus; label: string }> = [
	{ id: "synced", label: "Synced" },
	{ id: "reconnecting", label: "Reconnecting" },
	{ id: "offline", label: "Offline" },
];

export function FooterQuickActionsMenu({
	open,
	onOpenChange,
	state,
	pending,
	resyncing = false,
	onResyncNow,
	onUpdateState,
}: FooterQuickActionsMenuProps) {
	const containerRef = useRef<HTMLDivElement | null>(null);
	const statusMeta = getPipelineStatusMeta(state.syncStatus);
	const relativeSync = formatRelativeSyncAge(state.lastSyncedAt);

	useEffect(() => {
		if (!open) return;

		const handlePointerDown = (event: MouseEvent) => {
			if (
				containerRef.current &&
				!containerRef.current.contains(event.target as Node)
			) {
				onOpenChange(false);
			}
		};

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				onOpenChange(false);
			}
		};

		document.addEventListener("mousedown", handlePointerDown);
		document.addEventListener("keydown", handleKeyDown);
		return () => {
			document.removeEventListener("mousedown", handlePointerDown);
			document.removeEventListener("keydown", handleKeyDown);
		};
	}, [open, onOpenChange]);

	return (
		<div ref={containerRef} className="relative shrink-0">
			<button
				type="button"
				aria-expanded={open}
				aria-haspopup="dialog"
				aria-controls="footer-quick-actions-popover"
				onClick={() => onOpenChange(!open)}
				className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
					open
						? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]"
						: "bg-[var(--surface-control)] text-[var(--accent-silver)] border-[var(--border-clover-strong)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]"
				}`}
			>
				<SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
				<span>Quick Actions</span>
			</button>

			{open && (
				<div
					id="footer-quick-actions-popover"
					role="dialog"
					aria-label="Quick Actions menu"
					className="fixed inset-x-4 bottom-4 sm:inset-x-auto sm:absolute sm:bottom-full sm:right-0 sm:mb-2.5 z-50 sm:w-80 max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-xl border border-[var(--border-clover-strong)] bg-[var(--surface-popover)] shadow-[var(--shadow-elevated)]"
				>
					<div className="px-4 py-3 border-b border-[var(--border-clover)] bg-[var(--surface-clover-elevated)] flex items-center justify-between gap-2">
						<div>
							<p className="text-xs font-semibold text-[var(--accent-gold)]">
								Quick Actions
							</p>
							<p className="text-[11px] text-[var(--accent-silver-muted)] font-mono tabular-nums">
								Pipeline: {statusMeta.label} · {relativeSync}
							</p>
						</div>
						<button
							type="button"
							aria-label="Close Quick Actions menu"
							onClick={() => onOpenChange(false)}
							className="p-1 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
						>
							<X className="w-3.5 h-3.5" aria-hidden="true" />
						</button>
					</div>

					<div className="p-4 space-y-4">
						{/* Maintenance Mode Switch */}
						<div className="flex items-start justify-between gap-3">
							<div className="min-w-0">
								<div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-silver)]">
									<Wrench
										className="w-3.5 h-3.5 text-[var(--accent-copper)] shrink-0"
										aria-hidden="true"
									/>
									<span>Maintenance Mode</span>
								</div>
								<p className="mt-0.5 text-[11px] text-[var(--accent-silver-muted)] leading-relaxed">
									Pause non-essential writes across active workspaces without
									leaving your current view.
								</p>
							</div>
							<button
								type="button"
								role="switch"
								aria-checked={state.maintenanceMode}
								aria-label="Toggle Maintenance Mode"
								disabled={pending}
								onClick={() =>
									onUpdateState({ maintenanceMode: !state.maintenanceMode })
								}
								className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
									state.maintenanceMode
										? "bg-[var(--surface-critical)] border-[var(--accent-copper)]"
										: "bg-[var(--surface-clover-elevated)] border-[var(--border-clover)]"
								}`}
							>
								<span
									className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
										state.maintenanceMode
											? "translate-x-4 bg-[var(--accent-copper)]"
											: "translate-x-0.5 bg-[var(--accent-silver-muted)]"
									}`}
								/>
							</button>
						</div>

						{/* Sync Status Segmented Toggle */}
						<div className="space-y-1.5 pt-3 border-t border-[var(--border-clover)]/65">
							<p className="text-xs font-medium text-[var(--accent-silver)]">
								Backend Pipeline Sync Status
							</p>
							<div
								role="group"
								aria-label="Set pipeline sync status"
								className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[var(--surface-obsidian)] border border-[var(--border-clover)]"
							>
								{SYNC_OPTIONS.map((opt) => {
									const active = state.syncStatus === opt.id;
									return (
										<button
											key={opt.id}
											type="button"
											disabled={pending}
											aria-pressed={active}
											onClick={() => onUpdateState({ syncStatus: opt.id })}
											className={`px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
												active
													? opt.id === "reconnecting"
														? "bg-[var(--surface-critical)] text-[var(--accent-copper)] border border-[var(--accent-copper)]/60"
														: "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
											}`}
										>
											{opt.label}
										</button>
									);
								})}
							</div>
							<p className="text-[11px] text-[var(--accent-silver-muted)]">
								{statusMeta.description}
							</p>
						</div>

						{/* Auto-Sync Switch */}
						<div className="flex items-center justify-between gap-3 pt-3 border-t border-[var(--border-clover)]/65">
							<div>
								<p className="text-xs font-medium text-[var(--accent-silver)]">
									Background Auto-Sync
								</p>
								<p className="text-[11px] text-[var(--accent-silver-muted)]">
									Keep pipeline metrics synchronized automatically
								</p>
							</div>
							<button
								type="button"
								role="switch"
								aria-checked={state.autoSyncEnabled}
								aria-label="Toggle Background Auto-Sync"
								disabled={pending}
								onClick={() =>
									onUpdateState({ autoSyncEnabled: !state.autoSyncEnabled })
								}
								className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
									state.autoSyncEnabled
										? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)]"
										: "bg-[var(--surface-clover-elevated)] border-[var(--border-clover)]"
								}`}
							>
								<span
									className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
										state.autoSyncEnabled
											? "translate-x-4 bg-[var(--accent-gold)]"
											: "translate-x-0.5 bg-[var(--accent-silver-muted)]"
									}`}
								/>
							</button>
						</div>

						{/* Auto-Retry on Failure Switch */}
						<div className="flex items-start justify-between gap-3 pt-3 border-t border-[var(--border-clover)]/65">
							<div className="min-w-0">
								<div className="flex items-center gap-1.5 text-xs font-medium text-[var(--accent-silver)]">
									<RotateCcw
										className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
										aria-hidden="true"
									/>
									<span>Auto-retry on failure</span>
								</div>
								<p className="mt-0.5 text-[11px] text-[var(--accent-silver-muted)] leading-relaxed">
									Automatically re-initiate pipeline re-sync after intermittent
									network errors.
								</p>
							</div>
							<button
								type="button"
								role="switch"
								aria-checked={state.autoRetryOnFailure}
								aria-label="Toggle Auto-retry on failure"
								disabled={pending}
								onClick={() =>
									onUpdateState({
										autoRetryOnFailure: !state.autoRetryOnFailure,
									})
								}
								className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors cursor-pointer disabled:opacity-50 ${
									state.autoRetryOnFailure
										? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)]"
										: "bg-[var(--surface-clover-elevated)] border-[var(--border-clover)]"
								}`}
							>
								<span
									className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
										state.autoRetryOnFailure
											? "translate-x-4 bg-[var(--accent-gold)]"
											: "translate-x-0.5 bg-[var(--accent-silver-muted)]"
									}`}
								/>
							</button>
						</div>

						{/* Immediate Resync Action */}
						<div className="pt-3 border-t border-[var(--border-clover)]/65">
							<button
								type="button"
								disabled={pending || resyncing}
								onClick={() => {
									if (onResyncNow) {
										onResyncNow();
									} else {
										onUpdateState({ resyncNow: true });
									}
								}}
								className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer disabled:opacity-50"
							>
								<RefreshCw
									className={`w-3.5 h-3.5 ${pending || resyncing ? "animate-spin" : ""}`}
									aria-hidden="true"
								/>
								<span>
									{resyncing ? "Re-syncing Pipelines..." : "Resync Pipelines Now"}
								</span>
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}
