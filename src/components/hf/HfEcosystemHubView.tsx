import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	ArrowUpRight,
	Calendar,
	Check,
	Command,
	Copy,
	Download,
	ExternalLink,
	Heart,
	Plus,
	RotateCcw,
	Search,
	Sparkles,
	X,
} from "lucide-react";
import {
	DEFAULT_STACK_IDS,
	HF_ECOSYSTEM_CATEGORIES,
	HF_ECOSYSTEM_PRODUCTS,
	buildStackInstallBundle,
	filterEcosystemProducts,
	type HfEcosystemCategoryId,
	type HfEcosystemProduct,
	type HfRuntimeTag,
	type MetallicTone,
} from "../../lib/hfEcosystemCatalog";
import {
	formatCompactMetric,
	formatHfDate,
	type HfLiveHubResponse,
} from "../../lib/hfLiveHubEngine";
import type { HfLandSection } from "../../lib/hfLandEngine";
import {
	HF_STACK_PRESETS,
	type HfStackPreset,
} from "../../lib/uxNavigationEngine";
import { HfLiveHubPanel } from "./HfLiveHubPanel";
import type { UxToastItem } from "./UxToastRack";
import type { StackAdvisorResponse } from "../../lib/aiWorkspaceEngine";

interface HfEcosystemHubViewProps {
	onNavigateSection: (section: HfLandSection) => void;
	selectedProductId?: string;
	onSelectProductId?: (productId: string) => void;
	inspectorMode?: "tool" | "stack";
	onInspectorModeChange?: (mode: "tool" | "stack") => void;
	focusScrollNonce?: number;
	onOpenCommandPalette?: () => void;
	onToast?: (toast: Omit<UxToastItem, "id">) => void;
}

const RUNTIME_OPTIONS: Array<"all" | HfRuntimeTag> = [
	"all",
	"Python",
	"TypeScript / JS",
	"Cloud & Infra",
	"Robotics & Protocol",
];

function toneSquareClass(tone: MetallicTone): string {
	if (tone === "gold") return "bg-[var(--accent-gold)]";
	if (tone === "copper") return "bg-[var(--accent-copper)]";
	return "bg-[var(--accent-silver)]";
}

function toneTextClass(tone: MetallicTone): string {
	if (tone === "gold") return "text-[var(--accent-gold)]";
	if (tone === "copper") return "text-[var(--accent-copper)]";
	return "text-[var(--accent-silver)]";
}

export function HfEcosystemHubView({
	onNavigateSection,
	selectedProductId: controlledProductId,
	onSelectProductId,
	inspectorMode: controlledInspectorMode,
	onInspectorModeChange,
	focusScrollNonce = 0,
	onOpenCommandPalette,
	onToast,
}: HfEcosystemHubViewProps) {
	const queryClient = useQueryClient();
	const searchInputRef = useRef<HTMLInputElement | null>(null);
	const dossierRef = useRef<HTMLElement | null>(null);

	const [activeCategory, setActiveCategory] = useState<
		"all" | HfEcosystemCategoryId
	>("all");
	const [activeRuntime, setActiveRuntime] = useState<"all" | HfRuntimeTag>(
		"all",
	);
	const [query, setQuery] = useState("");
	const [internalProductId, setInternalProductId] = useState<string>("hub");
	const [internalInspectorMode, setInternalInspectorMode] = useState<
		"tool" | "stack"
	>("tool");
	const [copiedKey, setCopiedKey] = useState<string | null>(null);
	const [advisorInput, setAdvisorInput] = useState("");
	const [advisorResult, setAdvisorResult] =
		useState<StackAdvisorResponse | null>(null);
	const [advisorError, setAdvisorError] = useState<string | null>(null);

	const selectedProductId = controlledProductId ?? internalProductId;
	const setSelectedProductId = onSelectProductId ?? setInternalProductId;
	const inspectorMode = controlledInspectorMode ?? internalInspectorMode;
	const setInspectorMode = onInspectorModeChange ?? setInternalInspectorMode;

	useEffect(() => {
		if (focusScrollNonce === 0) return;
		if (window.innerWidth < 1280) {
			const timer = window.setTimeout(() => {
				dossierRef.current?.scrollIntoView({
					behavior: "smooth",
					block: "start",
				});
			}, 60);
			return () => window.clearTimeout(timer);
		}
	}, [focusScrollNonce]);

	useEffect(() => {
		const handleSlashKey = (event: KeyboardEvent) => {
			if (
				event.key !== "/" ||
				event.metaKey ||
				event.ctrlKey ||
				event.altKey
			) {
				return;
			}
			const target = event.target as HTMLElement | null;
			if (
				target &&
				(target.tagName === "INPUT" ||
					target.tagName === "TEXTAREA" ||
					target.tagName === "SELECT" ||
					target.isContentEditable)
			) {
				return;
			}
			event.preventDefault();
			searchInputRef.current?.focus();
			searchInputRef.current?.select();
		};
		window.addEventListener("keydown", handleSlashKey);
		return () => window.removeEventListener("keydown", handleSlashKey);
	}, []);

	const { data: stackData } = useQuery<{ selectedIds: string[] }>({
		queryKey: ["hf-ecosystem-stack"],
		queryFn: async () => {
			const res = await fetch("/api/hf/ecosystem/stack");
			if (!res.ok) throw new Error("Failed to load ecosystem stack");
			return (await res.json()) as { selectedIds: string[] };
		},
		placeholderData: { selectedIds: DEFAULT_STACK_IDS },
	});

	const selectedStackIds = stackData?.selectedIds ?? DEFAULT_STACK_IDS;

	const updateStackMutation = useMutation({
		mutationFn: async (nextIds: string[]) => {
			const res = await fetch("/api/hf/ecosystem/stack", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ selectedIds: nextIds }),
			});
			if (!res.ok) throw new Error("Failed to update stack");
			return (await res.json()) as { selectedIds: string[] };
		},
		onMutate: async (nextIds) => {
			await queryClient.cancelQueries({ queryKey: ["hf-ecosystem-stack"] });
			const prev = queryClient.getQueryData<{ selectedIds: string[] }>([
				"hf-ecosystem-stack",
			]);
			queryClient.setQueryData(["hf-ecosystem-stack"], {
				selectedIds: nextIds,
			});
			return { prev };
		},
		onError: (_err, _vars, ctx) => {
			if (ctx?.prev) {
				queryClient.setQueryData(["hf-ecosystem-stack"], ctx.prev);
			}
		},
		onSuccess: (next) => {
			queryClient.setQueryData(["hf-ecosystem-stack"], next);
		},
	});

	const resetStackMutation = useMutation({
		mutationFn: async () => {
			const res = await fetch("/api/hf/ecosystem/stack/reset", {
				method: "POST",
			});
			if (!res.ok) throw new Error("Failed to reset stack");
			return (await res.json()) as { selectedIds: string[] };
		},
		onSuccess: (next) => {
			queryClient.setQueryData(["hf-ecosystem-stack"], next);
		},
	});

	const stackAdvisorMutation = useMutation({
		mutationFn: async (requirements: string) => {
			const res = await fetch("/api/ai/recommend-stack", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					requirements,
					currentStackIds: selectedStackIds,
				}),
			});
			const json = (await res.json()) as StackAdvisorResponse & {
				error?: string;
			};
			if (!res.ok) {
				throw new Error(json.error ?? "Stack advisor request failed.");
			}
			return json;
		},
		onSuccess: (result) => {
			setAdvisorError(null);
			setAdvisorResult(result);
			onToast?.({
				message: `Gemini recommended ${result.recommendedToolIds.length} Hugging Face tools.`,
				tone: "gold",
			});
		},
		onError: (err: Error) => {
			setAdvisorResult(null);
			setAdvisorError(err.message);
			onToast?.({ message: err.message, tone: "copper" });
		},
	});

	const filteredProducts = useMemo(
		() =>
			filterEcosystemProducts(
				HF_ECOSYSTEM_PRODUCTS,
				activeCategory,
				activeRuntime,
				query,
			),
		[activeCategory, activeRuntime, query],
	);

	const groupedSections = useMemo(() => {
		return HF_ECOSYSTEM_CATEGORIES.map((cat) => ({
			category: cat,
			items: filteredProducts.filter((item) => item.category === cat.id),
		})).filter((group) => group.items.length > 0);
	}, [filteredProducts]);

	const selectedProduct: HfEcosystemProduct =
		HF_ECOSYSTEM_PRODUCTS.find((p) => p.id === selectedProductId) ??
		HF_ECOSYSTEM_PRODUCTS[0];

	const {
		data: toolLiveData,
		isLoading: toolLiveLoading,
		isError: toolLiveError,
	} = useQuery<HfLiveHubResponse & { toolId: string; label: string }>({
		queryKey: ["hf-live-tool", selectedProduct.id],
		queryFn: async () => {
			const res = await fetch(
				`/api/hf/live/tool/${encodeURIComponent(selectedProduct.id)}`,
			);
			if (!res.ok) throw new Error("Failed to load live tool repos");
			return (await res.json()) as HfLiveHubResponse & {
				toolId: string;
				label: string;
			};
		},
		staleTime: 60_000,
		retry: 1,
	});

	const selectedCategoryMeta = HF_ECOSYSTEM_CATEGORIES.find(
		(c) => c.id === selectedProduct.category,
	);

	const relatedProducts = useMemo(
		() =>
			selectedProduct.relatedIds
				.map((id) => HF_ECOSYSTEM_PRODUCTS.find((p) => p.id === id))
				.filter((p): p is HfEcosystemProduct => Boolean(p)),
		[selectedProduct],
	);

	const stackProducts = useMemo(
		() =>
			HF_ECOSYSTEM_PRODUCTS.filter((p) => selectedStackIds.includes(p.id)),
		[selectedStackIds],
	);

	const stackBundle = useMemo(
		() => buildStackInstallBundle(selectedStackIds),
		[selectedStackIds],
	);

	const handleToggleStack = (productId: string) => {
		const previousIds = [...selectedStackIds];
		const product = HF_ECOSYSTEM_PRODUCTS.find((p) => p.id === productId);
		const label = product?.name ?? productId;
		const exists = selectedStackIds.includes(productId);
		const nextIds = exists
			? selectedStackIds.filter((id) => id !== productId)
			: [...selectedStackIds, productId];
		updateStackMutation.mutate(nextIds);
		if (exists) {
			onToast?.({
				message: `Removed ${label} from stack`,
				tone: "copper",
				undoLabel: "Undo",
				onUndo: () => updateStackMutation.mutate(previousIds),
			});
		} else {
			onToast?.({
				message: `Added ${label} to stack (${nextIds.length} total)`,
				tone: "gold",
			});
		}
	};

	const handleApplyPreset = (preset: HfStackPreset) => {
		const previousIds = [...selectedStackIds];
		updateStackMutation.mutate(preset.toolIds);
		setInspectorMode("stack");
		onToast?.({
			message: `Loaded "${preset.label}" stack (${preset.toolIds.length} tools)`,
			tone: "gold",
			undoLabel: "Undo",
			onUndo: () => updateStackMutation.mutate(previousIds),
		});
	};

	const handleResetStack = () => {
		const previousIds = [...selectedStackIds];
		resetStackMutation.mutate(undefined, {
			onSuccess: () => {
				onToast?.({
					message: "Reset stack to default Hugging Face bundle",
					tone: "silver",
					undoLabel: "Undo",
					onUndo: () => updateStackMutation.mutate(previousIds),
				});
			},
		});
	};

	const handleCopy = async (key: string, text: string, label: string) => {
		try {
			await navigator.clipboard.writeText(text);
			setCopiedKey(key);
			onToast?.({ message: `Copied ${label}`, tone: "silver" });
			window.setTimeout(() => {
				setCopiedKey((prev) => (prev === key ? null : prev));
			}, 1800);
		} catch {
			setCopiedKey(null);
		}
	};

	const isFiltered =
		activeCategory !== "all" ||
		activeRuntime !== "all" ||
		query.trim().length > 0;

	const clearAllFilters = () => {
		setActiveCategory("all");
		setActiveRuntime("all");
		setQuery("");
	};

	const activePresetId = useMemo(() => {
		const currentSorted = [...selectedStackIds].sort().join(",");
		return (
			HF_STACK_PRESETS.find(
				(preset) => [...preset.toolIds].sort().join(",") === currentSorted,
			)?.id ?? null
		);
	}, [selectedStackIds]);

	const categoryCounts = useMemo(() => {
		const counts: Record<string, number> = {};
		for (const p of HF_ECOSYSTEM_PRODUCTS) {
			counts[p.category] = (counts[p.category] ?? 0) + 1;
		}
		return counts;
	}, []);

	return (
		<div className="space-y-6">
			{/* Main Subject Header */}
			<section className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl p-6">
				<div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
					<div className="max-w-3xl">
						<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
							<span className="text-[var(--accent-gold)] font-medium">
								Hugging Face Ecosystem Directory
							</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono tabular-nums">5 Core Pillars</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono tabular-nums">
								{HF_ECOSYSTEM_PRODUCTS.length} Official Tools &amp; Libraries
							</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono tabular-nums">
								{selectedStackIds.length} Selected in Stack
							</span>
						</div>

						<h1 className="mt-2.5 font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--accent-gold)]">
							Hugging Face Documentation &amp; Ecosystem Architecture
						</h1>

						<p className="mt-2 text-sm text-[var(--accent-silver-muted)] leading-relaxed">
							Explore every library, deployment runtime, training optimizer, and
							collaboration tool across the Hugging Face platform—from Hub,
							Transformers, and Inference Providers to PEFT, TRL, OpenEnv,
							Gradio, Trackio, smolagents, LeRobot, Reachy Mini, and Xet.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-2.5 shrink-0">
						<button
							type="button"
							onClick={() => {
								document
									.getElementById("hf-live-hub-panel")
									?.scrollIntoView({ behavior: "smooth", block: "start" });
							}}
							className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--accent-gold-rich)]/65 bg-[var(--surface-active)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
						>
							<span>Live Hub Data</span>
							<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={() => setInspectorMode("stack")}
							className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
						>
							<span>View Stack Bundle ({selectedStackIds.length})</span>
						</button>
						<button
							type="button"
							onClick={() =>
								void handleCopy(
									"stack-hero",
									stackBundle.script,
									"stack bootstrap script",
								)
							}
							className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
						>
							{copiedKey === "stack-hero" ? (
								<Check className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
							) : (
								<Copy className="w-3.5 h-3.5" aria-hidden="true" />
							)}
							<span>
								{copiedKey === "stack-hero" ? "Copied Script" : "Copy Bootstrap"}
							</span>
						</button>
					</div>
				</div>

				{/* Filter & Search Controls */}
				<div className="mt-5 pt-5 border-t border-[var(--border-clover)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div
						role="group"
						aria-label="Filter by Hugging Face ecosystem category"
						className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]"
					>
						<button
							type="button"
							onClick={() => setActiveCategory("all")}
							aria-pressed={activeCategory === "all"}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
								activeCategory === "all"
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
							}`}
						>
							All ({HF_ECOSYSTEM_PRODUCTS.length})
						</button>
						{HF_ECOSYSTEM_CATEGORIES.map((cat) => {
							const active = activeCategory === cat.id;
							return (
								<button
									key={cat.id}
									type="button"
									onClick={() => setActiveCategory(cat.id)}
									aria-pressed={active}
									className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
									}`}
								>
									{cat.shortLabel} ({categoryCounts[cat.id] ?? 0})
								</button>
							);
						})}
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<div className="relative">
							<Search
								className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
								aria-hidden="true"
							/>
							<label htmlFor="hf-ecosystem-search" className="sr-only">
								Search Hugging Face libraries and tools
							</label>
							<input
								ref={searchInputRef}
								id="hf-ecosystem-search"
								type="search"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Escape") {
										setQuery("");
										e.currentTarget.blur();
									}
								}}
								placeholder="Search tools... (press /)"
								className="h-9 w-56 pl-8 pr-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
							/>
						</div>

						<label htmlFor="hf-runtime-select" className="sr-only">
							Filter by runtime environment
						</label>
						<select
							id="hf-runtime-select"
							value={activeRuntime}
							onChange={(e) =>
								setActiveRuntime(e.target.value as "all" | HfRuntimeTag)
							}
							className="h-9 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
						>
							{RUNTIME_OPTIONS.map((rt) => (
								<option key={rt} value={rt}>
									{rt === "all" ? "All Runtimes" : rt}
								</option>
							))}
						</select>

						{onOpenCommandPalette && (
							<button
								type="button"
								onClick={onOpenCommandPalette}
								aria-label="Open Command Palette (Ctrl+K)"
								className="h-9 inline-flex items-center gap-1.5 px-3 text-xs font-mono rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
							>
								<Command className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
								<span>⌘K</span>
							</button>
						)}
					</div>
				</div>

				{/* Curated Stack Presets & Active Filter Summary */}
				<div className="mt-4 pt-4 border-t border-[var(--border-clover)]/65 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-2">
						<span className="inline-flex items-center gap-1.5 text-xs text-[var(--accent-silver-muted)] mr-1">
							<Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
							<span>Stack Presets:</span>
						</span>
						{HF_STACK_PRESETS.map((preset) => {
							const isActivePreset = activePresetId === preset.id;
							return (
								<button
									key={preset.id}
									type="button"
									onClick={() => handleApplyPreset(preset)}
									title={preset.summary}
									className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										isActivePreset
											? "border-[var(--accent-gold-rich)]/75 bg-[var(--surface-active)] text-[var(--accent-gold)] font-medium"
											: "border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] hover:border-[var(--border-clover-strong)]"
									}`}
								>
									{preset.label}
								</button>
							);
						})}
					</div>

					{isFiltered && (
						<div className="flex items-center gap-3 text-xs shrink-0">
							<span className="font-mono tabular-nums text-[var(--accent-silver-muted)]">
								Showing {filteredProducts.length} of{" "}
								{HF_ECOSYSTEM_PRODUCTS.length} tools
							</span>
							<button
								type="button"
								onClick={clearAllFilters}
								className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:underline font-medium cursor-pointer whitespace-nowrap"
							>
								<X className="w-3 h-3" aria-hidden="true" />
								<span>Clear filters</span>
							</button>
						</div>
					)}
				</div>

				{/* Free-Tier Gemini Interactive Stack & Model Advisor */}
				<div
					aria-label="AI Stack and Model Advisor powered by free-tier Gemini"
					className="mt-4 pt-4 border-t border-[var(--border-clover)]/65 space-y-3"
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div className="flex flex-wrap items-center gap-2 text-xs">
							<Sparkles
								className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
								aria-hidden="true"
							/>
							<span className="font-semibold text-[var(--accent-gold)]">
								AI Stack &amp; Model Advisor
							</span>
							<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
								Free-tier Gemini 4 Flash · Recommends tools + Hub models
							</span>
						</div>

						<div className="flex flex-wrap items-center gap-1.5">
							{[
								"Fine-tune 7B code LLM on 1× 24GB GPU with LoRA + fast serving",
								"Low-latency RAG embeddings & reranking for TypeScript web app",
								"Local browser vision + audio agent with Gradio UI",
							].map((samplePrompt) => (
								<button
									key={samplePrompt}
									type="button"
									onClick={() => setAdvisorInput(samplePrompt)}
									className="px-2 py-0.5 text-[11px] rounded border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold-rich)] cursor-pointer truncate max-w-[220px]"
									title={samplePrompt}
								>
									{samplePrompt}
								</button>
							))}
						</div>
					</div>

					<form
						onSubmit={(e) => {
							e.preventDefault();
							if (advisorInput.trim().length < 4) {
								setAdvisorError(
									"Describe your task, GPU/VRAM budget, or latency goal (at least 4 characters).",
								);
								return;
							}
							setAdvisorError(null);
							stackAdvisorMutation.mutate(advisorInput.trim());
						}}
						className="flex flex-col sm:flex-row gap-2"
					>
						<label htmlFor="hf-ai-stack-advisor-input" className="sr-only">
							Describe your workload constraints for AI stack recommendations
						</label>
						<input
							id="hf-ai-stack-advisor-input"
							type="text"
							value={advisorInput}
							onChange={(e) => setAdvisorInput(e.target.value)}
							placeholder="Describe task, GPU VRAM, or latency budget (e.g. Fine-tune 8B chat model on 24GB L4 with QLoRA)..."
							className="flex-1 h-9 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
						/>
						<button
							type="submit"
							disabled={stackAdvisorMutation.isPending}
							className="h-9 inline-flex items-center justify-center gap-1.5 px-4 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
						>
							<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
							<span>
								{stackAdvisorMutation.isPending
									? "Recommending..."
									: "Recommend Stack"}
							</span>
						</button>
					</form>

					{advisorError && (
						<div
							role="alert"
							className="p-2.5 rounded-lg border border-[var(--accent-copper)]/60 bg-[var(--surface-critical)] text-xs text-[var(--accent-copper)]"
						>
							{advisorError}
						</div>
					)}

					{advisorResult && (
						<div className="rounded-lg border border-[var(--accent-gold-rich)]/55 bg-[var(--surface-clover-secondary)] p-4 space-y-3">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-xs text-[var(--accent-silver)] leading-relaxed max-w-3xl">
									{advisorResult.summary}
								</p>
								<div className="flex items-center gap-2 shrink-0">
									{advisorResult.recommendedToolIds.length > 0 && (
										<button
											type="button"
											onClick={() => {
												const previousIds = [...selectedStackIds];
												updateStackMutation.mutate(
													advisorResult.recommendedToolIds,
												);
												setInspectorMode("stack");
												onToast?.({
													message: `Applied AI stack (${advisorResult.recommendedToolIds.length} tools)`,
													tone: "gold",
													undoLabel: "Undo",
													onUndo: () => updateStackMutation.mutate(previousIds),
												});
											}}
											className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] cursor-pointer whitespace-nowrap"
										>
											Apply Recommended Stack (
											{advisorResult.recommendedToolIds.length})
										</button>
									)}
									<button
										type="button"
										onClick={() => setAdvisorResult(null)}
										className="text-xs text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] cursor-pointer"
									>
										Dismiss
									</button>
								</div>
							</div>

							<div className="flex flex-wrap items-center gap-2 text-xs">
								<span className="text-[var(--accent-silver-muted)] font-medium">
									Tools:
								</span>
								{advisorResult.recommendedToolIds.map((toolId) => {
									const prod = HF_ECOSYSTEM_PRODUCTS.find(
										(p) => p.id === toolId,
									);
									return (
										<button
											key={toolId}
											type="button"
											onClick={() => {
												setSelectedProductId(toolId);
												setInspectorMode("tool");
											}}
											className="px-2 py-0.5 rounded border border-[var(--accent-gold-rich)]/55 bg-[var(--surface-active)] text-[var(--accent-gold)] font-mono hover:bg-[var(--surface-clover-hover)] cursor-pointer"
										>
											{prod?.name ?? toolId}
										</button>
									);
								})}
							</div>

							{advisorResult.suggestedHubModels.length > 0 && (
								<div className="flex flex-wrap items-center gap-2 text-xs">
									<span className="text-[var(--accent-silver-muted)] font-medium">
										Hub Models:
									</span>
									{advisorResult.suggestedHubModels.map((modelId) => (
										<a
											key={modelId}
											href={`https://huggingface.co/${modelId}`}
											target="_blank"
											rel="noreferrer"
											className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] font-mono hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]"
										>
											<span>{modelId}</span>
											<ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
										</a>
									))}
								</div>
							)}

							<p className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
								Hardware note ({advisorResult.model}):{" "}
								{advisorResult.vramEstimateNote}
							</p>
						</div>
					)}
				</div>
			</section>

			{/* Main 2-Column Blueprint Directory + Sticky Workbench */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left: Structured 5-Category Directory Grid */}
				<div className="xl:col-span-8 space-y-6">
					{groupedSections.length === 0 ? (
						<section className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl p-10 text-center">
							<p className="text-sm font-medium text-[var(--accent-silver)]">
								No Hugging Face tools match your active filter
							</p>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-1">
								Reset search or category filters to view all 38 official
								libraries and services.
							</p>
							<button
								type="button"
								onClick={() => {
									setActiveCategory("all");
									setActiveRuntime("all");
									setQuery("");
								}}
								className="mt-4 px-4 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] text-[var(--accent-gold)] hover:bg-[var(--surface-active)] cursor-pointer"
							>
								Show All 38 Tools
							</button>
						</section>
					) : (
						groupedSections.map(({ category, items }) => (
							<section
								key={category.id}
								aria-label={category.label}
								className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden"
							>
								<div className="px-5 py-3.5 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] flex flex-wrap items-baseline justify-between gap-2">
									<div className="flex items-center gap-2.5">
										<span
											className={`inline-block w-2 h-2 rounded-[2px] ${toneSquareClass(category.tone)}`}
											aria-hidden="true"
										/>
										<h2 className="text-sm font-semibold tracking-tight text-[var(--accent-silver)]">
											{category.label}
										</h2>
									</div>
									<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
										{items.length}{" "}
										{items.length === 1 ? "tool" : "tools"}
									</span>
								</div>

								<div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 border-collapse">
									{items.map((product, index) => {
										const isSelected = selectedProduct.id === product.id;
										const inStack = selectedStackIds.includes(product.id);
										const isRightCol = index % 2 === 1;

										return (
											<div
												key={product.id}
												className={`p-4 border-b border-[var(--border-clover)]/65 transition-colors flex flex-col justify-between gap-3 ${
													isRightCol
														? "md:border-l md:border-l-[var(--border-clover)]/65"
														: ""
												} ${
													isSelected
														? "bg-[var(--surface-clover-elevated)]"
														: "hover:bg-[var(--surface-clover-hover)]"
												}`}
											>
												<button
													type="button"
													onClick={() => {
														setSelectedProductId(product.id);
														setInspectorMode("tool");
														if (window.innerWidth < 1280) {
															dossierRef.current?.scrollIntoView({
																behavior: "smooth",
																block: "start",
															});
														}
													}}
													className="text-left w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--accent-gold)] rounded"
												>
													<div className="flex items-center gap-2.5">
														<span
															className={`inline-block w-2.5 h-2.5 rounded-[2px] shrink-0 ${toneSquareClass(product.tone)}`}
															aria-hidden="true"
														/>
														<span
															className={`text-sm font-semibold tracking-tight ${
																isSelected
																	? "text-[var(--accent-gold)]"
																	: "text-[var(--accent-silver)]"
															}`}
														>
															{product.name}
														</span>
													</div>
													<p className="mt-1.5 text-xs text-[var(--accent-silver-muted)] leading-relaxed">
														{product.description}
													</p>
												</button>

												<div className="flex items-center justify-between gap-2 pt-1 text-xs">
													<span className="text-[var(--accent-silver-muted)] font-mono">
														{product.runtime}
													</span>
													<button
														type="button"
														onClick={() => handleToggleStack(product.id)}
														aria-label={
															inStack
																? `Remove ${product.name} from stack`
																: `Add ${product.name} to stack`
														}
														className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
															inStack
																? "border-[var(--accent-gold-rich)]/60 bg-[var(--surface-active)] text-[var(--accent-gold)]"
																: "border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] hover:border-[var(--border-clover-strong)]"
														}`}
													>
														{inStack ? (
															<>
																<Check className="w-3 h-3" aria-hidden="true" />
																<span>In Stack</span>
															</>
														) : (
															<>
																<Plus className="w-3 h-3" aria-hidden="true" />
																<span>Add</span>
															</>
														)}
													</button>
												</div>
											</div>
										);
									})}
								</div>
							</section>
						))
					)}
				</div>

				{/* Right: Sticky Inspector & Custom Stack Composer */}
				<aside
					ref={dossierRef}
					id="hf-tool-dossier"
					aria-label="Selected tool dossier and custom stack composer"
					className="xl:col-span-4 xl:sticky xl:top-6 bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] flex items-center justify-between gap-2">
						<div
							role="group"
							aria-label="Workbench panel mode"
							className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]"
						>
							<button
								type="button"
								onClick={() => setInspectorMode("tool")}
								className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
									inspectorMode === "tool"
										? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
								}`}
							>
								Tool Dossier
							</button>
							<button
								type="button"
								onClick={() => setInspectorMode("stack")}
								className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
									inspectorMode === "stack"
										? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
								}`}
							>
								My Stack ({selectedStackIds.length})
							</button>
						</div>

						{inspectorMode === "stack" && (
							<button
								type="button"
								onClick={handleResetStack}
								className="inline-flex items-center gap-1 text-xs text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
							>
								<RotateCcw className="w-3 h-3" aria-hidden="true" />
								<span>Reset</span>
							</button>
						)}
					</div>

					{inspectorMode === "tool" ? (
						<div className="p-5 space-y-5">
							<div>
								<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
									<span className={toneTextClass(selectedProduct.tone)}>
										{selectedCategoryMeta?.label}
									</span>
									<span aria-hidden="true">·</span>
									<span className="font-mono">{selectedProduct.runtime}</span>
								</div>

								<div className="mt-2 flex items-start justify-between gap-3">
									<h2 className="font-editorial text-xl font-semibold text-[var(--accent-gold)]">
										{selectedProduct.name}
									</h2>
									<button
										type="button"
										onClick={() => handleToggleStack(selectedProduct.id)}
										className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
											selectedStackIds.includes(selectedProduct.id)
												? "border-[var(--accent-gold-rich)] bg-[var(--surface-active)] text-[var(--accent-gold)]"
												: "border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)]"
										}`}
									>
										{selectedStackIds.includes(selectedProduct.id)
											? "Saved in Stack"
											: "Add to Stack"}
									</button>
								</div>

								<p className="mt-2 text-sm text-[var(--accent-silver)] leading-relaxed">
									{selectedProduct.description}
								</p>
							</div>

							{/* Install Command */}
							<div className="space-y-1.5">
								<div className="flex items-center justify-between text-xs">
									<span className="font-medium text-[var(--accent-silver-muted)]">
										Install Command
									</span>
									<button
										type="button"
										onClick={() =>
											void handleCopy(
												"install-cmd",
												selectedProduct.installCmd,
												`${selectedProduct.name} install command`,
											)
										}
										className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:underline cursor-pointer"
									>
										{copiedKey === "install-cmd" ? (
											<Check className="w-3 h-3" aria-hidden="true" />
										) : (
											<Copy className="w-3 h-3" aria-hidden="true" />
										)}
										<span>
											{copiedKey === "install-cmd" ? "Copied" : "Copy"}
										</span>
									</button>
								</div>
								<pre className="p-3 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-xs font-mono text-[var(--accent-gold)] whitespace-pre-wrap break-words">
									{selectedProduct.installCmd}
								</pre>
							</div>

							{/* Production Quickstart */}
							<div className="space-y-1.5">
								<div className="flex items-center justify-between text-xs">
									<span className="font-medium text-[var(--accent-silver-muted)]">
										Quickstart Reference
									</span>
									<button
										type="button"
										onClick={() =>
											void handleCopy(
												"quickstart",
												selectedProduct.quickstartCode,
												`${selectedProduct.name} quickstart snippet`,
											)
										}
										className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:underline cursor-pointer"
									>
										{copiedKey === "quickstart" ? (
											<Check className="w-3 h-3" aria-hidden="true" />
										) : (
											<Copy className="w-3 h-3" aria-hidden="true" />
										)}
										<span>
											{copiedKey === "quickstart" ? "Copied" : "Copy"}
										</span>
									</button>
								</div>
								<pre className="p-3.5 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-xs font-mono leading-5 text-[var(--accent-silver)] overflow-x-auto whitespace-pre-wrap break-words">
									{selectedProduct.quickstartCode}
								</pre>
							</div>

							{/* Live Real Hugging Face Hub Repos for Selected Library */}
							<div className="space-y-2 pt-3 border-t border-[var(--border-clover)]/75">
								<div className="flex items-center justify-between gap-2 text-xs">
									<span className="font-medium text-[var(--accent-gold)]">
										{toolLiveData?.label ?? "Live on Hugging Face Hub"}
									</span>
									{toolLiveData?.fetchedAt && (
										<span className="font-mono text-[11px] text-[var(--accent-silver-muted)]">
											Live API
										</span>
									)}
								</div>

								{toolLiveLoading ? (
									<div className="space-y-2 animate-pulse">
										<div className="h-12 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]/50" />
										<div className="h-12 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]/50" />
									</div>
								) : toolLiveError || !toolLiveData?.items.length ? (
									<p className="text-xs text-[var(--accent-silver-muted)] py-2">
										Live Hub feed temporarily unavailable for{" "}
										{selectedProduct.name}.
									</p>
								) : (
									<div className="divide-y divide-[var(--border-clover)]/60 border border-[var(--border-clover)] rounded-lg bg-[var(--surface-control)]">
										{toolLiveData.items.map((repo) => (
											<a
												key={repo.id}
												href={repo.hubUrl}
												target="_blank"
												rel="noreferrer"
												className="block px-3 py-2.5 hover:bg-[var(--surface-clover-elevated)] transition-colors"
											>
												<div className="flex items-center justify-between gap-2">
													<span className="text-xs font-medium text-[var(--accent-silver)] hover:text-[var(--accent-gold)] truncate">
														{repo.title}
													</span>
													<ExternalLink
														className="w-3 h-3 text-[var(--accent-silver-muted)] shrink-0"
														aria-hidden="true"
													/>
												</div>
												<div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)]">
													<span className="inline-flex items-center gap-1 text-[var(--accent-gold)]">
														<Calendar className="w-2.5 h-2.5" aria-hidden="true" />
														<span>{formatHfDate(repo.updatedAt)}</span>
													</span>
													{repo.downloads !== null && (
														<>
															<span aria-hidden="true">·</span>
															<span className="inline-flex items-center gap-1">
																<Download className="w-2.5 h-2.5" aria-hidden="true" />
																<span>{formatCompactMetric(repo.downloads)}</span>
															</span>
														</>
													)}
													<span aria-hidden="true">·</span>
													<span className="inline-flex items-center gap-1">
														<Heart className="w-2.5 h-2.5 text-[var(--accent-copper)]" aria-hidden="true" />
														<span>{formatCompactMetric(repo.likes)}</span>
													</span>
												</div>
											</a>
										))}
									</div>
								)}
							</div>

							{/* Related Ecosystem Tools */}
							{relatedProducts.length > 0 && (
								<div className="space-y-2">
									<p className="text-xs font-medium text-[var(--accent-silver-muted)]">
										Paired Ecosystem Libraries
									</p>
									<div className="flex flex-wrap gap-2">
										{relatedProducts.map((rel) => (
											<button
												key={rel.id}
												type="button"
												onClick={() => setSelectedProductId(rel.id)}
												className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-md border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
											>
												<span
													className={`inline-block w-1.5 h-1.5 rounded-[1px] ${toneSquareClass(rel.tone)}`}
													aria-hidden="true"
												/>
												<span>{rel.name}</span>
											</button>
										))}
									</div>
								</div>
							)}

							{/* Actions: Official Docs + Deep Link to Interactive Workspace */}
							<div className="pt-3 border-t border-[var(--border-clover)] flex flex-col gap-2">
								{selectedProduct.workspaceSection && (
									<button
										type="button"
										onClick={() => {
											onNavigateSection(selectedProduct.workspaceSection!);
											window.scrollTo({ top: 0, behavior: "smooth" });
										}}
										className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
									>
										<span>
											{selectedProduct.workspaceLabel ??
												"Open Interactive Lab"}
										</span>
										<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
									</button>
								)}
								<a
									href={selectedProduct.docsUrl}
									target="_blank"
									rel="noreferrer"
									className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors"
								>
									<span>Official Hugging Face Docs</span>
									<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
								</a>
							</div>
						</div>
					) : (
						<div className="p-5 space-y-4">
							<div>
								<h2 className="text-sm font-semibold text-[var(--accent-gold)]">
									Composed Hugging Face Stack
								</h2>
								<p className="text-xs text-[var(--accent-silver-muted)] mt-1">
									Selected libraries persist on the server and compile into a
									single bootstrap script.
								</p>
							</div>

							{stackProducts.length === 0 ? (
								<div className="py-8 text-center border border-dashed border-[var(--border-clover)] rounded-lg">
									<p className="text-xs text-[var(--accent-silver-muted)]">
										No tools selected yet. Click Add on any library in the
										directory.
									</p>
								</div>
							) : (
								<div className="divide-y divide-[var(--border-clover)]/60 border border-[var(--border-clover)] rounded-lg bg-[var(--surface-control)]">
									{stackProducts.map((item) => (
										<div
											key={item.id}
											className="px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
										>
											<button
												type="button"
												onClick={() => {
													setSelectedProductId(item.id);
													setInspectorMode("tool");
												}}
												className="flex items-center gap-2 text-left text-[var(--accent-silver)] hover:text-[var(--accent-gold)] cursor-pointer truncate"
											>
												<span
													className={`inline-block w-2 h-2 rounded-[2px] shrink-0 ${toneSquareClass(item.tone)}`}
													aria-hidden="true"
												/>
												<span className="font-medium truncate">
													{item.name}
												</span>
											</button>
											<button
												type="button"
												onClick={() => handleToggleStack(item.id)}
												aria-label={`Remove ${item.name} from stack`}
												className="text-[var(--accent-silver-muted)] hover:text-[var(--accent-copper)] cursor-pointer p-1"
											>
												<X className="w-3.5 h-3.5" aria-hidden="true" />
											</button>
										</div>
									))}
								</div>
							)}

							<div className="space-y-1.5">
								<div className="flex items-center justify-between text-xs">
									<span className="font-medium text-[var(--accent-silver-muted)]">
										Combined Bootstrap Script
									</span>
									<button
										type="button"
										onClick={() =>
											void handleCopy(
												"stack-panel",
												stackBundle.script,
												"combined stack script",
											)
										}
										className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:underline cursor-pointer"
									>
										{copiedKey === "stack-panel" ? (
											<Check className="w-3 h-3" aria-hidden="true" />
										) : (
											<Copy className="w-3 h-3" aria-hidden="true" />
										)}
										<span>
											{copiedKey === "stack-panel" ? "Copied" : "Copy Script"}
										</span>
									</button>
								</div>
								<pre className="p-3.5 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-xs font-mono leading-5 text-[var(--accent-silver)] whitespace-pre-wrap break-words max-h-60 overflow-auto">
									{stackBundle.script}
								</pre>
							</div>
						</div>
					)}
				</aside>
			</div>

			{/* Full Live Hugging Face Hub Explorer (Models, Datasets, Spaces, Daily Papers) */}
			<HfLiveHubPanel onToast={onToast} />
		</div>
	);
}
