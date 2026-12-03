import test from "node:test";
import assert from "node:assert/strict";
import {
	HF_BRAND_REFERENCE,
	HF_HARDWARE_PROFILES,
	SERVING_MODE_FILTER_OPTIONS,
	buildLatencyHistogram,
	buildLatencyTrendSeries,
	computeLatencyDistributionStats,
	computeLatencySummary,
	computeLocalVsHostedVariance,
	getServingModeFilterCounts,
} from "./inferenceLatencyAnalytics.ts";
import type { HfInferenceRun } from "./hfLandEngine.ts";

const SAMPLE_RUNS: HfInferenceRun[] = [
	{
		id: "run-3",
		timestamp: 1_700_000_300_000,
		servingMode: "inference-endpoints",
		modelId: "Qwen/Qwen2.5-7B-Instruct",
		promptPreview: "Dedicated endpoint streaming check",
		ttftMs: 92,
		totalLatencyMs: 740,
		outputTokens: 82,
		tokensPerSec: 110.8,
		liveUpstream: false,
	},
	{
		id: "run-1",
		timestamp: 1_700_000_100_000,
		servingMode: "inference-providers",
		modelId: "Qwen/Qwen2.5-7B-Instruct",
		promptPreview: "Serverless cold start prompt",
		ttftMs: 180,
		totalLatencyMs: 1320,
		outputTokens: 96,
		tokensPerSec: 72.7,
		liveUpstream: false,
	},
	{
		id: "run-2",
		timestamp: 1_700_000_200_000,
		servingMode: "tei-embeddings",
		modelId: "BAAI/bge-large-en-v1.5",
		promptPreview: "Dense vector batch query",
		ttftMs: 64,
		totalLatencyMs: 210,
		outputTokens: 28,
		tokensPerSec: 133.3,
		liveUpstream: false,
	},
];

const LONG_TAIL_RUNS: HfInferenceRun[] = [
	...SAMPLE_RUNS,
	{
		id: "run-4",
		timestamp: 1_700_000_400_000,
		servingMode: "inference-endpoints",
		modelId: "Qwen/Qwen2.5-7B-Instruct",
		promptPreview: "Warm L4 streaming prompt",
		ttftMs: 88,
		totalLatencyMs: 710,
		outputTokens: 80,
		tokensPerSec: 112.6,
		liveUpstream: false,
	},
	{
		id: "run-5",
		timestamp: 1_700_000_500_000,
		servingMode: "inference-endpoints",
		modelId: "Qwen/Qwen2.5-7B-Instruct",
		promptPreview: "Short summarization run",
		ttftMs: 94,
		totalLatencyMs: 790,
		outputTokens: 85,
		tokensPerSec: 107.5,
		liveUpstream: false,
	},
	{
		id: "run-6",
		timestamp: 1_700_000_600_000,
		servingMode: "inference-providers",
		modelId: "Qwen/Qwen2.5-7B-Instruct",
		promptPreview: "Long-tail cold start with long context",
		ttftMs: 248,
		totalLatencyMs: 1680,
		outputTokens: 110,
		tokensPerSec: 65.4,
		liveUpstream: false,
	},
];

test("buildLatencyTrendSeries sorts chronologically, computes decodeLatencyMs, and filters by serving mode", () => {
	const allPoints = buildLatencyTrendSeries(SAMPLE_RUNS, "all");
	assert.equal(allPoints.length, 3);
	assert.deepEqual(
		allPoints.map((p) => p.id),
		["run-1", "run-2", "run-3"],
	);
	assert.equal(allPoints[0].runLabel, "Run 1");
	assert.equal(allPoints[0].decodeLatencyMs, 1140);
	assert.equal(allPoints[2].servingModeShort, "Endpoints");

	const endpointOnly = buildLatencyTrendSeries(
		SAMPLE_RUNS,
		"inference-endpoints",
	);
	assert.equal(endpointOnly.length, 1);
	assert.equal(endpointOnly[0].id, "run-3");
	assert.equal(endpointOnly[0].runLabel, "Run 1");
});

test("computeLatencySummary accurately calculates mean, p95, fastest TTFT, throughput, and delta %", () => {
	const points = buildLatencyTrendSeries(SAMPLE_RUNS, "all");
	const summary = computeLatencySummary(points);

	assert.equal(summary.count, 3);
	assert.equal(summary.fastestTtftMs, 64);
	assert.equal(summary.avgTtftMs, Math.round((180 + 64 + 92) / 3));
	assert.equal(summary.p95TtftMs, 180);
	assert.equal(summary.avgTotalMs, Math.round((1320 + 210 + 740) / 3));
	// Prior avg TTFT = (180 + 64) / 2 = 122; latest = 92 => (92 - 122)/122 = -24.6%
	assert.equal(summary.ttftDeltaPct, -24.6);

	const emptySummary = computeLatencySummary([]);
	assert.equal(emptySummary.count, 0);
	assert.equal(emptySummary.ttftDeltaPct, null);
});

test("buildLatencyHistogram and computeLatencyDistributionStats identify long-tail bottlenecks accurately", () => {
	const points = buildLatencyTrendSeries(LONG_TAIL_RUNS, "all");
	const totalStats = computeLatencyDistributionStats(points, "total");

	assert.equal(totalStats.count, 6);
	assert.ok(totalStats.p50Ms <= totalStats.p90Ms);
	assert.ok(totalStats.p90Ms <= totalStats.p95Ms);
	assert.ok(totalStats.p95Ms <= totalStats.p99Ms);
	assert.equal(totalStats.maxMs, 1680);
	assert.equal(totalStats.bottleneckSeverity, "long-tail");
	assert.ok(totalStats.tailCount >= 1);
	assert.equal(totalStats.tailRuns[0].id, "run-6");

	const totalBuckets = buildLatencyHistogram(points, "total", 6);
	assert.ok(totalBuckets.length >= 3);
	const totalCounted = totalBuckets.reduce((sum, b) => sum + b.count, 0);
	assert.equal(totalCounted, points.length);
	assert.ok(totalBuckets.some((b) => b.isTail && b.count > 0));
	assert.ok(totalBuckets.some((b) => b.containsP95));

	const ttftBuckets = buildLatencyHistogram(points, "ttft", 5);
	const ttftCounted = ttftBuckets.reduce((sum, b) => sum + b.count, 0);
	assert.equal(ttftCounted, points.length);

	assert.deepEqual(buildLatencyHistogram([], "total"), []);
	assert.equal(computeLatencyDistributionStats([], "ttft").count, 0);
});

test("HF_HARDWARE_PROFILES and HF_BRAND_REFERENCE expose official URLs and hardware specs", () => {
	assert.equal(HF_BRAND_REFERENCE.hardwareUrl, "https://huggingface.co/hardware");
	assert.equal(HF_BRAND_REFERENCE.url, "https://huggingface.co/brand");
	assert.equal(HF_BRAND_REFERENCE.docsUrl, "https://huggingface.co/docs");
	assert.equal(HF_BRAND_REFERENCE.sunshineYellow, "#FFD21E");
	assert.ok(HF_HARDWARE_PROFILES.length >= 5);
	for (const hw of HF_HARDWARE_PROFILES) {
		assert.ok(hw.vramGb > 0);
		assert.ok(hw.targetTtftMs > 0);
		assert.ok(hw.targetTokPerSec > 0);
	}
});

test("local vs hosted serving mode filter isolates variance and counts accurately", () => {
	const mixedRuns: HfInferenceRun[] = [
		{ ...SAMPLE_RUNS[0], liveUpstream: true },
		{ ...SAMPLE_RUNS[1], liveUpstream: true },
		{ ...SAMPLE_RUNS[2], liveUpstream: false },
	];

	const counts = getServingModeFilterCounts(mixedRuns);
	assert.equal(counts.all, 3);
	assert.equal(counts.local, 1);
	assert.equal(counts.hosted, 2);
	assert.equal(counts["inference-providers"], 1);
	assert.equal(counts["inference-endpoints"], 1);
	assert.equal(counts["tei-embeddings"], 1);

	const localSeries = buildLatencyTrendSeries(mixedRuns, "local");
	const hostedSeries = buildLatencyTrendSeries(mixedRuns, "hosted");
	assert.deepEqual(
		localSeries.map((p) => p.id),
		["run-2"],
	);
	assert.deepEqual(
		hostedSeries.map((p) => p.id),
		["run-1", "run-3"],
	);

	const variance = computeLocalVsHostedVariance(mixedRuns);
	assert.equal(variance.localCount, 1);
	assert.equal(variance.hostedCount, 2);
	assert.equal(variance.localAvgTotalMs, 210);
	assert.equal(variance.hostedAvgTotalMs, Math.round((1320 + 740) / 2));
	assert.equal(variance.fasterOrigin, "local");
	assert.equal(variance.varianceGapMs, variance.hostedAvgTotalMs - 210);
	assert.equal(SERVING_MODE_FILTER_OPTIONS.length, 6);
});
