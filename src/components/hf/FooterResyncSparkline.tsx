import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import {
	analyzeResyncLatencyTrend,
	computeSparklineEntryAnimationSpec,
	evaluateRecentResyncAlert,
	findNearestSparklineSampleIndex,
	formatExactTelemetryTimestamp,
	formatRelativeSyncAge,
	formatResyncDuration,
	MAX_RESYNC_HISTORY,
	RECENT_AVG_ALERT_THRESHOLD_MS,
	RECENT_WINDOW_RUNS,
	resolveSparklineLiveGlowState,
	type ResyncLatencySample,
	type TelemetryStreamStatus,
} from "../../lib/quickActionsEngine";

interface FooterResyncSparklineProps {
	samples: ResyncLatencySample[];
	resyncing?: boolean;
	alertThresholdMs?: number;
	liveStreamEnabled?: boolean;
	liveStreamStatus?: TelemetryStreamStatus;
	onToggleLiveStream?: () => void;
}

const CHART_WIDTH = 104;
const CHART_HEIGHT = 24;
const PAD_X = 4;
const PAD_Y = 4;

export function FooterResyncSparkline({
	samples,
	resyncing = false,
	alertThresholdMs = RECENT_AVG_ALERT_THRESHOLD_MS,
	liveStreamEnabled = false,
	liveStreamStatus = "paused",
	onToggleLiveStream,
}: FooterResyncSparklineProps) {
	const svgRef = useRef<SVGSVGElement | null>(null);
	const hasInitialDrawRef = useRef(false);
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
	const recentAlert = useMemo(
		() =>
			evaluateRecentResyncAlert(
				recentSamples,
				RECENT_WINDOW_RUNS,
				alertThresholdMs,
			),
		[recentSamples, alertThresholdMs],
	);

	const isCopperAlert = recentAlert.active;
	const isDegrading = summary.trend === "degrading" || isCopperAlert;
	const strokeColor = isCopperAlert
		? "var(--chart-copper)"
		: isDegrading
			? "var(--chart-copper)"
			: "var(--chart-gold)";
	const areaTopColor = isCopperAlert
		? "var(--chart-copper)"
		: isDegrading
			? "var(--chart-copper)"
			: "var(--chart-gold-rich)";

	const liveGlow = useMemo(
		() =>
			resolveSparklineLiveGlowState({
				liveStreamEnabled,
				liveStreamStatus,
				isAlert: isCopperAlert || isDegrading,
			}),
		[liveStreamEnabled, liveStreamStatus, isCopperAlert, isDegrading],
	);

	// Precomputed geometry coords shared between Effect 1 (entry render) & Effect 2 (in-place hover scrub)
	const pointCoords = useMemo(() => {
		if (recentSamples.length === 0) return [];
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

		return recentSamples.map((sample, idx) => ({
			x: xScale(idx),
			y: yScale(sample.durationMs),
			sample,
			idx,
		}));
	}, [recentSamples]);

	// Effect 1: Render D3 geometry with smooth stroke-draw on first paint and flicker-free live ticks
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl) return;

		const svg = d3.select(svgEl);
		svg.selectAll("*").remove();

		if (recentSamples.length === 0) return;

		const prefersReducedMotion =
			typeof window !== "undefined" &&
			Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
		const shouldRunEntryDraw = !hasInitialDrawRef.current;
		hasInitialDrawRef.current = true;

		const animSpec = computeSparklineEntryAnimationSpec(
			recentSamples.length,
			prefersReducedMotion || !shouldRunEntryDraw,
		);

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
			.attr("stop-opacity", isCopperAlert ? 0.36 : 0.28);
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
				.attr(
					"stroke",
					isCopperAlert ? "var(--chart-copper)" : "var(--chart-baseline)",
				)
				.attr("stroke-opacity", isCopperAlert ? 0.4 : 0.28)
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

		const areaPath = svg
			.append("path")
			.datum(recentSamples)
			.attr(
				"class",
				`spark-area ${isCopperAlert ? "sparkline-copper-pulse" : ""}`.trim(),
			)
			.attr("fill", `url(#spark-grad-${gradientId})`)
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

		// Main D3 sparkline curve
		const lineGen = d3
			.line<ResyncLatencySample>()
			.x((_d, i) => xScale(i))
			.y((d) => yScale(d.durationMs))
			.curve(d3.curveMonotoneX);

		const linePath = svg
			.append("path")
			.datum(recentSamples)
			.attr(
				"class",
				`spark-line ${
					isCopperAlert
						? "sparkline-copper-pulse"
						: liveGlow.strokeGlowClassName
				}`.trim(),
			)
			.attr("fill", "none")
			.attr("stroke", strokeColor)
			.attr("stroke-width", isCopperAlert || liveGlow.active ? 2 : 1.75)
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

		// Vertical hover inspection crosshair hairline (updated in-place in Effect 2)
		svg
			.append("line")
			.attr("class", "spark-crosshair sparkline-crosshair-line")
			.attr("y1", 1)
			.attr("y2", CHART_HEIGHT - 1)
			.attr("x1", xScale(recentSamples.length - 1))
			.attr("x2", xScale(recentSamples.length - 1))
			.attr("stroke", strokeColor)
			.attr("stroke-width", 1)
			.attr("stroke-dasharray", "2,2")
			.attr("opacity", 0)
			.style("pointer-events", "none");

		// Focus halo ring behind active point (updated in-place in Effect 2)
		svg
			.append("circle")
			.attr("class", "spark-halo sparkline-focus-halo")
			.attr("cx", xScale(recentSamples.length - 1))
			.attr("cy", yScale(recentSamples[recentSamples.length - 1].durationMs))
			.attr("r", 5.2)
			.attr("fill", strokeColor)
			.attr("fill-opacity", 0.24)
			.attr("opacity", 0)
			.style("pointer-events", "none");

		// Live arrival ring pulse & persistent live beacon on the newest point when streaming is active
		if (liveGlow.active && !prefersReducedMotion) {
			const lastIdx = recentSamples.length - 1;
			const lastSample = recentSamples[lastIdx];
			const beaconStroke =
				liveGlow.tone === "copper" ? "var(--chart-copper)" : strokeColor;

			if (liveGlow.beaconClassName) {
				svg
					.append("circle")
					.attr("class", `spark-live-beacon ${liveGlow.beaconClassName}`)
					.attr("cx", xScale(lastIdx))
					.attr("cy", yScale(lastSample.durationMs))
					.attr("r", 2.9)
					.attr("fill", "none")
					.attr("stroke", beaconStroke)
					.attr("stroke-width", 1.25)
					.style("pointer-events", "none");
			}

			svg
				.append("circle")
				.attr("class", "spark-live-arrival")
				.attr("cx", xScale(lastIdx))
				.attr("cy", yScale(lastSample.durationMs))
				.attr("r", 2)
				.attr("fill", "none")
				.attr("stroke", beaconStroke)
				.attr("stroke-width", 1.3)
				.attr("opacity", 0.85)
				.style("pointer-events", "none")
				.transition()
				.duration(520)
				.ease(d3.easeCubicOut)
				.attr("r", 7.5)
				.attr("opacity", 0)
				.remove();
		}

		const pointsGroup = svg.append("g");

		const dots = pointsGroup
			.selectAll<SVGCircleElement, ResyncLatencySample>("circle.spark-dot")
			.data(recentSamples)
			.join("circle")
			.attr("class", "spark-dot")
			.attr("cx", (_d, i) => xScale(i))
			.attr("cy", (d) => yScale(d.durationMs))
			.attr("stroke-width", 1)
			.style("pointer-events", "none");

		if (animSpec.animate) {
			dots
				.attr("opacity", 0)
				.transition()
				.delay((_d, i) => 80 + i * animSpec.dotDelayStepMs)
				.duration(animSpec.dotDurationMs)
				.ease(d3.easeCubicOut)
				.attr("opacity", 1);
		}

		// Full-width pointer scrubbing overlay for smooth zero-gap timestamp inspection
		svg
			.append("rect")
			.attr("class", "spark-scrub-overlay")
			.attr("x", 0)
			.attr("y", 0)
			.attr("width", CHART_WIDTH)
			.attr("height", CHART_HEIGHT)
			.attr("fill", "transparent")
			.style("cursor", "crosshair")
			.on("mouseenter mousemove", (event: MouseEvent) => {
				const [pointerX] = d3.pointer(event, svgEl);
				const nearestIdx = findNearestSparklineSampleIndex(
					pointerX,
					recentSamples.length,
					CHART_WIDTH,
					PAD_X,
				);
				if (nearestIdx >= 0) {
					setHoveredIdx(nearestIdx);
					setPopoverOpen(true);
				}
			});
	}, [
		recentSamples,
		summary.avgMs,
		gradientId,
		strokeColor,
		areaTopColor,
		isCopperAlert,
		liveGlow.active,
		liveGlow.tone,
		liveGlow.strokeGlowClassName,
		liveGlow.beaconClassName,
	]);

	// Effect 2: Lightweight in-place highlight + crosshair + halo update when hovering or scrubbing
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl || recentSamples.length === 0) return;

		const svg = d3.select(svgEl);
		const lastIdx = recentSamples.length - 1;
		const recentAlertStartIdx = Math.max(
			0,
			recentSamples.length - recentAlert.windowSize,
		);

		svg
			.selectAll<SVGCircleElement, ResyncLatencySample>("circle.spark-dot")
			.attr("r", (d, i) => {
				if (hoveredIdx === i) return 3.3;
				if (i === lastIdx || d.status !== "ok") return 2.3;
				if (isCopperAlert && i >= recentAlertStartIdx) return 2.1;
				return 1.3;
			})
			.attr("fill", (d, i) => {
				if (
					d.status === "error" ||
					d.status === "degraded" ||
					(isCopperAlert && i >= recentAlertStartIdx)
				) {
					return "var(--chart-copper)";
				}
				if (hoveredIdx === i || i === lastIdx) return "var(--chart-gold)";
				return "var(--chart-baseline)";
			})
			.attr("stroke", (d, i) =>
				hoveredIdx === i ||
				i === lastIdx ||
				d.status !== "ok" ||
				(isCopperAlert && i >= recentAlertStartIdx)
					? "var(--chart-dot-stroke)"
					: "none",
			);

		const activeCoord =
			hoveredIdx !== null && pointCoords[hoveredIdx]
				? pointCoords[hoveredIdx]
				: null;

		const crosshair = svg.select<SVGLineElement>("line.spark-crosshair");
		const halo = svg.select<SVGCircleElement>("circle.spark-halo");

		if (activeCoord) {
			const isAlertPoint =
				activeCoord.sample.status !== "ok" ||
				(isCopperAlert && activeCoord.idx >= recentAlertStartIdx);
			const activeColor = isAlertPoint
				? "var(--chart-copper)"
				: "var(--chart-gold)";
			crosshair
				.attr("x1", activeCoord.x)
				.attr("x2", activeCoord.x)
				.attr("stroke", activeColor)
				.attr("opacity", 0.55);
			halo
				.attr("cx", activeCoord.x)
				.attr("cy", activeCoord.y)
				.attr("fill", activeColor)
				.attr("opacity", 1);
		} else {
			crosshair.attr("opacity", 0);
			halo.attr("opacity", 0);
		}
	}, [
		recentSamples,
		pointCoords,
		hoveredIdx,
		isCopperAlert,
		recentAlert.windowSize,
	]);

	const activeSample =
		hoveredIdx !== null && recentSamples[hoveredIdx]
			? recentSamples[hoveredIdx]
			: recentSamples[recentSamples.length - 1] ?? null;

	const activeRunIndex =
		hoveredIdx !== null ? hoveredIdx + 1 : recentSamples.length;

	const activeExactTs = useMemo(
		() =>
			activeSample ? formatExactTelemetryTimestamp(activeSample.timestamp) : null,
		[activeSample],
	);

	const activeDeltaVsAvgMs =
		activeSample && summary.avgMs !== null
			? Math.round(activeSample.durationMs - summary.avgMs)
			: null;

	const trendToneClass =
		isCopperAlert || summary.trend === "degrading"
			? "text-[var(--accent-copper)]"
			: summary.trend === "elevated"
				? "text-[var(--accent-silver)]"
				: "text-[var(--accent-gold)]";

	const statusText = resyncing
		? "Syncing"
		: isCopperAlert
			? "Alert"
			: summary.trendLabel;

	const streamToggleLabel = !liveStreamEnabled
		? "Go Live"
		: liveStreamStatus === "reconnecting"
			? "Retry"
			: liveStreamStatus === "connecting"
				? "Sync"
				: "Live";

	const deltaPrefix = summary.deltaPct > 0 ? "+" : "";
	const alertAriaClause = isCopperAlert
		? ` Alert: last ${recentAlert.windowSize}-run average ${formatResyncDuration(recentAlert.recentAvgMs)} exceeds ${formatResyncDuration(recentAlert.thresholdMs)} threshold.`
		: "";
	const ariaSummary = `Last ${summary.sampleCount} pipeline re-sync latencies: average ${formatResyncDuration(summary.avgMs)}, latest ${formatResyncDuration(summary.latestMs)}, trend ${summary.trendLabel}.${alertAriaClause} Use left and right arrow keys to inspect exact timestamps across individual runs.`;

	return (
		<div
			id="footer-resync-sparkline"
			data-testid="footer-resync-sparkline"
			data-heuristic-alert={isCopperAlert ? "active" : "idle"}
			data-live-stream={liveStreamEnabled ? liveStreamStatus : "paused"}
			data-live-glow={liveGlow.dataGlowAttr}
			data-recent-avg-ms={recentAlert.recentAvgMs ?? ""}
			data-hovered-index={hoveredIdx ?? ""}
			className="relative shrink-0"
			onMouseEnter={() => setPopoverOpen(true)}
			onMouseLeave={() => {
				setPopoverOpen(false);
				setHoveredIdx(null);
			}}
		>
			<div
				className={`pipeline-transition-shell inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border bg-[var(--surface-control)] ${
					liveGlow.active
						? `${liveGlow.shellClassName} ${
								liveGlow.tone === "copper"
									? "border-[var(--accent-copper)]/85 hover:border-[var(--accent-copper)]"
									: "border-[var(--accent-gold)]/75 hover:border-[var(--accent-gold)]"
							}`
						: isCopperAlert
							? "border-[var(--accent-copper)]/85 hover:border-[var(--accent-copper)] shadow-[0_0_16px_-6px_var(--border-clover-strong)]"
							: isDegrading
								? "border-[var(--accent-copper)]/65 hover:border-[var(--accent-copper)]"
								: "border-[var(--border-clover)] hover:border-[var(--border-clover-strong)]"
				}`}
			>
				{liveGlow.active && (
					<span
						aria-hidden="true"
						className={`sparkline-live-sheen-layer ${liveGlow.sheenToneClassName} motion-reduce:hidden`}
					/>
				)}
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
					className="relative z-10 inline-flex items-center gap-2 outline-none cursor-pointer focus-visible:text-[var(--accent-gold)]"
				>
					<svg
						ref={svgRef}
						data-testid="footer-resync-sparkline-svg"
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
						<span
							className={`font-medium ${trendToneClass} ${
								isCopperAlert && !resyncing ? "sparkline-copper-pulse" : ""
							}`}
						>
							{statusText}
						</span>
					</div>
				</div>

				{onToggleLiveStream && (
					<>
						<span
							className="relative z-10 h-3 w-px bg-[var(--border-clover)] shrink-0"
							aria-hidden="true"
						/>
						<button
							type="button"
							role="switch"
							aria-checked={liveStreamEnabled}
							aria-label={
								liveStreamEnabled
									? "Pause live pipeline telemetry stream"
									: "Enable live pipeline telemetry stream"
							}
							data-testid="footer-sparkline-live-toggle"
							onClick={(e) => {
								e.stopPropagation();
								onToggleLiveStream();
							}}
							className={`relative z-10 inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
								liveStreamEnabled
									? liveStreamStatus === "reconnecting"
										? "bg-[var(--surface-critical)] text-[var(--accent-copper)]"
										: "bg-[var(--surface-active)] text-[var(--accent-gold)]"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] hover:bg-[var(--surface-clover-hover)]"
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
							<span>{streamToggleLabel}</span>
						</button>
					</>
				)}
			</div>

			{popoverOpen && recentSamples.length > 0 && (
				<div
					role="tooltip"
					data-testid="footer-sparkline-tooltip"
					className="sparkline-tooltip-enter fixed inset-x-4 bottom-16 sm:inset-x-auto sm:absolute sm:bottom-full sm:left-0 sm:mb-2 z-40 sm:w-80 rounded-xl border border-[var(--border-clover-strong)] bg-[var(--surface-popover)] p-3 shadow-[var(--shadow-elevated)] pointer-events-none"
				>
					<div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border-clover)]">
						<span className="text-[11px] font-semibold text-[var(--accent-gold)] whitespace-nowrap">
							Sync Speed (Last {recentSamples.length})
							{liveStreamEnabled ? " · Live" : ""}
						</span>
						<span
							className={`text-[11px] font-mono tabular-nums font-medium whitespace-nowrap ${trendToneClass}`}
						>
							{summary.trendLabel} ({deltaPrefix}
							{summary.deltaPct}%)
						</span>
					</div>

					{isCopperAlert && (
						<div className="py-2 border-b border-[var(--accent-copper)]/40 flex items-center justify-between gap-2 text-[11px] text-[var(--accent-copper)]">
							<span className="font-medium">
								Slowdown Alert (Last {recentAlert.windowSize} avg)
							</span>
							<span className="font-mono tabular-nums font-semibold whitespace-nowrap">
								{formatResyncDuration(recentAlert.recentAvgMs)} &gt;{" "}
								{formatResyncDuration(recentAlert.thresholdMs)}
							</span>
						</div>
					)}

					{activeSample && activeExactTs && (
						<div className="py-2 border-b border-[var(--border-clover)]/65 space-y-1 text-[11px]">
							<div className="flex items-center justify-between gap-2">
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
									{activeSample.durationMs >= 1000
										? `${activeSample.durationMs}ms (${formatResyncDuration(activeSample.durationMs)})`
										: `${activeSample.durationMs}ms`}
									{activeSample.status === "error"
										? " · error"
										: activeSample.status === "degraded"
											? " · slow"
											: ""}
								</span>
							</div>
							<div className="flex items-center justify-between gap-2 text-[10px]">
								<span
									data-testid="footer-sparkline-exact-timestamp"
									className="font-mono tabular-nums text-[var(--accent-silver)] truncate"
								>
									{activeExactTs.exactDateTime}
								</span>
								{activeDeltaVsAvgMs !== null && (
									<span
										className={`font-mono tabular-nums shrink-0 ${
											activeDeltaVsAvgMs > 80
												? "text-[var(--accent-copper)]"
												: "text-[var(--accent-silver-muted)]"
										}`}
									>
										{activeDeltaVsAvgMs > 0 ? "+" : ""}
										{activeDeltaVsAvgMs}ms vs avg
									</span>
								)}
							</div>
						</div>
					)}

					<div className="pt-2 grid grid-cols-3 gap-2 text-[11px]">
						<div>
							<p className="text-[var(--accent-silver-muted)]">Last 3 Avg</p>
							<p
								className={`font-mono tabular-nums font-medium mt-0.5 ${
									isCopperAlert
										? "text-[var(--accent-copper)]"
										: "text-[var(--accent-silver)]"
								}`}
							>
								{formatResyncDuration(recentAlert.recentAvgMs)}
							</p>
						</div>
						<div>
							<p className="text-[var(--accent-silver-muted)]">Slowest 5%</p>
							<p className="font-mono tabular-nums text-[var(--accent-silver)] font-medium mt-0.5">
								{formatResyncDuration(summary.p95Ms)}
							</p>
						</div>
						<div>
							<p className="text-[var(--accent-silver-muted)]">Fast–Slow</p>
							<p className="font-mono tabular-nums text-[var(--accent-silver)] font-medium mt-0.5">
								{formatResyncDuration(summary.minMs)}–
								{formatResyncDuration(summary.maxMs)}
							</p>
						</div>
					</div>

					<p className="mt-2 pt-2 border-t border-[var(--border-clover)]/65 text-[10px] text-[var(--accent-silver-muted)]">
						Hover the chart or press ← / → to see exact run times across{" "}
						{recentSamples.length} runs.
					</p>
				</div>
			)}
		</div>
	);
}
