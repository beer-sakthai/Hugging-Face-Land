import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import {
	computeSparklineEntryAnimationSpec,
	findNearestSparklineSampleIndex,
	formatExactTelemetryTimestamp,
	formatRelativeSyncAge,
	formatResyncDuration,
	resolveSparklineLiveGlowState,
	type StageLatencyDistribution,
	type StageRunPoint,
	type TelemetryStreamStatus,
} from "../../lib/quickActionsEngine";

interface StageTelemetrySparklineProps {
	stage: StageLatencyDistribution;
	hoveredRunId: string | null;
	onHoverRunId?: (runId: string | null) => void;
	liveStreamEnabled?: boolean;
	liveStreamStatus?: TelemetryStreamStatus;
	onToggleLiveStream?: () => void;
}

const CHART_HEIGHT = 64;
const PAD_X = 6;
const PAD_Y = 8;

const FRIENDLY_STAGE_LABELS: Record<string, string> = {
	"checkpoint-cursor": "Save Position",
	"hf-hub-sync": "Fetch HF Data",
	"migration-parity": "Check Match",
	"finalize-cache": "Save Update",
};

export function StageTelemetrySparkline({
	stage,
	hoveredRunId,
	onHoverRunId,
	liveStreamEnabled = false,
	liveStreamStatus = "paused",
	onToggleLiveStream,
}: StageTelemetrySparklineProps) {
	const displayStageLabel =
		FRIENDLY_STAGE_LABELS[stage.stageId] ?? stage.shortLabel;
	const containerRef = useRef<HTMLDivElement | null>(null);
	const svgRef = useRef<SVGSVGElement | null>(null);
	const drawnStageIdRef = useRef<string | null>(null);
	const uid = useId().replace(/:/g, "");

	const [chartWidth, setChartWidth] = useState<number>(280);
	const [scrubState, setScrubState] = useState<{
		stageId: string;
		idx: number;
	} | null>(null);

	const points = stage.points;
	const isAlertStage = stage.health === "degraded";
	const strokeColor = isAlertStage
		? "var(--chart-copper)"
		: "var(--chart-gold)";
	const areaColor = isAlertStage
		? "var(--chart-copper)"
		: "var(--chart-gold-rich)";

	const liveGlow = useMemo(
		() =>
			resolveSparklineLiveGlowState({
				liveStreamEnabled,
				liveStreamStatus,
				isAlert: isAlertStage,
			}),
		[liveStreamEnabled, liveStreamStatus, isAlertStage],
	);

	// Measure container width smoothly
	useEffect(() => {
		const el = containerRef.current;
		if (!el) return;
		const measure = () => {
			const next = Math.max(180, Math.floor(el.clientWidth));
			setChartWidth((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
		};
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(el);
		return () => observer.disconnect();
	}, []);

	// Stage-scoped scrub index automatically resets when stage.stageId changes
	const scrubbedIdx =
		scrubState && scrubState.stageId === stage.stageId ? scrubState.idx : null;
	const tooltipActive = scrubbedIdx !== null;

	// Resolve active index from either direct sparkline scrubbing or external hoveredRunId sync
	const externalHoveredIdx = useMemo(() => {
		if (!hoveredRunId) return null;
		const idx = points.findIndex((p) => p.runId === hoveredRunId);
		return idx >= 0 ? idx : null;
	}, [points, hoveredRunId]);

	const activeIdx = scrubbedIdx ?? externalHoveredIdx;

	// Precompute geometry coordinates
	const geometry = useMemo(() => {
		if (points.length === 0) {
			return { coords: [], budgetY: CHART_HEIGHT / 2 };
		}
		const values = [...points.map((p) => p.durationMs), stage.budgetMs];
		const minVal = d3.min(values) ?? 0;
		const maxVal = d3.max(values) ?? stage.budgetMs;
		const spread = Math.max(40, maxVal - minVal);
		const yMin = Math.max(0, minVal - spread * 0.16);
		const yMax = maxVal + spread * 0.16;

		const xScale = d3
			.scaleLinear()
			.domain([0, Math.max(1, points.length - 1)])
			.range([PAD_X, chartWidth - PAD_X]);

		const yScale = d3
			.scaleLinear()
			.domain([yMin, yMax])
			.range([CHART_HEIGHT - PAD_Y, PAD_Y]);

		return {
			coords: points.map((point, idx) => ({
				x: xScale(idx),
				y: yScale(point.durationMs),
				point,
				idx,
			})),
			budgetY: yScale(stage.budgetMs),
		};
	}, [points, stage.budgetMs, chartWidth]);

	// Effect 1: Render D3 stage sparkline.
	// Plays smooth stroke-draw + area-reveal + staggered dots on initial mount / stage switch,
	// and updates smoothly without flashing opacity back to 0 during live SSE streaming ticks.
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl) return;

		const svg = d3.select(svgEl);
		svg.selectAll("*").remove();

		if (points.length === 0) return;

		const prefersReducedMotion =
			typeof window !== "undefined" &&
			Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
		const isFreshStageDraw = drawnStageIdRef.current !== stage.stageId;
		drawnStageIdRef.current = stage.stageId;

		const animSpec = computeSparklineEntryAnimationSpec(
			points.length,
			prefersReducedMotion || !isFreshStageDraw,
		);

		const values = [...points.map((p) => p.durationMs), stage.budgetMs];
		const minVal = d3.min(values) ?? 0;
		const maxVal = d3.max(values) ?? stage.budgetMs;
		const spread = Math.max(40, maxVal - minVal);
		const yMin = Math.max(0, minVal - spread * 0.16);
		const yMax = maxVal + spread * 0.16;

		const xScale = d3
			.scaleLinear()
			.domain([0, Math.max(1, points.length - 1)])
			.range([PAD_X, chartWidth - PAD_X]);

		const yScale = d3
			.scaleLinear()
			.domain([yMin, yMax])
			.range([CHART_HEIGHT - PAD_Y, PAD_Y]);

		const defs = svg.append("defs");
		const grad = defs
			.append("linearGradient")
			.attr("id", `stage-spark-grad-${uid}`)
			.attr("x1", "0%")
			.attr("y1", "0%")
			.attr("x2", "0%")
			.attr("y2", "100%");

		grad
			.append("stop")
			.attr("offset", "0%")
			.attr("stop-color", areaColor)
			.attr("stop-opacity", isAlertStage ? 0.32 : 0.26);
		grad
			.append("stop")
			.attr("offset", "100%")
			.attr("stop-color", areaColor)
			.attr("stop-opacity", 0);

		// SLA budget hairline
		const budgetY = yScale(stage.budgetMs);
		svg
			.append("line")
			.attr("x1", PAD_X)
			.attr("x2", chartWidth - PAD_X)
			.attr("y1", budgetY)
			.attr("y2", budgetY)
			.attr("stroke", "var(--chart-copper)")
			.attr("stroke-opacity", 0.45)
			.attr("stroke-width", 1)
			.attr("stroke-dasharray", "3,3")
			.style("pointer-events", "none");

		// Area path with smooth opacity reveal on initial stage draw
		const areaGen = d3
			.area<StageRunPoint>()
			.x((_d, i) => xScale(i))
			.y0(CHART_HEIGHT - PAD_Y)
			.y1((d) => yScale(d.durationMs))
			.curve(d3.curveMonotoneX);

		const areaPath = svg
			.append("path")
			.datum(points)
			.attr("class", "stage-spark-area")
			.attr("fill", `url(#stage-spark-grad-${uid})`)
			.attr("d", areaGen);

		if (animSpec.animate) {
			areaPath
				.attr("opacity", 0)
				.transition()
				.delay(animSpec.areaDelayMs)
				.duration(animSpec.areaDurationMs)
				.ease(d3.easeCubicOut)
				.attr("opacity", 1);
		}

		// Main sparkline curve with smooth stroke-draw entry animation
		const lineGen = d3
			.line<StageRunPoint>()
			.x((_d, i) => xScale(i))
			.y((d) => yScale(d.durationMs))
			.curve(d3.curveMonotoneX);

		const linePath = svg
			.append("path")
			.datum(points)
			.attr(
				"class",
				`stage-spark-line ${liveGlow.strokeGlowClassName}`.trim(),
			)
			.attr("fill", "none")
			.attr("stroke", strokeColor)
			.attr("stroke-width", liveGlow.active ? 2 : 1.85)
			.attr("stroke-linecap", "round")
			.attr("stroke-linejoin", "round")
			.attr("d", lineGen);

		if (animSpec.animate) {
			const node = linePath.node();
			const totalLength = node ? node.getTotalLength() : 0;
			if (totalLength > 0) {
				linePath
					.attr("stroke-dasharray", `${totalLength} ${totalLength}`)
					.attr("stroke-dashoffset", totalLength)
					.transition()
					.duration(animSpec.lineDurationMs)
					.ease(d3.easeCubicOut)
					.attr("stroke-dashoffset", 0)
					.on("end", () => {
						linePath
							.attr("stroke-dasharray", null)
							.attr("stroke-dashoffset", null);
					});
			}
		}

		// Vertical crosshair guide
		svg
			.append("line")
			.attr("class", "stage-spark-crosshair sparkline-crosshair-line")
			.attr("y1", 2)
			.attr("y2", CHART_HEIGHT - 2)
			.attr("x1", xScale(points.length - 1))
			.attr("x2", xScale(points.length - 1))
			.attr("stroke", strokeColor)
			.attr("stroke-width", 1)
			.attr("stroke-dasharray", "2,2")
			.attr("opacity", 0)
			.style("pointer-events", "none");

		// Active focus halo
		svg
			.append("circle")
			.attr("class", "stage-spark-halo sparkline-focus-halo")
			.attr("cx", xScale(points.length - 1))
			.attr("cy", yScale(points[points.length - 1].durationMs))
			.attr("r", 6.5)
			.attr("fill", strokeColor)
			.attr("fill-opacity", 0.22)
			.attr("opacity", 0)
			.style("pointer-events", "none");

		// Live arrival pulse ring & persistent live beacon on the newest point when streaming is active
		if (liveGlow.active && !prefersReducedMotion) {
			const lastIdx = points.length - 1;
			const lastPt = points[lastIdx];
			const liveStroke =
				lastPt.overBudget ||
				lastPt.status === "error" ||
				liveGlow.tone === "copper"
					? "var(--chart-copper)"
					: "var(--chart-gold)";

			if (liveGlow.beaconClassName) {
				svg
					.append("circle")
					.attr("class", `stage-spark-live-beacon ${liveGlow.beaconClassName}`)
					.attr("cx", xScale(lastIdx))
					.attr("cy", yScale(lastPt.durationMs))
					.attr("r", 3.6)
					.attr("fill", "none")
					.attr("stroke", liveStroke)
					.attr("stroke-width", 1.35)
					.style("pointer-events", "none");
			}

			svg
				.append("circle")
				.attr("class", "stage-spark-live-arrival")
				.attr("cx", xScale(lastIdx))
				.attr("cy", yScale(lastPt.durationMs))
				.attr("r", 2.5)
				.attr("fill", "none")
				.attr("stroke", liveStroke)
				.attr("stroke-width", 1.4)
				.attr("opacity", 0.85)
				.style("pointer-events", "none")
				.transition()
				.duration(540)
				.ease(d3.easeCubicOut)
				.attr("r", 9)
				.attr("opacity", 0)
				.remove();
		}

		// Data point markers with subtle staggered entry on fresh stage draw
		const dots = svg
			.append("g")
			.selectAll<SVGCircleElement, StageRunPoint>("circle.stage-spark-dot")
			.data(points)
			.join("circle")
			.attr("class", "stage-spark-dot")
			.attr("cx", (_d, i) => xScale(i))
			.attr("cy", (d) => yScale(d.durationMs))
			.attr("stroke-width", 1.1)
			.style("pointer-events", "none");

		if (animSpec.animate) {
			dots
				.attr("opacity", 0)
				.transition()
				.delay((_d, i) => 70 + i * animSpec.dotDelayStepMs)
				.duration(animSpec.dotDurationMs)
				.ease(d3.easeCubicOut)
				.attr("opacity", 1);
		}

		// Full-width pointer scrub layer
		svg
			.append("rect")
			.attr("class", "stage-spark-scrub-overlay")
			.attr("x", 0)
			.attr("y", 0)
			.attr("width", chartWidth)
			.attr("height", CHART_HEIGHT)
			.attr("fill", "transparent")
			.style("cursor", "crosshair")
			.on("mouseenter mousemove", (event: MouseEvent) => {
				const [pointerX] = d3.pointer(event, svgEl);
				const nearestIdx = findNearestSparklineSampleIndex(
					pointerX,
					points.length,
					chartWidth,
					PAD_X,
				);
				if (nearestIdx >= 0 && points[nearestIdx]) {
					setScrubState({ stageId: stage.stageId, idx: nearestIdx });
					onHoverRunId?.(points[nearestIdx].runId);
				}
			})
			.on("mouseleave", () => {
				setScrubState(null);
				onHoverRunId?.(null);
			});
	}, [
		points,
		stage.stageId,
		stage.budgetMs,
		chartWidth,
		uid,
		strokeColor,
		areaColor,
		isAlertStage,
		liveGlow.active,
		liveGlow.tone,
		liveGlow.strokeGlowClassName,
		liveGlow.beaconClassName,
		onHoverRunId,
	]);

	// Effect 2: In-place crosshair, halo, and point emphasis sync (zero flicker)
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl || points.length === 0) return;

		const svg = d3.select(svgEl);
		const lastIdx = points.length - 1;

		svg
			.selectAll<SVGCircleElement, StageRunPoint>("circle.stage-spark-dot")
			.attr("r", (p, i) => {
				if (activeIdx === i) return 3.8;
				if (i === lastIdx || p.overBudget || p.status === "error") return 2.5;
				return 1.7;
			})
			.attr("fill", (p, i) => {
				if (p.overBudget || p.status === "error") return "var(--chart-copper)";
				if (activeIdx === i || i === lastIdx) return "var(--chart-gold)";
				return "var(--chart-baseline)";
			})
			.attr("stroke", (p, i) =>
				activeIdx === i || i === lastIdx || p.overBudget || p.status === "error"
					? "var(--chart-dot-stroke)"
					: "none",
			);

		const activeCoord =
			activeIdx !== null && geometry.coords[activeIdx]
				? geometry.coords[activeIdx]
				: null;

		const crosshair = svg.select<SVGLineElement>("line.stage-spark-crosshair");
		const halo = svg.select<SVGCircleElement>("circle.stage-spark-halo");

		if (activeCoord) {
			const isOver =
				activeCoord.point.overBudget || activeCoord.point.status === "error";
			const color = isOver ? "var(--chart-copper)" : "var(--chart-gold)";
			crosshair
				.attr("x1", activeCoord.x)
				.attr("x2", activeCoord.x)
				.attr("stroke", color)
				.attr("opacity", 0.6);
			halo
				.attr("cx", activeCoord.x)
				.attr("cy", activeCoord.y)
				.attr("fill", color)
				.attr("opacity", 1);
		} else {
			crosshair.attr("opacity", 0);
			halo.attr("opacity", 0);
		}
	}, [points, geometry.coords, activeIdx]);

	if (points.length === 0) return null;

	const inspectedCoord =
		activeIdx !== null && geometry.coords[activeIdx]
			? geometry.coords[activeIdx]
			: null;
	const displayPoint = inspectedCoord?.point ?? points[points.length - 1];
	const exactTs = formatExactTelemetryTimestamp(displayPoint.timestamp);
	const budgetDeltaMs = displayPoint.durationMs - stage.budgetMs;

	// Clamp tooltip horizontally inside the sparkline container
	const tooltipWidth = 244;
	const clampedTooltipLeft = inspectedCoord
		? Math.max(
				0,
				Math.min(chartWidth - tooltipWidth, inspectedCoord.x - tooltipWidth / 2),
			)
		: 0;

	const streamStatusLabel = !liveStreamEnabled
		? "Go Live"
		: liveStreamStatus === "reconnecting"
			? "Retrying"
			: liveStreamStatus === "connecting"
				? "Connecting"
				: "Live";

	return (
		<div
			data-testid="stage-telemetry-sparkline"
			data-stage-id={stage.stageId}
			data-live-stream={liveStreamEnabled ? liveStreamStatus : "paused"}
			data-live-glow={liveGlow.dataGlowAttr}
			data-inspected-run={inspectedCoord ? inspectedCoord.point.runNumber : ""}
			className="pt-2.5 border-t border-[var(--border-clover)]"
		>
			<div className="flex items-center justify-between gap-2 mb-1.5 text-[11px]">
				<div className="flex items-center gap-2 min-w-0">
					<span className="font-medium text-[var(--accent-silver-muted)] truncate">
						Step Trend · {points.length} runs
					</span>
					{onToggleLiveStream && (
						<button
							type="button"
							role="switch"
							aria-checked={liveStreamEnabled}
							aria-label={
								liveStreamEnabled
									? "Pause live speed updates"
									: "Start live speed updates"
							}
							data-testid="stage-sparkline-live-toggle"
							onClick={onToggleLiveStream}
							className={`pipeline-transition-shell inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10px] font-medium cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
								liveStreamEnabled
									? liveStreamStatus === "reconnecting"
										? "border-[var(--accent-copper)]/80 bg-[var(--surface-critical)] text-[var(--accent-copper)]"
										: "border-[var(--accent-gold)]/70 bg-[var(--surface-active)] text-[var(--accent-gold)]"
									: "border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:border-[var(--border-clover-strong)] hover:text-[var(--accent-silver)]"
							}`}
						>
							<span
								aria-hidden="true"
								className="relative inline-flex h-2 w-2 items-center justify-center shrink-0"
							>
								{liveStreamEnabled && (
									<span
										className={`absolute inset-0 rounded-full motion-reduce:animate-none ${
											liveStreamStatus === "reconnecting"
												? "bg-[var(--accent-copper)] pipeline-pulse-ring-syncing"
												: "bg-[var(--accent-gold)] pipeline-pulse-ring-healthy"
										}`}
									/>
								)}
								<span
									className={`relative h-1.5 w-1.5 rounded-full transition-colors duration-250 ${
										liveStreamEnabled
											? liveStreamStatus === "reconnecting"
												? "bg-[var(--accent-copper)] pipeline-pulse-core-syncing motion-reduce:animate-none"
												: "bg-[var(--accent-gold)] pipeline-pulse-core-healthy motion-reduce:animate-none"
											: "bg-[var(--accent-silver-muted)]/60"
									}`}
								/>
							</span>
							<span>{streamStatusLabel}</span>
						</button>
					)}
				</div>
				<span className="font-mono tabular-nums text-[var(--accent-silver-muted)] whitespace-nowrap shrink-0">
					<span
						className={
							displayPoint.overBudget || displayPoint.status === "error"
								? "text-[var(--accent-copper)] font-semibold"
								: "text-[var(--accent-gold)] font-semibold"
						}
					>
						{displayPoint.durationMs}ms
					</span>
					<span aria-hidden="true"> · </span>
					<span>Goal {stage.budgetMs}ms</span>
				</span>
			</div>

			<div
				ref={containerRef}
				tabIndex={0}
				role="group"
				aria-label={`${displayStageLabel} speed trend across ${points.length} sync runs. Latest ${displayPoint.durationMs}ms at ${exactTs.exactDateTime}. Use left and right arrow keys to inspect exact timestamps.`}
				onFocus={() => {
					const idx = points.length - 1;
					setScrubState({ stageId: stage.stageId, idx });
					onHoverRunId?.(points[idx].runId);
				}}
				onBlur={() => {
					setScrubState(null);
					onHoverRunId?.(null);
				}}
				onKeyDown={(e) => {
					if (e.key === "ArrowLeft") {
						e.preventDefault();
						const cur = scrubbedIdx ?? points.length - 1;
						const next = Math.max(0, cur - 1);
						setScrubState({ stageId: stage.stageId, idx: next });
						onHoverRunId?.(points[next].runId);
					} else if (e.key === "ArrowRight") {
						e.preventDefault();
						const cur = scrubbedIdx ?? points.length - 1;
						const next = Math.min(points.length - 1, cur + 1);
						setScrubState({ stageId: stage.stageId, idx: next });
						onHoverRunId?.(points[next].runId);
					} else if (e.key === "Escape") {
						setScrubState(null);
						onHoverRunId?.(null);
					}
				}}
				className={`relative rounded-lg border px-1.5 py-1 outline-none focus-visible:border-[var(--accent-gold)] transition-colors duration-300 ${
					liveGlow.active
						? `${liveGlow.shellClassName} ${
								liveGlow.tone === "copper"
									? "border-[var(--accent-copper)]/75 bg-[var(--surface-clover-secondary)]"
									: "border-[var(--accent-gold)]/70 bg-[var(--surface-clover-secondary)]"
							}`
						: "border-[var(--border-clover)]/75 bg-[var(--surface-clover-secondary)]"
				}`}
			>
				{liveGlow.active && (
					<span
						aria-hidden="true"
						className={`sparkline-live-sheen-layer ${liveGlow.sheenToneClassName} motion-reduce:hidden`}
					/>
				)}
				<svg
					ref={svgRef}
					data-testid="stage-telemetry-sparkline-svg"
					width={chartWidth}
					height={CHART_HEIGHT}
					viewBox={`0 0 ${chartWidth} ${CHART_HEIGHT}`}
					role="img"
					aria-label={`${displayStageLabel} speed trend sparkline`}
					className="relative z-10 block w-full overflow-visible select-none"
				/>

				{tooltipActive && inspectedCoord && (
					<div
						role="tooltip"
						data-testid="stage-sparkline-tooltip"
						className="sparkline-tooltip-enter pointer-events-none absolute bottom-full mb-8 z-30 rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-popover)] px-2.5 py-2 shadow-[var(--shadow-elevated)]"
						style={{
							width: `${Math.min(tooltipWidth, Math.max(200, chartWidth))}px`,
							left: `${clampedTooltipLeft}px`,
						}}
					>
						<div className="flex items-center justify-between gap-2 text-[11px]">
							<span className="font-medium text-[var(--accent-silver)] truncate">
								{displayStageLabel} · Run #{inspectedCoord.point.runNumber}
							</span>
							<span className="font-mono text-[10px] text-[var(--accent-silver-muted)] shrink-0">
								{formatRelativeSyncAge(inspectedCoord.point.timestamp)}
							</span>
						</div>
						<p
							data-testid="stage-sparkline-exact-timestamp"
							className="mt-0.5 font-mono tabular-nums text-[10px] text-[var(--accent-silver-muted)]"
						>
							{exactTs.exactDateTime}
						</p>
						<div className="mt-1 flex items-baseline justify-between gap-2">
							<span
								className={`font-mono tabular-nums text-xs font-semibold ${
									inspectedCoord.point.overBudget ||
									inspectedCoord.point.status === "error"
										? "text-[var(--accent-copper)]"
										: "text-[var(--accent-gold)]"
								}`}
							>
								{inspectedCoord.point.durationMs}ms
							</span>
							<span className="font-mono tabular-nums text-[10px] text-[var(--accent-silver-muted)]">
								{budgetDeltaMs > 0
									? `+${budgetDeltaMs}ms over goal`
									: `${Math.abs(budgetDeltaMs)}ms under goal`}
							</span>
						</div>
						<p className="mt-0.5 text-[10px] text-[var(--accent-silver-muted)]">
							Total sync{" "}
							{formatResyncDuration(inspectedCoord.point.totalRunMs)}
							{liveStreamEnabled ? " · Live updates" : ""}
						</p>
					</div>
				)}
			</div>
		</div>
	);
}
