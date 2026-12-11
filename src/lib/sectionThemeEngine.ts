import type { HfLandSection } from "./hfLandEngine";
import {
	THEME_PALETTES,
	triggerThemeTransition,
	type ApplyThemeOptions,
	type ThemeRootTarget,
	type ThemeVariant,
} from "./themeEngine";

export interface SectionThemeColors {
	accent: string;
	accentRich: string;
	accentSecondary: string;
	accentSecondaryRich: string;
	surfaceActive: string;
	border: string;
	borderStrong: string;
	ctaBg: string;
	ctaHover: string;
	ctaInk: string;
	selectionBg: string;
	selectionInk: string;
	chartGrid: string;
	chartPrimary: string;
	chartPrimaryRich: string;
	navWash: string;
}

export interface SectionThemeDefinition {
	section: HfLandSection;
	name: string;
	obsidian: SectionThemeColors;
	"light-neutral": SectionThemeColors;
}

export const SECTION_THEMES: Record<HfLandSection, SectionThemeDefinition> = {
	"dashboard-migration": {
		section: "dashboard-migration",
		name: "Amber Gold",
		obsidian: {
			accent: "#f4d58d",
			accentRich: "#d4a23a",
			accentSecondary: "#e38c5c",
			accentSecondaryRich: "#c66a38",
			surfaceActive: "#1c170f",
			border: "rgba(212, 162, 58, 0.24)",
			borderStrong: "rgba(212, 162, 58, 0.50)",
			ctaBg: "#f4d58d",
			ctaHover: "#fae2a8",
			ctaInk: "#070708",
			selectionBg: "rgba(212, 162, 58, 0.28)",
			selectionInk: "#f4d58d",
			chartGrid: "rgba(212, 162, 58, 0.15)",
			chartPrimary: "#e8c97d",
			chartPrimaryRich: "#d4a23a",
			navWash: "rgba(212, 162, 58, 0.14)",
		},
		"light-neutral": {
			accent: "#8c5e08",
			accentRich: "#b07b18",
			accentSecondary: "#b34a1c",
			accentSecondaryRich: "#943a12",
			surfaceActive: "#f6eed9",
			border: "rgba(140, 94, 8, 0.20)",
			borderStrong: "rgba(140, 94, 8, 0.44)",
			ctaBg: "#8c5e08",
			ctaHover: "#714b06",
			ctaInk: "#ffffff",
			selectionBg: "rgba(155, 106, 16, 0.18)",
			selectionInk: "#171a1f",
			chartGrid: "rgba(140, 94, 8, 0.14)",
			chartPrimary: "#9b6a10",
			chartPrimaryRich: "#b07b18",
			navWash: "rgba(176, 123, 24, 0.12)",
		},
	},
	"design-docs": {
		section: "design-docs",
		name: "Cobalt Blue",
		obsidian: {
			accent: "#7dd3fc",
			accentRich: "#38bdf8",
			accentSecondary: "#818cf8",
			accentSecondaryRich: "#6366f1",
			surfaceActive: "#0d1a26",
			border: "rgba(56, 189, 248, 0.24)",
			borderStrong: "rgba(56, 189, 248, 0.52)",
			ctaBg: "#7dd3fc",
			ctaHover: "#bae6fd",
			ctaInk: "#06111c",
			selectionBg: "rgba(56, 189, 248, 0.26)",
			selectionInk: "#e0f2fe",
			chartGrid: "rgba(56, 189, 248, 0.16)",
			chartPrimary: "#7dd3fc",
			chartPrimaryRich: "#38bdf8",
			navWash: "rgba(56, 189, 248, 0.14)",
		},
		"light-neutral": {
			accent: "#0369a1",
			accentRich: "#0284c7",
			accentSecondary: "#4338ca",
			accentSecondaryRich: "#3730a3",
			surfaceActive: "#e0f2fe",
			border: "rgba(3, 105, 161, 0.20)",
			borderStrong: "rgba(3, 105, 161, 0.46)",
			ctaBg: "#0369a1",
			ctaHover: "#075985",
			ctaInk: "#ffffff",
			selectionBg: "rgba(2, 132, 199, 0.16)",
			selectionInk: "#0c4a6e",
			chartGrid: "rgba(3, 105, 161, 0.14)",
			chartPrimary: "#0284c7",
			chartPrimaryRich: "#0369a1",
			navWash: "rgba(2, 132, 199, 0.11)",
		},
	},
	"ecosystem-hub": {
		section: "ecosystem-hub",
		name: "Emerald Sage",
		obsidian: {
			accent: "#6ee7b7",
			accentRich: "#10b981",
			accentSecondary: "#5eead4",
			accentSecondaryRich: "#14b8a6",
			surfaceActive: "#0c1d18",
			border: "rgba(16, 185, 129, 0.24)",
			borderStrong: "rgba(16, 185, 129, 0.52)",
			ctaBg: "#6ee7b7",
			ctaHover: "#a7f3d0",
			ctaInk: "#051912",
			selectionBg: "rgba(16, 185, 129, 0.26)",
			selectionInk: "#d1fae5",
			chartGrid: "rgba(16, 185, 129, 0.16)",
			chartPrimary: "#6ee7b7",
			chartPrimaryRich: "#10b981",
			navWash: "rgba(16, 185, 129, 0.14)",
		},
		"light-neutral": {
			accent: "#047857",
			accentRich: "#059669",
			accentSecondary: "#0f766e",
			accentSecondaryRich: "#115e59",
			surfaceActive: "#d1fae5",
			border: "rgba(4, 120, 87, 0.20)",
			borderStrong: "rgba(4, 120, 87, 0.46)",
			ctaBg: "#047857",
			ctaHover: "#065f46",
			ctaInk: "#ffffff",
			selectionBg: "rgba(5, 150, 105, 0.16)",
			selectionInk: "#064e3b",
			chartGrid: "rgba(4, 120, 87, 0.14)",
			chartPrimary: "#059669",
			chartPrimaryRich: "#047857",
			navWash: "rgba(5, 150, 105, 0.11)",
		},
	},
	"hf-design": {
		section: "hf-design",
		name: "Rose Coral",
		obsidian: {
			accent: "#fda4af",
			accentRich: "#f43f5e",
			accentSecondary: "#fdba74",
			accentSecondaryRich: "#ea580c",
			surfaceActive: "#221015",
			border: "rgba(244, 63, 94, 0.25)",
			borderStrong: "rgba(244, 63, 94, 0.54)",
			ctaBg: "#fda4af",
			ctaHover: "#fecdd3",
			ctaInk: "#1d070c",
			selectionBg: "rgba(244, 63, 94, 0.26)",
			selectionInk: "#ffe4e6",
			chartGrid: "rgba(244, 63, 94, 0.16)",
			chartPrimary: "#fda4af",
			chartPrimaryRich: "#f43f5e",
			navWash: "rgba(244, 63, 94, 0.15)",
		},
		"light-neutral": {
			accent: "#be123c",
			accentRich: "#e11d48",
			accentSecondary: "#c2410c",
			accentSecondaryRich: "#9a3412",
			surfaceActive: "#ffe4e6",
			border: "rgba(190, 18, 60, 0.20)",
			borderStrong: "rgba(190, 18, 60, 0.45)",
			ctaBg: "#be123c",
			ctaHover: "#9f1239",
			ctaInk: "#ffffff",
			selectionBg: "rgba(225, 29, 72, 0.15)",
			selectionInk: "#881337",
			chartGrid: "rgba(190, 18, 60, 0.14)",
			chartPrimary: "#e11d48",
			chartPrimaryRich: "#be123c",
			navWash: "rgba(225, 29, 72, 0.10)",
		},
	},
	"llm-course": {
		section: "llm-course",
		name: "Amethyst Violet",
		obsidian: {
			accent: "#c4b5fd",
			accentRich: "#8b5cf6",
			accentSecondary: "#f0abfc",
			accentSecondaryRich: "#c026d3",
			surfaceActive: "#191326",
			border: "rgba(139, 92, 246, 0.26)",
			borderStrong: "rgba(139, 92, 246, 0.54)",
			ctaBg: "#c4b5fd",
			ctaHover: "#ddd6fe",
			ctaInk: "#120922",
			selectionBg: "rgba(139, 92, 246, 0.28)",
			selectionInk: "#ede9fe",
			chartGrid: "rgba(139, 92, 246, 0.16)",
			chartPrimary: "#c4b5fd",
			chartPrimaryRich: "#8b5cf6",
			navWash: "rgba(139, 92, 246, 0.16)",
		},
		"light-neutral": {
			accent: "#6d28d9",
			accentRich: "#7c3aed",
			accentSecondary: "#a21caf",
			accentSecondaryRich: "#86198f",
			surfaceActive: "#ede9fe",
			border: "rgba(109, 40, 217, 0.20)",
			borderStrong: "rgba(109, 40, 217, 0.46)",
			ctaBg: "#6d28d9",
			ctaHover: "#5b21b6",
			ctaInk: "#ffffff",
			selectionBg: "rgba(124, 58, 237, 0.16)",
			selectionInk: "#4c1d95",
			chartGrid: "rgba(109, 40, 217, 0.14)",
			chartPrimary: "#7c3aed",
			chartPrimaryRich: "#6d28d9",
			navWash: "rgba(124, 58, 237, 0.11)",
		},
	},
	"spatial-studio": {
		section: "spatial-studio",
		name: "Ocean Teal",
		obsidian: {
			accent: "#5eead4",
			accentRich: "#14b8a6",
			accentSecondary: "#7dd3fc",
			accentSecondaryRich: "#0284c7",
			surfaceActive: "#0b1d1c",
			border: "rgba(20, 184, 166, 0.25)",
			borderStrong: "rgba(20, 184, 166, 0.52)",
			ctaBg: "#5eead4",
			ctaHover: "#99f6e4",
			ctaInk: "#051918",
			selectionBg: "rgba(20, 184, 166, 0.26)",
			selectionInk: "#ccfbf1",
			chartGrid: "rgba(20, 184, 166, 0.16)",
			chartPrimary: "#5eead4",
			chartPrimaryRich: "#14b8a6",
			navWash: "rgba(20, 184, 166, 0.15)",
		},
		"light-neutral": {
			accent: "#0f766e",
			accentRich: "#0d9488",
			accentSecondary: "#0369a1",
			accentSecondaryRich: "#075985",
			surfaceActive: "#ccfbf1",
			border: "rgba(15, 118, 110, 0.20)",
			borderStrong: "rgba(15, 118, 110, 0.45)",
			ctaBg: "#0f766e",
			ctaHover: "#115e59",
			ctaInk: "#ffffff",
			selectionBg: "rgba(13, 148, 136, 0.16)",
			selectionInk: "#134e4a",
			chartGrid: "rgba(15, 118, 110, 0.14)",
			chartPrimary: "#0d9488",
			chartPrimaryRich: "#0f766e",
			navWash: "rgba(13, 148, 136, 0.11)",
		},
	},
	"family-tree": {
		section: "family-tree",
		name: "Sunset Tangerine",
		obsidian: {
			accent: "#fdba74",
			accentRich: "#f97316",
			accentSecondary: "#fcd34d",
			accentSecondaryRich: "#d97706",
			surfaceActive: "#22150c",
			border: "rgba(249, 115, 22, 0.25)",
			borderStrong: "rgba(249, 115, 22, 0.54)",
			ctaBg: "#fdba74",
			ctaHover: "#fed7aa",
			ctaInk: "#1b0d04",
			selectionBg: "rgba(249, 115, 22, 0.26)",
			selectionInk: "#ffedd5",
			chartGrid: "rgba(249, 115, 22, 0.16)",
			chartPrimary: "#fdba74",
			chartPrimaryRich: "#f97316",
			navWash: "rgba(249, 115, 22, 0.15)",
		},
		"light-neutral": {
			accent: "#c2410c",
			accentRich: "#ea580c",
			accentSecondary: "#b45309",
			accentSecondaryRich: "#92400e",
			surfaceActive: "#ffedd5",
			border: "rgba(194, 65, 12, 0.20)",
			borderStrong: "rgba(194, 65, 12, 0.45)",
			ctaBg: "#c2410c",
			ctaHover: "#9a3412",
			ctaInk: "#ffffff",
			selectionBg: "rgba(234, 88, 12, 0.16)",
			selectionInk: "#7c2d12",
			chartGrid: "rgba(194, 65, 12, 0.14)",
			chartPrimary: "#ea580c",
			chartPrimaryRich: "#c2410c",
			navWash: "rgba(234, 88, 12, 0.11)",
		},
	},
	overview: {
		section: "overview",
		name: "Royal Indigo",
		obsidian: {
			accent: "#93c5fd",
			accentRich: "#3b82f6",
			accentSecondary: "#a5b4fc",
			accentSecondaryRich: "#6366f1",
			surfaceActive: "#101726",
			border: "rgba(59, 130, 246, 0.25)",
			borderStrong: "rgba(59, 130, 246, 0.52)",
			ctaBg: "#93c5fd",
			ctaHover: "#bfdbfe",
			ctaInk: "#071020",
			selectionBg: "rgba(59, 130, 246, 0.26)",
			selectionInk: "#dbeafe",
			chartGrid: "rgba(59, 130, 246, 0.16)",
			chartPrimary: "#93c5fd",
			chartPrimaryRich: "#3b82f6",
			navWash: "rgba(59, 130, 246, 0.15)",
		},
		"light-neutral": {
			accent: "#1d4ed8",
			accentRich: "#2563eb",
			accentSecondary: "#4338ca",
			accentSecondaryRich: "#3730a3",
			surfaceActive: "#dbeafe",
			border: "rgba(29, 78, 216, 0.20)",
			borderStrong: "rgba(29, 78, 216, 0.45)",
			ctaBg: "#1d4ed8",
			ctaHover: "#1e40af",
			ctaInk: "#ffffff",
			selectionBg: "rgba(37, 99, 235, 0.16)",
			selectionInk: "#1e3a8a",
			chartGrid: "rgba(29, 78, 216, 0.14)",
			chartPrimary: "#2563eb",
			chartPrimaryRich: "#1d4ed8",
			navWash: "rgba(37, 99, 235, 0.11)",
		},
	},
	blueprint: {
		section: "blueprint",
		name: "Meadow Jade",
		obsidian: {
			accent: "#86efac",
			accentRich: "#22c55e",
			accentSecondary: "#bef264",
			accentSecondaryRich: "#84cc16",
			surfaceActive: "#0d1e13",
			border: "rgba(34, 197, 94, 0.25)",
			borderStrong: "rgba(34, 197, 94, 0.52)",
			ctaBg: "#86efac",
			ctaHover: "#bbf7d0",
			ctaInk: "#06180c",
			selectionBg: "rgba(34, 197, 94, 0.26)",
			selectionInk: "#dcfce7",
			chartGrid: "rgba(34, 197, 94, 0.16)",
			chartPrimary: "#86efac",
			chartPrimaryRich: "#22c55e",
			navWash: "rgba(34, 197, 94, 0.15)",
		},
		"light-neutral": {
			accent: "#15803d",
			accentRich: "#16a34a",
			accentSecondary: "#4d7c0f",
			accentSecondaryRich: "#3f6212",
			surfaceActive: "#dcfce7",
			border: "rgba(21, 128, 61, 0.20)",
			borderStrong: "rgba(21, 128, 61, 0.45)",
			ctaBg: "#15803d",
			ctaHover: "#166534",
			ctaInk: "#ffffff",
			selectionBg: "rgba(22, 163, 74, 0.16)",
			selectionInk: "#14532d",
			chartGrid: "rgba(21, 128, 61, 0.14)",
			chartPrimary: "#16a34a",
			chartPrimaryRich: "#15803d",
			navWash: "rgba(22, 163, 74, 0.11)",
		},
	},
	"data-train": {
		section: "data-train",
		name: "Ochre Sun",
		obsidian: {
			accent: "#fcd34d",
			accentRich: "#eab308",
			accentSecondary: "#fb923c",
			accentSecondaryRich: "#ea580c",
			surfaceActive: "#1e1a0b",
			border: "rgba(234, 179, 8, 0.25)",
			borderStrong: "rgba(234, 179, 8, 0.52)",
			ctaBg: "#fcd34d",
			ctaHover: "#fde68a",
			ctaInk: "#171204",
			selectionBg: "rgba(234, 179, 8, 0.26)",
			selectionInk: "#fef9c3",
			chartGrid: "rgba(234, 179, 8, 0.16)",
			chartPrimary: "#fcd34d",
			chartPrimaryRich: "#eab308",
			navWash: "rgba(234, 179, 8, 0.15)",
		},
		"light-neutral": {
			accent: "#a16207",
			accentRich: "#ca8a04",
			accentSecondary: "#c2410c",
			accentSecondaryRich: "#9a3412",
			surfaceActive: "#fef9c3",
			border: "rgba(161, 98, 7, 0.20)",
			borderStrong: "rgba(161, 98, 7, 0.45)",
			ctaBg: "#a16207",
			ctaHover: "#854d0e",
			ctaInk: "#ffffff",
			selectionBg: "rgba(202, 138, 4, 0.16)",
			selectionInk: "#713f12",
			chartGrid: "rgba(161, 98, 7, 0.14)",
			chartPrimary: "#ca8a04",
			chartPrimaryRich: "#a16207",
			navWash: "rgba(202, 138, 4, 0.11)",
		},
	},
	"inference-lab": {
		section: "inference-lab",
		name: "Arctic Cyan",
		obsidian: {
			accent: "#67e8f9",
			accentRich: "#06b6d4",
			accentSecondary: "#93c5fd",
			accentSecondaryRich: "#3b82f6",
			surfaceActive: "#091d22",
			border: "rgba(6, 182, 212, 0.25)",
			borderStrong: "rgba(6, 182, 212, 0.52)",
			ctaBg: "#67e8f9",
			ctaHover: "#a5f3fc",
			ctaInk: "#05181d",
			selectionBg: "rgba(6, 182, 212, 0.26)",
			selectionInk: "#cffafe",
			chartGrid: "rgba(6, 182, 212, 0.16)",
			chartPrimary: "#67e8f9",
			chartPrimaryRich: "#06b6d4",
			navWash: "rgba(6, 182, 212, 0.15)",
		},
		"light-neutral": {
			accent: "#0e7490",
			accentRich: "#0891b2",
			accentSecondary: "#1d4ed8",
			accentSecondaryRich: "#1e40af",
			surfaceActive: "#cffafe",
			border: "rgba(14, 116, 144, 0.20)",
			borderStrong: "rgba(14, 116, 144, 0.45)",
			ctaBg: "#0e7490",
			ctaHover: "#155e75",
			ctaInk: "#ffffff",
			selectionBg: "rgba(8, 145, 178, 0.16)",
			selectionInk: "#164e63",
			chartGrid: "rgba(14, 116, 144, 0.14)",
			chartPrimary: "#0891b2",
			chartPrimaryRich: "#0e7490",
			navWash: "rgba(8, 145, 178, 0.11)",
		},
	},
	"ship-scale": {
		section: "ship-scale",
		name: "Berry Plum",
		obsidian: {
			accent: "#f0abfc",
			accentRich: "#d946ef",
			accentSecondary: "#f9a8d4",
			accentSecondaryRich: "#ec4899",
			surfaceActive: "#201124",
			border: "rgba(217, 70, 239, 0.25)",
			borderStrong: "rgba(217, 70, 239, 0.52)",
			ctaBg: "#f0abfc",
			ctaHover: "#f5d0fe",
			ctaInk: "#1b0620",
			selectionBg: "rgba(217, 70, 239, 0.26)",
			selectionInk: "#fae8ff",
			chartGrid: "rgba(217, 70, 239, 0.16)",
			chartPrimary: "#f0abfc",
			chartPrimaryRich: "#d946ef",
			navWash: "rgba(217, 70, 239, 0.15)",
		},
		"light-neutral": {
			accent: "#a21caf",
			accentRich: "#c026d3",
			accentSecondary: "#be185d",
			accentSecondaryRich: "#9d174d",
			surfaceActive: "#fae8ff",
			border: "rgba(162, 28, 175, 0.20)",
			borderStrong: "rgba(162, 28, 175, 0.45)",
			ctaBg: "#a21caf",
			ctaHover: "#86198f",
			ctaInk: "#ffffff",
			selectionBg: "rgba(192, 38, 211, 0.16)",
			selectionInk: "#701a75",
			chartGrid: "rgba(162, 28, 175, 0.14)",
			chartPrimary: "#c026d3",
			chartPrimaryRich: "#a21caf",
			navWash: "rgba(192, 38, 211, 0.11)",
		},
	},
};

export function getSectionThemeColors(
	section: HfLandSection,
	variant: ThemeVariant,
): SectionThemeColors {
	const definition =
		SECTION_THEMES[section] ?? SECTION_THEMES["dashboard-migration"];
	return definition[variant];
}

export function getSectionThemeCssVariables(
	section: HfLandSection,
	variant: ThemeVariant,
): Record<string, string> {
	const base = THEME_PALETTES[variant].variables;
	const colors = getSectionThemeColors(section, variant);

	return {
		...base,
		"--surface-active": colors.surfaceActive,
		"--border-clover": colors.border,
		"--border-clover-strong": colors.borderStrong,
		"--border-hairline": colors.border,
		"--border-strong": colors.borderStrong,
		"--accent-clover": colors.accentRich,
		"--accent-gold": colors.accent,
		"--accent-gold-rich": colors.accentRich,
		"--accent-copper": colors.accentSecondary,
		"--accent-copper-rich": colors.accentSecondaryRich,
		"--cta-bg": colors.ctaBg,
		"--cta-hover": colors.ctaHover,
		"--cta-ink": colors.ctaInk,
		"--selection-bg": colors.selectionBg,
		"--selection-ink": colors.selectionInk,
		"--chart-grid": colors.chartGrid,
		"--chart-gold": colors.chartPrimary,
		"--chart-gold-rich": colors.chartPrimaryRich,
		"--chart-copper": colors.accentSecondary,
		"--section-nav-wash": colors.navWash,
	};
}

export function applySectionThemeToRoot(
	section: HfLandSection,
	variant: ThemeVariant,
	rootElement?: ThemeRootTarget | null,
	options?: ApplyThemeOptions,
): Record<string, string> {
	const palette = THEME_PALETTES[variant];
	const variables = getSectionThemeCssVariables(section, variant);
	const target =
		rootElement !== undefined
			? rootElement
			: typeof document !== "undefined"
				? document.documentElement
				: null;

	const previousTheme = target?.dataset.theme;
	const previousSection = target?.dataset.sectionTheme;
	const isChange =
		(Boolean(previousTheme) && previousTheme !== variant) ||
		(Boolean(previousSection) && previousSection !== section);
	const shouldAnimate = options?.animate ?? isChange;

	if (shouldAnimate) {
		triggerThemeTransition(
			options?.bodyElement,
			options?.transitionDurationMs,
			options?.scheduleTimeout,
			options?.cancelTimeout,
		);
	}

	if (target) {
		for (const [property, value] of Object.entries(variables)) {
			target.style.setProperty(property, value);
		}
		target.style.colorScheme = palette.colorScheme;
		target.dataset.theme = variant;
		target.dataset.sectionTheme = section;
		target.classList.toggle("dark", variant === "obsidian");
		target.classList.toggle("light-neutral", variant === "light-neutral");
	}

	return { ...variables };
}
