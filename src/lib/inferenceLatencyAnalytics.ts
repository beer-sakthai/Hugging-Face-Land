import type { HfInferenceRun, HfServingMode } from "./hfLandEngine";

export interface HfHardwareProfile {
	id: string;
	name: string;
	accelerator: string;
	vramGb: number;
	vcpu: number;
	ramGb: number;
	hourlyPriceLabel: string;
	targetTtftMs: number;
	targetTokPerSec: number;
	bestFor: string;
}

export interface LatencyTrendPoint {
	id: string;
	runIndex: number;
	runLabel: string;
	timeLabel: string;
	servingMode: HfServingMode;
	servingModeShort: string;
	modelId: string;
	promptPreview: string;
	ttftMs: number;
	decodeLatencyMs: number;
	totalLatencyMs: number;
	tokensPerSec: number;
	outputTokens: number;
	liveUpstream: boolean;
}

export interface LatencyTrendSummary {
	count: number;
	avgTtftMs: number;
	p95TtftMs: number;
	fastestTtftMs: number;
	avgTotalMs: number;
	avgTokensPerSec: number;
	ttftDeltaPct: number | null;
}

export type HistogramMetric = "total" | "ttft";

export type ServingModeFilter = "all" | "local" | "hosted" | HfServingMode;

export interface ServingModeFilterOption {
	id: ServingModeFilter;
	label: string;
	shortLabel: string;
	group: "Scope" | "Serving Mode";
	description: string;
}

export interface LocalVsHostedVariance {
	localCount: number;
	hostedCount: number;
	localAvgTotalMs: number;
	hostedAvgTotalMs: number;
	localP95TotalMs: number;
	hostedP95TotalMs: number;
	varianceGapMs: number;
	fasterOrigin: "local" | "hosted" | "equal" | "insufficient";
}

export const SERVING_MODE_FILTER_OPTIONS: ServingModeFilterOption[] = [
	{
		id: "all",
		label: "All Modes",
		shortLabel: "All",
		group: "Scope",
		description: "Combined telemetry across local runtimes and hosted endpoints",
	},
	{
		id: "local",
		label: "Local Runtime",
		shortLabel: "Local",
		group: "Scope",
		description: "Self-hosted TEI & local sandbox executions (no upstream hop)",
	},
	{
		id: "hosted",
		label: "Hosted Providers",
		shortLabel: "Hosted",
		group: "Scope",
		description: "Remote upstream Inference Providers & Dedicated GPU Endpoints",
	},
	{
		id: "inference-providers",
		label: "Serverless Providers",
		shortLabel: "Providers",
		group: "Serving Mode",
		description: "Multi-tenant serverless routing with occasional cold starts",
	},
	{
		id: "inference-endpoints",
		label: "Dedicated Endpoints",
		shortLabel: "Endpoints",
		group: "Serving Mode",
		description: "Isolated warm GPU instances with predictable p95 latency",
	},
	{
		id: "tei-embeddings",
		label: "TEI Embeddings",
		shortLabel: "TEI",
		group: "Serving Mode",
		description: "Low-latency dense vector batching via Text Embeddings Inference",
	},
];

export interface LatencyHistogramBucket {
	id: string;
	rangeLabel: string;
	minMs: number;
	maxMs: number;
	count: number;
	sharePct: number;
	isTail: boolean;
	containsP95: boolean;
	runs: LatencyTrendPoint[];
}

export interface LatencyDistributionStats {
	count: number;
	p50Ms: number;
	p90Ms: number;
	p95Ms: number;
	p99Ms: number;
	maxMs: number;
	tailThresholdMs: number;
	tailCount: number;
	tailSharePct: number;
	skewRatio: number;
	bottleneckSeverity: "healthy" | "moderate" | "long-tail";
	tailRuns: LatencyTrendPoint[];
}

/**
 * Official Hugging Face Brand & Documentation references
 * (https://huggingface.co/brand, https://huggingface.co/hardware, https://huggingface.co/docs)
 * harmonized with the Obsidian Forge & Clover palette.
 */
export const HF_BRAND_REFERENCE = {
	url: "https://huggingface.co/brand",
	hardwareUrl: "https://huggingface.co/hardware",
	docsUrl: "https://huggingface.co/docs",
	endpointsDocsUrl: "https://huggingface.co/docs/inference-endpoints",
	tgiDocsUrl: "https://huggingface.co/docs/text-generation-inference",
	teiDocsUrl: "https://huggingface.co/docs/text-embeddings-inference",
	sunshineYellow: "#FFD21E",
	warmAmber: "#FF9D00",
	obsidianInk: "#0B0F19",
} as const;

/**
 * Grounded Hugging Face Spaces & Inference Endpoints hardware tiers
 * sourced from https://huggingface.co/hardware.
 */
export const HF_HARDWARE_PROFILES: HfHardwareProfile[] = [
	{
		id: "zerogpu-blackwell",
		name: "ZeroGPU (Shared)",
		accelerator: "NVIDIA RTX PRO 6000 Blackwell (Dynamic)",
		vramGb: 70,
		vcpu: 8,
		ramGb: 64,
		hourlyPriceLabel: "Free / PRO 8× quota",
		targetTtftMs: 165,
		targetTokPerSec: 95,
		bestFor: "Interactive Spaces & bursty serverless demos",
	},
	{
		id: "t4-small",
		name: "Nvidia T4 · Small",
		accelerator: "1× NVIDIA T4",
		vramGb: 16,
		vcpu: 4,
		ramGb: 15,
		hourlyPriceLabel: "$0.40 / hr",
		targetTtftMs: 220,
		targetTokPerSec: 52,
		bestFor: "Quantized 3B–7B models & TEI embeddings",
	},
	{
		id: "l4-1x",
		name: "1× Nvidia L4",
		accelerator: "1× NVIDIA L4",
		vramGb: 24,
		vcpu: 8,
		ramGb: 30,
		hourlyPriceLabel: "$0.80 / hr",
		targetTtftMs: 145,
		targetTokPerSec: 88,
		bestFor: "Production QLoRA 7B–8B streaming endpoints",
	},
	{
		id: "l40s-1x",
		name: "1× Nvidia L40S",
		accelerator: "1× NVIDIA L40S",
		vramGb: 48,
		vcpu: 8,
		ramGb: 62,
		hourlyPriceLabel: "$1.80 / hr",
		targetTtftMs: 105,
		targetTokPerSec: 128,
		bestFor: "BF16 7B–14B LLMs & high-concurrency vLLM",
	},
	{
		id: "rtx-pro-6000",
		name: "1× RTX PRO 6000",
		accelerator: "1× NVIDIA RTX PRO 6000",
		vramGb: 96,
		vcpu: 23,
		ramGb: 256,
		hourlyPriceLabel: "$2.75 / hr",
		targetTtftMs: 78,
		targetTokPerSec: 168,
		bestFor: "Long-context 32B–70B quantized reasoning endpoints",
	},
];

export function formatServingModeShort(mode: HfServingMode): string {
	switch (mode) {
		case "inference-providers":
			return "Providers";
		case "inference-endpoints":
			return "Endpoints";
		case "tei-embeddings":
			return "TEI";
	}
}

function formatRunClock(timestamp: number): string {
	const d = new Date(timestamp);
	if (Number.isNaN(d.getTime())) return "--:--";
	const hh = String(d.getHours()).padStart(2, "0");
	const mm = String(d.getMinutes()).padStart(2, "0");
	return `${hh}:${mm}`;
}

export function matchesServingModeFilter(
	run: HfInferenceRun,
	modeFilter: ServingModeFilter,
): boolean {
	if (modeFilter === "all") return true;
	if (modeFilter === "local") return !run.liveUpstream;
	if (modeFilter === "hosted") return run.liveUpstream;
	return run.servingMode === modeFilter;
}

export function getServingModeFilterCounts(
	runs: HfInferenceRun[],
): Record<ServingModeFilter, number> {
	const counts: Record<ServingModeFilter, number> = {
		all: runs.length,
		local: 0,
		hosted: 0,
		"inference-providers": 0,
		"inference-endpoints": 0,
		"tei-embeddings": 0,
	};

	for (const run of runs) {
		if (run.liveUpstream) {
			counts.hosted += 1;
		} else {
			counts.local += 1;
		}
		counts[run.servingMode] += 1;
	}

	return counts;
}

export function computeLocalVsHostedVariance(
	runs: HfInferenceRun[],
): LocalVsHostedVariance {
	const localPoints = buildLatencyTrendSeries(runs, "local");
	const hostedPoints = buildLatencyTrendSeries(runs, "hosted");
	const localSummary = computeLatencySummary(localPoints);
	const hostedSummary = computeLatencySummary(hostedPoints);
	const localStats = computeLatencyDistributionStats(localPoints, "total");
	const hostedStats = computeLatencyDistributionStats(hostedPoints, "total");

	const varianceGapMs = Math.abs(
		hostedSummary.avgTotalMs - localSummary.avgTotalMs,
	);
	let fasterOrigin: LocalVsHostedVariance["fasterOrigin"] = "insufficient";
	if (localPoints.length > 0 && hostedPoints.length > 0) {
		if (localSummary.avgTotalMs < hostedSummary.avgTotalMs) {
			fasterOrigin = "local";
		} else if (hostedSummary.avgTotalMs < localSummary.avgTotalMs) {
			fasterOrigin = "hosted";
		} else {
			fasterOrigin = "equal";
		}
	}

	return {
		localCount: localPoints.length,
		hostedCount: hostedPoints.length,
		localAvgTotalMs: localSummary.avgTotalMs,
		hostedAvgTotalMs: hostedSummary.avgTotalMs,
		localP95TotalMs: localStats.p95Ms,
		hostedP95TotalMs: hostedStats.p95Ms,
		varianceGapMs,
		fasterOrigin,
	};
}

/**
 * Converts newest-first HfInferenceRun records into a chronological
 * time-ordered series suitable for Recharts trend visualization.
 */
export function buildLatencyTrendSeries(
	runs: HfInferenceRun[],
	modeFilter: ServingModeFilter = "all",
): LatencyTrendPoint[] {
	const filtered = runs.filter((r) => matchesServingModeFilter(r, modeFilter));

	// Chronological order (oldest -> newest) so trends read left-to-right
	filtered.sort((a, b) => a.timestamp - b.timestamp);

	return filtered.map((run, idx) => {
		const decodeLatencyMs = Math.max(0, Math.round(run.totalLatencyMs - run.ttftMs));
		return {
			id: run.id,
			runIndex: idx + 1,
			runLabel: `Run ${idx + 1}`,
			timeLabel: formatRunClock(run.timestamp),
			servingMode: run.servingMode,
			servingModeShort: formatServingModeShort(run.servingMode),
			modelId: run.modelId,
			promptPreview: run.promptPreview,
			ttftMs: Math.round(run.ttftMs),
			decodeLatencyMs,
			totalLatencyMs: Math.round(run.totalLatencyMs),
			tokensPerSec: Number(run.tokensPerSec.toFixed(1)),
			outputTokens: run.outputTokens,
			liveUpstream: run.liveUpstream,
		};
	});
}

/**
 * Computes summary latency KPIs (mean, p95, fastest TTFT, total latency,
 * throughput, and latest-vs-baseline delta %) for the active trend series.
 */
export function computeLatencySummary(
	points: LatencyTrendPoint[],
): LatencyTrendSummary {
	if (points.length === 0) {
		return {
			count: 0,
			avgTtftMs: 0,
			p95TtftMs: 0,
			fastestTtftMs: 0,
			avgTotalMs: 0,
			avgTokensPerSec: 0,
			ttftDeltaPct: null,
		};
	}

	const count = points.length;
	const ttftValues = points.map((p) => p.ttftMs);
	const sortedTtft = [...ttftValues].sort((a, b) => a - b);
	const p95Index = Math.min(
		count - 1,
		Math.max(0, Math.ceil(count * 0.95) - 1),
	);

	const avgTtftMs = Math.round(
		ttftValues.reduce((sum, v) => sum + v, 0) / count,
	);
	const avgTotalMs = Math.round(
		points.reduce((sum, p) => sum + p.totalLatencyMs, 0) / count,
	);
	const avgTokensPerSec = Number(
		(
			points.reduce((sum, p) => sum + p.tokensPerSec, 0) / count
		).toFixed(1),
	);

	let ttftDeltaPct: number | null = null;
	if (count >= 2) {
		const latest = points[count - 1].ttftMs;
		const priorAvg =
			points
				.slice(0, count - 1)
				.reduce((sum, p) => sum + p.ttftMs, 0) /
			(count - 1);
		if (priorAvg > 0) {
			ttftDeltaPct = Number((((latest - priorAvg) / priorAvg) * 100).toFixed(1));
		}
	}

	return {
		count,
		avgTtftMs,
		p95TtftMs: sortedTtft[p95Index],
		fastestTtftMs: sortedTtft[0],
		avgTotalMs,
		avgTokensPerSec,
		ttftDeltaPct,
	};
}

function getMetricValue(point: LatencyTrendPoint, metric: HistogramMetric): number {
	return metric === "ttft" ? point.ttftMs : point.totalLatencyMs;
}

function nearestRankPercentile(sortedAsc: number[], percentile: number): number {
	if (sortedAsc.length === 0) return 0;
	const idx = Math.min(
		sortedAsc.length - 1,
		Math.max(0, Math.ceil((percentile / 100) * sortedAsc.length) - 1),
	);
	return sortedAsc[idx];
}

function roundBucketStep(rawStep: number, metric: HistogramMetric): number {
	const candidates =
		metric === "ttft"
			? [20, 25, 30, 40, 50, 75, 100, 150, 200]
			: [100, 150, 200, 250, 300, 400, 500, 750, 1000];
	for (const step of candidates) {
		if (step >= rawStep) return step;
	}
	return Math.ceil(rawStep / 100) * 100;
}

/**
 * Computes percentile distribution and long-tail bottleneck diagnostics
 * (p50, p90, p95, p99, skew ratio, and outlier runs above the tail threshold).
 */
export function computeLatencyDistributionStats(
	points: LatencyTrendPoint[],
	metric: HistogramMetric = "total",
): LatencyDistributionStats {
	if (points.length === 0) {
		return {
			count: 0,
			p50Ms: 0,
			p90Ms: 0,
			p95Ms: 0,
			p99Ms: 0,
			maxMs: 0,
			tailThresholdMs: 0,
			tailCount: 0,
			tailSharePct: 0,
			skewRatio: 1,
			bottleneckSeverity: "healthy",
			tailRuns: [],
		};
	}

	const values = points.map((p) => getMetricValue(p, metric)).sort((a, b) => a - b);
	const p50Ms = nearestRankPercentile(values, 50);
	const p90Ms = nearestRankPercentile(values, 90);
	const p95Ms = nearestRankPercentile(values, 95);
	const p99Ms = nearestRankPercentile(values, 99);
	const maxMs = values[values.length - 1];

	// Tail threshold flags runs at or above p90 (or >= 1.35x median when spread exists)
	const tailThresholdMs =
		points.length <= 2
			? maxMs
			: Math.max(p90Ms, Math.round(p50Ms * 1.35));

	const tailRuns = [...points]
		.filter((p) => getMetricValue(p, metric) >= tailThresholdMs)
		.sort((a, b) => getMetricValue(b, metric) - getMetricValue(a, metric));

	const tailCount = tailRuns.length;
	const tailSharePct = Number(((tailCount / points.length) * 100).toFixed(1));
	const skewRatio =
		p50Ms > 0 ? Number((p95Ms / p50Ms).toFixed(2)) : 1;

	let bottleneckSeverity: "healthy" | "moderate" | "long-tail" = "healthy";
	if (skewRatio >= 1.55) {
		bottleneckSeverity = "long-tail";
	} else if (skewRatio >= 1.25) {
		bottleneckSeverity = "moderate";
	}

	return {
		count: points.length,
		p50Ms,
		p90Ms,
		p95Ms,
		p99Ms,
		maxMs,
		tailThresholdMs,
		tailCount,
		tailSharePct,
		skewRatio,
		bottleneckSeverity,
		tailRuns,
	};
}

/**
 * Groups latency runs into contiguous equal-width millisecond bins for a
 * Recharts BarChart histogram, highlighting buckets in the long-tail zone.
 */
export function buildLatencyHistogram(
	points: LatencyTrendPoint[],
	metric: HistogramMetric = "total",
	desiredBins = 6,
): LatencyHistogramBucket[] {
	if (points.length === 0) return [];

	const stats = computeLatencyDistributionStats(points, metric);
	const values = points.map((p) => getMetricValue(p, metric));
	const minVal = Math.min(...values);
	const maxVal = Math.max(...values);

	const binTarget = Math.max(3, Math.min(8, desiredBins));
	const rawSpan = Math.max(metric === "ttft" ? 60 : 300, maxVal - minVal);
	const step = roundBucketStep(rawSpan / binTarget, metric);

	const startMs = Math.max(0, Math.floor(minVal / step) * step);
	let endMs = Math.ceil((maxVal + 1) / step) * step;
	if (endMs <= startMs) {
		endMs = startMs + step;
	}

	const bucketCount = Math.max(1, Math.round((endMs - startMs) / step));
	const buckets: LatencyHistogramBucket[] = Array.from(
		{ length: bucketCount },
		(_, idx) => {
			const bucketMin = startMs + idx * step;
			const bucketMax = bucketMin + step;
			const isLast = idx === bucketCount - 1;
			const containsP95 =
				stats.p95Ms >= bucketMin &&
				(isLast ? stats.p95Ms <= bucketMax : stats.p95Ms < bucketMax);
			const isTail =
				bucketMin >= stats.tailThresholdMs ||
				(bucketMax > stats.tailThresholdMs &&
					stats.maxMs >= stats.tailThresholdMs &&
					containsP95);

			return {
				id: `bin-${bucketMin}-${bucketMax}`,
				rangeLabel: `${bucketMin}–${bucketMax}ms`,
				minMs: bucketMin,
				maxMs: bucketMax,
				count: 0,
				sharePct: 0,
				isTail,
				containsP95,
				runs: [],
			};
		},
	);

	for (const point of points) {
		const v = getMetricValue(point, metric);
		const rawIdx = Math.floor((v - startMs) / step);
		const safeIdx = Math.min(buckets.length - 1, Math.max(0, rawIdx));
		buckets[safeIdx].runs.push(point);
		buckets[safeIdx].count += 1;
		if (v >= stats.tailThresholdMs) {
			buckets[safeIdx].isTail = true;
		}
	}

	for (const bucket of buckets) {
		bucket.sharePct = Number(((bucket.count / points.length) * 100).toFixed(1));
	}

	return buckets;
}
