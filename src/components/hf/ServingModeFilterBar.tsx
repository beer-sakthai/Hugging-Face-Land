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
			className="rounded-xl border border-neutral-200 bg-white text-neutral-950 overflow-hidden"
		>
			{/* Stitch-style Minimalist Header Row */}
			<div className="px-5 py-4 border-b border-neutral-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-2.5">
					<h2 className="text-base font-bold tracking-tight text-neutral-950">
						Telemetry Serving Mode
					</h2>
					<span className="inline-flex items-center px-2 py-0.5 rounded-full border border-neutral-900 text-[10px] font-mono font-semibold uppercase tracking-wider text-neutral-900">
						Synced
					</span>
					<span className="text-xs text-neutral-500 hidden md:inline">
						Isolate latency variance across trend &amp; histogram charts
					</span>
				</div>

				{/* Stitch-style Compact Right-Aligned Dropdown ("Auto v" aesthetic) */}
				<div className="flex items-center gap-2 self-start sm:self-auto">
					<label
						htmlFor="inference-serving-mode-select"
						className="text-[11px] font-mono uppercase tracking-wider text-neutral-500"
					>
						Mode
					</label>
					<div className="relative">
						<select
							id="inference-serving-mode-select"
							aria-label="Select serving mode filter"
							value={modeFilter}
							onChange={(e) =>
								onChangeModeFilter(e.target.value as ServingModeFilter)
							}
							className="appearance-none bg-neutral-50 hover:bg-neutral-100 border border-neutral-300 rounded-lg pl-3 pr-8 py-1.5 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 focus:border-neutral-900 transition-colors cursor-pointer"
						>
							<optgroup label="Origin Scope (Local vs. Hosted)">
								{SERVING_MODE_FILTER_OPTIONS.filter(
									(opt) => opt.group === "Scope",
								).map((opt) => (
									<option key={opt.id} value={opt.id}>
										{opt.label} ({counts[opt.id]})
									</option>
								))}
							</optgroup>
							<optgroup label="Specific Serving Modes">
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
							className="w-3.5 h-3.5 text-neutral-500 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2"
							aria-hidden="true"
						/>
					</div>
				</div>
			</div>

			{/* Stitch-style Segmented Rail + Structured Spec Card Body */}
			<div className="p-5 space-y-4">
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div
						role="tablist"
						aria-label="Filter latency trend chart and histogram by serving mode"
						className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EFEFEF] border border-neutral-200/90"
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
									className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
										active
											? "bg-[#0A0908] text-[#F5D887] shadow-xs border border-[#D9A73E]/55"
											: "text-neutral-700 hover:text-neutral-950 hover:bg-white/70 border border-transparent"
									}`}
								>
									<span>{option.label}</span>
									<span
										className={`font-mono text-[10px] px-1.5 py-0.25 rounded-md tabular-nums ${
											active
												? "bg-[#1C170D] text-[#E59363]"
												: "bg-neutral-200/90 text-neutral-600"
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
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-neutral-300 bg-white hover:bg-neutral-50 text-xs font-medium text-neutral-700 hover:text-neutral-950 transition-colors self-start lg:self-auto cursor-pointer"
						>
							<RotateCcw className="w-3 h-3" aria-hidden="true" />
							<span>Reset Filter</span>
						</button>
					)}
				</div>

				{/* Stitch Docs Key-Value Spec Block (mirrors Stitch's PROMPT / IDEA / THEME / CONTENT card) */}
				<div className="rounded-xl border border-neutral-200 bg-neutral-50/50 px-4 py-3.5 space-y-2.5 text-xs">
					<div className="flex items-center justify-between gap-2 pb-2 border-b border-neutral-200/80">
						<span className="font-mono text-[11px] font-semibold uppercase tracking-widest text-neutral-500">
							Variance Isolation Spec
						</span>
						<span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-neutral-600">
							<Layers className="w-3 h-3 text-neutral-500" aria-hidden="true" />
							<span data-testid="synced-filter-summary">
								{counts[modeFilter]} of {counts.all} runs synced
							</span>
						</span>
					</div>

					<dl className="grid grid-cols-1 gap-2">
						<div className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline">
							<dt className="sm:col-span-3 font-mono text-[11px] uppercase tracking-wider text-neutral-500">
								Active Scope
							</dt>
							<dd className="sm:col-span-9 text-neutral-900">
								<span className="font-semibold">{activeOption.label}</span>
								<span className="text-neutral-400 mx-1.5" aria-hidden="true">
									&mdash;
								</span>
								<span className="text-neutral-600">
									{activeOption.description}
								</span>
							</dd>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline">
							<dt className="sm:col-span-3 font-mono text-[11px] uppercase tracking-wider text-neutral-500">
								Local vs. Hosted
							</dt>
							<dd
								data-testid="local-vs-hosted-variance"
								className="sm:col-span-9 font-mono text-[12px] text-neutral-800 flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums"
							>
								<span>
									Local ({variance.localCount}):{" "}
									<strong className="text-neutral-950">
										{variance.localAvgTotalMs} ms
									</strong>{" "}
									avg · p95 {variance.localP95TotalMs} ms
								</span>
								<span className="text-neutral-300" aria-hidden="true">
									|
								</span>
								<span>
									Hosted ({variance.hostedCount}):{" "}
									<strong className="text-neutral-950">
										{variance.hostedAvgTotalMs} ms
									</strong>{" "}
									avg · p95 {variance.hostedP95TotalMs} ms
								</span>
								{variance.fasterOrigin !== "insufficient" && (
									<>
										<span className="text-neutral-300" aria-hidden="true">
											|
										</span>
										<span className="px-2 py-0.5 rounded bg-[#0A0908] text-[#F5D887] text-[11px] font-semibold">
											&Delta; {variance.varianceGapMs} ms{" "}
											{variance.fasterOrigin === "equal"
												? "parity"
												: `faster ${variance.fasterOrigin}`}
										</span>
									</>
								)}
							</dd>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-12 gap-1 sm:gap-4 items-baseline">
							<dt className="sm:col-span-3 font-mono text-[11px] uppercase tracking-wider text-neutral-500">
								Linked Views
							</dt>
							<dd className="sm:col-span-9 text-neutral-600">
								Latency &amp; Throughput Trend Chart + Latency Distribution
								Histogram update simultaneously on every selection.
							</dd>
						</div>
					</dl>
				</div>
			</div>
		</section>
	);
}
