import { useMemo, useState } from "react";
import {
	Area,
	CartesianGrid,
	ComposedChart,
	Line,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { Cpu, ExternalLink, Sparkles } from "lucide-react";
import type { HfInferenceRun, HfServingMode } from "../../lib/hfLandEngine";
import {
	HF_BRAND_REFERENCE,
	HF_HARDWARE_PROFILES,
	SERVING_MODE_FILTER_OPTIONS,
	buildLatencyTrendSeries,
	computeLatencySummary,
	type LatencyTrendPoint,
	type ServingModeFilter,
} from "../../lib/inferenceLatencyAnalytics";

interface InferenceLatencyTrendsChartProps {
	inferenceRuns: HfInferenceRun[];
	activeServingMode: HfServingMode;
	modeFilter?: ServingModeFilter;
}

type ChartMetricView = "latency" | "throughput";

interface CustomTooltipPayloadItem {
	payload?: LatencyTrendPoint;
}

interface CustomTooltipProps {
	active?: boolean;
	payload?: CustomTooltipPayloadItem[];
}

function LatencyChartTooltip({ active, payload }: CustomTooltipProps) {
	const point = payload?.[0]?.payload;
	if (!active || !point) return null;

	return (
		<div className="rounded-xl border border-[var(--border-clover-strong)] bg-[#070707]/95 px-3.5 py-3 text-xs shadow-xl backdrop-blur-sm min-w-[220px]">
			<div className="flex items-center justify-between gap-3 pb-2 border-b border-[var(--border-clover)]">
				<span className="font-semibold text-[var(--accent-gold)]">
					{point.runLabel} · {point.timeLabel}
				</span>
				<span className="font-mono text-[11px] text-[var(--accent-copper)]">
					{point.servingModeShort}
				</span>
			</div>
			<p className="mt-2 font-mono text-[11px] text-[var(--accent-silver-muted)] truncate max-w-[240px]">
				{point.modelId}
			</p>
			<dl className="mt-2 space-y-1.5 font-mono tabular-nums">
				<div className="flex items-center justify-between gap-4">
					<dt className="text-[var(--accent-silver-muted)]">TTFT</dt>
					<dd className="font-semibold text-[var(--accent-clover)]">
						{point.ttftMs} ms
					</dd>
				</div>
				<div className="flex items-center justify-between gap-4">
					<dt className="text-[var(--accent-silver-muted)]">Decode Time</dt>
					<dd className="text-[var(--accent-silver)]">
						{point.decodeLatencyMs} ms
					</dd>
				</div>
				<div className="flex items-center justify-between gap-4">
					<dt className="text-[var(--accent-silver-muted)]">Total Latency</dt>
					<dd className="font-semibold text-[#FFD21E]">
						{point.totalLatencyMs} ms
					</dd>
				</div>
				<div className="flex items-center justify-between gap-4">
					<dt className="text-[var(--accent-silver-muted)]">Throughput</dt>
					<dd className="font-semibold text-[var(--accent-copper)]">
						{point.tokensPerSec} tok/s
					</dd>
				</div>
			</dl>
			<p className="mt-2 pt-2 border-t border-[var(--border-clover)]/60 text-[11px] text-[var(--accent-silver-muted)] truncate max-w-[240px]">
				“{point.promptPreview}”
			</p>
		</div>
	);
}

export function InferenceLatencyTrendsChart({
	inferenceRuns,
	activeServingMode,
	modeFilter = "all",
}: InferenceLatencyTrendsChartProps) {
	const [metricView, setMetricView] = useState<ChartMetricView>("latency");
	const [selectedHardwareId, setSelectedHardwareId] = useState<string>("l4-1x");

	const activeFilterLabel = useMemo(
		() =>
			SERVING_MODE_FILTER_OPTIONS.find((opt) => opt.id === modeFilter)?.label ??
			"All Modes",
		[modeFilter],
	);

	const trendData = useMemo(
		() => buildLatencyTrendSeries(inferenceRuns, modeFilter),
		[inferenceRuns, modeFilter],
	);

	const summary = useMemo(() => computeLatencySummary(trendData), [trendData]);

	const activeHardware = useMemo(
		() =>
			HF_HARDWARE_PROFILES.find((hw) => hw.id === selectedHardwareId) ??
			HF_HARDWARE_PROFILES[2],
		[selectedHardwareId],
	);

	return (
		<section
			aria-label="Inference latency trends visualization"
			data-testid="inference-latency-trends"
			className="relative overflow-hidden rounded-2xl bg-[var(--surface-obsidian)] border border-[var(--border-clover-strong)] p-5 sm:p-6 text-[var(--accent-silver)] space-y-5"
		>
			<div
				className="absolute top-0 left-0 right-0 h-px metallic-hairline"
				aria-hidden="true"
			/>

			{/* Header Row */}
			<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div className="space-y-1">
					<div className="flex flex-wrap items-center gap-2 text-xs">
						<span className="inline-flex items-center gap-1.5 font-semibold text-[#FFD21E]">
							<span
								className="inline-block w-2 h-2 rounded-full bg-[#FFD21E]"
								aria-hidden="true"
							/>
							Hugging Face Inference Telemetry
						</span>
						<span aria-hidden="true" className="text-[var(--accent-silver-muted)]/60">
							·
						</span>
						<span className="text-[var(--accent-copper)] font-medium">
							Active Mode: {activeServingMode}
						</span>
					</div>
					<h2 className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight text-[var(--accent-gold)]">
						Inference Run Latency &amp; Throughput Trends
					</h2>
					<p className="text-xs text-[var(--accent-silver-muted)] max-w-2xl">
						Live Recharts time-series tracking Time-to-First-Token (TTFT),
						end-to-end latency, and decode speed against official Hugging Face
						hardware baselines.
					</p>
				</div>

				{/* Metric & Serving Mode Controls */}
				<div className="flex flex-wrap items-center lg:justify-end gap-2.5">
					<div
						role="tablist"
						aria-label="Chart metric view"
						className="flex items-center gap-1 p-1 surface-clover-secondary border rounded-xl"
					>
						<button
							type="button"
							role="tab"
							aria-selected={metricView === "latency"}
							onClick={() => setMetricView("latency")}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								metricView === "latency"
									? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
							}`}
						>
							Latency Trend (ms)
						</button>
						<button
							type="button"
							role="tab"
							aria-selected={metricView === "throughput"}
							onClick={() => setMetricView("throughput")}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								metricView === "throughput"
									? "bg-[#1A1610] text-[var(--accent-silver)] border border-[var(--accent-silver)]/55"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
							}`}
						>
							Throughput (tok/s)
						</button>
					</div>

					<div
						data-testid="trend-active-filter-badge"
						className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] text-xs font-mono text-[var(--accent-gold)]"
					>
						<span className="text-[var(--accent-silver-muted)]">Scope:</span>
						<span>{activeFilterLabel}</span>
					</div>
				</div>
			</div>

			{/* 4 Metallic + Dark Clover KPI Cards */}
			<div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
				<div
					tabIndex={0}
					data-testid="inference-summary-card-ttft"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						Avg TTFT ({summary.count} runs)
					</p>
					<div className="mt-1 flex items-baseline justify-between gap-2">
						<p
							data-testid="latency-avg-ttft"
							className="text-lg font-bold font-mono tabular-nums text-[var(--accent-clover)]"
						>
							{summary.avgTtftMs} ms
						</p>
						{summary.ttftDeltaPct !== null && (
							<span
								className={`text-[11px] font-mono tabular-nums ${
									summary.ttftDeltaPct <= 0
										? "text-[var(--accent-clover)]"
										: "text-[var(--accent-copper)]"
								}`}
							>
								{summary.ttftDeltaPct > 0 ? "+" : ""}
								{summary.ttftDeltaPct}%
							</span>
						)}
					</div>
				</div>

				<div
					tabIndex={0}
					data-testid="inference-summary-card-p95"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						P95 TTFT / Best
					</p>
					<p
						data-testid="latency-p95-ttft"
						className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--accent-gold)]"
					>
						{summary.p95TtftMs} ms{" "}
						<span className="text-xs font-normal text-[var(--accent-silver-muted)]">
							/ {summary.fastestTtftMs} ms
						</span>
					</p>
				</div>

				<div
					tabIndex={0}
					data-testid="inference-summary-card-total"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						Avg Total Latency
					</p>
					<p
						data-testid="latency-avg-total"
						className="mt-1 text-lg font-bold font-mono tabular-nums text-[#FFD21E]"
					>
						{summary.avgTotalMs} ms
					</p>
				</div>

				<div
					tabIndex={0}
					data-testid="inference-summary-card-speed"
					className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5 focus-visible:outline-none"
				>
					<p className="text-[11px] text-[var(--accent-silver-muted)]">
						Mean Decode Speed
					</p>
					<p
						data-testid="latency-avg-speed"
						className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--accent-copper)]"
					>
						{summary.avgTokensPerSec} tok/s
					</p>
				</div>
			</div>

			{/* Main Recharts Canvas */}
			<div className="rounded-xl border border-[var(--border-clover)] bg-[#060606] p-4 sm:p-5">
				<div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs">
					<div className="flex flex-wrap items-center gap-4">
						{metricView === "latency" ? (
							<>
								<span className="inline-flex items-center gap-1.5 text-[#FFD21E] font-medium">
									<span
										className="w-2.5 h-2.5 rounded-xs bg-[#FFD21E]"
										aria-hidden="true"
									/>
									Total Latency (ms)
								</span>
								<span className="inline-flex items-center gap-1.5 text-[var(--accent-clover)] font-medium">
									<span
										className="w-2.5 h-0.5 bg-[var(--accent-clover)]"
										aria-hidden="true"
									/>
									TTFT (ms)
								</span>
								<span className="inline-flex items-center gap-1.5 text-[var(--accent-copper)] font-medium">
									<span
										className="w-3 border-t border-dashed border-[var(--accent-copper)]"
										aria-hidden="true"
									/>
									{activeHardware.name} Target ({activeHardware.targetTtftMs} ms)
								</span>
							</>
						) : (
							<>
								<span className="inline-flex items-center gap-1.5 text-[var(--accent-clover)] font-medium">
									<span
										className="w-2.5 h-2.5 rounded-xs bg-[var(--accent-clover)]"
										aria-hidden="true"
									/>
									Streaming Throughput (tok/s)
								</span>
								<span className="inline-flex items-center gap-1.5 text-[var(--accent-copper)] font-medium">
									<span
										className="w-3 border-t border-dashed border-[var(--accent-copper)]"
										aria-hidden="true"
									/>
									{activeHardware.name} Target ({activeHardware.targetTokPerSec}{" "}
									tok/s)
								</span>
							</>
						)}
					</div>
					<span className="font-mono text-[11px] text-[var(--accent-silver-muted)]">
						Chronological · oldest → newest
					</span>
				</div>

				{trendData.length === 0 ? (
					<div className="h-[260px] flex flex-col items-center justify-center text-center gap-2 text-xs text-[var(--accent-silver-muted)]">
						<p className="font-semibold text-[var(--accent-silver)]">
							No runs recorded for this serving mode yet
						</p>
						<p>
							Switch back to &ldquo;All Modes&rdquo; or stream a prediction
							below to populate this trend line.
						</p>
					</div>
				) : (
					<div className="w-full h-[270px]" data-testid="recharts-latency-stage">
						<ResponsiveContainer width="100%" height="100%">
							<ComposedChart
								data={trendData}
								margin={{ top: 14, right: 18, left: 4, bottom: 6 }}
							>
								<defs>
									<linearGradient
										id="hfGoldLatencyFill"
										x1="0"
										y1="0"
										x2="0"
										y2="1"
									>
										<stop offset="0%" stopColor="#F5D887" stopOpacity={0.34} />
										<stop offset="55%" stopColor="#D9A73E" stopOpacity={0.14} />
										<stop offset="100%" stopColor="#060606" stopOpacity={0.02} />
									</linearGradient>
									<linearGradient
										id="hfCloverSpeedFill"
										x1="0"
										y1="0"
										x2="0"
										y2="1"
									>
										<stop offset="0%" stopColor="#E8ECF2" stopOpacity={0.32} />
										<stop offset="65%" stopColor="#A9B1BC" stopOpacity={0.12} />
										<stop offset="100%" stopColor="#060606" stopOpacity={0.02} />
									</linearGradient>
								</defs>

								<CartesianGrid
									stroke="rgba(217, 167, 62, 0.14)"
									strokeDasharray="3 4"
									vertical={false}
								/>

								<XAxis
									dataKey="runLabel"
									stroke="#9A9488"
									tick={{ fill: "#A9B1BC", fontSize: 11 }}
									tickLine={false}
									axisLine={{ stroke: "rgba(217, 167, 62, 0.25)" }}
									padding={{ left: 14, right: 18 }}
								/>

								<YAxis
									stroke="#9A9488"
									tick={{ fill: "#A9B1BC", fontSize: 11 }}
									tickLine={false}
									axisLine={false}
									tickFormatter={(value: number) =>
										metricView === "latency" ? `${value}ms` : `${value} t/s`
									}
									width={68}
								/>

								<Tooltip
									content={<LatencyChartTooltip />}
									cursor={{
										stroke: "rgba(245, 216, 135, 0.45)",
										strokeDasharray: "3 3",
									}}
								/>

								{metricView === "latency" ? (
									<>
										<ReferenceLine
											y={activeHardware.targetTtftMs}
											stroke="#E59363"
											strokeDasharray="5 4"
											strokeWidth={1.5}
											label={{
												value: `SLO ${activeHardware.targetTtftMs}ms`,
												position: "insideTopRight",
												dy: -10,
												fill: "#E59363",
												fontSize: 11,
											}}
										/>
										<Area
											type="monotone"
											dataKey="totalLatencyMs"
											name="Total Latency"
											stroke="#F5D887"
											strokeWidth={2.2}
											fill="url(#hfGoldLatencyFill)"
											dot={{
												r: 4,
												fill: "#060606",
												stroke: "#F5D887",
												strokeWidth: 2,
											}}
											activeDot={{
												r: 6,
												fill: "#F5D887",
												stroke: "#060606",
												strokeWidth: 2,
											}}
										/>
										<Line
											type="monotone"
											dataKey="ttftMs"
											name="TTFT"
											stroke="#E8ECF2"
											strokeWidth={2.4}
											dot={{
												r: 4,
												fill: "#060606",
												stroke: "#E8ECF2",
												strokeWidth: 2,
											}}
											activeDot={{
												r: 6,
												fill: "#E8ECF2",
												stroke: "#060606",
												strokeWidth: 2,
											}}
										/>
									</>
								) : (
									<>
										<ReferenceLine
											y={activeHardware.targetTokPerSec}
											stroke="#E59363"
											strokeDasharray="5 4"
											strokeWidth={1.5}
											label={{
												value: `Target ${activeHardware.targetTokPerSec} t/s`,
												position: "insideTopRight",
												dy: -10,
												fill: "#E59363",
												fontSize: 11,
											}}
										/>
										<Area
											type="monotone"
											dataKey="tokensPerSec"
											name="Tokens/sec"
											stroke="#E8ECF2"
											strokeWidth={2.4}
											fill="url(#hfCloverSpeedFill)"
											dot={{
												r: 4,
												fill: "#060606",
												stroke: "#E8ECF2",
												strokeWidth: 2,
											}}
											activeDot={{
												r: 6,
												fill: "#F5D887",
												stroke: "#060606",
												strokeWidth: 2,
											}}
										/>
									</>
								)}
							</ComposedChart>
						</ResponsiveContainer>
					</div>
				)}
			</div>

			{/* Hugging Face Hardware Tiers & Official Brand Attribution Bar */}
			<div className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2 text-xs">
					<div className="inline-flex items-center gap-1.5 font-semibold text-[var(--accent-silver)]">
						<Cpu className="w-3.5 h-3.5 text-[var(--accent-clover)]" aria-hidden="true" />
						<span>Compare Against Hugging Face Hardware Tiers</span>
					</div>
					<div className="flex flex-wrap items-center gap-3">
						<a
							href={HF_BRAND_REFERENCE.hardwareUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 text-[var(--accent-gold)] hover:text-[#FFD21E] transition-colors"
						>
							<span>HF Hardware Pricing</span>
							<ExternalLink className="w-3 h-3" aria-hidden="true" />
						</a>
						<a
							href={HF_BRAND_REFERENCE.url}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 text-[var(--accent-copper)] hover:text-[var(--accent-gold)] transition-colors"
						>
							<Sparkles className="w-3 h-3" aria-hidden="true" />
							<span>HF Brand Palette (#FFD21E)</span>
							<ExternalLink className="w-3 h-3" aria-hidden="true" />
						</a>
					</div>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
					{HF_HARDWARE_PROFILES.map((hw) => {
						const active = hw.id === activeHardware.id;
						return (
							<button
								key={hw.id}
								type="button"
								onClick={() => setSelectedHardwareId(hw.id)}
								aria-pressed={active}
								className={`card-clover-interactive text-left rounded-xl border p-3 text-xs cursor-pointer ${
									active
										? "bg-[#1A1610] border-[var(--accent-gold-rich)]/75"
										: "surface-clover-secondary"
								}`}
							>
								<div className="flex items-center justify-between gap-1">
									<span className="font-semibold text-[var(--accent-silver)] truncate">
										{hw.name}
									</span>
									<span className="font-mono text-[11px] text-[#FFD21E] shrink-0">
										{hw.vramGb}GB
									</span>
								</div>
								<p className="mt-1 font-mono text-[11px] text-[var(--accent-copper)]">
									{hw.hourlyPriceLabel}
								</p>
								<p className="mt-1 text-[11px] text-[var(--accent-silver-muted)] font-mono tabular-nums">
									SLO {hw.targetTtftMs}ms · {hw.targetTokPerSec} t/s
								</p>
							</button>
						);
					})}
				</div>
			</div>
		</section>
	);
}
