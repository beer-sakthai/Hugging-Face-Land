import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import {
	analyzeResyncLatencyTrend,
	formatRelativeSyncAge,
	formatResyncDuration,
	MAX_RESYNC_HISTORY,
	type ResyncLatencySample,
} from "../../lib/quickActionsEngine";

interface FooterResyncSparklineProps {
	samples: ResyncLatencySample[];
	resyncing?: boolean;
}

const CHART_WIDTH = 104;
const CHART_HEIGHT = 24;
const PAD_X = 4;
const PAD_Y = 4;

export function FooterResyncSparkline({
	samples,
	resyncing = false,
}: FooterResyncSparklineProps) {
	const svgRef = useRef<SVGSVGElement | null>(null);
	const gradientId = useId().replace(/:/g, "");
	const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
	const [popoverOpen, setPopoverOpen] = useState(false);

	const recentSamples = useMemo(
		() => samples.slice(-MAX_RESYNC_HISTORY),
		[samples],
	);
	const summary = useMemo(
		() => analyzeResyncLatencyTrend(recentSamples),
		[recentSamples],
	);

	const isDegrading = summary.trend === "degrading";
	const strokeColor = isDegrading ? "#D48862" : "#E5C98B";
	const areaTopColor = isDegrading ? "#D48862" : "#D4AF37";

	// Effect 1: Render D3 geometry (scales, gradient, baseline, area, line, dots, hit targets)
	// only when the sample series or trend palette changes — avoids tearing down DOM nodes on hover
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl) return;

		const svg = d3.select(svgEl);
		svg.selectAll("*").remove();

		if (recentSamples.length === 0) return;

		const durations = recentSamples.map((d) => d.durationMs);
		const minVal = d3.min(durations) ?? 0;
		const maxVal = d3.max(durations) ?? 1500;
		const spread = Math.max(180, maxVal - minVal);
		const yMin = Math.max(0, minVal - spread * 0.18);
		const yMax = maxVal + spread * 0.18;

		const xScale = d3
			.scaleLinear()
			.domain([0, Math.max(1, recentSamples.length - 1)])
			.range([PAD_X, CHART_WIDTH - PAD_X]);

		const yScale = d3
			.scaleLinear()
			.domain([yMin, yMax])
			.range([CHART_HEIGHT - PAD_Y, PAD_Y]);

		// Subtle metallic top-to-bottom area gradient
		const defs = svg.append("defs");
		const grad = defs
			.append("linearGradient")
			.attr("id", `spark-grad-${gradientId}`)
			.attr("x1", "0%")
			.attr("y1", "0%")
			.attr("x2", "0%")
			.attr("y2", "100%");

		grad
			.append("stop")
			.attr("offset", "0%")
			.attr("stop-color", areaTopColor)
			.attr("stop-opacity", 0.28);
		grad
			.append("stop")
			.attr("offset", "100%")
			.attr("stop-color", areaTopColor)
			.attr("stop-opacity", 0);

		// Mean baseline reference rule
		if (summary.avgMs !== null) {
			const avgY = yScale(summary.avgMs);
			svg
				.append("line")
				.attr("x1", PAD_X)
				.attr("x2", CHART_WIDTH - PAD_X)
				.attr("y1", avgY)
				.attr("y2", avgY)
				.attr("stroke", "#A7ADB7")
				.attr("stroke-opacity", 0.28)
				.attr("stroke-width", 1)
				.attr("stroke-dasharray", "2,2");
		}

		// Area path beneath sparkline
		const areaGen = d3
			.area<ResyncLatencySample>()
			.x((_d, i) => xScale(i))
			.y0(CHART_HEIGHT - PAD_Y)
			.y1((d) => yScale(d.durationMs))
			.curve(d3.curveMonotoneX);

		svg
			.append("path")
			.datum(recentSamples)
			.attr("fill", `url(#spark-grad-${gradientId})`)
			.attr("d", areaGen);

		// Main D3 sparkline curve
		const lineGen = d3
			.line<ResyncLatencySample>()
			.x((_d, i) => xScale(i))
			.y((d) => yScale(d.durationMs))
			.curve(d3.curveMonotoneX);

		svg
			.append("path")
			.datum(recentSamples)
			.attr("fill", "none")
			.attr("stroke", strokeColor)
			.attr("stroke-width", 1.75)
			.attr("stroke-linecap", "round")
			.attr("stroke-linejoin", "round")
			.attr("d", lineGen);

		const pointsGroup = svg.append("g");

		pointsGroup
			.selectAll("circle.spark-dot")
			.data(recentSamples)
			.join("circle")
			.attr("class", "spark-dot")
			.attr("cx", (_d, i) => xScale(i))
			.attr("cy", (d) => yScale(d.durationMs))
			.attr("stroke-width", 1);

		// Stable invisible wider hit targets for smooth pointer inspection without flicker
		pointsGroup
			.selectAll("circle.spark-hit")
			.data(recentSamples.map((sample, idx) => ({ sample, idx })))
			.join("circle")
			.attr("class", "spark-hit")
			.attr("cx", (entry) => xScale(entry.idx))
			.attr("cy", (entry) => yScale(entry.sample.durationMs))
			.attr("r", 6)
			.attr("fill", "transparent")
			.style("cursor", "crosshair")
			.on("mouseenter", (_event, entry) => {
				setHoveredIdx(entry.idx);
				setPopoverOpen(true);
			});
	}, [recentSamples, summary.avgMs, gradientId, strokeColor, areaTopColor]);

	// Effect 2: Lightweight in-place highlight update when hovering or keyboard-scrubbing points
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl || recentSamples.length === 0) return;

		const lastIdx = recentSamples.length - 1;
		d3.select(svgEl)
			.selectAll<SVGCircleElement, ResyncLatencySample>("circle.spark-dot")
			.attr("r", (d, i) => {
				if (hoveredIdx === i) return 3.2;
				if (i === lastIdx || d.status !== "ok") return 2.3;
				return 1.3;
			})
			.attr("fill", (d, i) => {
				if (d.status === "error" || d.status === "degraded") return "#D48862";
				if (hoveredIdx === i || i === lastIdx) return "#E5C98B";
				return "#A7ADB7";
			})
			.attr("stroke", (d, i) =>
				hoveredIdx === i || i === lastIdx || d.status !== "ok"
					? "#070707"
					: "none",
			);
	}, [recentSamples, hoveredIdx]);

	const activeSample =
		hoveredIdx !== null && recentSamples[hoveredIdx]
			? recentSamples[hoveredIdx]
			: recentSamples[recentSamples.length - 1] ?? null;

	const activeRunIndex =
		hoveredIdx !== null ? hoveredIdx + 1 : recentSamples.length;

	const trendToneClass =
		summary.trend === "degrading"
			? "text-[var(--accent-copper)]"
			: summary.trend === "elevated"
				? "text-[var(--accent-silver)]"
				: "text-[var(--accent-gold)]";

	const deltaPrefix = summary.deltaPct > 0 ? "+" : "";
	const ariaSummary = `Last ${summary.sampleCount} pipeline re-sync latencies: average ${formatResyncDuration(summary.avgMs)}, latest ${formatResyncDuration(summary.latestMs)}, trend ${summary.trendLabel}. Use left and right arrow keys to inspect individual runs.`;

	return (
		<div
			id="footer-resync-sparkline"
			className="relative shrink-0"
			onMouseEnter={() => setPopoverOpen(true)}
			onMouseLeave={() => {
				setPopoverOpen(false);
				setHoveredIdx(null);
			}}
		>
			<div
				tabIndex={0}
				role="group"
				aria-label={ariaSummary}
				onClick={() => setPopoverOpen((prev) => !prev)}
				onFocus={() => setPopoverOpen(true)}
				onBlur={() => {
					setPopoverOpen(false);
					setHoveredIdx(null);
				}}
				onKeyDown={(e) => {
					if (recentSamples.length === 0) return;
					if (e.key === "ArrowLeft") {
						e.preventDefault();
						setPopoverOpen(true);
						setHoveredIdx((prev) => {
							const cur = prev ?? recentSamples.length - 1;
							return Math.max(0, cur - 1);
						});
					} else if (e.key === "ArrowRight") {
						e.preventDefault();
						setPopoverOpen(true);
						setHoveredIdx((prev) => {
							const cur = prev ?? recentSamples.length - 1;
							return Math.min(recentSamples.length - 1, cur + 1);
						});
					} else if (e.key === "Escape") {
						setPopoverOpen(false);
						setHoveredIdx(null);
					}
				}}
				className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border bg-[#070707] transition-colors outline-none cursor-pointer focus-visible:border-[var(--accent-gold)] ${
					isDegrading
						? "border-[var(--accent-copper)]/65 hover:border-[var(--accent-copper)]"
						: "border-[var(--border-clover)] hover:border-[var(--border-clover-strong)]"
				}`}
			>
				<svg
					ref={svgRef}
					width={CHART_WIDTH}
					height={CHART_HEIGHT}
					viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
					role="img"
					aria-label={ariaSummary}
					className="overflow-visible shrink-0 block"
				/>

				<div className="flex items-center gap-1.5 text-[11px] leading-none whitespace-nowrap">
					<span className="font-mono tabular-nums font-medium text-[var(--accent-silver)]">
						{formatResyncDuration(
							activeSample?.durationMs ?? summary.latestMs,
						)}
					</span>
					<span
						className="text-[var(--accent-silver-muted)]"
						aria-hidden="true"
					>
						·
					</span>
					<span className={`font-medium ${trendToneClass}`}>
						{resyncing ? "Live" : summary.trendLabel}
					</span>
				</div>
			</div>

			{popoverOpen && recentSamples.length > 0 && (
				<div
					role="tooltip"
					className="fixed inset-x-4 bottom-16 sm:inset-x-auto sm:absolute sm:bottom-full sm:left-0 sm:mb-2 z-40 sm:w-72 rounded-xl border border-[var(--border-clover-strong)] bg-[#0c0b09] p-3 shadow-[0_18px_40px_-10px_rgba(0,0,0,0.92)] pointer-events-none"
				>
					<div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-clover)]">
						<span className="text-[11px] font-semibold text-[var(--accent-gold)] whitespace-nowrap">
							Re-sync Latency (Last {recentSamples.length})
						</span>
						<span
							className={`text-[11px] font-mono tabular-nums font-medium whitespace-nowrap ${trendToneClass}`}
						>
							{summary.trendLabel} ({deltaPrefix}
							{summary.deltaPct}%)
						</span>
					</div>

					{activeSample && (
						<div className="py-2 border-b border-[var(--border-clover)]/65 flex items-center justify-between gap-2 text-[11px]">
							<span className="text-[var(--accent-silver-muted)]">
								Run #{activeRunIndex} ·{" "}
								{formatRelativeSyncAge(activeSample.timestamp)}
							</span>
							<span
								className={`font-mono tabular-nums font-semibold ${
									activeSample.status === "ok"
										? "text-[var(--accent-gold)]"
										: "text-[var(--accent-copper)]"
								}`}
							>
								{formatResyncDuration(activeSample.durationMs)}
								{activeSample.status === "error"
									? " (err)"
									: activeSample.status === "degraded"
										? " (slow)"
										: ""}
							</span>
						</div>
					)}

					<div className="pt-2 grid grid-cols-3 gap-2 text-[11px]">
						<div>
							<p className="text-[var(--accent-silver-muted)]">Avg</p>
							<p className="font-mono tabular-nums text-[var(--accent-silver)] font-medium mt-0.5">
								{formatResyncDuration(summary.avgMs)}
							</p>
						</div>
						<div>
							<p className="text-[var(--accent-silver-muted)]">P95</p>
							<p className="font-mono tabular-nums text-[var(--accent-silver)] font-medium mt-0.5">
								{formatResyncDuration(summary.p95Ms)}
							</p>
						</div>
						<div>
							<p className="text-[var(--accent-silver-muted)]">Range</p>
							<p className="font-mono tabular-nums text-[var(--accent-silver)] font-medium mt-0.5">
								{formatResyncDuration(summary.minMs)}–
								{formatResyncDuration(summary.maxMs)}
							</p>
						</div>
					</div>

					<p className="mt-2 pt-2 border-t border-[var(--border-clover)]/65 text-[10px] text-[var(--accent-silver-muted)]">
						Open Migration workspace to run Gemini AI degradation diagnosis on these{" "}
						{recentSamples.length} runs.
					</p>
				</div>
			)}
		</div>
	);
}
