import { Compass, Layers } from "lucide-react";
import type { HfLandSection } from "../../lib/hfLandEngine";
import type { UiDimensionMode } from "../../lib/hyperDimensionEngine";
import { getSectionThemeDefinition } from "../../lib/sectionThemeEngine";

interface WorkspaceSubBarProps {
	activeSection: HfLandSection;
	onSelectSection: (section: HfLandSection) => void;
	dimensionMode: UiDimensionMode;
	onChangeDimensionMode: (mode: UiDimensionMode) => void;
}

const SECONDARY_WORKSPACES: Array<{ id: HfLandSection; label: string }> = [
	{ id: "data-train", label: "Data & Training" },
	{ id: "inference-lab", label: "Model Speed Lab" },
	{ id: "overview", label: "Project Overview" },
	{ id: "blueprint", label: "Blueprint" },
	{ id: "spatial-studio", label: "Spatial 3D" },
	{ id: "family-tree", label: "Family Tree" },
	{ id: "ship-scale", label: "Ship & QA" },
];

const DEPTH_OPTIONS: Array<{ id: UiDimensionMode; label: string }> = [
	{ id: "standard", label: "Flat" },
	{ id: "5d", label: "5D" },
	{ id: "6d", label: "6D" },
];

export function WorkspaceSubBar({
	activeSection,
	onSelectSection,
	dimensionMode,
	onChangeDimensionMode,
}: WorkspaceSubBarProps) {
	const activeWorld = getSectionThemeDefinition(activeSection);

	return (
		<div
			data-testid="workspace-sub-bar"
			className="mb-6 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)]/90 px-3 sm:px-4 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5"
		>
			<nav
				aria-label="Engineering workspaces"
				className="flex items-center gap-1.5 overflow-x-auto min-w-0 py-0.5"
			>
				<span className="inline-flex items-center gap-1.5 pr-2 mr-1 border-r border-[var(--border-silver)] text-xs font-medium text-[var(--accent-silver-muted)] whitespace-nowrap shrink-0">
					<Compass
						className="w-3.5 h-3.5 text-[var(--accent-gold)]"
						aria-hidden="true"
					/>
					<span>Workspaces</span>
				</span>

				{SECONDARY_WORKSPACES.map((item) => {
					const active = activeSection === item.id;
					return (
						<button
							key={item.id}
							type="button"
							data-nav-section={item.id}
							aria-current={active ? "page" : undefined}
							onClick={() => onSelectSection(item.id)}
							className={`px-2.5 py-1 rounded-lg border text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tab-accent)] ${
								active
									? "bg-[var(--tab-wash)] border-[var(--tab-border)] text-[var(--tab-accent)] font-semibold"
									: "border-transparent text-[var(--accent-silver-muted)] hover:bg-[var(--tab-wash)]/70 hover:text-[var(--tab-accent)] font-medium"
							}`}
						>
							{item.label}
						</button>
					);
				})}
			</nav>

			<div className="flex items-center justify-between lg:justify-end gap-3 shrink-0 border-t lg:border-t-0 border-[var(--border-silver)]/60 pt-2 lg:pt-0">
				<span
					key={activeSection}
					data-testid="active-world-palette-name"
					className="world-label-morph hidden sm:inline-flex items-center gap-1.5 text-xs text-[var(--accent-silver-muted)] whitespace-nowrap shrink-0"
				>
					<span className="font-semibold text-[var(--accent-gold)]">
						{activeWorld.name}
					</span>
					<span aria-hidden="true">·</span>
					<span className="hidden xl:inline">{activeWorld.placeLabel}</span>
				</span>

				<div className="flex items-center gap-2 shrink-0">
					<span className="inline-flex items-center gap-1 text-xs text-[var(--accent-silver-muted)] whitespace-nowrap shrink-0">
						<Layers
							className="w-3.5 h-3.5 text-[var(--accent-gold)]"
							aria-hidden="true"
						/>
						<span>Depth</span>
					</span>
					<div
						role="group"
						aria-label="Workspace dimensional depth"
						className="inline-flex items-center gap-1 p-0.5 rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)]"
					>
						{DEPTH_OPTIONS.map((opt) => {
							const active = dimensionMode === opt.id;
							return (
								<button
									key={opt.id}
									type="button"
									aria-pressed={active}
									data-testid={`subbar-depth-${opt.id}`}
									onClick={() => onChangeDimensionMode(opt.id)}
									className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] font-semibold border border-[var(--accent-gold-rich)]/55"
											: "border border-transparent text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)]"
									}`}
								>
									{opt.label}
								</button>
							);
						})}
					</div>
				</div>
			</div>
		</div>
	);
}
