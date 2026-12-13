import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	THEME_OPTIONS,
	THEME_PALETTES,
	THEME_TRANSITION_CLASS,
	THEME_TRANSITION_DURATION_MS,
	applyThemeToRoot,
	getThemeCssVariables,
	isThemeVariant,
	resolveInitialTheme,
	type ThemeBodyTarget,
	type ThemeRootTarget,
} from "./themeEngine.ts";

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

function createFakeBody(): {
	body: ThemeBodyTarget;
	classes: Set<string>;
} {
	const classes = new Set<string>();
	const body: ThemeBodyTarget = {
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
	return { body, classes };
}

function createFakeTimers() {
	let nextId = 1;
	const scheduled = new Map<number, { cb: () => void; delayMs: number }>();
	const cancelled: number[] = [];

	const scheduleTimeout = (cb: () => void, delayMs: number) => {
		const id = nextId++;
		scheduled.set(id, { cb, delayMs });
		return id as unknown as ReturnType<typeof setTimeout>;
	};

	const cancelTimeout = (timerId: ReturnType<typeof setTimeout>) => {
		const numericId = timerId as unknown as number;
		scheduled.delete(numericId);
		cancelled.push(numericId);
	};

	const flushAll = () => {
		const entries = Array.from(scheduled.entries());
		scheduled.clear();
		for (const [, entry] of entries) {
			entry.cb();
		}
	};

	return { scheduled, cancelled, scheduleTimeout, cancelTimeout, flushAll };
}

function parseRgb(hex: string): [number, number, number] {
	const clean = hex.replace("#", "");
	return [
		Number.parseInt(clean.slice(0, 2), 16),
		Number.parseInt(clean.slice(2, 4), 16),
		Number.parseInt(clean.slice(4, 6), 16),
	];
}

describe("themeEngine", () => {
	it("enforces deep-dark obsidian as the sole theme and migrates any legacy light preference", () => {
		assert.equal(THEME_OPTIONS.length, 1);
		assert.equal(THEME_OPTIONS[0].id, "obsidian");
		assert.equal(isThemeVariant("obsidian"), true);
		assert.equal(isThemeVariant("light-neutral"), false);
		assert.equal(isThemeVariant("neon"), false);
		assert.equal(resolveInitialTheme(null), "obsidian");
		assert.equal(resolveInitialTheme("invalid"), "obsidian");
		assert.equal(resolveInitialTheme("light-neutral"), "obsidian");
	});

	it("defines a true deep pitch-black canvas with authentic gold, silver, and copper accents", () => {
		const vars = THEME_PALETTES.obsidian.variables;
		const [br, bg, bb] = parseRgb(vars["--surface-obsidian"]);
		const [gr, gg, gb] = parseRgb(vars["--accent-gold"]);
		const [cr, cg, cb] = parseRgb(vars["--accent-copper"]);
		const [sr, sg, sb] = parseRgb(vars["--accent-silver"]);

		// Deep pitch-black canvas (every RGB channel <= 6)
		assert.ok(
			br <= 6 && bg <= 6 && bb <= 6,
			`Expected deep black canvas, got ${vars["--surface-obsidian"]}`,
		);
		// Gold: warm yellow-amber dominance (R >= G > B)
		assert.ok(
			gr >= gg && gg > gb,
			`obsidian gold should be warm metallic: ${vars["--accent-gold"]}`,
		);
		// Copper: warm red-orange dominance (R > G > B)
		assert.ok(
			cr > cg && cg > cb,
			`obsidian copper should be warm metallic: ${vars["--accent-copper"]}`,
		);
		// Silver: crisp near-neutral metallic channel balance
		assert.ok(
			Math.max(sr, sg, sb) - Math.min(sr, sg, sb) <= 14,
			`obsidian silver should stay near-neutral metallic: ${vars["--accent-silver"]}`,
		);
	});

	it("applies dark :root CSS variables, forces dark class, and clears any stale light-neutral class", () => {
		const { root, styles, classes } = createFakeRoot();
		classes.add("light-neutral");

		const applied = applyThemeToRoot("obsidian", root, { animate: false });
		assert.equal(root.style.colorScheme, "dark");
		assert.equal(root.dataset.theme, "obsidian");
		assert.equal(classes.has("dark"), true);
		assert.equal(classes.has("light-neutral"), false);
		assert.equal(styles.get("--surface-obsidian"), "#020203");
		assert.equal(styles.get("--accent-silver"), "#eceef2");
		assert.equal(styles.get("--accent-silver-brighter"), "#f8f9fb");
		assert.equal(styles.get("--accent-gold"), "#e6c87a");
		assert.equal(styles.get("--accent-copper"), "#e39b74");
		assert.equal(applied["--canvas-bg"], "#020203");
	});

	it("toggles 'theme-transition' on body when explicitly animated and cleans it up after duration", () => {
		const { root } = createFakeRoot();
		const { body, classes: bodyClasses } = createFakeBody();
		const timers = createFakeTimers();

		// Initial hydration (no previous dataset.theme) should not add transition class
		applyThemeToRoot("obsidian", root, {
			bodyElement: body,
			scheduleTimeout: timers.scheduleTimeout,
			cancelTimeout: timers.cancelTimeout,
		});
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), false);
		assert.equal(timers.scheduled.size, 0);

		// Explicit animated transition enables 'theme-transition' on body
		applyThemeToRoot("obsidian", root, {
			animate: true,
			bodyElement: body,
			scheduleTimeout: timers.scheduleTimeout,
			cancelTimeout: timers.cancelTimeout,
		});
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), true);
		assert.equal(timers.scheduled.size, 1);
		const [[, firstTimer]] = Array.from(timers.scheduled.entries());
		assert.equal(firstTimer.delayMs, THEME_TRANSITION_DURATION_MS);

		// Once timer elapses, 'theme-transition' is removed cleanly
		timers.flushAll();
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), false);
	});

	it("returns cloned CSS variable maps to avoid mutating palette definitions", () => {
		const copy = getThemeCssVariables("obsidian");
		copy["--surface-obsidian"] = "#ffffff";
		assert.equal(
			THEME_PALETTES.obsidian.variables["--surface-obsidian"],
			"#020203",
		);
	});
});
