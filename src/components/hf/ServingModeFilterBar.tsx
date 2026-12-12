import { useMemo } from "react";
import { ChevronDown, Layers, RotateCcw } from "lucide-react";
import type { HfInferenceRun } from "../../lib/hfLandEngine";
import {
	SERVING_MODE_FILTER_OPTIONS,
	computeLocalVsHostedVariance,
	getServingModeFilterCounts,
	type ServingModeFilter,
} from "../../lib/inferenceLatencyAnalytics";

interface ServingModeFilterBarProps {
	inferenceRuns: HfInferenceRun[];
	modeFilter: ServingModeFilter;
	onChangeModeFilter: (next: ServingModeFilter) => void;
}

export function ServingModeFilterBar({
	inferenceRuns,
	modeFilter,
	onChangeModeFilter,
}: ServingModeFilterBarProps) {
	const counts = useMemo(
		() => getServingModeFilterCounts(inferenceRuns),
		[inferenceRuns],
	);

	const variance = useMemo(
		() => computeLocalVsHostedVariance(inferenceRuns),
		[inferenceRuns],
	);

	const activeOption = useMemo(
		() =>
			SERVING_MODE_FILTER_OPTIONS.find((opt) => opt.id === modeFilter) ??
			SERVING_MODE_FILTER_OPTIONS[0],
		[modeFilter],
	);

	return (
		<section
			aria-label="Telemetry serving mode filter"
			data-testid="serving-mode-filter-bar"
			className="surface-clover-secondary border rounded-2xl overflow-hidden"
		>
			{/* Header Row */}
			<div className="px-5 py-4 border-b border-[var(--border-silver)]/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
					<h2 className="text-base font-bold tracking-tight text-[var(--accent-silver-brighter)]">
						Where Models Run
					</h2>
					<span
						aria-hidden="true"
						className="text-[var(--accent-silver-muted)] text-xs"
					>
						·
					</span>
					<span className="text-xs font-medium text-[var(--accent-gold)]">
						Synced
					</span>
					<span className="text-xs text-[var(--accent-silver-muted)] hidden md:inline">
						Filter speed charts by local or cloud runs
					</span>
				</div>

				{/* Compact Right-Aligned Dropdown */}
				<div className="flex items-center gap-2 self-start sm:self-auto">
					<label
						htmlFor="inference-serving-mode-select"
						className="text-xs font-medium text-[var(--accent-silver-muted)]"
					>
						Filter
					</label>
					<div className="relative">
						<select
							id="inference-serving-mode-select"
							aria-label="Filter where models run"
							value={modeFilter}
							onChange={(e) =>
								onChangeModeFilter(e.target.value as ServingModeFilter)
							}
							className="appearance-none bg-[var(--surface-control)] hover:border-[var(--accent-gold)] border border-[var(--border-silver)] rounded-lg pl-3 pr-8 py-1.5 text-xs font-medium text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)] transition-colors cursor-pointer"
						>
							<optgroup label="Run Location (Local vs. Cloud)">
								{SERVING_MODE_FILTER_OPTIONS.filter(
									(opt) => opt.group === "Scope",
								).map((opt) => (
									<option key={opt.id} value={opt.id}>
										{opt.label} ({counts[opt.id]})
									</option>
								))}
							</optgroup>
							<optgroup label="Specific Engines">
								{SERVING_MODE_FILTER_OPTIONS.filter(
									(opt) => opt.group === "Serving Mode",
								).map((opt) => (
									<option key={opt.id} value={opt.id}>
										{opt.label} ({counts[opt.id]})
									</option>
								))}
							</optgroup>
						</select>
						<ChevronDown
							className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
							aria-hidden="true"
						/>
					</div>
				</div>
			</div>

			{/* Segmented Rail + Structured Summary Block */}
			<div className="p-5 space-y-4">
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div
						role="tablist"
						aria-label="Filter latency trend chart and histogram by serving mode"
						className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[var(--surface-control)] border border-[var(--border-silver)]"
					>
						{SERVING_MODE_FILTER_OPTIONS.map((option) => {
							const active = modeFilter === option.id;
							const runCount = counts[option.id];
							return (
								<button
									key={option.id}
									type="button"
									role="tab"
									aria-selected={active}
									onClick={() => onChangeModeFilter(option.id)}
									className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] font-semibold border border-[var(--accent-gold-rich)]/55"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
									}`}
								>
									<span>{option.label}</span>
									<span
										className={`font-mono text-[11px] tabular-nums ${
											active
												? "text-[var(--accent-copper)]"
												: "text-[var(--accent-silver-muted)]"
										}`}
									>
										{runCount}
									</span>
								</button>
							);
						})}
					</div>

					{modeFilter !== "all" && (
						<button
							type="button"
							onClick={() => onChangeModeFilter("all")}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] hover:border-[var(--accent-gold)] text-xs font-medium text-[var(--accent-silver-brighter)] hover:text-[var(--accent-gold)] transition-colors self-start lg:self-auto cursor-pointer whitespace-nowrap"
						>
							<RotateCcw className="w-3 h-3" aria-hidden="true" />
							<span>Reset Filter</span>
						</button>
					)}
				</div>

				{/* Structured Key-Value Summary Block */}
				<div className="rounded-xl border border-[var(--border-silver)]/70 bg-[var(--surface-clover-dark)] px-4 py-3.5 space-y-2.5 text-xs">
					<div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-silver)]/60">
						<span className="font-semibold text-[var(--accent-silver-brighter)]">
							Speed Comparison Summary
						</span>
						<span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--accent-silver-muted)]">
							<Layers
								className="w-3 h-3 text-[var(--accent-gold)]"
								aria-hidden="true"
							/>
							<span data-testid="synced-filter-summary">
								{counts[modeFilter]} of {counts.all} runs shown
							</span>
						</span>
					</div>

					<dl className="grid grid-cols-1 gap-2">
						<div className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline">
							<dt className="sm:col-span-3 font-medium text-[var(--accent-silver-muted)]">
								Selected View
							</dt>
							<dd className="sm:col-span-9 text-[var(--accent-silver)]">
								<span className="font-semibold text-[var(--accent-silver-brighter)]">
									{activeOption.label}
								</span>
								<span
									className="text-[var(--accent-silver-muted)] mx-1.5"
									aria-hidden="true"
								>
									&mdash;
								</span>
								<span>{activeOption.description}</span>
							</dd>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline">
							<dt className="sm:col-span-3 font-medium text-[var(--accent-silver-muted)]">
								Local vs. Cloud
							</dt>
							<dd
								data-testid="local-vs-hosted-variance"
								className="sm:col-span-9 font-mono text-[12px] text-[var(--accent-silver)] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums"
							>
								<span>
									Local ({variance.localCount}):{" "}
									<strong className="text-[var(--accent-silver-brighter)]">
										{variance.localAvgTotalMs} ms
									</strong>{" "}
									avg · slowest 5% {variance.localP95TotalMs} ms
								</span>
								<span
									className="text-[var(--border-silver)]"
									aria-hidden="true"
								>
									|
								</span>
								<span>
									Cloud ({variance.hostedCount}):{" "}
									<strong className="text-[var(--accent-silver-brighter)]">
										{variance.hostedAvgTotalMs} ms
									</strong>{" "}
									avg · slowest 5% {variance.hostedP95TotalMs} ms
								</span>
								{variance.fasterOrigin !== "insufficient" && (
									<>
										<span
											className="text-[var(--border-silver)]"
											aria-hidden="true"
										>
											|
										</span>
										<span className="text-[var(--accent-gold)] font-semibold">
											{variance.varianceGapMs} ms{" "}
											{variance.fasterOrigin === "equal"
												? "same speed"
												: `faster ${variance.fasterOrigin === "hosted" ? "cloud" : "local"}`}
										</span>
									</>
								)}
							</dd>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline">
							<dt className="sm:col-span-3 font-medium text-[var(--accent-silver-muted)]">
								Charts Updated Together
							</dt>
							<dd className="sm:col-span-9 text-[var(--accent-silver-muted)]">
								Speed Trend and Distribution charts update together when you
								pick an option.
							</dd>
						</div>
					</dl>
				</div>
			</div>
		</section>
	);
}
