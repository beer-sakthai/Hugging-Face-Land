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

const KIND_FILTER_OPTIONS: Array<{
	id: "all" | CommandItemKind;
	label: string;
}> = [
	{ id: "all", label: "All" },
	{ id: "workspace", label: "Workspaces" },
	{ id: "action", label: "Actions" },
	{ id: "tool", label: "HF Libraries" },
];

export function CommandPaletteModal({
	open,
	onClose,
	onSelectItem,
}: CommandPaletteModalProps) {
	const [query, setQuery] = useState("");
	const [kindFilter, setKindFilter] = useState<"all" | CommandItemKind>("all");
	const [activeIndex, setActiveIndex] = useState(0);
	const inputRef = useRef<HTMLInputElement | null>(null);
	const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);

	const results = useMemo(
		() => searchCommandPaletteItems(query, 18, kindFilter),
		[query, kindFilter],
	);

	const safeActiveIndex =
		results.length === 0 ? 0 : Math.min(activeIndex, results.length - 1);
	const activeItem = results[safeActiveIndex];
	const activeOptionId = activeItem ? `cmd-option-${activeItem.id}` : undefined;

	useEffect(() => {
		if (!open) return;
		const timer = window.setTimeout(() => {
			inputRef.current?.focus();
		}, 10);
		return () => window.clearTimeout(timer);
	}, [open]);

	useEffect(() => {
		if (!open || results.length === 0) return;
		optionRefs.current[safeActiveIndex]?.scrollIntoView({ block: "nearest" });
	}, [open, safeActiveIndex, results.length]);

	if (!open) return null;

	const resetAndClose = () => {
		setQuery("");
		setKindFilter("all");
		setActiveIndex(0);
		onClose();
	};

	const handleSelect = (item: CommandPaletteItem) => {
		setQuery("");
		setKindFilter("all");
		setActiveIndex(0);
		onSelectItem(item);
		onClose();
	};

	const handleKeyDown = (event: React.KeyboardEvent) => {
		if (event.key === "Escape") {
			event.preventDefault();
			resetAndClose();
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
		if (event.key === "Home" && results.length > 0) {
			event.preventDefault();
			setActiveIndex(0);
			return;
		}
		if (event.key === "End" && results.length > 0) {
			event.preventDefault();
			setActiveIndex(results.length - 1);
			return;
		}
		if (event.key === "Enter" && results[safeActiveIndex]) {
			event.preventDefault();
			handleSelect(results[safeActiveIndex]);
		}
	};

	return (
		<div
			className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 backdrop-blur-xs px-4 pt-[10vh]"
			onMouseDown={(e) => {
				if (e.target === e.currentTarget) {
					resetAndClose();
				}
			}}
		>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Global Command Palette"
				data-testid="command-palette-dialog"
				onKeyDown={handleKeyDown}
				className="w-full max-w-xl rounded-xl border border-[var(--border-clover-strong)] bg-[var(--surface-popover)] shadow-[var(--shadow-elevated)] overflow-hidden"
			>
				<div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-clover)] bg-[var(--surface-clover-elevated)]">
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
						role="combobox"
						aria-expanded="true"
						aria-controls="command-palette-listbox"
						aria-autocomplete="list"
						aria-activedescendant={activeOptionId}
						value={query}
						onChange={(e) => {
							setQuery(e.target.value);
							setActiveIndex(0);
						}}
						placeholder="Jump to any HF tool, workspace, or quick action..."
						className="flex-1 bg-transparent text-sm text-[var(--accent-silver-brighter)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none"
					/>
					{query.length > 0 && (
						<button
							type="button"
							aria-label="Clear command search"
							data-testid="command-palette-clear-btn"
							onClick={() => {
								setQuery("");
								setActiveIndex(0);
								inputRef.current?.focus();
							}}
							className="px-2 py-0.5 rounded text-[11px] font-medium text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] bg-[var(--surface-control)] border border-[var(--border-clover)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
						>
							Clear
						</button>
					)}
					<button
						type="button"
						aria-label="Close Command Palette"
						onClick={resetAndClose}
						className="p-1 rounded-md text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
					>
						<X className="w-4 h-4" aria-hidden="true" />
					</button>
				</div>

				{/* Category Filter Strip */}
				<div className="px-4 py-2 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/60 flex flex-wrap items-center justify-between gap-2">
					<div
						role="group"
						aria-label="Filter command palette by category"
						className="flex flex-wrap items-center gap-1"
					>
						{KIND_FILTER_OPTIONS.map((option) => {
							const active = kindFilter === option.id;
							return (
								<button
									key={option.id}
									type="button"
									aria-pressed={active}
									data-testid={`cmd-filter-${option.id}`}
									onClick={() => {
										setKindFilter(option.id);
										setActiveIndex(0);
										inputRef.current?.focus();
									}}
									className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/70"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent hover:border-[var(--border-clover)]"
									}`}
								>
									{option.label}
								</button>
							);
						})}
					</div>
					<span
						data-testid="command-palette-count"
						className="text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)]"
					>
						{results.length} {results.length === 1 ? "match" : "matches"}
					</span>
				</div>

				<div
					id="command-palette-listbox"
					role="listbox"
					aria-label="Command palette results"
					className="max-h-[50vh] overflow-y-auto divide-y divide-[var(--border-clover)]/45"
				>
					{results.length === 0 ? (
						<div className="px-5 py-8 text-center">
							<p className="text-sm text-[var(--accent-silver)]">
								No matching libraries, workspaces, or actions
							</p>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-1">
								Try searching for Transformers, Xet, Maintenance, or Dashboard
								Migration.
							</p>
							{(query.trim().length > 0 || kindFilter !== "all") && (
								<button
									type="button"
									onClick={() => {
										setQuery("");
										setKindFilter("all");
										setActiveIndex(0);
										inputRef.current?.focus();
									}}
									className="mt-3 px-3 py-1.5 rounded-md border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-xs font-medium text-[var(--accent-gold)] hover:bg-[var(--surface-active)] cursor-pointer transition-colors"
								>
									Show All Commands
								</button>
							)}
						</div>
					) : (
						results.map((item, idx) => {
							const selected = idx === safeActiveIndex;
							return (
								<button
									key={item.id}
									id={`cmd-option-${item.id}`}
									ref={(el) => {
										optionRefs.current[idx] = el;
									}}
									type="button"
									role="option"
									aria-selected={selected}
									onMouseEnter={() => setActiveIndex(idx)}
									onClick={() => handleSelect(item)}
									className={`w-full px-4 py-3 text-left flex items-center justify-between gap-4 transition-colors cursor-pointer ${
										selected
											? "bg-[var(--surface-active)]"
											: "hover:bg-[var(--surface-clover-hover)]"
									}`}
								>
									<div className="min-w-0">
										<div className="flex items-center gap-2">
											<span
												className={`text-sm font-medium truncate ${
													selected
														? "text-[var(--accent-gold)]"
														: "text-[var(--accent-silver-brighter)]"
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

				<div className="px-4 py-2.5 border-t border-[var(--border-clover)] bg-[var(--surface-clover-elevated)] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--accent-silver-muted)] font-mono">
					<span className="inline-flex items-center gap-1.5">
						<CornerDownLeft
							className="w-3 h-3 text-[var(--accent-gold)]"
							aria-hidden="true"
						/>
						<span>Enter to select · Up/Down/Home/End</span>
					</span>
					<span>⌘K or / anytime · Esc to close</span>
				</div>
			</div>
		</div>
	);
}
