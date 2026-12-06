import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	THEME_PALETTES,
	THEME_TRANSITION_CLASS,
	THEME_TRANSITION_DURATION_MS,
	applyThemeToRoot,
	getThemeCssVariables,
	isThemeVariant,
	resolveInitialTheme,
	toggleThemeVariant,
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

describe("themeEngine", () => {
	it("validates theme variants and defaults unknown values to obsidian", () => {
		assert.equal(isThemeVariant("obsidian"), true);
		assert.equal(isThemeVariant("light-neutral"), true);
		assert.equal(isThemeVariant("neon"), false);
		assert.equal(resolveInitialTheme(null), "obsidian");
		assert.equal(resolveInitialTheme("invalid"), "obsidian");
		assert.equal(resolveInitialTheme("light-neutral"), "light-neutral");
	});

	it("toggles cleanly between obsidian and light-neutral", () => {
		assert.equal(toggleThemeVariant("obsidian"), "light-neutral");
		assert.equal(toggleThemeVariant("light-neutral"), "obsidian");
	});

	it("keeps identical CSS custom property keys across obsidian and light-neutral palettes", () => {
		const obsidianKeys = Object.keys(THEME_PALETTES.obsidian.variables).sort();
		const neutralKeys = Object.keys(
			THEME_PALETTES["light-neutral"].variables,
		).sort();
		assert.deepEqual(obsidianKeys, neutralKeys);
		assert.ok(obsidianKeys.includes("--surface-obsidian"));
		assert.ok(obsidianKeys.includes("--accent-gold"));
		assert.ok(obsidianKeys.includes("--cta-bg"));
	});

	it("dynamically updates all :root CSS variables, color-scheme, dataset, and classes", () => {
		const { root, styles, classes } = createFakeRoot();

		const appliedLight = applyThemeToRoot("light-neutral", root, {
			animate: false,
		});
		assert.equal(root.style.colorScheme, "light");
		assert.equal(root.dataset.theme, "light-neutral");
		assert.equal(classes.has("light-neutral"), true);
		assert.equal(classes.has("dark"), false);
		assert.equal(styles.get("--surface-obsidian"), "#f5f4f0");
		assert.equal(styles.get("--accent-silver"), "#171a1f");
		assert.equal(styles.get("--accent-silver-brighter"), "#0b0d11");
		assert.equal(styles.get("--accent-gold"), "#8c5e08");
		assert.equal(styles.get("--accent-copper"), "#b34a1c");
		assert.equal(appliedLight["--canvas-bg"], "#f5f4f0");

		applyThemeToRoot("obsidian", root, { animate: false });
		assert.equal(root.style.colorScheme, "dark");
		assert.equal(root.dataset.theme, "obsidian");
		assert.equal(classes.has("dark"), true);
		assert.equal(classes.has("light-neutral"), false);
		assert.equal(styles.get("--surface-obsidian"), "#060607");
		assert.equal(styles.get("--accent-silver"), "#eceff4");
		assert.equal(styles.get("--accent-silver-brighter"), "#f8fafc");
		assert.equal(styles.get("--accent-gold"), "#f4d58d");
		assert.equal(styles.get("--accent-copper"), "#e38c5c");
	});

	it("toggles 'theme-transition' on body when switching themes and cleans it up after the transition duration", () => {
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

		// Switching to light-neutral enables 'theme-transition' on body
		applyThemeToRoot("light-neutral", root, {
			bodyElement: body,
			scheduleTimeout: timers.scheduleTimeout,
			cancelTimeout: timers.cancelTimeout,
		});
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), true);
		assert.equal(timers.scheduled.size, 1);
		const [[, firstTimer]] = Array.from(timers.scheduled.entries());
		assert.equal(firstTimer.delayMs, THEME_TRANSITION_DURATION_MS);

		// Rapid switch back to obsidian cancels prior timer and keeps class active
		applyThemeToRoot("obsidian", root, {
			bodyElement: body,
			scheduleTimeout: timers.scheduleTimeout,
			cancelTimeout: timers.cancelTimeout,
		});
		assert.equal(timers.cancelled.length, 1);
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), true);
		assert.equal(timers.scheduled.size, 1);

		// Once timer elapses, 'theme-transition' is removed cleanly
		timers.flushAll();
		assert.equal(bodyClasses.has(THEME_TRANSITION_CLASS), false);
	});

	it("returns cloned CSS variable maps to avoid mutating palette definitions", () => {
		const copy = getThemeCssVariables("obsidian");
		copy["--surface-obsidian"] = "#ffffff";
		assert.equal(THEME_PALETTES.obsidian.variables["--surface-obsidian"], "#060607");
	});
});
