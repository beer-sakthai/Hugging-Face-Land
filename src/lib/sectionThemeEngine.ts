import type { HfLandSection } from "./hfLandEngine";
import {
	THEME_PALETTES,
	triggerThemeTransition,
	type ApplyThemeOptions,
	type ThemeRootTarget,
	type ThemeVariant,
} from "./themeEngine";

export interface SectionThemeColors {
	canvasBg: string;
	surfaceDark: string;
	surfaceCard: string;
	surfaceElevated: string;
	surfaceHover: string;
	surfaceControl: string;
	surfaceActive: string;
	accent: string;
	accentRich: string;
	accentSecondary: string;
	accentSecondaryRich: string;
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
	ambientPrimary: string;
	ambientSecondary: string;
	ambientHorizon: string;
}

export interface SectionThemeDefinition {
	section: HfLandSection;
	name: string;
	placeLabel: string;
	obsidian: SectionThemeColors;
}

function buildDeepObsidianMetallic(tone: {
	canvasBg: string;
	surfaceDark: string;
	surfaceCard: string;
	surfaceElevated: string;
	surfaceHover: string;
	surfaceControl: string;
	surfaceActive: string;
	accent: string;
	accentRich: string;
	accentSecondary: string;
	accentSecondaryRich: string;
	ambientPrimary: string;
	ambientSecondary: string;
	ambientHorizon: string;
	borderStrong?: string;
	navWash?: string;
}): SectionThemeColors {
	return {
		canvasBg: tone.canvasBg,
		surfaceDark: tone.surfaceDark,
		surfaceCard: tone.surfaceCard,
		surfaceElevated: tone.surfaceElevated,
		surfaceHover: tone.surfaceHover,
		surfaceControl: tone.surfaceControl,
		surfaceActive: tone.surfaceActive,
		accent: tone.accent,
		accentRich: tone.accentRich,
		accentSecondary: tone.accentSecondary,
		accentSecondaryRich: tone.accentSecondaryRich,
		border: "rgba(218, 222, 230, 0.14)",
		borderStrong: tone.borderStrong ?? "rgba(230, 200, 122, 0.48)",
		ctaBg: "#e6c87a",
		ctaHover: "#f0d794",
		ctaInk: "#040405",
		selectionBg: "rgba(230, 200, 122, 0.24)",
		selectionInk: "#f8f9fb",
		chartGrid: "rgba(210, 216, 226, 0.11)",
		chartPrimary: tone.accent,
		chartPrimaryRich: tone.accentRich,
		navWash: tone.navWash ?? "rgba(230, 200, 122, 0.10)",
		ambientPrimary: tone.ambientPrimary,
		ambientSecondary: tone.ambientSecondary,
		ambientHorizon: tone.ambientHorizon,
	};
}

export const SECTION_THEMES: Record<HfLandSection, SectionThemeDefinition> = {
	"ai-studio": {
		section: "ai-studio",
		name: "Obsidian Prism",
		placeLabel: "Pitch Black, Champagne Gold & Silver",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#020203",
			surfaceDark: "#060609",
			surfaceCard: "#0a0a0e",
			surfaceElevated: "#121218",
			surfaceHover: "#1a1a22",
			surfaceControl: "#07070a",
			surfaceActive: "#191612",
			accent: "#ebd08c",
			accentRich: "#cca652",
			accentSecondary: "#e29b75",
			accentSecondaryRich: "#c27954",
			ambientPrimary: "rgba(235, 208, 140, 0.072)",
			ambientSecondary: "rgba(214, 220, 232, 0.044)",
			ambientHorizon: "rgba(226, 155, 117, 0.045)",
		}),
	},
	"dashboard-migration": {
		section: "dashboard-migration",
		name: "Noir Atelier",
		placeLabel: "Deep Black, Gold, Silver & Copper",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#010102",
			surfaceDark: "#050507",
			surfaceCard: "#08080b",
			surfaceElevated: "#0f0f13",
			surfaceHover: "#171619",
			surfaceControl: "#060608",
			surfaceActive: "#171410",
			accent: "#e6c87a",
			accentRich: "#c9a24b",
			accentSecondary: "#e39b74",
			accentSecondaryRich: "#c57852",
			ambientPrimary: "rgba(230, 200, 122, 0.068)",
			ambientSecondary: "rgba(210, 216, 226, 0.042)",
			ambientHorizon: "rgba(227, 155, 116, 0.048)",
		}),
	},
	"design-docs": {
		section: "design-docs",
		name: "Gilded Monograph",
		placeLabel: "Pitch Black & Burnished Gold",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#030304",
			surfaceDark: "#070607",
			surfaceCard: "#0a090b",
			surfaceElevated: "#121011",
			surfaceHover: "#1a1716",
			surfaceControl: "#070708",
			surfaceActive: "#191510",
			accent: "#ebd294",
			accentRich: "#cfa959",
			accentSecondary: "#e4a27d",
			accentSecondaryRich: "#c27b56",
			ambientPrimary: "rgba(235, 210, 148, 0.065)",
			ambientSecondary: "rgba(228, 162, 125, 0.04)",
			ambientHorizon: "rgba(206, 212, 222, 0.032)",
		}),
	},
	"ecosystem-hub": {
		section: "ecosystem-hub",
		name: "Sterling Vault",
		placeLabel: "Deep Obsidian, Silver & Copper",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#030406",
			surfaceDark: "#07080b",
			surfaceCard: "#0b0c10",
			surfaceElevated: "#121419",
			surfaceHover: "#191c23",
			surfaceControl: "#07080b",
			surfaceActive: "#15181f",
			accent: "#dde3ec",
			accentRich: "#b8c2d0",
			accentSecondary: "#df946e",
			accentSecondaryRich: "#bc724c",
			borderStrong: "rgba(216, 224, 236, 0.46)",
			navWash: "rgba(216, 224, 236, 0.10)",
			ambientPrimary: "rgba(221, 227, 236, 0.068)",
			ambientSecondary: "rgba(230, 200, 122, 0.04)",
			ambientHorizon: "rgba(223, 148, 110, 0.045)",
		}),
	},
	"hf-design": {
		section: "hf-design",
		name: "Copper Salon",
		placeLabel: "Deep Black, Rose Copper & Gold",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#040202",
			surfaceDark: "#080606",
			surfaceCard: "#0c0908",
			surfaceElevated: "#140f0d",
			surfaceHover: "#1d1613",
			surfaceControl: "#080606",
			surfaceActive: "#1c1410",
			accent: "#e69e7a",
			accentRich: "#c77b55",
			accentSecondary: "#e8cc84",
			accentSecondaryRich: "#c7a14a",
			borderStrong: "rgba(230, 158, 122, 0.48)",
			navWash: "rgba(230, 158, 122, 0.11)",
			ambientPrimary: "rgba(230, 158, 122, 0.075)",
			ambientSecondary: "rgba(232, 204, 132, 0.048)",
			ambientHorizon: "rgba(216, 222, 232, 0.032)",
		}),
	},
	"llm-course": {
		section: "llm-course",
		name: "Sovereign Chiaroscuro",
		placeLabel: "Deep Noir, Gold Leaf & Silver",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#020204",
			surfaceDark: "#060609",
			surfaceCard: "#09090d",
			surfaceElevated: "#111014",
			surfaceHover: "#18171c",
			surfaceControl: "#060609",
			surfaceActive: "#171410",
			accent: "#efd696",
			accentRich: "#d2ac58",
			accentSecondary: "#dea07e",
			accentSecondaryRich: "#bc7b57",
			ambientPrimary: "rgba(239, 214, 150, 0.068)",
			ambientSecondary: "rgba(214, 220, 230, 0.04)",
			ambientHorizon: "rgba(222, 160, 126, 0.04)",
		}),
	},
	"spatial-studio": {
		section: "spatial-studio",
		name: "Obsidian Pavilion",
		placeLabel: "Pitch Black, Gold & Silver",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#020304",
			surfaceDark: "#060709",
			surfaceCard: "#0a0b0e",
			surfaceElevated: "#111317",
			surfaceHover: "#191b21",
			surfaceControl: "#060709",
			surfaceActive: "#171613",
			accent: "#e4c982",
			accentRich: "#c4a04e",
			accentSecondary: "#df9a76",
			accentSecondaryRich: "#bd7853",
			ambientPrimary: "rgba(228, 201, 130, 0.065)",
			ambientSecondary: "rgba(214, 220, 230, 0.044)",
			ambientHorizon: "rgba(223, 154, 118, 0.04)",
		}),
	},
	"family-tree": {
		section: "family-tree",
		name: "Silver Lineage",
		placeLabel: "Deep Black, Sterling Silver & Gold",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#020305",
			surfaceDark: "#06070a",
			surfaceCard: "#0a0c10",
			surfaceElevated: "#12151a",
			surfaceHover: "#1a1e25",
			surfaceControl: "#07080b",
			surfaceActive: "#161920",
			accent: "#e2e6ee",
			accentRich: "#bec6d4",
			accentSecondary: "#e4c478",
			accentSecondaryRich: "#c29d48",
			borderStrong: "rgba(226, 230, 238, 0.44)",
			ambientPrimary: "rgba(226, 230, 238, 0.065)",
			ambientSecondary: "rgba(228, 196, 120, 0.042)",
			ambientHorizon: "rgba(224, 152, 114, 0.036)",
		}),
	},
	overview: {
		section: "overview",
		name: "Maison Overview",
		placeLabel: "Deep Obsidian, Gold & Copper",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#010102",
			surfaceDark: "#050507",
			surfaceCard: "#08080b",
			surfaceElevated: "#101013",
			surfaceHover: "#171618",
			surfaceControl: "#060608",
			surfaceActive: "#171410",
			accent: "#e8cb7e",
			accentRich: "#caa34d",
			accentSecondary: "#e29a73",
			accentSecondaryRich: "#c17650",
			ambientPrimary: "rgba(232, 203, 126, 0.066)",
			ambientSecondary: "rgba(216, 222, 232, 0.04)",
			ambientHorizon: "rgba(226, 154, 115, 0.044)",
		}),
	},
	blueprint: {
		section: "blueprint",
		name: "Drafting Foundry",
		placeLabel: "Deep Black, Silver & Gold Spec",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#020204",
			surfaceDark: "#06070a",
			surfaceCard: "#0a0b0f",
			surfaceElevated: "#12141a",
			surfaceHover: "#191c23",
			surfaceControl: "#07080b",
			surfaceActive: "#15171d",
			accent: "#e5c97f",
			accentRich: "#c5a04c",
			accentSecondary: "#d9dfe9",
			accentSecondaryRich: "#b0bac9",
			ambientPrimary: "rgba(229, 201, 127, 0.064)",
			ambientSecondary: "rgba(217, 223, 233, 0.045)",
			ambientHorizon: "rgba(223, 154, 118, 0.036)",
		}),
	},
	"data-train": {
		section: "data-train",
		name: "Copper Foundry",
		placeLabel: "Pitch Black & Forged Copper",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#030202",
			surfaceDark: "#070505",
			surfaceCard: "#0b0807",
			surfaceElevated: "#130f0d",
			surfaceHover: "#1b1512",
			surfaceControl: "#080605",
			surfaceActive: "#1b130f",
			accent: "#e49d77",
			accentRich: "#c57953",
			accentSecondary: "#e6c87a",
			accentSecondaryRich: "#c7a04a",
			borderStrong: "rgba(228, 157, 119, 0.48)",
			ambientPrimary: "rgba(228, 157, 119, 0.07)",
			ambientSecondary: "rgba(230, 200, 122, 0.044)",
			ambientHorizon: "rgba(214, 220, 230, 0.032)",
		}),
	},
	"inference-lab": {
		section: "inference-lab",
		name: "Platinum Prism",
		placeLabel: "Mirror Black, Gold & Silver",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#010203",
			surfaceDark: "#050608",
			surfaceCard: "#090a0d",
			surfaceElevated: "#101216",
			surfaceHover: "#181a20",
			surfaceControl: "#060709",
			surfaceActive: "#16171a",
			accent: "#ebd088",
			accentRich: "#cca752",
			accentSecondary: "#e09a75",
			accentSecondaryRich: "#be7650",
			ambientPrimary: "rgba(235, 208, 136, 0.068)",
			ambientSecondary: "rgba(220, 226, 236, 0.044)",
			ambientHorizon: "rgba(224, 154, 117, 0.042)",
		}),
	},
	"ship-scale": {
		section: "ship-scale",
		name: "Gilded Eclipse",
		placeLabel: "Deep Black, Gold & Copper",
		obsidian: buildDeepObsidianMetallic({
			canvasBg: "#020203",
			surfaceDark: "#060608",
			surfaceCard: "#0a090c",
			surfaceElevated: "#111014",
			surfaceHover: "#19171a",
			surfaceControl: "#060608",
			surfaceActive: "#181410",
			accent: "#e7ca7e",
			accentRich: "#c8a14b",
			accentSecondary: "#e29972",
			accentSecondaryRich: "#c17650",
			ambientPrimary: "rgba(231, 202, 126, 0.068)",
			ambientSecondary: "rgba(226, 153, 114, 0.044)",
			ambientHorizon: "rgba(216, 222, 232, 0.036)",
		}),
	},
};

export function getSectionThemeDefinition(
	section: HfLandSection,
): SectionThemeDefinition {
	return SECTION_THEMES[section] ?? SECTION_THEMES["dashboard-migration"];
}

export function getSectionThemeColors(
	section: HfLandSection,
	variant: ThemeVariant = "obsidian",
): SectionThemeColors {
	return getSectionThemeDefinition(section)[variant];
}

export function getSectionThemeCssVariables(
	section: HfLandSection,
	variant: ThemeVariant = "obsidian",
): Record<string, string> {
	const base = THEME_PALETTES[variant].variables;
	const colors = getSectionThemeColors(section, variant);

	return {
		...base,
		"--surface-obsidian": colors.canvasBg,
		"--canvas-bg": colors.canvasBg,
		"--surface-charcoal": colors.surfaceCard,
		"--surface-clover-dark": colors.surfaceDark,
		"--surface-clover-secondary": colors.surfaceCard,
		"--surface-card": colors.surfaceCard,
		"--surface-clover-elevated": colors.surfaceElevated,
		"--surface-subtle": colors.surfaceElevated,
		"--surface-clover-hover": colors.surfaceHover,
		"--surface-control": colors.surfaceControl,
		"--surface-active": colors.surfaceActive,
		"--surface-popover": colors.surfaceDark,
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
		"--ambient-glow-1": colors.ambientPrimary,
		"--ambient-glow-2": colors.ambientSecondary,
		"--ambient-glow-3": colors.ambientHorizon,
	};
}

export function applySectionThemeToRoot(
	section: HfLandSection,
	variant: ThemeVariant = "obsidian",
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
		target.classList.toggle("dark", true);
		target.classList.toggle("light-neutral", false);
	}

	return { ...variables };
}
