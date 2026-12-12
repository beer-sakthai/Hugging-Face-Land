import { useMemo, useState } from "react";
import {
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { AlertTriangle, BookOpen, ExternalLink } from "lucide-react";
import type { HfInferenceRun, HfServingMode } from "../../lib/hfLandEngine";
import {
	HF_BRAND_REFERENCE,
	SERVING_MODE_FILTER_OPTIONS,
	buildLatencyHistogram,
	buildLatencyTrendSeries,
	computeLatencyDistributionStats,
	type HistogramMetric,
	type LatencyHistogramBucket,
	type ServingModeFilter,
} from "../../lib/inferenceLatencyAnalytics";

interface InferenceLatencyHistogramProps {
	inferenceRuns: HfInferenceRun[];
	activeServingMode: HfServingMode;
	modeFilter?: ServingModeFilter;
}

interface HistogramTooltipPayloadItem {
	payload?: LatencyHistogramBucket;
}

interface HistogramTooltipProps {
	active?: boolean;
	payload?: HistogramTooltipPayloadItem[];
	metric: HistogramMetric;
}

function HistogramTooltip({ active, payload, metric }: HistogramTooltipProps) {
	const bucket = payload?.[0]?.payload;
	if (!active || !bucket) return null;

	return (
		<div className="rounded-xl border border-[var(--border-clover-strong)] bg-[#070707]/95 px-3.5 py-3 text-xs shadow-xl backdrop-blur-sm min-w-[230px] max-w-[280px]">
			<div className="flex items-center justify-between gap-3 pb-2 border-b border-[var(--border-clover)]">
				<span className="font-semibold text-[var(--accent-gold)] font-mono">
					{bucket.rangeLabel}
				</span>
				<span
					className={`font-mono text-[11px] font-semibold ${
						bucket.isTail
							? "text-[var(--accent-copper)]"
							: "text-[var(--accent-clover)]"
					}`}
				>
					{bucket.isTail ? "Long-Tail Zone" : "Core Band"}
				</span>
			</div>

			<dl className="mt-2 space-y-1.5 font-mono tabular-nums">
				<div className="flex items-center justify-between gap-4">
					<dt className="text-[var(--accent-silver-muted)]">Runs in Bin</dt>
					<dd className="font-semibold text-[var(--accent-silver)]">
						{bucket.count} ({bucket.sharePct}%)
					</dd>
				</div>
				<div className="flex items-center justify-between gap-4">
					<dt className="text-[var(--accent-silver-muted)]">Metric</dt>
					<dd className="text-[var(--accent-gold)]">
						{metric === "ttft" ? "TTFT" : "Total Latency"}
					</dd>
				</div>
			</dl>

			{bucket.runs.length > 0 && (
				<div className="mt-2 pt-2 border-t border-[var(--border-clover)]/60 space-y-1">
					<p className="text-[10px] uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Sampled Runs
					</p>
					{bucket.runs.slice(0, 3).map((run) => (
						<div
							key={run.id}
							className="flex items-center justify-between gap-2 text-[11px] font-mono"
						>
							<span className="text-[var(--accent-silver)] truncate">
								{run.runLabel} · {run.servingModeShort}
							</span>
							<span
								className={
									bucket.isTail
										? "text-[var(--accent-copper)] shrink-0"
										: "text-[var(--accent-clover)] shrink-0"
								}
							>
								{metric === "ttft"
									? `${run.ttftMs}ms`
									: `${run.totalLatencyMs}ms`}
							</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
}

export function InferenceLatencyHistogram({
	inferenceRuns,
	activeServingMode,
	modeFilter = "all",
}: InferenceLatencyHistogramProps) {
	const [metric, setMetric] = useState<HistogramMetric>("total");

	const activeFilterLabel = useMemo(
		() =>
			SERVING_MODE_FILTER_OPTIONS.find((opt) => opt.id === modeFilter)?.label ??
			"All Modes",
		[modeFilter],
	);

	const series = useMemo(
		() => buildLatencyTrendSeries(inferenceRuns, modeFilter),
		[inferenceRuns, modeFilter],
	);

	const stats = useMemo(
		() => computeLatencyDistributionStats(series, metric),
		[series, metric],
	);

	const buckets = useMemo(
		() => buildLatencyHistogram(series, metric, 6),
		[series, metric],
	);

	const p95Bucket = useMemo(
		() => buckets.find((b) => b.containsP95),
		[buckets],
	);

	const severityCopy =
		stats.bottleneckSeverity === "long-tail"
			? "Long-tail skew detected"
			: stats.bottleneckSeverity === "moderate"
				? "Moderate tail spread"
				: "Tight latency cluster";

	return (
		<section
			aria-label="Inference latency distribution histogram"
			data-testid="inference-latency-histogram"
			className="relative overflow-hidden rounded-2xl bg-[var(--surface-obsidian)] border border-[var(--border-clover-strong)] p-5 sm:p-6 text-[var(--accent-silver)] space-y-5"
		>
			<div
				className="absolute top-0 left-0 right-0 h-px metallic-hairline"
				aria-hidden="true"
			/>

			{/* Header & Controls */}
			<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div className="space-y-1">
					<div className="flex flex-wrap items-center gap-2 text-xs">
						<span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-copper)]">
							<span
								className="inline-block w-2 h-2 rounded-full bg-[var(--accent-copper)]"
								aria-hidden="true"
							/>
							Tail Bottleneck Diagnostics
						</span>
						<span
							aria-hidden="true"
							className="text-[var(--accent-silver-muted)]/60"
						>
							·
						</span>
						<span className="text-[var(--accent-clover)] font-medium">
							{severityCopy} ({stats.skewRatio}× p95/p50)
						</span>
					</div>
					<h2 className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[var(--accent-gold)]">
						Latency Distribution Histogram &amp; Long-Tail Outliers
					</h2>
					<p className="text-xs text-[var(--accent-silver-muted)] max-w-2xl">
						Inspect run frequency across millisecond latency buckets to isolate
						cold starts, queueing delays, and head-of-line blocking hidden by
						mean trends.
					</p>
				</div>

				<div className="flex flex-wrap items-center lg:justify-end gap-2.5">
					<div
						role="tablist"
						aria-label="Histogram latency metric"
						className="flex items-center gap-1 p-1 surface-clover-secondary border rounded-xl"
					>
						<button
							type="button"
							role="tab"
							aria-selected={metric === "total"}
							onClick={() => setMetric("total")}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								metric === "total"
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
							}`}
						>
							Total Latency (ms)
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={metric === "ttft"}
							onClick={() => setMetric("ttft")}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								metric === "ttft"
									? "bg-[var(--surface-active)] text-[var(--accent-silver-brighter)] border border-[var(--accent-silver)]/55"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
							}`}
						>
							TTFT (ms)
						</button>
					</div>

					<div
						data-testid="histogram-active-filter-badge"
						className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] text-xs font-mono text-[var(--accent-gold)]"
					>
						<span className="text-[var(--accent-silver-muted)]">Scope:</span>
						<span>{activeFilterLabel}</span>
					</div>
				</div>
			</div>

			{/* 4 Interactive Percentile & Long-Tail Summary Cards */}
			<div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
				<div
					tabIndex={0}
					data-testid="histogram-kpi-p50"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						Median (p50) · {stats.count} runs
					</p>
					<p className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--accent-clover)]">
						{stats.p50Ms} ms
					</p>
				</div>

				<div
					tabIndex={0}
					data-testid="histogram-kpi-p95"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						p95 Latency
					</p>
					<p className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--accent-gold)]">
						{stats.p95Ms} ms
					</p>
				</div>

				<div
					tabIndex={0}
					data-testid="histogram-kpi-p99"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						p99 / Peak Outlier
					</p>
					<p className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--accent-gold)]">
						{stats.p99Ms} ms
					</p>
				</div>

				<div
					tabIndex={0}
					data-testid="histogram-kpi-tail"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						Long-Tail Runs (&ge; {stats.tailThresholdMs}ms)
					</p>
					<div className="mt-1 flex items-baseline justify-between gap-2">
						<p className="text-lg font-bold font-mono tabular-nums text-[var(--accent-copper)]">
							{stats.tailCount}{" "}
							<span className="text-xs font-normal text-[var(--accent-silver-muted)]">
								({stats.tailSharePct}%)
							</span>
						</p>
						<span className="text-[11px] font-mono tabular-nums text-[var(--accent-gold)]">
							{stats.skewRatio}× skew
						</span>
					</div>
				</div>
			</div>

			{/* Recharts BarChart Histogram */}
			<div className="rounded-xl border border-[var(--border-clover)] bg-[#060606] p-4 sm:p-5">
				<div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
					<div className="flex flex-wrap items-center gap-4">
						<span className="inline-flex items-center gap-1.5 text-[var(--accent-clover)] font-medium">
							<span
								className="w-2.5 h-2.5 rounded-xs bg-[var(--accent-clover)]"
								aria-hidden="true"
							/>
							Core Distribution
						</span>
						<span className="inline-flex items-center gap-1.5 text-[var(--accent-copper)] font-medium">
							<span
								className="w-2.5 h-2.5 rounded-xs bg-[var(--accent-copper)]"
								aria-hidden="true"
							/>
							Long-Tail Bottleneck (&ge; {stats.tailThresholdMs}ms)
						</span>
						{p95Bucket && (
							<span className="inline-flex items-center gap-1.5 text-[#FFD21E] font-medium">
								<span
									className="w-3 border-t border-dashed border-[#FFD21E]"
									aria-hidden="true"
								/>
								p95 Bin ({p95Bucket.rangeLabel})
							</span>
						)}
					</div>
					<span className="font-mono text-[11px] text-[var(--accent-silver-muted)]">
						{buckets.length} latency bins · active: {activeServingMode}
					</span>
				</div>

				{buckets.length === 0 ? (
					<div className="h-[240px] flex flex-col items-center justify-center text-center gap-2 text-xs text-[var(--accent-silver-muted)]">
						<p className="font-semibold text-[var(--accent-silver)]">
							No latency runs available for this serving mode
						</p>
						<p>
							Select &ldquo;All Modes&rdquo; or stream a prediction below to
							populate the distribution histogram.
						</p>
					</div>
				) : (
					<div
						className="w-full h-[250px]"
						data-testid="recharts-histogram-stage"
					>
						<ResponsiveContainer width="100%" height="100%">
							<BarChart
								data={buckets}
								margin={{ top: 18, right: 18, left: 0, bottom: 6 }}
								barCategoryGap="18%"
							>
								<CartesianGrid
									stroke="rgba(217, 167, 62, 0.14)"
									strokeDasharray="3 4"
									vertical={false}
								/>

								<XAxis
									dataKey="rangeLabel"
									stroke="#9A9488"
									tick={{ fill: "#A9B1BC", fontSize: 11 }}
									tickLine={false}
									axisLine={{ stroke: "rgba(217, 167, 62, 0.25)" }}
								/>

								<YAxis
									allowDecimals={false}
									stroke="#9A9488"
									tick={{ fill: "#A9B1BC", fontSize: 11 }}
									tickLine={false}
									axisLine={false}
									tickFormatter={(v: number) => `${v} runs`}
									width={62}
								/>

								<Tooltip
									content={<HistogramTooltip metric={metric} />}
									cursor={{ fill: "rgba(217, 167, 62, 0.08)" }}
								/>

								{p95Bucket && (
									<ReferenceLine
										x={p95Bucket.rangeLabel}
										stroke="#F5D887"
										strokeDasharray="4 4"
										strokeWidth={1.5}
										label={{
											value: `p95 (${stats.p95Ms}ms)`,
											position: "top",
											fill: "#F5D887",
											fontSize: 11,
										}}
									/>
								)}

								<Bar
									dataKey="count"
									name="Run Count"
									radius={[6, 6, 2, 2]}
									maxBarSize={56}
								>
									{buckets.map((bucket) => (
										<Cell
											key={bucket.id}
											fill={
												bucket.isTail
													? "#E59363"
													: bucket.containsP95
														? "#F5D887"
														: "#CBD4E1"
											}
											fillOpacity={bucket.count === 0 ? 0.18 : 0.88}
											stroke={
												bucket.isTail
													? "#F5D887"
													: "#8A94A3"
											}
											strokeWidth={bucket.isTail ? 1.2 : 1}
										/>
									))}
								</Bar>
							</BarChart>
						</ResponsiveContainer>
					</div>
				)}
			</div>

			{/* Long-Tail Outlier Breakdown & Hugging Face Docs Guidance */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
				<div className="lg:col-span-7 surface-clover-secondary border rounded-xl p-4 space-y-2.5">
					<div className="flex items-center justify-between gap-2 text-xs">
						<span className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-copper)]">
							<AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Slowest Long-Tail Runs ({stats.tailRuns.length})</span>
						</span>
						<span className="font-mono text-[11px] text-[var(--accent-silver-muted)]">
							Threshold &ge; {stats.tailThresholdMs}ms
						</span>
					</div>

					{stats.tailRuns.length === 0 ? (
						<p className="text-xs text-[var(--accent-silver-muted)]">
							All recorded runs fall tightly within the median cluster.
						</p>
					) : (
						<ul className="space-y-1.5">
							{stats.tailRuns.slice(0, 3).map((run) => (
								<li
									key={run.id}
									className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border-clover)]/60 bg-[#080808] px-3 py-2 text-xs"
								>
									<div className="min-w-0">
										<p className="font-mono text-[11px] text-[var(--accent-silver)] truncate">
											{run.runLabel} · {run.servingModeShort} · {run.modelId}
										</p>
										<p className="text-[11px] text-[var(--accent-silver-muted)] truncate">
											{run.promptPreview}
										</p>
									</div>
									<div className="text-right font-mono tabular-nums shrink-0">
										<p className="text-xs font-semibold text-[var(--accent-copper)]">
											{metric === "ttft"
												? `${run.ttftMs} ms`
												: `${run.totalLatencyMs} ms`}
										</p>
										<p className="text-[10px] text-[var(--accent-silver-muted)]">
											{run.tokensPerSec} t/s
										</p>
									</div>
								</li>
							))}
						</ul>
					)}
				</div>

				<div className="lg:col-span-5 surface-clover-secondary border rounded-xl p-4 flex flex-col justify-between gap-3">
					<div className="space-y-1.5">
						<div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-gold)]">
							<BookOpen className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
							<span>Hugging Face Docs · Tail-Latency Playbook</span>
						</div>
						<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
							Cut p95/p99 spikes by enabling continuous batching and
							PagedAttention on dedicated Inference Endpoints, or isolating
							embedding workloads on TEI.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 pt-2 border-t border-[var(--border-clover)]/60 text-xs">
						<a
							href={HF_BRAND_REFERENCE.docsUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 font-medium text-[var(--accent-gold)] hover:text-[var(--accent-silver-brighter)] transition-colors"
						>
							<span>Hugging Face Docs</span>
							<ExternalLink className="w-3 h-3" aria-hidden="true" />
						</a>
						<a
							href={HF_BRAND_REFERENCE.endpointsDocsUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 text-[var(--accent-clover)] hover:text-[var(--accent-gold)] transition-colors"
						>
							<span>Inference Endpoints</span>
							<ExternalLink className="w-3 h-3" aria-hidden="true" />
						</a>
						<a
							href={HF_BRAND_REFERENCE.tgiDocsUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 text-[var(--accent-copper)] hover:text-[var(--accent-gold)] transition-colors"
						>
							<span>TGI / Batching</span>
							<ExternalLink className="w-3 h-3" aria-hidden="true" />
						</a>
					</div>
				</div>
			</div>
		</section>
	);
}
