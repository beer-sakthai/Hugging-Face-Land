import type { HfLandSection } from "../../lib/hfLandEngine";
import type { UiDimensionMode } from "../../lib/hyperDimensionEngine";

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
	{ id: "standard", label: "3D" },
	{ id: "4d", label: "4D" },
	{ id: "5d", label: "5D" },
	{ id: "6d", label: "6D" },
];

export function WorkspaceSubBar({
	activeSection,
	onSelectSection,
	dimensionMode,
	onChangeDimensionMode,
}: WorkspaceSubBarProps) {
	return (
		<div
			data-testid="workspace-sub-bar"
			className="mt-1 mb-5 rounded-lg border border-neutral-800 bg-neutral-950 p-3 sm:p-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px] text-neutral-300"
		>
			<div className="flex flex-wrap items-center gap-2.5 min-w-0 max-w-full">
				{SECONDARY_WORKSPACES.map((item) => {
					const active = activeSection === item.id;
					return (
						<button
							key={item.id}
							type="button"
							data-nav-section={item.id}
							data-word-box="subbar"
							aria-current={active ? "page" : undefined}
							onClick={() => onSelectSection(item.id)}
							className={`px-4 py-2 m-0.5 rounded-md border text-[13px] leading-snug tracking-[0.01em] transition-colors max-w-full overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer ${
								active
									? "border-neutral-400 bg-neutral-800 text-neutral-50 font-semibold"
									: "border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 hover:text-neutral-50"
							}`}
						>
							{item.label}
						</button>
					);
				})}
			</div>

			<div className="flex flex-wrap items-center gap-2.5 min-w-0 max-w-full">
				{DEPTH_OPTIONS.map((opt) => {
					const active = dimensionMode === opt.id;
					return (
						<button
							key={opt.id}
							type="button"
							aria-pressed={active}
							data-testid={`subbar-depth-${opt.id}`}
							data-word-box="depth"
							onClick={() => onChangeDimensionMode(opt.id)}
							className={`px-4 py-2 m-0.5 rounded-md border text-[13px] leading-snug tracking-[0.01em] transition-colors max-w-full overflow-hidden text-ellipsis whitespace-nowrap cursor-pointer ${
								active
									? "border-neutral-400 bg-neutral-800 text-neutral-50 font-semibold"
									: "border-neutral-700 bg-neutral-900 text-neutral-200 hover:bg-neutral-800 hover:text-neutral-50"
							}`}
						>
							{opt.label}
						</button>
					);
				})}
			</div>
		</div>
	);
}
