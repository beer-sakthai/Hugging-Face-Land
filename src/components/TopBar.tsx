import { Play } from "lucide-react";
import type { AppSection, WorkflowStatus } from "../types";

interface TopBarProps {
	activeSection: AppSection;
	onSelectSection: (section: AppSection) => void;
	onRunPatchWorkflow: () => void;
	workflowStatus: WorkflowStatus;
	isStarting: boolean;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string }> = [
	{ id: "state-machine", label: "State Machine" },
	{ id: "data-pipeline", label: "Data Pipeline" },
	{ id: "rtl-map", label: "RTL Map" },
	{ id: "design-docs", label: "Design Docs" },
	{ id: "release-prs", label: "Release PRs" },
];

export function TopBar({
	activeSection,
	onSelectSection,
	onRunPatchWorkflow,
	workflowStatus,
	isStarting,
}: TopBarProps) {
	const isBusy =
		isStarting ||
		workflowStatus === "running" ||
		workflowStatus === "waiting";

	return (
		<header className="sticky top-0 z-30 bg-white border-b border-slate-200">
			<div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-4 md:gap-8">
				{/* Zone 1: Single-element brand wordmark */}
				<button
					type="button"
					onClick={() => onSelectSection("state-machine")}
					className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 rounded"
				>
					Patchline
				</button>

				{/* Zone 2: Clean single-line text navigation (desktop) */}
				<nav
					aria-label="Primary navigation"
					className="hidden md:flex items-center gap-7"
				>
					{NAV_ITEMS.map((item) => {
						const isActive = activeSection === item.id;
						return (
							<button
								key={item.id}
								type="button"
								onClick={() => onSelectSection(item.id)}
								aria-current={isActive ? "page" : undefined}
								className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
									isActive
										? "text-slate-900"
										: "text-slate-600 hover:text-slate-900"
								}`}
							>
								{item.label}
								{isActive && (
									<span
										aria-hidden="true"
										className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
									/>
								)}
							</button>
						);
					})}
				</nav>

				{/* Zone 3: Single primary action */}
				<div className="flex items-center shrink-0">
					<button
						type="button"
						onClick={onRunPatchWorkflow}
						disabled={isBusy}
						className={`inline-flex items-center gap-2 px-3.5 md:px-4 py-1.5 md:py-2 text-xs md:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
							isBusy
								? "bg-slate-200 text-slate-500 cursor-not-allowed"
								: "bg-slate-900 text-white hover:bg-slate-800 cursor-pointer"
						}`}
					>
						<Play className="w-3.5 h-3.5" aria-hidden="true" />
						<span>{isBusy ? "Patch Running" : "Run Patch Workflow"}</span>
					</button>
				</div>
			</div>

			{/* Mobile navigation strip (keeps sticky header under 11% of 844px mobile viewport) */}
			<nav
				aria-label="Mobile navigation"
				className="md:hidden border-t border-slate-100 px-4 flex items-center gap-5 overflow-x-auto"
			>
				{NAV_ITEMS.map((item) => {
					const isActive = activeSection === item.id;
					return (
						<button
							key={item.id}
							type="button"
							onClick={() => onSelectSection(item.id)}
							aria-current={isActive ? "page" : undefined}
							className={`relative py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								isActive
									? "text-slate-900"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							{item.label}
							{isActive && (
								<span
									aria-hidden="true"
									className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
								/>
							)}
						</button>
					);
				})}
			</nav>
		</header>
	);
}
