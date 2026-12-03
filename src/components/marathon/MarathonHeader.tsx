import { useState } from "react";
import { Menu, X } from "lucide-react";
import type { MarathonSection } from "../../lib/marathonEngine";

interface MarathonHeaderProps {
	activeSection: MarathonSection;
	onNavigate: (section: MarathonSection) => void;
	onStartThread: () => void;
}

const NAV_ITEMS: Array<{ id: MarathonSection; label: string }> = [
	{ id: "community", label: "Community" },
	{ id: "partners", label: "Partners" },
	{ id: "training", label: "Training" },
	{ id: "races", label: "Races Near Me" },
];

export function MarathonHeader({
	activeSection,
	onNavigate,
	onStartThread,
}: MarathonHeaderProps) {
	const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

	const handleSelect = (section: MarathonSection) => {
		onNavigate(section);
		setMobileMenuOpen(false);
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	return (
		<header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E7EE]">
			<div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
				{/* Zone 1: Single text element wordmark */}
				<button
					type="button"
					onClick={() => handleSelect("community")}
					className="font-editorial text-xl font-bold tracking-tight text-[#11161D] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9381E]"
				>
					PaceLine
				</button>

				{/* Zone 2: 4 clean single-line text navigation links */}
				<nav
					aria-label="Primary navigation"
					className="hidden md:flex items-center gap-7 text-sm font-medium"
				>
					{NAV_ITEMS.map((item) => {
						const isActive = activeSection === item.id;
						return (
							<button
								key={item.id}
								type="button"
								aria-current={isActive ? "page" : undefined}
								onClick={() => handleSelect(item.id)}
								className={`relative py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9381E] ${
									isActive
										? "text-[#11161D] font-semibold"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								{item.label}
								{isActive && (
									<span
										aria-hidden="true"
										className="absolute left-0 right-0 -bottom-[13px] h-[2px] bg-[#D9381E]"
									/>
								)}
							</button>
						);
					})}
				</nav>

				{/* Zone 3: 1 primary action (+ compact mobile menu trigger on narrow screens) */}
				<div className="flex items-center gap-3 shrink-0">
					<button
						type="button"
						onClick={() => {
							setMobileMenuOpen(false);
							onStartThread();
						}}
						className="px-4 py-2 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B82C16] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9381E]"
					>
						Start a Thread
					</button>
					<button
						type="button"
						aria-label={mobileMenuOpen ? "Close menu" : "Open navigation menu"}
						aria-expanded={mobileMenuOpen}
						onClick={() => setMobileMenuOpen((prev) => !prev)}
						className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-[#E2E7EE] text-[#11161D] hover:bg-[#EFF2F6] transition-colors cursor-pointer"
					>
						{mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
					</button>
				</div>
			</div>

			{mobileMenuOpen && (
				<nav
					aria-label="Mobile navigation"
					className="md:hidden border-t border-[#E2E7EE] bg-white px-4 py-3 flex flex-col gap-1"
				>
					{NAV_ITEMS.map((item) => {
						const isActive = activeSection === item.id;
						return (
							<button
								key={item.id}
								type="button"
								aria-current={isActive ? "page" : undefined}
								onClick={() => handleSelect(item.id)}
								className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
									isActive
										? "bg-[#FDF1EE] text-[#D9381E] font-semibold"
										: "text-[#4E5A68] hover:bg-[#F7F8FA] hover:text-[#11161D]"
								}`}
							>
								{item.label}
							</button>
						);
					})}
				</nav>
			)}
		</header>
	);
}
