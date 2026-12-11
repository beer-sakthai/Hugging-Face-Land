import { Moon, Sun } from "lucide-react";
import { THEME_OPTIONS, type ThemeVariant } from "../../lib/themeEngine";

interface ThemeSwitcherProps {
	theme: ThemeVariant;
	onChangeTheme: (next: ThemeVariant) => void;
}

export function ThemeSwitcher({ theme, onChangeTheme }: ThemeSwitcherProps) {
	return (
		<div
			role="group"
			aria-label="Color theme"
			className="inline-flex items-center gap-0.5 p-0.5 rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] shrink-0"
		>
			{THEME_OPTIONS.map((option) => {
				const active = theme === option.id;
				const isDark = option.id === "obsidian";
				const Icon = isDark ? Moon : Sun;
				const plainLabel = isDark ? "Dark" : "Light";
				const plainTitle = isDark
					? "Switch to dark theme"
					: "Switch to light theme";
				return (
					<button
						key={option.id}
						type="button"
						aria-pressed={active}
						title={plainTitle}
						onClick={() => onChangeTheme(option.id)}
						className={`inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
							active
								? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--border-clover-strong)]"
								: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] hover:bg-[var(--surface-clover-hover)] border border-transparent"
						}`}
					>
						<Icon
							className={`w-3.5 h-3.5 shrink-0 ${
								active
									? option.id === "light-neutral"
										? "text-[var(--accent-copper)]"
										: "text-[var(--accent-gold)]"
									: ""
							}`}
							aria-hidden="true"
						/>
						<span className="sr-only sm:not-sr-only">{plainLabel}</span>
					</button>
				);
			})}
		</div>
	);
}
