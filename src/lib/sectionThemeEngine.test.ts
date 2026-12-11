import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { HfLandSection } from "./hfLandEngine.ts";
import {
	SECTION_THEMES,
	applySectionThemeToRoot,
	getSectionThemeColors,
	getSectionThemeCssVariables,
} from "./sectionThemeEngine.ts";
import type { ThemeRootTarget } from "./themeEngine.ts";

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
	it("defines unique accent colors across every primary bar menu section", () => {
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
		const lightAccents = new Set(
			primary.map((s) => getSectionThemeColors(s, "light-neutral").accent),
		);

		assert.equal(darkAccents.size, primary.length);
		assert.equal(lightAccents.size, primary.length);
	});

	it("provides complete dark and light palettes for all 12 workspace sections", () => {
		for (const section of ALL_SECTIONS) {
			assert.ok(SECTION_THEMES[section], `Missing theme for ${section}`);
			const darkVars = getSectionThemeCssVariables(section, "obsidian");
			const lightVars = getSectionThemeCssVariables(section, "light-neutral");

			assert.equal(darkVars["--surface-obsidian"], "#060607");
			assert.equal(lightVars["--surface-obsidian"], "#f5f4f0");
			assert.ok(darkVars["--accent-gold"]);
			assert.ok(lightVars["--accent-gold"]);
			assert.ok(darkVars["--cta-bg"]);
			assert.ok(lightVars["--cta-bg"]);
		}
	});

	it("applies section theme CSS variables and dataset attributes to the root element", () => {
		const { root, styles, classes } = createFakeRoot();

		applySectionThemeToRoot("design-docs", "obsidian", root, { animate: false });
		assert.equal(root.dataset.theme, "obsidian");
		assert.equal(root.dataset.sectionTheme, "design-docs");
		assert.equal(classes.has("dark"), true);
		assert.equal(styles.get("--accent-gold"), "#7dd3fc");
		assert.equal(styles.get("--accent-gold-rich"), "#38bdf8");

		applySectionThemeToRoot("ecosystem-hub", "light-neutral", root, {
			animate: false,
		});
		assert.equal(root.dataset.theme, "light-neutral");
		assert.equal(root.dataset.sectionTheme, "ecosystem-hub");
		assert.equal(classes.has("light-neutral"), true);
		assert.equal(classes.has("dark"), false);
		assert.equal(styles.get("--accent-gold"), "#047857");
		assert.equal(styles.get("--cta-bg"), "#047857");
		assert.equal(styles.get("--cta-ink"), "#ffffff");
	});
});
