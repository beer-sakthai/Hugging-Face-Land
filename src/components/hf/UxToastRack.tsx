import {
	AlertTriangle,
	CheckCircle2,
	FlaskConical,
	Info,
	RotateCcw,
	Sparkles,
	X,
} from "lucide-react";

export interface UxToastItem {
	id: string;
	title?: string;
	message: string;
	tone: "gold" | "copper" | "silver";
	kind?: "default" | "test-suggestion";
	undoLabel?: string;
	onUndo?: () => void;
	actionLabel?: string;
	onAction?: () => void;
	secondaryActionLabel?: string;
	onSecondaryAction?: () => void;
	durationMs?: number;
}

interface UxToastRackProps {
	toasts: UxToastItem[];
	onDismiss: (id: string) => void;
	onPauseTimer?: (id: string) => void;
	onResumeTimer?: (id: string) => void;
}

export function UxToastRack({
	toasts,
	onDismiss,
	onPauseTimer,
	onResumeTimer,
}: UxToastRackProps) {
	if (toasts.length === 0) return null;

	return (
		<div
			aria-live="polite"
			aria-label="Action notifications"
			className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-40 flex flex-col gap-2.5 w-[calc(100vw-2rem)] sm:w-[29rem] pointer-events-none"
		>
			{toasts.map((toast) => {
				const isProactive =
					toast.kind === "test-suggestion" ||
					Boolean(toast.onAction) ||
					Boolean(toast.onSecondaryAction);

				const borderClass =
					toast.tone === "copper"
						? "border-[var(--accent-copper)]/65"
						: toast.tone === "gold"
							? "border-[var(--accent-gold-rich)]/75"
							: "border-[var(--border-clover-strong)]";

				const IconComponent =
					toast.kind === "test-suggestion"
						? FlaskConical
						: toast.tone === "copper"
							? AlertTriangle
							: toast.tone === "gold"
								? CheckCircle2
								: Info;

				const iconColorClass =
					toast.tone === "copper"
						? "text-[var(--accent-copper)]"
						: toast.tone === "gold"
							? "text-[var(--accent-gold)]"
							: "text-[var(--accent-silver)]";

				if (isProactive) {
					return (
						<div
							key={toast.id}
							role="status"
							data-testid={
								toast.kind === "test-suggestion"
									? "toast-proactive-suggestion"
									: "toast-action-item"
							}
							onMouseEnter={() => onPauseTimer?.(toast.id)}
							onMouseLeave={() => onResumeTimer?.(toast.id)}
							onFocus={() => onPauseTimer?.(toast.id)}
							onBlur={() => onResumeTimer?.(toast.id)}
							className={`pointer-events-auto rounded-xl bg-[var(--surface-popover)] border ${borderClass} shadow-[var(--shadow-elevated)] p-3.5 text-xs text-[var(--accent-silver)] space-y-2.5`}
						>
							<div className="flex items-start justify-between gap-2.5">
								<div className="flex items-start gap-2.5 min-w-0">
									<div className="mt-0.5 p-1.5 rounded-lg bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/45 shrink-0">
										<IconComponent
											className={`w-3.5 h-3.5 ${iconColorClass}`}
											aria-hidden="true"
										/>
									</div>
									<div className="min-w-0 space-y-0.5">
										{toast.title && (
											<p className="font-semibold text-[var(--accent-silver-brighter)] leading-snug">
												{toast.title}
											</p>
										)}
										<p className="text-[var(--accent-silver)] leading-relaxed">
											{toast.message}
										</p>
									</div>
								</div>

								<button
									type="button"
									aria-label="Dismiss notification"
									onClick={() => onDismiss(toast.id)}
									className="p-1 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
								>
									<X className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							</div>

							<div className="flex flex-wrap items-center justify-end gap-2 pt-1.5 border-t border-[var(--border-silver)]/60">
								<button
									type="button"
									onClick={() => onDismiss(toast.id)}
									className="px-2.5 py-1.5 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] hover:bg-[var(--surface-clover-hover)] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
								>
									Not now
								</button>
								{toast.onAction && (
									<button
										type="button"
										data-testid="toast-action-btn"
										onClick={() => {
											toast.onAction?.();
											onDismiss(toast.id);
										}}
										className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver-brighter)] hover:text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
									>
										<FlaskConical className="w-3.5 h-3.5" aria-hidden="true" />
										<span>{toast.actionLabel ?? "Generate Tests"}</span>
									</button>
								)}
								{toast.onSecondaryAction && (
									<button
										type="button"
										data-testid="toast-auto-fix-btn"
										onClick={() => {
											toast.onSecondaryAction?.();
											onDismiss(toast.id);
										}}
										className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
									>
										<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
										<span>{toast.secondaryActionLabel ?? "Auto-Fix Coverage"}</span>
									</button>
								)}
							</div>
						</div>
					);
				}

				return (
					<div
						key={toast.id}
						role="status"
						data-testid="toast-item"
						onMouseEnter={() => onPauseTimer?.(toast.id)}
						onMouseLeave={() => onResumeTimer?.(toast.id)}
						className={`pointer-events-auto flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[var(--surface-popover)] border ${borderClass} shadow-[var(--shadow-elevated)] text-xs text-[var(--accent-silver)]`}
					>
						<div className="flex items-start gap-2.5 min-w-0">
							<IconComponent
								className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${iconColorClass}`}
								aria-hidden="true"
							/>
							<div className="min-w-0 space-y-0.5">
								{toast.title && (
									<p className="font-semibold text-[var(--accent-silver-brighter)] leading-snug">
										{toast.title}
									</p>
								)}
								<p className="leading-snug text-[var(--accent-silver)]">
									{toast.message}
								</p>
							</div>
						</div>

						<div className="flex items-center gap-2 shrink-0">
							{toast.onUndo && (
								<button
									type="button"
									onClick={() => {
										toast.onUndo?.();
										onDismiss(toast.id);
									}}
									className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--accent-gold-rich)]/60 bg-[var(--surface-active)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] font-medium cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
								>
									<RotateCcw className="w-3 h-3" aria-hidden="true" />
									<span>{toast.undoLabel ?? "Undo"}</span>
								</button>
							)}
							<button
								type="button"
								aria-label="Dismiss notification"
								onClick={() => onDismiss(toast.id)}
								className="p-1 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
							>
								<X className="w-3.5 h-3.5" aria-hidden="true" />
							</button>
						</div>
					</div>
				);
			})}
		</div>
	);
}
