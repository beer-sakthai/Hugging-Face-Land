import { useEffect, useId, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import { Activity, RefreshCw, Sparkles } from "lucide-react";
import {
	DEGRADED_LATENCY_THRESHOLD_MS,
	RESYNC_PIPELINE_STAGES,
	computeStageLatencyDistributions,
	formatExactTelemetryTimestamp,
	formatRelativeSyncAge,
	formatResyncDuration,
	type PipelineHealthFilter,
	type PipelineSyncStatus,
	type ResyncLatencySample,
	type ResyncProgressState,
	type StageLatencyDistribution,
	type StageRunPoint,
	type TelemetryStreamStatus,
} from "../../lib/quickActionsEngine";
import { StageTelemetrySparkline } from "./StageTelemetrySparkline";

export type PipelineChartViewMode = "distribution" | "runs";

interface PipelineHealthD3PanelProps {
	samples: ResyncLatencySample[];
	syncStatus: PipelineSyncStatus;
	lastSyncedAt: number;
	resyncProgress?: ResyncProgressState;
	onTriggerResync?: () => void;
	onDiagnosePipeline?: () => void;
	diagnosingPipeline?: boolean;
	liveStreamEnabled?: boolean;
	liveStreamStatus?: TelemetryStreamStatus;
	onToggleLiveStream?: () => void;
}

interface ChartTooltipState {
	x: number;
	y: number;
	title: string;
	subtitle: string;
	exactTimestamp: string;
	primaryValue: string;
	secondaryMeta: string;
	tone: "gold" | "copper" | "silver";
}

const STAGE_PALETTE: Record<
	string,
	{ fill: string; stroke: string; label: string; description: string }
> = {
	"checkpoint-cursor": {
		fill: "var(--chart-baseline)",
		stroke: "var(--accent-silver)",
		label: "Save Position",
		description: "Saving your place in the data stream",
	},
	"hf-hub-sync": {
		fill: "var(--chart-gold)",
		stroke: "var(--accent-gold)",
		label: "Fetch HF Data",
		description: "Fetching latest Hugging Face updates",
	},
	"migration-parity": {
		fill: "var(--chart-gold-rich)",
		stroke: "var(--accent-gold-rich)",
		label: "Check Match",
		description: "Checking that old and new feeds match",
	},
	"finalize-cache": {
		fill: "var(--chart-copper)",
		stroke: "var(--accent-copper)",
		label: "Save Update",
		description: "Saving the refreshed dashboard data",
	},
};

function getFriendlyStageLabel(stageId: string, fallback: string): string {
	return STAGE_PALETTE[stageId]?.label ?? fallback;
}

function getFriendlyStageDesc(stageId: string, fallback: string): string {
	return STAGE_PALETTE[stageId]?.description ?? fallback;
}

function computeGaussianKde(
	values: number[],
	xMin: number,
	xMax: number,
	steps = 36,
): Array<[number, number]> {
	if (values.length === 0) return [];
	const span = Math.max(20, xMax - xMin);
	const std = d3.deviation(values) ?? span * 0.08;
	const bandwidth = Math.max(12, std * 0.65);
	const grid = d3.range(steps + 1).map((i) => xMin + (span * i) / steps);
	const raw = grid.map((x): [number, number] => {
		let density = 0;
		for (const v of values) {
			const u = (x - v) / bandwidth;
			density += Math.exp(-0.5 * u * u);
		}
		return [x, density / (values.length * bandwidth * Math.sqrt(2 * Math.PI))];
	});
	const peak = d3.max(raw, (d) => d[1]) ?? 1;
	return raw.map(([x, d]) => [x, peak > 0 ? d / peak : 0]);
}

function deterministicJitterOffset(runNumber: number, amplitude: number): number {
	const centered = ((runNumber * 37) % 11) / 10 - 0.5;
	return centered * 2 * amplitude;
}

function formatHealthMeta(health: StageLatencyDistribution["health"]): {
	label: string;
	textClass: string;
	dotClass: string;
} {
	if (health === "degraded") {
		return {
			label: "Slow",
			textClass: "text-[var(--accent-copper)]",
			dotClass: "bg-[var(--accent-copper)]",
		};
	}
	if (health === "elevated") {
		return {
			label: "Watch",
			textClass: "text-[var(--accent-silver)]",
			dotClass: "bg-[var(--accent-silver)]",
		};
	}
	return {
		label: "Healthy",
		textClass: "text-[var(--accent-gold)]",
		dotClass: "bg-[var(--accent-gold)]",
	};
}

export function PipelineHealthD3Panel({
	samples,
	syncStatus,
	lastSyncedAt,
	resyncProgress,
	onTriggerResync,
	onDiagnosePipeline,
	diagnosingPipeline = false,
	liveStreamEnabled = false,
	liveStreamStatus = "paused",
	onToggleLiveStream,
}: PipelineHealthD3PanelProps) {
	const chartContainerRef = useRef<HTMLDivElement | null>(null);
	const svgRef = useRef<SVGSVGElement | null>(null);
	const uid = useId().replace(/:/g, "");

	const [viewMode, setViewMode] = useState<PipelineChartViewMode>("distribution");
	const [statusFilter, setStatusFilter] = useState<PipelineHealthFilter>("all");
	const [lockedStageId, setLockedStageId] = useState<string | null>(null);
	const [hoveredStageId, setHoveredStageId] = useState<string | null>(null);
	const [hoveredRunId, setHoveredRunId] = useState<string | null>(null);
	const [tooltip, setTooltip] = useState<ChartTooltipState | null>(null);
	const [containerWidth, setContainerWidth] = useState<number>(680);

	const healthSummary = useMemo(
		() => computeStageLatencyDistributions(samples, statusFilter),
		[samples, statusFilter],
	);

	const activeStageId =
		hoveredStageId ??
		lockedStageId ??
		healthSummary.bottleneckStageId ??
		RESYNC_PIPELINE_STAGES[0]?.id ??
		"hf-hub-sync";

	const activeStage = useMemo(
		() =>
			healthSummary.stages.find((s) => s.stageId === activeStageId) ??
			healthSummary.stages[0],
		[healthSummary.stages, activeStageId],
	);

	const isResyncing =
		resyncProgress?.phase === "running" || resyncProgress?.phase === "retrying";

	useEffect(() => {
		const el = chartContainerRef.current;
		if (!el) return;
		let rafId: number | null = null;
		const measure = () => {
			const styles = window.getComputedStyle(el);
			const padX =
				(Number.parseFloat(styles.paddingLeft) || 0) +
				(Number.parseFloat(styles.paddingRight) || 0);
			const next = Math.max(260, Math.floor(el.clientWidth - padX));
			setContainerWidth((prev) => (Math.abs(prev - next) >= 2 ? next : prev));
		};
		const scheduleMeasure = () => {
			if (rafId !== null) window.cancelAnimationFrame(rafId);
			rafId = window.requestAnimationFrame(() => {
				rafId = null;
				measure();
			});
		};
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(scheduleMeasure);
		observer.observe(el);
		return () => {
			observer.disconnect();
			if (rafId !== null) window.cancelAnimationFrame(rafId);
		};
	}, []);

	// Render the primary D3 visualization (Stage Distribution violin+box+scatter OR Stacked Run Breakdown)
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl) return;

		const svg = d3.select(svgEl);
		svg.selectAll("*").remove();

		if (healthSummary.sampleCount === 0) return;

		const isCompact = containerWidth < 560;
		const chartHeight = viewMode === "distribution" ? 296 : 296;

		svg
			.attr("width", containerWidth)
			.attr("height", chartHeight)
			.attr("viewBox", `0 0 ${containerWidth} ${chartHeight}`);

		const defs = svg.append("defs");

		// Gold density gradient
		const goldGrad = defs
			.append("linearGradient")
			.attr("id", `ph-gold-grad-${uid}`)
			.attr("x1", "0%")
			.attr("y1", "0%")
			.attr("x2", "0%")
			.attr("y2", "100%");
		goldGrad
			.append("stop")
			.attr("offset", "0%")
			.attr("stop-color", "var(--chart-gold)")
			.attr("stop-opacity", 0.34);
		goldGrad
			.append("stop")
			.attr("offset", "100%")
			.attr("stop-color", "var(--chart-gold)")
			.attr("stop-opacity", 0.03);

		// Copper density gradient (for elevated/degraded stages)
		const copperGrad = defs
			.append("linearGradient")
			.attr("id", `ph-copper-grad-${uid}`)
			.attr("x1", "0%")
			.attr("y1", "0%")
			.attr("x2", "0%")
			.attr("y2", "100%");
		copperGrad
			.append("stop")
			.attr("offset", "0%")
			.attr("stop-color", "var(--chart-copper)")
			.attr("stop-opacity", 0.38);
		copperGrad
			.append("stop")
			.attr("offset", "100%")
			.attr("stop-color", "var(--chart-copper)")
			.attr("stop-opacity", 0.04);

		if (viewMode === "distribution") {
			const margin = {
				top: 18,
				right: isCompact ? 12 : 28,
				bottom: 36,
				left: isCompact ? 114 : 152,
			};
			const innerW = Math.max(120, containerWidth - margin.left - margin.right);
			const innerH = chartHeight - margin.top - margin.bottom;

			const allValues = healthSummary.stages.flatMap((s) => [
				...s.points.map((p) => p.durationMs),
				s.budgetMs,
			]);
			const minDomain = Math.max(0, (d3.min(allValues) ?? 150) - 30);
			const maxDomain = (d3.max(allValues) ?? 450) + 35;

			const xScale = d3
				.scaleLinear()
				.domain([minDomain, maxDomain])
				.nice()
				.range([0, innerW]);

			const yScale = d3
				.scaleBand<string>()
				.domain(healthSummary.stages.map((s) => s.stageId))
				.range([0, innerH])
				.padding(0.24);

			const root = svg
				.append("g")
				.attr("transform", `translate(${margin.left},${margin.top})`);

			// Subtle vertical gridlines
			const xTicks = xScale.ticks(isCompact ? 4 : 6);
			root
				.append("g")
				.attr("class", "ph-grid")
				.selectAll("line")
				.data(xTicks)
				.join("line")
				.attr("x1", (d) => xScale(d))
				.attr("x2", (d) => xScale(d))
				.attr("y1", 0)
				.attr("y2", innerH)
				.attr("stroke", "var(--chart-grid)")
				.attr("stroke-dasharray", "2,3");

			// Bottom X axis
			const xAxis = d3
				.axisBottom(xScale)
				.ticks(isCompact ? 4 : 6)
				.tickFormat((d) => `${Number(d)}ms`);

			const xAxisG = root
				.append("g")
				.attr("transform", `translate(0,${innerH})`)
				.call(xAxis);
			xAxisG.select(".domain").attr("stroke", "var(--border-clover-strong)");
			xAxisG.selectAll("line").attr("stroke", "var(--border-clover-strong)");
			xAxisG
				.selectAll("text")
				.attr("fill", "var(--accent-silver-muted)")
				.attr("font-size", "11px")
				.attr("font-family", "var(--font-mono, monospace)");

			// X-axis label
			root
				.append("text")
				.attr("x", innerW)
				.attr("y", innerH + 31)
				.attr("text-anchor", "end")
				.attr("fill", "var(--accent-silver-muted)")
				.attr("font-size", "10px")
				.text("Step Time (ms) · dashed line = speed goal");

			const bandH = yScale.bandwidth();

			// Render each stage distribution row (geometry only; highlight state synced in-place by Effect 2)
			healthSummary.stages.forEach((stage) => {
				const rowY = yScale(stage.stageId) ?? 0;
				const centerY = rowY + bandH * 0.56;
				const isAlert = stage.health === "degraded";
				const accentStroke = isAlert ? "var(--chart-copper)" : "var(--chart-gold)";
				const boxFill = isAlert ? "var(--chart-copper)" : "var(--chart-gold)";
				const boxFillOpacity = isAlert ? 0.2 : 0.16;

				const rowG = root
					.append("g")
					.attr("data-stage-row", stage.stageId)
					.style("cursor", "pointer");

				// Row highlight backdrop
				rowG
					.append("rect")
					.attr("data-row-bg", stage.stageId)
					.attr("x", -margin.left + 2)
					.attr("y", rowY - 4)
					.attr("width", innerW + margin.left)
					.attr("height", bandH + 8)
					.attr("rx", 8)
					.attr("fill", "transparent")
					.attr("stroke", "transparent")
					.attr("stroke-width", 1)
					.on("mouseenter", () => setHoveredStageId(stage.stageId))
					.on("mouseleave", () =>
						setHoveredStageId((prev) => (prev === stage.stageId ? null : prev)),
					)
					.on("click", () =>
						setLockedStageId((prev) =>
							prev === stage.stageId ? null : stage.stageId,
						),
					);

				// Left stage label + median telemetry
				const labelG = rowG
					.append("g")
					.attr("transform", `translate(${isCompact ? -8 : -12}, ${centerY})`)
					.style("pointer-events", "none");

				labelG
					.append("text")
					.attr("data-row-title", stage.stageId)
					.attr("x", 0)
					.attr("y", -3)
					.attr("text-anchor", "end")
					.attr("fill", "var(--accent-silver)")
					.attr("font-size", isCompact ? "10.5px" : "12px")
					.attr("font-weight", "500")
					.text(getFriendlyStageLabel(stage.stageId, stage.shortLabel));

				labelG
					.append("text")
					.attr("x", 0)
					.attr("y", 11)
					.attr("text-anchor", "end")
					.attr("fill", isAlert ? "var(--chart-copper)" : "var(--accent-silver-muted)")
					.attr("font-size", isCompact ? "9.5px" : "10px")
					.attr("font-family", "var(--font-mono, monospace)")
					.text(
						isCompact
							? `typical ${stage.medianMs}ms`
							: `typical ${stage.medianMs}ms · ${stage.shareOfTotalPct}%`,
					);

				// Smoothed KDE density ribbon above the center axis
				const kdePoints = computeGaussianKde(
					stage.points.map((p) => p.durationMs),
					Math.max(minDomain, stage.minMs - 24),
					Math.min(maxDomain, stage.maxMs + 24),
					34,
				);
				const ridgeHeight = Math.min(20, bandH * 0.44);
				const areaGen = d3
					.area<[number, number]>()
					.x((d) => xScale(d[0]))
					.y0(centerY)
					.y1((d) => centerY - d[1] * ridgeHeight)
					.curve(d3.curveBasis);

				rowG
					.append("path")
					.datum(kdePoints)
					.attr("data-kde-path", stage.stageId)
					.attr("d", areaGen)
					.attr(
						"fill",
						isAlert ? `url(#ph-copper-grad-${uid})` : `url(#ph-gold-grad-${uid})`,
					)
					.attr("stroke", accentStroke)
					.attr("stroke-opacity", 0.28)
					.attr("stroke-width", 1)
					.style("pointer-events", "none");

				// SLA budget dashed reference marker
				const budgetX = xScale(stage.budgetMs);
				rowG
					.append("line")
					.attr("x1", budgetX)
					.attr("x2", budgetX)
					.attr("y1", rowY + 2)
					.attr("y2", rowY + bandH - 2)
					.attr("stroke", "var(--chart-copper)")
					.attr("stroke-opacity", 0.55)
					.attr("stroke-width", 1.2)
					.attr("stroke-dasharray", "2.5,2.5")
					.style("pointer-events", "none");

				// Min–Max Whisker
				const xMinPos = xScale(stage.minMs);
				const xMaxPos = xScale(stage.maxMs);
				rowG
					.append("line")
					.attr("x1", xMinPos)
					.attr("x2", xMaxPos)
					.attr("y1", centerY)
					.attr("y2", centerY)
					.attr("stroke", "var(--chart-baseline)")
					.attr("stroke-opacity", 0.7)
					.attr("stroke-width", 1.5)
					.style("pointer-events", "none");

				// Whisker end caps
				[xMinPos, xMaxPos].forEach((posX) => {
					rowG
						.append("line")
						.attr("x1", posX)
						.attr("x2", posX)
						.attr("y1", centerY - 5)
						.attr("y2", centerY + 5)
						.attr("stroke", "var(--chart-baseline)")
						.attr("stroke-opacity", 0.75)
						.attr("stroke-width", 1.5)
						.style("pointer-events", "none");
				});

				// Interquartile Range Box (Q1 - Q3)
				const xQ1 = xScale(stage.q1Ms);
				const xQ3 = xScale(stage.q3Ms);
				const boxHeight = 14;
				rowG
					.append("rect")
					.attr("data-iqr-box", stage.stageId)
					.attr("x", xQ1)
					.attr("y", centerY - boxHeight / 2)
					.attr("width", Math.max(4, xQ3 - xQ1))
					.attr("height", boxHeight)
					.attr("rx", 3)
					.attr("fill", boxFill)
					.attr("fill-opacity", boxFillOpacity)
					.attr("stroke", accentStroke)
					.attr("stroke-width", 1.1)
					.style("pointer-events", "none");

				// Median (p50) vertical marker
				const xMed = xScale(stage.medianMs);
				rowG
					.append("line")
					.attr("x1", xMed)
					.attr("x2", xMed)
					.attr("y1", centerY - boxHeight / 2 - 2)
					.attr("y2", centerY + boxHeight / 2 + 2)
					.attr("stroke", isAlert ? "var(--chart-copper)" : "var(--chart-median-tick)")
					.attr("stroke-width", 2.2)
					.attr("stroke-linecap", "round")
					.style("pointer-events", "none");

				// P95 diamond marker
				const xP95 = xScale(stage.p95Ms);
				rowG
					.append("path")
					.attr(
						"d",
						`M ${xP95} ${centerY - 4.5} L ${xP95 + 4} ${centerY} L ${xP95} ${centerY + 4.5} L ${xP95 - 4} ${centerY} Z`,
					)
					.attr("fill", "var(--surface-clover-secondary)")
					.attr("stroke", stage.p95Ms > stage.budgetMs ? "var(--chart-copper)" : "var(--chart-gold)")
					.attr("stroke-width", 1.3)
					.style("pointer-events", "none");

				// Interactive individual run scatter dots
				rowG
					.selectAll<SVGCircleElement, StageRunPoint>("circle.ph-dot")
					.data(stage.points)
					.join("circle")
					.attr("class", "ph-dot")
					.attr("data-run-id", (p) => p.runId)
					.attr("cx", (p) => xScale(p.durationMs))
					.attr(
						"cy",
						(p) =>
							centerY +
							deterministicJitterOffset(p.runNumber, Math.min(9, bandH * 0.2)),
					)
					.attr("r", 3.5)
					.attr("fill", (p) =>
						p.status === "error" || p.overBudget
							? "var(--chart-copper)"
							: "var(--chart-gold)",
					)
					.attr("fill-opacity", 0.92)
					.attr("stroke", "var(--chart-dot-stroke)")
					.attr("stroke-width", 1.1)
					.style("cursor", "pointer")
					.on("mouseenter", (_event, p) => {
						setHoveredStageId(stage.stageId);
						setHoveredRunId(p.runId);
						const deltaBudget = p.durationMs - stage.budgetMs;
						const px = margin.left + xScale(p.durationMs);
						const py = margin.top + rowY;
						setTooltip({
							x: px,
							y: py,
							title: `${getFriendlyStageLabel(stage.stageId, stage.shortLabel)} · Run #${p.runNumber}`,
							subtitle: formatRelativeSyncAge(p.timestamp),
							exactTimestamp: formatExactTelemetryTimestamp(p.timestamp).exactDateTime,
							primaryValue: `${p.durationMs}ms`,
							secondaryMeta:
								deltaBudget > 0
									? `+${deltaBudget}ms over ${stage.budgetMs}ms goal · Total ${formatResyncDuration(p.totalRunMs)}`
									: `${Math.abs(deltaBudget)}ms under ${stage.budgetMs}ms goal · Total ${formatResyncDuration(p.totalRunMs)}`,
							tone:
								p.status === "error" || p.overBudget ? "copper" : "gold",
						});
					})
					.on("mouseleave", (_event, p) => {
						setHoveredRunId((prev) => (prev === p.runId ? null : prev));
						setTooltip(null);
					})
					.on("click", (event) => {
						event.stopPropagation();
						setLockedStageId((prev) =>
							prev === stage.stageId ? null : stage.stageId,
						);
					});
			});
		} else {
			// View Mode 2: Stacked Run-by-Run Breakdown across the last 10 re-sync runs
			const margin = {
				top: 20,
				right: isCompact ? 14 : 24,
				bottom: 40,
				left: isCompact ? 46 : 56,
			};
			const innerW = Math.max(120, containerWidth - margin.left - margin.right);
			const innerH = chartHeight - margin.top - margin.bottom;

			const stageIds = RESYNC_PIPELINE_STAGES.map((s) => s.id);
			type StackDatum = {
				id: string;
				runNumber: number;
				timestamp: number;
				totalMs: number;
				status: string;
			} & Record<string, number | string>;

			const tableData: StackDatum[] = healthSummary.runs.map((run) => {
				const row: StackDatum = {
					id: run.id,
					runNumber: run.runNumber,
					timestamp: run.timestamp,
					totalMs: run.totalMs,
					status: run.status,
				};
				for (const sId of stageIds) {
					row[sId] = run.stageDurationsMs[sId] ?? 0;
				}
				return row;
			});

			const stackedSeries = d3.stack<StackDatum>().keys(stageIds)(tableData);

			const xScale = d3
				.scaleBand<string>()
				.domain(healthSummary.runs.map((r) => `#${r.runNumber}`))
				.range([0, innerW])
				.padding(0.28);

			const maxRunMs = Math.max(
				DEGRADED_LATENCY_THRESHOLD_MS + 100,
				(d3.max(healthSummary.runs, (r) => r.totalMs) ?? 1300) + 120,
			);

			const yScale = d3
				.scaleLinear()
				.domain([0, maxRunMs])
				.nice()
				.range([innerH, 0]);

			const root = svg
				.append("g")
				.attr("transform", `translate(${margin.left},${margin.top})`);

			// Horizontal gridlines
			const yTicks = yScale.ticks(5);
			root
				.append("g")
				.selectAll("line")
				.data(yTicks)
				.join("line")
				.attr("x1", 0)
				.attr("x2", innerW)
				.attr("y1", (d) => yScale(d))
				.attr("y2", (d) => yScale(d))
				.attr("stroke", "var(--chart-grid)")
				.attr("stroke-dasharray", "2,3");

			// Degraded threshold line (1450ms)
			const threshY = yScale(DEGRADED_LATENCY_THRESHOLD_MS);
			root
				.append("line")
				.attr("x1", 0)
				.attr("x2", innerW)
				.attr("y1", threshY)
				.attr("y2", threshY)
				.attr("stroke", "var(--chart-copper)")
				.attr("stroke-opacity", 0.65)
				.attr("stroke-width", 1.2)
				.attr("stroke-dasharray", "4,3");

			root
				.append("text")
				.attr("x", innerW)
				.attr("y", threshY - 5)
				.attr("text-anchor", "end")
				.attr("fill", "var(--chart-copper)")
				.attr("font-size", "10px")
				.attr("font-family", "var(--font-mono, monospace)")
				.text(`Slow limit (${DEGRADED_LATENCY_THRESHOLD_MS}ms)`);

			// Stacked stage bars (geometry only; opacity focus synced in-place by Effect 2)
			stackedSeries.forEach((series) => {
				const stageId = series.key;
				const palette = STAGE_PALETTE[stageId] ?? {
					fill: "var(--chart-gold)",
					stroke: "var(--accent-gold)",
					label: stageId,
				};

				root
					.append("g")
					.attr("data-stack-stage", stageId)
					.selectAll("rect")
					.data(series)
					.join("rect")
					.attr("data-stack-bar", stageId)
					.attr("data-run-id", (d) => d.data.id)
					.attr("x", (d) => xScale(`#${d.data.runNumber}`) ?? 0)
					.attr("y", (d) => yScale(d[1]))
					.attr("width", xScale.bandwidth())
					.attr("height", (d) => Math.max(1, yScale(d[0]) - yScale(d[1])))
					.attr("rx", 2)
					.attr("fill", palette.fill)
					.attr("fill-opacity", 0.42)
					.attr("stroke", "var(--chart-dot-stroke)")
					.attr("stroke-width", 1)
					.style("cursor", "pointer")
					.on("mouseenter", (_event, d) => {
						const stageMs = Math.round(d[1] - d[0]);
						setHoveredStageId(stageId);
						setHoveredRunId(d.data.id);
						const px =
							margin.left +
							(xScale(`#${d.data.runNumber}`) ?? 0) +
							xScale.bandwidth() / 2;
						const py = margin.top + yScale(d[1]);
						setTooltip({
							x: px,
							y: py,
							title: `${palette.label} · Run #${d.data.runNumber}`,
							subtitle: formatRelativeSyncAge(d.data.timestamp),
							exactTimestamp: formatExactTelemetryTimestamp(d.data.timestamp).exactDateTime,
							primaryValue: `${stageMs}ms`,
							secondaryMeta: `${Math.round((stageMs / Math.max(1, d.data.totalMs)) * 100)}% of ${formatResyncDuration(d.data.totalMs)} total sync`,
							tone: d.data.status === "ok" ? "gold" : "copper",
						});
					})
					.on("mouseleave", (_event, d) => {
						setHoveredRunId((prev) => (prev === d.data.id ? null : prev));
						setTooltip(null);
					})
					.on("click", () => {
						setLockedStageId((prev) => (prev === stageId ? null : stageId));
					});
			});

			// X & Y Axes
			const xAxisG = root
				.append("g")
				.attr("transform", `translate(0,${innerH})`)
				.call(d3.axisBottom(xScale));
			xAxisG.select(".domain").attr("stroke", "var(--border-clover-strong)");
			xAxisG.selectAll("line").attr("stroke", "var(--border-clover-strong)");
			xAxisG
				.selectAll("text")
				.attr("fill", "var(--accent-silver-muted)")
				.attr("font-size", "11px")
				.attr("font-family", "var(--font-mono, monospace)");

			const yAxisG = root.append("g").call(
				d3
					.axisLeft(yScale)
					.ticks(5)
					.tickFormat((d) => `${Number(d)}ms`),
			);
			yAxisG.select(".domain").attr("stroke", "var(--border-clover-strong)");
			yAxisG.selectAll("line").attr("stroke", "var(--border-clover-strong)");
			yAxisG
				.selectAll("text")
				.attr("fill", "var(--accent-silver-muted)")
				.attr("font-size", "11px")
				.attr("font-family", "var(--font-mono, monospace)");
		}
	}, [healthSummary, viewMode, containerWidth, uid]);

	// Effect 2: In-place visual highlight updates on hover, stage lock, or live sync progress
	// Never removes/recreates SVG nodes under the cursor, preventing mouseenter/mouseleave loops.
	useEffect(() => {
		const svgEl = svgRef.current;
		if (!svgEl || healthSummary.sampleCount === 0) return;

		const svg = d3.select(svgEl);

		if (viewMode === "distribution") {
			svg.selectAll<SVGRectElement, unknown>("[data-row-bg]").each(function () {
				const el = d3.select(this);
				const stageId = el.attr("data-row-bg");
				const isActive = stageId === activeStageId;
				const isLiveStage = isResyncing && resyncProgress?.stageId === stageId;
				el.attr(
					"fill",
					isLiveStage
						? "var(--chart-copper)"
						: isActive
							? "var(--chart-gold)"
							: "transparent",
				)
					.attr("fill-opacity", isLiveStage ? 0.11 : isActive ? 0.08 : 0)
					.attr(
						"stroke",
						isLiveStage
							? "var(--chart-copper)"
							: isActive
								? "var(--chart-gold)"
								: "transparent",
					)
					.attr("stroke-opacity", isLiveStage ? 0.45 : isActive ? 0.28 : 0);
			});

			svg
				.selectAll<SVGTextElement, unknown>("[data-row-title]")
				.each(function () {
					const el = d3.select(this);
					const isActive = el.attr("data-row-title") === activeStageId;
					el.attr(
						"fill",
						isActive ? "var(--accent-gold)" : "var(--accent-silver)",
					).attr("font-weight", isActive ? "600" : "500");
				});

			svg
				.selectAll<SVGPathElement, unknown>("[data-kde-path]")
				.each(function () {
					const el = d3.select(this);
					const isActive = el.attr("data-kde-path") === activeStageId;
					el.attr("stroke-opacity", isActive ? 0.55 : 0.28);
				});

			svg.selectAll<SVGRectElement, unknown>("[data-iqr-box]").each(function () {
				const el = d3.select(this);
				const isActive = el.attr("data-iqr-box") === activeStageId;
				el.attr("stroke-width", isActive ? 1.6 : 1.1);
			});

			svg.selectAll<SVGCircleElement, unknown>("circle.ph-dot").each(function () {
				const el = d3.select(this);
				const runId = el.attr("data-run-id");
				const isHovered = hoveredRunId === runId;
				el.attr("r", isHovered ? 5.2 : 3.5).attr(
					"fill-opacity",
					hoveredRunId === null || isHovered ? 0.92 : 0.45,
				);
			});
		} else {
			svg
				.selectAll<SVGRectElement, unknown>("[data-stack-bar]")
				.each(function () {
					const el = d3.select(this);
					const stageId = el.attr("data-stack-bar");
					const runId = el.attr("data-run-id");
					const isStageFocused = stageId === activeStageId;
					const isRunFocused = hoveredRunId !== null && hoveredRunId === runId;
					el.attr(
						"fill-opacity",
						isStageFocused ? (isRunFocused ? 1 : 0.95) : isRunFocused ? 0.65 : 0.4,
					);
				});
		}
	}, [
		activeStageId,
		hoveredRunId,
		isResyncing,
		resyncProgress?.stageId,
		viewMode,
		healthSummary,
		containerWidth,
	]);

	const overallHealthMeta = formatHealthMeta(healthSummary.overallHealth);
	const activeStageHealthMeta = activeStage
		? formatHealthMeta(activeStage.health)
		: overallHealthMeta;

	const syncStatusLabel =
		syncStatus === "synced"
			? "Synced"
			: syncStatus === "reconnecting"
				? "Reconnecting"
				: "Offline";

	return (
		<section
			id="pipeline-health-section"
			data-testid="pipeline-health-section"
			data-active-stage={activeStageId}
			data-view-mode={viewMode}
			aria-label="Pipeline Health sync stage latency distribution"
			className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl overflow-hidden"
		>
			{/* Header & Primary Actions */}
			<div className="px-5 py-4 border-b border-[var(--border-clover)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div className="space-y-1 min-w-0">
					<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
						<Activity
							className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
							aria-hidden="true"
						/>
						<h2 className="text-base font-semibold tracking-tight text-[var(--accent-gold)]">
							Sync Speed &amp; Health
						</h2>
						<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
							·
						</span>
						<span
							data-testid="pipeline-health-panel-status"
							className={`inline-flex items-center gap-2 text-xs font-medium transition-colors duration-250 ${overallHealthMeta.textClass}`}
						>
							<span
								className="relative inline-flex h-2 w-2 items-center justify-center shrink-0"
								aria-hidden="true"
							>
								<span
									className={`absolute inset-0 rounded-full ${overallHealthMeta.dotClass} ${
										isResyncing
											? "pipeline-pulse-ring-syncing"
											: healthSummary.overallHealth === "degraded"
												? "pipeline-pulse-ring-critical"
												: healthSummary.overallHealth === "elevated"
													? "pipeline-pulse-ring-warning"
													: "pipeline-pulse-ring-healthy"
									} motion-reduce:animate-none`}
								/>
								<span
									className={`relative h-1.5 w-1.5 rounded-full transition-colors duration-250 ${overallHealthMeta.dotClass} ${
										isResyncing
											? "pipeline-pulse-core-syncing"
											: healthSummary.overallHealth === "degraded"
												? "pipeline-pulse-core-critical"
												: healthSummary.overallHealth === "elevated"
													? "pipeline-pulse-core-warning"
													: "pipeline-pulse-core-healthy"
									} motion-reduce:animate-none`}
								/>
							</span>
							<span
								key={`${overallHealthMeta.label}-${isResyncing ? "syncing" : "idle"}`}
								className="pipeline-state-swap"
							>
								{isResyncing ? "Syncing" : overallHealthMeta.label}
							</span>
						</span>
						<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
							·
						</span>
						<span
							key={`${syncStatusLabel}-${lastSyncedAt}`}
							className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)] pipeline-state-swap transition-colors duration-200"
						>
							{syncStatusLabel} · {formatRelativeSyncAge(lastSyncedAt)}
						</span>
					</div>
					<p className="text-xs text-[var(--accent-silver-muted)]">
						See how long each sync step takes, which step is slowest, and
						whether speeds stay on target.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2.5 shrink-0">
					{onTriggerResync && (
						<button
							type="button"
							disabled={isResyncing}
							onClick={onTriggerResync}
							className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-55"
						>
							<RefreshCw
								className={`w-3.5 h-3.5 ${isResyncing ? "animate-spin" : ""}`}
								aria-hidden="true"
							/>
							<span>
								{isResyncing
									? `${resyncProgress?.progressPct ?? 0}% · ${resyncProgress?.stageLabel ?? "Syncing"}`
									: "Run Speed Test"}
							</span>
						</button>
					)}

					{onDiagnosePipeline && (
						<button
							type="button"
							disabled={diagnosingPipeline}
							onClick={onDiagnosePipeline}
							className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-55"
						>
							<Sparkles className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
							<span>
								{diagnosingPipeline ? "Checking..." : "Smart Check"}
							</span>
						</button>
					)}
				</div>
			</div>

			{/* Compact Telemetry & View Controls Bar */}
			<div className="px-5 py-3 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)] flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs">
				<div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
					<div>
						<span className="text-[var(--accent-silver-muted)]">Typical Sync </span>
						<span className="font-mono tabular-nums font-semibold text-[var(--accent-gold)]">
							{formatResyncDuration(healthSummary.overallMedianMs)}
						</span>
					</div>
					<div>
						<span className="text-[var(--accent-silver-muted)]">Slowest 5% </span>
						<span className="font-mono tabular-nums font-semibold text-[var(--accent-silver)]">
							{formatResyncDuration(healthSummary.overallP95Ms)}
						</span>
					</div>
					<div>
						<span className="text-[var(--accent-silver-muted)]">Slowest Step </span>
						<span className="font-medium text-[var(--accent-copper)]">
							{healthSummary.bottleneckStageId
								? getFriendlyStageLabel(
										healthSummary.bottleneckStageId,
										healthSummary.bottleneckStageLabel ?? "—",
									)
								: (healthSummary.bottleneckStageLabel ?? "—")}
						</span>
						{healthSummary.bottleneckSharePct > 0 && (
							<span className="font-mono tabular-nums text-[var(--accent-silver-muted)]">
								{" "}
								({healthSummary.bottleneckSharePct}% of total)
							</span>
						)}
					</div>
				</div>

				<div className="flex flex-wrap items-center gap-2.5">
					{/* Chart View Switcher */}
					<div
						role="group"
						aria-label="Chart view mode"
						className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]"
					>
						<button
							type="button"
							aria-pressed={viewMode === "distribution"}
							onClick={() => {
								setViewMode("distribution");
								setTooltip(null);
							}}
							className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
								viewMode === "distribution"
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
							}`}
						>
							By Step
						</button>
						<button
							type="button"
							aria-pressed={viewMode === "runs"}
							onClick={() => {
								setViewMode("runs");
								setTooltip(null);
							}}
							className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
								viewMode === "runs"
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
							}`}
						>
							By Run
						</button>
					</div>

					{/* Sample Filter */}
					<div
						role="group"
						aria-label="Filter sync runs by health status"
						className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)]"
					>
						{(
							[
								{ id: "all", label: `All (${healthSummary.totalRunsCount})` },
								{ id: "healthy", label: "Healthy" },
								{
									id: "flagged",
									label: `Slow / Error (${healthSummary.flaggedRunsCount})`,
								},
							] as const
						).map((opt) => {
							const active = statusFilter === opt.id;
							return (
								<button
									key={opt.id}
									type="button"
									aria-pressed={active}
									onClick={() => {
										setStatusFilter(opt.id);
										setTooltip(null);
									}}
									className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)]"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)]"
									}`}
								>
									{opt.label}
								</button>
							);
						})}
					</div>
				</div>
			</div>

			{/* Step Selector Strip */}
			<div className="px-5 py-2 border-b border-[var(--border-clover)]/75 bg-[var(--surface-clover-elevated)] flex flex-wrap items-center justify-between gap-2 text-xs">
				<span className="text-[11px] text-[var(--accent-silver-muted)]">
					Pick a Step
				</span>
				<div
					role="group"
					aria-label="Inspect individual sync step"
					className="flex flex-wrap items-center gap-1.5"
				>
					{healthSummary.stages.map((stage) => {
						const isFocused = activeStageId === stage.stageId;
						const swatch =
							STAGE_PALETTE[stage.stageId]?.fill ?? "var(--chart-gold)";
						return (
							<button
								key={stage.stageId}
								type="button"
								aria-pressed={lockedStageId === stage.stageId}
								onMouseEnter={() => setHoveredStageId(stage.stageId)}
								onMouseLeave={() => setHoveredStageId(null)}
								onClick={() =>
									setLockedStageId((prev) =>
										prev === stage.stageId ? null : stage.stageId,
									)
								}
								className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
									isFocused
										? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
								}`}
							>
								<span
									className="h-2 w-2 rounded-full shrink-0"
									style={{ backgroundColor: swatch }}
									aria-hidden="true"
								/>
								<span>{getFriendlyStageLabel(stage.stageId, stage.shortLabel)}</span>
							</button>
						);
					})}
				</div>
			</div>

			{/* Main Body: 8-Col Interactive D3 Visualization + 4-Col Step Details */}
			<div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-[var(--border-clover)]">
				{/* Left: Interactive D3 Chart Canvas */}
				<div
					ref={chartContainerRef}
					onMouseLeave={() => {
						setHoveredStageId(null);
						setHoveredRunId(null);
						setTooltip(null);
					}}
					className="xl:col-span-8 p-4 sm:p-5 relative min-w-0"
				>
					{healthSummary.sampleCount === 0 ? (
						<div className="h-[296px] flex flex-col items-center justify-center text-center px-4">
							<p className="text-sm font-medium text-[var(--accent-silver)]">
								{statusFilter === "flagged"
									? "No slow or failed runs found"
									: "No sync runs recorded yet"}
							</p>
							<p className="mt-1 text-xs text-[var(--accent-silver-muted)] max-w-md">
								{statusFilter === "flagged"
									? "Every recent sync finished within its speed goal. Switch back to All to see every step."
									: "Click Run Speed Test to measure how fast each of the 4 sync steps runs."}
							</p>
							<div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
								{statusFilter !== "all" && (
									<button
										type="button"
										onClick={() => setStatusFilter("all")}
										className="px-3.5 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] text-[var(--accent-gold)] hover:bg-[var(--surface-active)] transition-colors cursor-pointer"
									>
										Show All Runs
									</button>
								)}
								{onTriggerResync && (
									<button
										type="button"
										onClick={onTriggerResync}
										className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer"
									>
										Run Speed Test
									</button>
								)}
							</div>
						</div>
					) : (
						<div className="relative w-full">
							<svg
								ref={svgRef}
								data-testid="pipeline-health-d3-svg"
								role="img"
								aria-label={`D3 ${viewMode === "distribution" ? "stage latency distribution" : "stacked run breakdown"} chart across ${healthSummary.sampleCount} sync runs`}
								className="block max-w-full overflow-visible select-none"
							/>

							{/* Floating D3 Hover Tooltip */}
							{tooltip && (
								<div
									role="tooltip"
									data-testid="pipeline-health-d3-tooltip"
									className="sparkline-tooltip-enter pointer-events-none absolute z-30 w-64 rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-popover)] px-3 py-2 shadow-[var(--shadow-elevated)]"
									style={{
										left: `${Math.max(8, Math.min(containerWidth - 264, tooltip.x - 128))}px`,
										top: `${Math.max(6, tooltip.y - 92)}px`,
									}}
								>
									<div className="flex items-center justify-between gap-2 text-[11px]">
										<span className="font-medium text-[var(--accent-silver)] truncate">
											{tooltip.title}
										</span>
										<span className="font-mono text-[10px] text-[var(--accent-silver-muted)] shrink-0">
											{tooltip.subtitle}
										</span>
									</div>
									<p
										data-testid="pipeline-health-d3-exact-timestamp"
										className="mt-0.5 font-mono tabular-nums text-[10px] text-[var(--accent-silver-muted)]"
									>
										{tooltip.exactTimestamp}
									</p>
									<p
										className={`mt-1 font-mono tabular-nums text-sm font-semibold ${
											tooltip.tone === "copper"
												? "text-[var(--accent-copper)]"
												: "text-[var(--accent-gold)]"
										}`}
									>
										{tooltip.primaryValue}
									</p>
									<p className="mt-0.5 text-[11px] text-[var(--accent-silver-muted)] leading-snug">
										{tooltip.secondaryMeta}
									</p>
								</div>
							)}

							{/* Compact Visual Legend */}
							<div className="mt-2 pt-2.5 border-t border-[var(--border-clover)]/65 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] text-[var(--accent-silver-muted)]">
								{viewMode === "distribution" ? (
									<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
										<span className="inline-flex items-center gap-1.5">
											<span
												className="inline-block w-3 h-2 rounded-[2px] border border-[var(--chart-gold)] bg-[var(--surface-active)]"
												aria-hidden="true"
											/>
											Middle Half
										</span>
										<span className="inline-flex items-center gap-1.5">
											<span
												className="inline-block w-0.5 h-3 bg-[var(--chart-median-tick)]"
												aria-hidden="true"
											/>
											Typical
										</span>
										<span className="inline-flex items-center gap-1.5">
											<span
												className="inline-block w-2 h-2 rotate-45 border border-[var(--chart-gold)]"
												aria-hidden="true"
											/>
											Slowest 5%
										</span>
										<span className="inline-flex items-center gap-1.5">
											<span
												className="inline-block w-2 h-2 rounded-full bg-[var(--chart-copper)]"
												aria-hidden="true"
											/>
											Over Goal / Error
										</span>
									</div>
								) : (
									<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
										{RESYNC_PIPELINE_STAGES.map((stage) => (
											<span
												key={stage.id}
												className="inline-flex items-center gap-1.5"
											>
												<span
													className="inline-block w-2.5 h-2.5 rounded-[2px]"
													style={{
														backgroundColor:
															STAGE_PALETTE[stage.id]?.fill ??
															"var(--chart-gold)",
													}}
													aria-hidden="true"
												/>
												{getFriendlyStageLabel(stage.id, stage.shortLabel)}
											</span>
										))}
									</div>
								)}
								<span className="font-mono text-[10px]">
									{lockedStageId
										? "Click step again to unlock"
										: "Click any step to lock details"}
								</span>
							</div>
						</div>
					)}
				</div>

				{/* Right: Step Details Inspector */}
				<div className="xl:col-span-4 p-4 sm:p-5 flex flex-col justify-between gap-4 bg-[var(--surface-clover-elevated)]">
					{activeStage && healthSummary.sampleCount > 0 ? (
						<>
							<div className="space-y-3">
								<div className="flex items-start justify-between gap-3">
									<div>
										<p className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
											Step Details {lockedStageId === activeStage.stageId ? "· Locked" : "· Live"}
										</p>
										<h3 className="mt-0.5 text-sm font-semibold text-[var(--accent-silver)]">
											{getFriendlyStageLabel(activeStage.stageId, activeStage.shortLabel)}
										</h3>
										<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
											{getFriendlyStageDesc(activeStage.stageId, activeStage.label)}
										</p>
									</div>
									<span
										className={`text-xs font-medium whitespace-nowrap ${activeStageHealthMeta.textClass}`}
									>
										{activeStageHealthMeta.label}
									</span>
								</div>

								{/* 6-Metric Speed Breakdown */}
								<div className="grid grid-cols-3 gap-x-3 gap-y-2.5 pt-2.5 border-t border-[var(--border-clover)] text-xs">
									<div>
										<p className="text-[11px] text-[var(--accent-silver-muted)]">
											Fastest
										</p>
										<p className="font-mono tabular-nums font-medium text-[var(--accent-silver)] mt-0.5">
											{activeStage.minMs}ms
										</p>
									</div>
									<div>
										<p className="text-[11px] text-[var(--accent-silver-muted)]">
											Fast 25%
										</p>
										<p className="font-mono tabular-nums font-medium text-[var(--accent-silver)] mt-0.5">
											{activeStage.q1Ms}ms
										</p>
									</div>
									<div>
										<p className="text-[11px] text-[var(--accent-silver-muted)]">
											Typical
										</p>
										<p className="font-mono tabular-nums font-semibold text-[var(--accent-gold)] mt-0.5">
											{activeStage.medianMs}ms
										</p>
									</div>
									<div>
										<p className="text-[11px] text-[var(--accent-silver-muted)]">
											Slow 25%
										</p>
										<p className="font-mono tabular-nums font-medium text-[var(--accent-silver)] mt-0.5">
											{activeStage.q3Ms}ms
										</p>
									</div>
									<div>
										<p className="text-[11px] text-[var(--accent-silver-muted)]">
											Slowest 5%
										</p>
										<p
											className={`font-mono tabular-nums font-semibold mt-0.5 ${
												activeStage.p95Ms > activeStage.budgetMs
													? "text-[var(--accent-copper)]"
													: "text-[var(--accent-gold)]"
											}`}
										>
											{activeStage.p95Ms}ms
										</p>
									</div>
									<div>
										<p className="text-[11px] text-[var(--accent-silver-muted)]">
											Slowest
										</p>
										<p className="font-mono tabular-nums font-medium text-[var(--accent-silver)] mt-0.5">
											{activeStage.maxMs}ms
										</p>
									</div>
								</div>

								{/* Goal & Share Progress Rule */}
								<div className="pt-2.5 border-t border-[var(--border-clover)] space-y-1.5 text-xs">
									<div className="flex items-center justify-between gap-2">
										<span className="text-[var(--accent-silver-muted)]">
											Speed Goal
										</span>
										<span className="font-mono tabular-nums text-[var(--accent-silver)]">
											{activeStage.budgetMs}ms goal ·{" "}
											<span
												className={
													activeStage.overBudgetCount > 0
														? "text-[var(--accent-copper)]"
														: "text-[var(--accent-gold)]"
												}
											>
												{activeStage.overBudgetCount}/{activeStage.count} over
											</span>
										</span>
									</div>
									<div className="flex items-center justify-between gap-2">
										<span className="text-[var(--accent-silver-muted)]">
											Share of Total Time
										</span>
										<span className="font-mono tabular-nums text-[var(--accent-gold)] font-medium">
											{activeStage.shareOfTotalPct}% (avg {activeStage.meanMs}ms)
										</span>
									</div>
								</div>
							</div>

							{/* Interactive Stage Telemetry Sparkline with Smooth Entry, Exact Timestamp Hover & Live Stream Toggle */}
							<StageTelemetrySparkline
								stage={activeStage}
								hoveredRunId={hoveredRunId}
								onHoverRunId={setHoveredRunId}
								liveStreamEnabled={liveStreamEnabled}
								liveStreamStatus={liveStreamStatus}
								onToggleLiveStream={onToggleLiveStream}
							/>

							{/* Recent Runs for Active Step */}
							<div className="pt-2.5 border-t border-[var(--border-clover)]">
								<p className="text-[11px] font-medium text-[var(--accent-silver-muted)] mb-2">
									Recent Runs · {getFriendlyStageLabel(activeStage.stageId, activeStage.shortLabel)}
								</p>
								<div className="space-y-1">
									{activeStage.points
										.slice(-4)
										.reverse()
										.map((pt) => {
											const isRunHovered = hoveredRunId === pt.runId;
											return (
												<div
													key={pt.runId}
													onMouseEnter={() => setHoveredRunId(pt.runId)}
													onMouseLeave={() => setHoveredRunId(null)}
													className={`flex items-center justify-between gap-2 px-2 py-1 rounded text-xs transition-colors ${
														isRunHovered
															? "bg-[var(--surface-active)]"
															: "hover:bg-[var(--surface-clover-hover)]"
													}`}
												>
													<span className="font-mono tabular-nums text-[var(--accent-silver-muted)]">
														Run #{pt.runNumber} ·{" "}
														{formatRelativeSyncAge(pt.timestamp)}
													</span>
													<span
														className={`font-mono tabular-nums font-medium ${
															pt.overBudget || pt.status === "error"
																? "text-[var(--accent-copper)]"
																: "text-[var(--accent-gold)]"
														}`}
													>
														{pt.durationMs}ms
													</span>
												</div>
											);
										})}
								</div>
							</div>
						</>
					) : (
						<div className="my-auto text-xs text-[var(--accent-silver-muted)]">
							Click Run Speed Test to see how fast each step runs and whether it
							stays within its speed goal.
						</div>
					)}
				</div>
			</div>
		</section>
	);
}
