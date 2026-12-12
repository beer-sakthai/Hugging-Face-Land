export type ThemeVariant = "obsidian";

export const THEME_STORAGE_KEY = "patchline-theme-variant";
export const THEME_TRANSITION_CLASS = "theme-transition";
export const THEME_TRANSITION_DURATION_MS = 760;

export interface ThemeOptionMeta {
	id: ThemeVariant;
	label: string;
	shortLabel: string;
	description: string;
}

export interface ThemePaletteDefinition {
	colorScheme: "dark";
	variables: Record<string, string>;
}

export interface ThemeRootTarget {
	style: {
		setProperty(property: string, value: string): void;
		colorScheme: string;
	};
	dataset: Record<string, string | undefined>;
	classList: {
		toggle(token: string, force?: boolean): boolean;
	};
}

export interface ThemeBodyTarget {
	classList: {
		toggle(token: string, force?: boolean): boolean;
	};
}

export interface ApplyThemeOptions {
	bodyElement?: ThemeBodyTarget | null;
	animate?: boolean;
	transitionDurationMs?: number;
	scheduleTimeout?: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
	cancelTimeout?: (timerId: ReturnType<typeof setTimeout>) => void;
}

let activeTransitionTimer: ReturnType<typeof setTimeout> | null = null;
let activeCancelTimeout: ((timerId: ReturnType<typeof setTimeout>) => void) | null = null;

export const THEME_OPTIONS: readonly ThemeOptionMeta[] = [
	{
		id: "obsidian",
		label: "Deep Noir",
		shortLabel: "Deep Noir",
		description: "Deep obsidian pitch-black canvas with burnished gold, sterling silver, and rose copper accents.",
	},
] as const;

export const THEME_PALETTES: Record<ThemeVariant, ThemePaletteDefinition> = {
	obsidian: {
		colorScheme: "dark",
		variables: {
			"--surface-obsidian": "#020203",
			"--surface-charcoal": "#070709",
			"--surface-clover-dark": "#050507",
			"--surface-clover-secondary": "#09090c",
			"--surface-clover-elevated": "#101014",
			"--surface-clover-hover": "#17171c",
			"--surface-control": "#060608",
			"--surface-active": "#171410",
			"--surface-popover": "#08080b",
			"--surface-warning": "#14100b",
			"--surface-critical": "#170e0b",
			"--border-clover": "rgba(218, 222, 230, 0.14)",
			"--border-clover-strong": "rgba(230, 200, 122, 0.48)",
			"--border-silver": "rgba(208, 214, 224, 0.16)",
			"--border-copper": "rgba(227, 155, 116, 0.42)",
			"--accent-clover": "#d9b968",
			"--accent-gold": "#e6c87a",
			"--accent-gold-rich": "#c9a24b",
			"--accent-silver": "#eceef2",
			"--accent-silver-brighter": "#f8f9fb",
			"--accent-silver-muted": "#9aa1ae",
			"--accent-copper": "#e39b74",
			"--accent-copper-rich": "#c57852",
			"--cta-bg": "#e6c87a",
			"--cta-hover": "#f0d794",
			"--cta-ink": "#040405",
			"--canvas-bg": "#020203",
			"--surface-card": "#09090c",
			"--surface-subtle": "#101014",
			"--ink-primary": "#eceef2",
			"--ink-secondary": "#d1d5de",
			"--ink-muted": "#9aa1ae",
			"--border-hairline": "rgba(218, 222, 230, 0.14)",
			"--border-strong": "rgba(230, 200, 122, 0.48)",
			"--selection-bg": "rgba(230, 200, 122, 0.24)",
			"--selection-ink": "#f8f9fb",
			"--shadow-elevated": "0 24px 56px -14px rgba(0, 0, 0, 0.98)",
			"--chart-grid": "rgba(210, 216, 226, 0.11)",
			"--chart-baseline": "#8e95a3",
			"--chart-gold": "#e6c87a",
			"--chart-gold-rich": "#c9a24b",
			"--chart-copper": "#e39b74",
			"--chart-dot-stroke": "#020203",
			"--chart-median-tick": "#f8f9fb",
		},
	},
};

export function isThemeVariant(value: unknown): value is ThemeVariant {
	return value === "obsidian";
}

export function resolveInitialTheme(_storedValue?: string | null): ThemeVariant {
	return "obsidian";
}

export function getThemeCssVariables(
	variant: ThemeVariant = "obsidian",
): Record<string, string> {
	return { ...THEME_PALETTES[variant].variables };
}

export function triggerThemeTransition(
	bodyElement?: ThemeBodyTarget | null,
	durationMs: number = THEME_TRANSITION_DURATION_MS,
	scheduleTimeout: (
		callback: () => void,
		delayMs: number,
	) => ReturnType<typeof setTimeout> = globalThis.setTimeout.bind(globalThis),
	cancelTimeout: (
		timerId: ReturnType<typeof setTimeout>,
	) => void = globalThis.clearTimeout.bind(globalThis),
): boolean {
	const bodyTarget =
		bodyElement !== undefined
			? bodyElement
			: typeof document !== "undefined"
				? document.body
				: null;

	if (!bodyTarget) return false;

	if (activeTransitionTimer !== null) {
		(activeCancelTimeout ?? cancelTimeout)(activeTransitionTimer);
		activeTransitionTimer = null;
	}

	bodyTarget.classList.toggle(THEME_TRANSITION_CLASS, true);
	activeCancelTimeout = cancelTimeout;
	activeTransitionTimer = scheduleTimeout(() => {
		bodyTarget.classList.toggle(THEME_TRANSITION_CLASS, false);
		activeTransitionTimer = null;
		activeCancelTimeout = null;
	}, durationMs);

	return true;
}

export function applyThemeToRoot(
	variant: ThemeVariant = "obsidian",
	rootElement?: ThemeRootTarget | null,
	options?: ApplyThemeOptions,
): Record<string, string> {
	const palette = THEME_PALETTES[variant];
	const target =
		rootElement !== undefined
			? rootElement
			: typeof document !== "undefined"
				? document.documentElement
				: null;

	const previousTheme = target?.dataset.theme;
	const isThemeSwitch = Boolean(previousTheme) && previousTheme !== variant;
	const shouldAnimate = options?.animate ?? isThemeSwitch;

	if (shouldAnimate) {
		triggerThemeTransition(
			options?.bodyElement,
			options?.transitionDurationMs,
			options?.scheduleTimeout,
			options?.cancelTimeout,
		);
	}

	if (target) {
		for (const [property, value] of Object.entries(palette.variables)) {
			target.style.setProperty(property, value);
		}
		target.style.colorScheme = palette.colorScheme;
		target.dataset.theme = variant;
		target.classList.toggle("dark", true);
		target.classList.toggle("light-neutral", false);
	}

	return { ...palette.variables };
}

export function readPersistedTheme(): ThemeVariant {
	return "obsidian";
}

export function persistTheme(variant: ThemeVariant = "obsidian"): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(THEME_STORAGE_KEY, variant);
	} catch {
		// Ignore storage quota / privacy mode errors
	}
}
