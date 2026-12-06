export type ThemeVariant = "obsidian" | "light-neutral";

export const THEME_STORAGE_KEY = "patchline-theme-variant";
export const THEME_TRANSITION_CLASS = "theme-transition";
export const THEME_TRANSITION_DURATION_MS = 280;

export interface ThemeOptionMeta {
	id: ThemeVariant;
	label: string;
	shortLabel: string;
	description: string;
}

export interface ThemePaletteDefinition {
	colorScheme: "dark" | "light";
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
		label: "Obsidian",
		shortLabel: "Obsidian",
		description: "Deep obsidian canvas with precious-metal gold, silver, and copper accents.",
	},
	{
		id: "light-neutral",
		label: "Light Neutral",
		shortLabel: "Neutral",
		description: "Warm alabaster paper canvas with espresso ink and burnished brass hairlines.",
	},
] as const;

export const THEME_PALETTES: Record<ThemeVariant, ThemePaletteDefinition> = {
	obsidian: {
		colorScheme: "dark",
		variables: {
			"--surface-obsidian": "#060607",
			"--surface-charcoal": "#0b0a09",
			"--surface-clover-dark": "#0a0908",
			"--surface-clover-secondary": "#100f0d",
			"--surface-clover-elevated": "#161411",
			"--surface-clover-hover": "#1e1b16",
			"--surface-control": "#09090a",
			"--surface-active": "#1c170f",
			"--surface-popover": "#0d0c0a",
			"--surface-warning": "#17120a",
			"--surface-critical": "#1c110c",
			"--border-clover": "rgba(212, 162, 58, 0.24)",
			"--border-clover-strong": "rgba(212, 162, 58, 0.50)",
			"--border-silver": "rgba(214, 222, 232, 0.16)",
			"--border-copper": "rgba(227, 140, 92, 0.36)",
			"--accent-clover": "#d4a23a",
			"--accent-gold": "#f4d58d",
			"--accent-gold-rich": "#d4a23a",
			"--accent-silver": "#eceff4",
			"--accent-silver-brighter": "#f8fafc",
			"--accent-silver-muted": "#a5aeb9",
			"--accent-copper": "#e38c5c",
			"--accent-copper-rich": "#c66a38",
			"--cta-bg": "#f4d58d",
			"--cta-hover": "#fae2a8",
			"--cta-ink": "#070708",
			"--canvas-bg": "#060607",
			"--surface-card": "#100f0d",
			"--surface-subtle": "#161411",
			"--ink-primary": "#eceff4",
			"--ink-secondary": "#cfd6e0",
			"--ink-muted": "#a5aeb9",
			"--border-hairline": "rgba(212, 162, 58, 0.24)",
			"--border-strong": "rgba(212, 162, 58, 0.50)",
			"--selection-bg": "rgba(212, 162, 58, 0.28)",
			"--selection-ink": "#f4d58d",
			"--shadow-elevated": "0 18px 42px -12px rgba(0, 0, 0, 0.92)",
			"--chart-grid": "rgba(212, 162, 58, 0.15)",
			"--chart-baseline": "#a5aeb9",
			"--chart-gold": "#e8c97d",
			"--chart-gold-rich": "#d4a23a",
			"--chart-copper": "#e38c5c",
			"--chart-dot-stroke": "#070708",
			"--chart-median-tick": "#faf1d6",
		},
	},
	"light-neutral": {
		colorScheme: "light",
		variables: {
			"--surface-obsidian": "#f5f4f0",
			"--surface-charcoal": "#ffffff",
			"--surface-clover-dark": "#edeae3",
			"--surface-clover-secondary": "#ffffff",
			"--surface-clover-elevated": "#f1efe9",
			"--surface-clover-hover": "#e7e3da",
			"--surface-control": "#ffffff",
			"--surface-active": "#f6eed9",
			"--surface-popover": "#ffffff",
			"--surface-warning": "#fcf4e1",
			"--surface-critical": "#fcefEA",
			"--border-clover": "rgba(140, 94, 8, 0.20)",
			"--border-clover-strong": "rgba(140, 94, 8, 0.44)",
			"--border-silver": "rgba(82, 90, 102, 0.20)",
			"--border-copper": "rgba(179, 74, 28, 0.30)",
			"--accent-clover": "#9b6a10",
			"--accent-gold": "#8c5e08",
			"--accent-gold-rich": "#b07b18",
			"--accent-silver": "#171a1f",
			"--accent-silver-brighter": "#0b0d11",
			"--accent-silver-muted": "#525a66",
			"--accent-copper": "#b34a1c",
			"--accent-copper-rich": "#943a12",
			"--cta-bg": "#171a1f",
			"--cta-hover": "#2b3038",
			"--cta-ink": "#ffffff",
			"--canvas-bg": "#f5f4f0",
			"--surface-card": "#ffffff",
			"--surface-subtle": "#f1efe9",
			"--ink-primary": "#171a1f",
			"--ink-secondary": "#343a44",
			"--ink-muted": "#525a66",
			"--border-hairline": "rgba(140, 94, 8, 0.20)",
			"--border-strong": "rgba(140, 94, 8, 0.44)",
			"--selection-bg": "rgba(155, 106, 16, 0.18)",
			"--selection-ink": "#171a1f",
			"--shadow-elevated": "0 16px 36px -12px rgba(23, 26, 31, 0.16)",
			"--chart-grid": "rgba(140, 94, 8, 0.14)",
			"--chart-baseline": "#636b76",
			"--chart-gold": "#9b6a10",
			"--chart-gold-rich": "#b07b18",
			"--chart-copper": "#b34a1c",
			"--chart-dot-stroke": "#ffffff",
			"--chart-median-tick": "#171a1f",
		},
	},
};

export function isThemeVariant(value: unknown): value is ThemeVariant {
	return value === "obsidian" || value === "light-neutral";
}

export function resolveInitialTheme(storedValue?: string | null): ThemeVariant {
	return isThemeVariant(storedValue) ? storedValue : "obsidian";
}

export function toggleThemeVariant(current: ThemeVariant): ThemeVariant {
	return current === "obsidian" ? "light-neutral" : "obsidian";
}

export function getThemeCssVariables(
	variant: ThemeVariant,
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
	variant: ThemeVariant,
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
		target.classList.toggle("dark", variant === "obsidian");
		target.classList.toggle("light-neutral", variant === "light-neutral");
	}

	return { ...palette.variables };
}

export function readPersistedTheme(): ThemeVariant {
	if (typeof window === "undefined") return "obsidian";
	try {
		return resolveInitialTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
	} catch {
		return "obsidian";
	}
}

export function persistTheme(variant: ThemeVariant): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(THEME_STORAGE_KEY, variant);
	} catch {
		// Ignore storage quota / privacy mode errors
	}
}
