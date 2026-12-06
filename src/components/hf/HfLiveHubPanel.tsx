import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	Calendar,
	Check,
	Copy,
	Download,
	ExternalLink,
	Heart,
	RefreshCw,
	Search,
	X,
} from "lucide-react";
import {
	formatCompactMetric,
	formatHfDate,
	type HfHubKind,
	type HfHubSort,
	type HfLiveHubResponse,
} from "../../lib/hfLiveHubEngine";
import type { UxToastItem } from "./UxToastRack";

interface HfLiveHubPanelProps {
	onToast?: (toast: Omit<UxToastItem, "id">) => void;
}

const KIND_TABS: Array<{ id: HfHubKind; label: string }> = [
	{ id: "models", label: "Models" },
	{ id: "datasets", label: "Datasets" },
	{ id: "spaces", label: "Spaces" },
	{ id: "papers", label: "Daily Papers" },
];

const SORT_OPTIONS: Array<{ id: HfHubSort; label: string }> = [
	{ id: "trendingScore", label: "Trending" },
	{ id: "lastModified", label: "Recently Updated" },
	{ id: "downloads", label: "Most Downloaded" },
	{ id: "likes", label: "Most Liked" },
];

export function HfLiveHubPanel({ onToast }: HfLiveHubPanelProps) {
	const [kind, setKind] = useState<HfHubKind>("models");
	const [sort, setSort] = useState<HfHubSort>("trendingScore");
	const [draftSearch, setDraftSearch] = useState("");
	const [submittedSearch, setSubmittedSearch] = useState("");
	const [refreshNonce, setRefreshNonce] = useState(0);
	const [copiedId, setCopiedId] = useState<string | null>(null);

	const effectiveSort: HfHubSort =
		(kind === "spaces" || kind === "papers") && sort === "downloads"
			? "likes"
			: sort;

	const { data, isLoading, isFetching, isError, refetch } =
		useQuery<HfLiveHubResponse>({
			queryKey: [
				"hf-live-hub",
				kind,
				effectiveSort,
				submittedSearch,
				refreshNonce,
			],
			queryFn: async () => {
				const params = new URLSearchParams({
					kind,
					sort: effectiveSort,
					limit: "10",
				});
				if (submittedSearch) params.set("search", submittedSearch);
				if (refreshNonce > 0) params.set("refresh", "1");
				const res = await fetch(`/api/hf/live/hub?${params.toString()}`);
				if (!res.ok) throw new Error("Failed to fetch live Hugging Face data");
				return (await res.json()) as HfLiveHubResponse;
			},
			staleTime: 60_000,
			retry: 1,
		});

	const handleSubmitSearch = (e: React.FormEvent) => {
		e.preventDefault();
		setSubmittedSearch(draftSearch.trim());
	};

	const handleCopyRepoId = async (id: string) => {
		try {
			await navigator.clipboard.writeText(id);
			setCopiedId(id);
			onToast?.({ message: `Copied ${id}`, tone: "silver" });
			window.setTimeout(() => {
				setCopiedId((prev) => (prev === id ? null : prev));
			}, 1800);
		} catch {
			setCopiedId(null);
		}
	};

	const visibleSortOptions =
		kind === "spaces" || kind === "papers"
			? SORT_OPTIONS.filter((opt) => opt.id !== "downloads")
			: SORT_OPTIONS;

	const items = data?.items ?? [];

	return (
		<section
			id="hf-live-hub-panel"
			aria-label="Live Hugging Face Hub Data"
			className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden"
		>
			<div className="p-5 sm:p-6 border-b border-[var(--border-clover)] bg-[var(--surface-clover-secondary)]">
				<div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
					<div className="max-w-3xl">
						<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
							<span className="text-[var(--accent-gold)] font-medium">
								Live Hugging Face Hub API
							</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono tabular-nums">
								Real Models, Datasets, Spaces &amp; Papers
							</span>
							{data?.fetchedAt && (
								<>
									<span aria-hidden="true">·</span>
									<span className="font-mono tabular-nums">
										Synced {formatHfDate(data.fetchedAt)}
									</span>
								</>
							)}
						</div>

						<h2 className="mt-2 font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[var(--accent-gold)]">
							Live Hugging Face Hub Explorer
						</h2>
						<p className="mt-1 text-xs sm:text-sm text-[var(--accent-silver-muted)] leading-relaxed">
							Directly streamed from{" "}
							<span className="font-mono text-[var(--accent-silver)]">
								huggingface.co/api
							</span>{" "}
							with live release dates, download counts, likes, and verified repo
							links.
						</p>
					</div>

					<button
						type="button"
						onClick={() => {
							setRefreshNonce((prev) => prev + 1);
							onToast?.({
								message: `Refreshing live Hugging Face ${kind}`,
								tone: "gold",
							});
						}}
						disabled={isFetching}
						className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0 self-start xl:self-auto"
					>
						<RefreshCw
							className={`w-3.5 h-3.5 text-[var(--accent-gold)] ${isFetching ? "animate-spin" : ""}`}
							aria-hidden="true"
						/>
						<span>{isFetching ? "Refreshing..." : "Refresh Live Data"}</span>
					</button>
				</div>

				{/* Kind Tabs + Sort + Live Search */}
				<div className="mt-5 pt-4 border-t border-[var(--border-clover)]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div
						role="group"
						aria-label="Live Hugging Face resource category"
						className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]"
					>
						{KIND_TABS.map((tab) => {
							const active = kind === tab.id;
							return (
								<button
									key={tab.id}
									type="button"
									onClick={() => setKind(tab.id)}
									aria-pressed={active}
									className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
									}`}
								>
									{tab.label}
								</button>
							);
						})}
					</div>

					<div className="flex flex-wrap items-center gap-2.5">
						<form
							onSubmit={handleSubmitSearch}
							className="flex items-center gap-1.5"
						>
							<div className="relative">
								<Search
									className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
									aria-hidden="true"
								/>
								<label htmlFor="hf-live-hub-search" className="sr-only">
									Search live Hugging Face Hub
								</label>
								<input
									id="hf-live-hub-search"
									type="search"
									value={draftSearch}
									onChange={(e) => setDraftSearch(e.target.value)}
									placeholder={`Search live ${kind} (e.g. Qwen, Flux)...`}
									className="h-9 w-56 sm:w-64 pl-8 pr-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:border-[var(--accent-gold)]"
								/>
							</div>
							<button
								type="submit"
								className="h-9 px-3 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-clover-elevated)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
							>
								Query Hub
							</button>
							{submittedSearch && (
								<button
									type="button"
									onClick={() => {
										setDraftSearch("");
										setSubmittedSearch("");
									}}
									aria-label="Clear live Hub search"
									className="h-9 px-2.5 text-xs rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer"
								>
									<X className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							)}
						</form>

						<label htmlFor="hf-live-hub-sort" className="sr-only">
							Sort live Hugging Face results
						</label>
						<select
							id="hf-live-hub-sort"
							value={effectiveSort}
							onChange={(e) => setSort(e.target.value as HfHubSort)}
							className="h-9 px-3 text-xs rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold)]"
						>
							{visibleSortOptions.map((opt) => (
								<option key={opt.id} value={opt.id}>
									{opt.label}
								</option>
							))}
						</select>
					</div>
				</div>
			</div>

			{/* Live Results Area */}
			{isLoading ? (
				<div
					aria-busy="true"
					className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0"
				>
					{Array.from({ length: 6 }).map((_, idx) => (
						<div
							key={idx}
							className={`p-4 border-b border-[var(--border-clover)]/60 animate-pulse space-y-2.5 ${
								idx % 2 === 1 ? "md:border-l md:border-l-[var(--border-clover)]/60" : ""
							}`}
						>
							<div className="h-4 w-2/3 rounded bg-[var(--surface-active)]" />
							<div className="h-3 w-5/6 rounded bg-[var(--surface-clover-elevated)]" />
							<div className="h-3 w-1/2 rounded bg-[var(--surface-clover-secondary)]" />
						</div>
					))}
				</div>
			) : isError ? (
				<div className="p-8 text-center space-y-3">
					<p className="text-sm font-medium text-[var(--accent-copper)]">
						Could not reach the live Hugging Face Hub API
					</p>
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Check connectivity or retry fetching the latest {kind}.
					</p>
					<button
						type="button"
						onClick={() => void refetch()}
						className="px-4 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] text-[var(--accent-gold)] hover:bg-[var(--surface-active)] cursor-pointer"
					>
						Retry Live Fetch
					</button>
				</div>
			) : items.length === 0 ? (
				<div className="p-8 text-center space-y-2">
					<p className="text-sm font-medium text-[var(--accent-silver)]">
						No live Hugging Face {kind} matched &ldquo;{submittedSearch}&rdquo;
					</p>
					<button
						type="button"
						onClick={() => {
							setDraftSearch("");
							setSubmittedSearch("");
						}}
						className="mt-2 px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] text-[var(--accent-gold)] hover:bg-[var(--surface-active)] cursor-pointer"
					>
						Show Trending {KIND_TABS.find((t) => t.id === kind)?.label}
					</button>
				</div>
			) : (
				<div className="grid grid-cols-1 md:grid-cols-2">
					{items.map((item, idx) => {
						const isRightCol = idx % 2 === 1;
						return (
							<article
								key={`${item.kind}-${item.id}`}
								className={`p-4 border-b border-[var(--border-clover)]/65 flex flex-col justify-between gap-3 hover:bg-[var(--surface-clover-hover)] transition-colors ${
									isRightCol
										? "md:border-l md:border-l-[var(--border-clover)]/65"
										: ""
								}`}
							>
								<div className="min-w-0">
									<div className="flex items-start justify-between gap-3">
										<a
											href={item.hubUrl}
											target="_blank"
											rel="noreferrer"
											className="text-sm font-semibold tracking-tight text-[var(--accent-silver)] hover:text-[var(--accent-gold)] transition-colors break-all"
										>
											{item.title}
										</a>
										<div className="flex items-center gap-1.5 shrink-0">
											<button
												type="button"
												onClick={() => void handleCopyRepoId(item.id)}
												aria-label={`Copy ${item.id}`}
												className="p-1.5 rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer"
											>
												{copiedId === item.id ? (
													<Check className="w-3 h-3 text-[var(--accent-gold)]" aria-hidden="true" />
												) : (
													<Copy className="w-3 h-3" aria-hidden="true" />
												)}
											</button>
											<a
												href={item.hubUrl}
												target="_blank"
												rel="noreferrer"
												aria-label={`Open ${item.title} on Hugging Face`}
												className="p-1.5 rounded-md border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors"
											>
												<ExternalLink className="w-3 h-3" aria-hidden="true" />
											</a>
										</div>
									</div>

									<p className="mt-1.5 text-xs text-[var(--accent-silver-muted)] leading-relaxed line-clamp-2">
										{item.subtitle}
									</p>
								</div>

								<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
									<span className="inline-flex items-center gap-1 text-[var(--accent-gold)]">
										<Calendar className="w-3 h-3 shrink-0" aria-hidden="true" />
										<span>{formatHfDate(item.updatedAt)}</span>
									</span>
									{item.downloads !== null && (
										<>
											<span aria-hidden="true">·</span>
											<span className="inline-flex items-center gap-1">
												<Download className="w-3 h-3 shrink-0" aria-hidden="true" />
												<span>{formatCompactMetric(item.downloads)}</span>
											</span>
										</>
									)}
									<span aria-hidden="true">·</span>
									<span className="inline-flex items-center gap-1">
										<Heart className="w-3 h-3 shrink-0 text-[var(--accent-copper)]" aria-hidden="true" />
										<span>{formatCompactMetric(item.likes)}</span>
									</span>
									{item.libraryOrSdk && (
										<>
											<span aria-hidden="true">·</span>
											<span className="text-[var(--accent-silver)]">
												{item.libraryOrSdk}
											</span>
										</>
									)}
								</div>
							</article>
						);
					})}
				</div>
			)}
		</section>
	);
}
