import type { HfLandSection } from "../../lib/hfLandEngine";

interface HfTopBarProps {
	activeSection: HfLandSection;
	onSelectSection: (section: HfLandSection) => void;
	onLaunchTaskOne: () => void;
}

const NAV_ITEMS: Array<{ id: HfLandSection; label: string }> = [
	{ id: "llm-course", label: "Learn Hub" },
	{ id: "blueprint", label: "Blueprint" },
	{ id: "data-train", label: "Dataset & Train" },
	{ id: "inference-lab", label: "Inference Lab" },
	{ id: "ship-scale", label: "Ops & QA" },
];

export function HfTopBar({
	activeSection,
	onSelectSection,
	onLaunchTaskOne,
}: HfTopBarProps) {
	return (
		<header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
			<div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-8">
				{/* Zone 1: Single-element brand wordmark */}
				<button
					type="button"
					onClick={() => onSelectSection("overview")}
					className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 rounded-sm"
				>
					Hugging Face Land
				</button>

				{/* Zone 2: Five concise single-line navigation links */}
				<nav
					aria-label="Primary navigation"
					className="hidden md:flex items-center gap-6"
				>
					{NAV_ITEMS.map((item) => {
						const active = activeSection === item.id;
						return (
							<button
								key={item.id}
								type="button"
								onClick={() => onSelectSection(item.id)}
								className={`relative h-14 inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700 ${
									active
										? "text-slate-950"
										: "text-slate-600 hover:text-slate-950"
								}`}
							>
								{item.label}
								{active && (
									<span
										aria-hidden="true"
										className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-600"
									/>
								)}
							</button>
						);
					})}
				</nav>

				{/* Zone 3: Single primary CTA */}
				<div className="flex items-center shrink-0">
					<button
						type="button"
						onClick={onLaunchTaskOne}
						className="px-4 py-2 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-700"
					>
						Chapter 1 Quiz
					</button>
				</div>
			</div>

			{/* Compact mobile navigation row */}
			<nav
				aria-label="Mobile navigation"
				className="md:hidden border-t border-slate-100 px-4 h-10 flex items-center gap-5 overflow-x-auto"
			>
				{NAV_ITEMS.map((item) => {
					const active = activeSection === item.id;
					return (
						<button
							key={item.id}
							type="button"
							onClick={() => onSelectSection(item.id)}
							className={`h-10 inline-flex items-center text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
								active
									? "border-amber-600 text-slate-950"
									: "border-transparent text-slate-600"
							}`}
						>
							{item.label}
						</button>
					);
				})}
			</nav>
		</header>
	);
}
