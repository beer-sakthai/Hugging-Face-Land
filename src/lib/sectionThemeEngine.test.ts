import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { HfLandSection } from "./hfLandEngine.ts";
import {
	SECTION_THEMES,
	applySectionThemeToRoot,
	getSectionThemeColors,
	getSectionThemeCssVariables,
	getSectionThemeDefinition,
} from "./sectionThemeEngine.ts";
import {
	THEME_TRANSITION_CLASS,
	THEME_TRANSITION_DURATION_MS,
	type ThemeBodyTarget,
	type ThemeRootTarget,
} from "./themeEngine.ts";

function parseHexToRgb(hex: string): [number, number, number] {
	const normalized = hex.replace("#", "").trim();
	assert.equal(normalized.length, 6, `Expected 6-digit hex color, got ${hex}`);
	return [
		Number.parseInt(normalized.slice(0, 2), 16),
		Number.parseInt(normalized.slice(2, 4), 16),
		Number.parseInt(normalized.slice(4, 6), 16),
	];
}

function relativeLuminance(hex: string): number {
	const [r, g, b] = parseHexToRgb(hex).map((v) => {
		const s = v / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fgHex: string, bgHex: string): number {
	const l1 = relativeLuminance(fgHex);
	const l2 = relativeLuminance(bgHex);
	const lighter = Math.max(l1, l2);
	const darker = Math.min(l1, l2);
	return (lighter + 0.05) / (darker + 0.05);
}

function createFakeRoot(): {
	root: ThemeRootTarget;
	styles: Map<string, string>;
	classes: Set<string>;
} {
	const styles = new Map<string, string>();
	const classes = new Set<string>();
	const root: ThemeRootTarget = {
		style: {
			colorScheme: "",
			setProperty(property: string, value: string) {
				styles.set(property, value);
			},
		},
		dataset: {},
		classList: {
			toggle(token: string, force?: boolean) {
				const shouldAdd = force ?? !classes.has(token);
				if (shouldAdd) {
					classes.add(token);
				} else {
					classes.delete(token);
				}
				return shouldAdd;
			},
		},
	};
	return { root, styles, classes };
}

const ALL_SECTIONS: HfLandSection[] = [
	"ai-studio",
	"dashboard-migration",
	"design-docs",
	"ecosystem-hub",
	"hf-design",
	"llm-course",
	"spatial-studio",
	"family-tree",
	"overview",
	"blueprint",
	"data-train",
	"inference-lab",
	"ship-scale",
];

describe("sectionThemeEngine", () => {
	it("defines unique accents and distinct deep-black canvases across all primary sections", () => {
		const primary: HfLandSection[] = [
			"dashboard-migration",
			"design-docs",
			"ecosystem-hub",
			"hf-design",
			"llm-course",
		];

		const darkAccents = new Set(
			primary.map((s) => getSectionThemeColors(s, "obsidian").accent),
		);
		const darkCanvases = new Set(
			primary.map((s) => getSectionThemeColors(s, "obsidian").canvasBg),
		);

		assert.equal(darkAccents.size, primary.length);
		assert.equal(darkCanvases.size, primary.length);
	});

	it("enforces deep pitch-black canvases and WCAG AA contrast (>= 4.5:1) across all 12 sections", () => {
		for (const section of ALL_SECTIONS) {
			const def = getSectionThemeDefinition(section);
			assert.ok(SECTION_THEMES[section], `Missing theme for ${section}`);
			assert.ok(def.name.length > 0, `Missing world name for ${section}`);
			assert.ok(def.placeLabel.length > 0, `Missing place label for ${section}`);

			const vars = getSectionThemeCssVariables(section, "obsidian");
			assert.ok(vars["--surface-obsidian"], `Missing canvas for ${section}`);
			assert.ok(
				vars["--surface-clover-secondary"],
				`Missing card surface for ${section}`,
			);
			assert.ok(vars["--ambient-glow-1"], `Missing ambient glow 1 for ${section}`);
			assert.ok(vars["--ambient-glow-2"], `Missing ambient glow 2 for ${section}`);
			assert.ok(vars["--ambient-glow-3"], `Missing ambient glow 3 for ${section}`);

			// Every section canvas must stay ultra-deep pitch black
			const [cr, cg, cb] = parseHexToRgb(vars["--surface-obsidian"]);
			assert.ok(
				cr <= 8 && cg <= 8 && cb <= 8,
				`${section} canvas should be deep black, got ${vars["--surface-obsidian"]}`,
			);

			const bodyOnCanvas = contrastRatio(
				vars["--accent-silver"],
				vars["--surface-obsidian"],
			);
			const bodyOnCard = contrastRatio(
				vars["--accent-silver"],
				vars["--surface-clover-secondary"],
			);
			const accentOnCard = contrastRatio(
				vars["--accent-gold"],
				vars["--surface-clover-secondary"],
			);
			const copperOnCard = contrastRatio(
				vars["--accent-copper"],
				vars["--surface-clover-secondary"],
			);
			const ctaRatio = contrastRatio(vars["--cta-ink"], vars["--cta-bg"]);

			assert.ok(
				bodyOnCanvas >= 4.5,
				`${section} body-on-canvas contrast ${bodyOnCanvas.toFixed(2)} < 4.5`,
			);
			assert.ok(
				bodyOnCard >= 4.5,
				`${section} body-on-card contrast ${bodyOnCard.toFixed(2)} < 4.5`,
			);
			assert.ok(
				accentOnCard >= 4.5,
				`${section} accent-on-card contrast ${accentOnCard.toFixed(2)} < 4.5`,
			);
			assert.ok(
				copperOnCard >= 4.5,
				`${section} copper-on-card contrast ${copperOnCard.toFixed(2)} < 4.5`,
			);
			assert.ok(
				ctaRatio >= 4.5,
				`${section} CTA contrast ${ctaRatio.toFixed(2)} < 4.5`,
			);
		}
	});

	it("applies deep-dark section world CSS variables, ambient glows, and dataset attributes to root", () => {
		const { root, styles, classes } = createFakeRoot();
		classes.add("light-neutral");

		applySectionThemeToRoot("design-docs", "obsidian", root, { animate: false });
		assert.equal(root.dataset.theme, "obsidian");
		assert.equal(root.dataset.sectionTheme, "design-docs");
		assert.equal(classes.has("dark"), true);
		assert.equal(classes.has("light-neutral"), false);
		assert.equal(styles.get("--surface-obsidian"), "#030304");
		assert.equal(styles.get("--accent-gold"), "#ebd294");
		assert.equal(styles.get("--accent-gold-rich"), "#cfa959");
		assert.ok(styles.get("--ambient-glow-1"));

		applySectionThemeToRoot("hf-design", "obsidian", root, { animate: false });
		assert.equal(root.dataset.theme, "obsidian");
		assert.equal(root.dataset.sectionTheme, "hf-design");
		assert.equal(classes.has("dark"), true);
		assert.equal(classes.has("light-neutral"), false);
		assert.equal(styles.get("--surface-obsidian"), "#040202");
		assert.equal(styles.get("--accent-gold"), "#e69e7a");
		assert.equal(styles.get("--cta-bg"), "#e6c87a");
		assert.equal(styles.get("--cta-ink"), "#040405");
	});

	it("triggers smooth section-to-section color transition timing and cleans up cleanly", () => {
		const { root } = createFakeRoot();
		const bodyClasses = new Set<string>();
		const body: ThemeBodyTarget = {
			classList: {
				toggle(token: string, force?: boolean) {
					const shouldAdd = force ?? !bodyClasses.has(token);
					if (shouldAdd) bodyClasses.add(token);
					else bodyClasses.delete(token);
					return shouldAdd;
				},
			},
		};

		let timerSeq = 1;
		const scheduled = new Map<number, { cb: () => void; delayMs: number }>();
		const cancelled: number[] = [];
		const scheduleTimeout = (cb: () => void, delayMs: number) => {
			const id = timerSeq++;
			scheduled.set(id, { cb, delayMs });
			return id as unknown as ReturnType<typeof setTimeout>;
		};
		const cancelTimeout = (id: ReturnType<typeof setTimeout>) => {
			scheduled.delete(id as unknown as number);
			cancelled.push(id as unknown as number);
		};

		assert.ok(
			THEME_TRANSITION_DURATION_MS >= 650,
			`Expected smooth color morph duration >= 650ms, got ${THEME_TRANSITION_DURATION_MS}ms`,
		);

		// First hydration should not flash transition
		applySectionThemeToRoot("dashboard-migration", "obsidian", root, {
			bodyElement: body,
			scheduleTimeout,
			cancelTimeout,
		});
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), false);

		// Switching page triggers smooth transition
		applySectionThemeToRoot("hf-design", "obsidian", root, {
			bodyElement: body,
			scheduleTimeout,
			cancelTimeout,
		});
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), true);
		assert.equal(scheduled.size, 1);

		// Rapid switch to another page resets timer smoothly without dropping transition class
		applySectionThemeToRoot("spatial-studio", "obsidian", root, {
			bodyElement: body,
			scheduleTimeout,
			cancelTimeout,
		});
		assert.equal(cancelled.length, 1);
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), true);

		// Flush completion removes transition class
		for (const [, entry] of Array.from(scheduled.entries())) {
			scheduled.clear();
			entry.cb();
		}
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), false);
	});
});
