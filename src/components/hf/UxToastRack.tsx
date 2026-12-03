import { RotateCcw, X } from "lucide-react";

export interface UxToastItem {
	id: string;
	message: string;
	tone: "gold" | "copper" | "silver";
	undoLabel?: string;
	onUndo?: () => void;
}

interface UxToastRackProps {
	toasts: UxToastItem[];
	onDismiss: (id: string) => void;
}

export function UxToastRack({ toasts, onDismiss }: UxToastRackProps) {
	if (toasts.length === 0) return null;

	return (
		<div
			aria-live="polite"
			aria-label="Action notifications"
			className="fixed bottom-5 left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-6 z-40 flex flex-col gap-2 w-[calc(100vw-2rem)] sm:w-96 pointer-events-none"
		>
			{toasts.map((toast) => {
				const borderClass =
					toast.tone === "copper"
						? "border-[var(--accent-copper)]/65"
						: toast.tone === "gold"
							? "border-[var(--accent-gold-rich)]/70"
							: "border-[var(--border-clover-strong)]";

				const dotClass =
					toast.tone === "copper"
						? "bg-[var(--accent-copper)]"
						: toast.tone === "gold"
							? "bg-[var(--accent-gold)]"
							: "bg-[var(--accent-silver)]";

				return (
					<div
						key={toast.id}
						role="status"
						className={`pointer-events-auto flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#0c0b09]/95 border ${borderClass} shadow-[0_18px_40px_-14px_rgba(0,0,0,0.9)] text-xs text-[var(--accent-silver)]`}
					>
						<div className="flex items-center gap-2.5 min-w-0">
							<span
								className={`w-2 h-2 rounded-full shrink-0 ${dotClass}`}
								aria-hidden="true"
							/>
							<span className="leading-snug">{toast.message}</span>
						</div>

						<div className="flex items-center gap-2 shrink-0">
							{toast.onUndo && (
								<button
									type="button"
									onClick={() => {
										toast.onUndo?.();
										onDismiss(toast.id);
									}}
									className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-[var(--accent-gold-rich)]/60 bg-[#1a1610] text-[var(--accent-gold)] hover:bg-[#241e14] font-medium cursor-pointer whitespace-nowrap"
								>
									<RotateCcw className="w-3 h-3" aria-hidden="true" />
									<span>{toast.undoLabel ?? "Undo"}</span>
								</button>
							)}
							<button
								type="button"
								aria-label="Dismiss notification"
								onClick={() => onDismiss(toast.id)}
								className="p-1 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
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
