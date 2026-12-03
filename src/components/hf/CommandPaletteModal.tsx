import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, CornerDownLeft, Search, X } from "lucide-react";
import {
	searchCommandPaletteItems,
	type CommandItemKind,
	type CommandPaletteItem,
} from "../../lib/uxNavigationEngine";

interface CommandPaletteModalProps {
	open: boolean;
	onClose: () => void;
	onSelectItem: (item: CommandPaletteItem) => void;
}

function kindLabel(kind: CommandItemKind): string {
	if (kind === "workspace") return "Workspace";
	if (kind === "action") return "Quick Action";
	return "HF Library";
}

function kindTextClass(kind: CommandItemKind): string {
	if (kind === "action") return "text-[var(--accent-copper)]";
	if (kind === "workspace") return "text-[var(--accent-gold)]";
	return "text-[var(--accent-silver-muted)]";
}

export function CommandPaletteModal({
	open,
	onClose,
	onSelectItem,
}: CommandPaletteModalProps) {
	const [query, setQuery] = useState("");
	const [activeIndex, setActiveIndex] = useState(0);
	const inputRef = useRef<HTMLInputElement | null>(null);

	const results = useMemo(() => searchCommandPaletteItems(query, 14), [query]);

	const safeActiveIndex =
		results.length === 0 ? 0 : Math.min(activeIndex, results.length - 1);

	useEffect(() => {
		if (!open) return;
		const timer = window.setTimeout(() => {
			inputRef.current?.focus();
		}, 10);
		return () => window.clearTimeout(timer);
	}, [open]);

	if (!open) return null;

	const handleSelect = (item: CommandPaletteItem) => {
		setQuery("");
		setActiveIndex(0);
		onSelectItem(item);
		onClose();
	};

	const handleKeyDown = (event: React.KeyboardEvent) => {
		if (event.key === "Escape") {
			event.preventDefault();
			setQuery("");
			onClose();
			return;
		}
		if (event.key === "ArrowDown") {
			event.preventDefault();
			if (results.length > 0) {
				setActiveIndex((prev) => (prev + 1) % results.length);
			}
			return;
		}
		if (event.key === "ArrowUp") {
			event.preventDefault();
			if (results.length > 0) {
				setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
			}
			return;
		}
		if (event.key === "Enter" && results[safeActiveIndex]) {
			event.preventDefault();
			handleSelect(results[safeActiveIndex]);
		}
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-xs px-4 pt-[12vh]"
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) {
					setQuery("");
					onClose();
				}
			}}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Global Command Palette"
				onKeyDown={handleKeyDown}
				className="w-full max-w-xl rounded-xl border border-[var(--border-clover-strong)] bg-[#0b0a08] shadow-[0_28px_70px_-16px_rgba(0,0,0,0.95)] overflow-hidden"
			>
				<div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-clover)] bg-[#080706]">
					<Search
						className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
						aria-hidden="true"
					/>
					<label htmlFor="global-command-input" className="sr-only">
						Jump to any Hugging Face library, workspace, or quick action
					</label>
					<input
						ref={inputRef}
						id="global-command-input"
						type="text"
						value={query}
						onChange={(e) => {
							setQuery(e.target.value);
							setActiveIndex(0);
						}}
						placeholder="Jump to any HF tool, workspace, or quick action..."
						className="flex-1 bg-transparent text-sm text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none"
					/>
					<button
						type="button"
						aria-label="Close Command Palette"
						onClick={() => {
							setQuery("");
							onClose();
						}}
						className="p-1 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
					>
						<X className="w-4 h-4" aria-hidden="true" />
					</button>
				</div>

				<div className="max-h-[52vh] overflow-y-auto divide-y divide-[var(--border-clover)]/45">
					{results.length === 0 ? (
						<div className="px-5 py-8 text-center">
							<p className="text-sm text-[var(--accent-silver)]">
								No matching libraries, workspaces, or actions
							</p>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-1">
								Try searching for Transformers, Xet, Maintenance, or Dashboard
								Migration.
							</p>
						</div>
					) : (
						results.map((item, idx) => {
							const selected = idx === safeActiveIndex;
							return (
								<button
									key={item.id}
									type="button"
									onMouseEnter={() => setActiveIndex(idx)}
									onClick={() => handleSelect(item)}
									className={`w-full px-4 py-3 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer ${
										selected ? "bg-[#1a1610]" : "hover:bg-[#12100d]"
									}`}
								>
									<div className="min-w-0">
										<div className="flex items-center gap-2">
											<span
												className={`text-sm font-medium truncate ${
													selected
														? "text-[var(--accent-gold)]"
														: "text-[var(--accent-silver)]"
												}`}
											>
												{item.title}
											</span>
											<span
												className={`text-[11px] font-mono shrink-0 ${kindTextClass(item.kind)}`}
											>
												{kindLabel(item.kind)}
											</span>
										</div>
										<p className="text-xs text-[var(--accent-silver-muted)] truncate mt-0.5">
											{item.subtitle}
										</p>
									</div>
									<ArrowRight
										className={`w-3.5 h-3.5 shrink-0 ${
											selected
												? "text-[var(--accent-gold)]"
												: "text-[var(--accent-silver-muted)]/60"
										}`}
										aria-hidden="true"
									/>
								</button>
							);
						})
					)}
				</div>

				<div className="px-4 py-2.5 border-t border-[var(--border-clover)] bg-[#080706] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--accent-silver-muted)] font-mono">
					<span className="inline-flex items-center gap-1.5">
						<CornerDownLeft className="w-3 h-3 text-[var(--accent-gold)]" aria-hidden="true" />
						<span>Enter to select · Up/Down to navigate</span>
					</span>
					<span>Esc to close</span>
				</div>
			</div>
		</div>
	);
}
