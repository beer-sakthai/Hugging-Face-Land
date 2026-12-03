import test from "node:test";
import assert from "node:assert/strict";
import {
	computeBatchPipelineMetrics,
	computeDataflowLatencyCycles,
	DEFAULT_BATCH_CONFIG,
	generateGroundedDesignDoc,
	HIGH_CONCURRENCY_PRESET,
	parseProtoSchema,
	PROTO_SCHEMA_FILES,
	RTL_MODULE_BLOCKS,
	verifyDocContractAccuracy,
} from "./architectureEngine";

test("high-concurrency batch preset cuts multi-hour sequential timeout down to minutes", () => {
	const sequential = computeBatchPipelineMetrics(DEFAULT_BATCH_CONFIG);
	const highConcurrency = computeBatchPipelineMetrics(HIGH_CONCURRENCY_PRESET);

	assert.equal(sequential.exceedsTimeout, true);
	assert.ok(
		sequential.totalRuntimeMinutes >= 60,
		`Expected sequential runtime >= 60m, got ${sequential.totalRuntimeMinutes}m`,
	);

	assert.equal(highConcurrency.exceedsTimeout, false);
	assert.ok(
		highConcurrency.totalRuntimeMinutes < 10,
		`Expected high-concurrency runtime < 10m, got ${highConcurrency.totalRuntimeMinutes}m`,
	);
	assert.ok(highConcurrency.speedupVsSequential >= 15);
	assert.equal(highConcurrency.partitions.length, HIGH_CONCURRENCY_PRESET.partitionCount);
});

test("RTL dataflow path computes cumulative cycle latency across connected sub-blocks", () => {
	const computePath = computeDataflowLatencyCycles("activation-compute");
	assert.equal(computePath.blocks.length, 6);
	assert.equal(computePath.totalCycles, 8 + 3 + 16 + 6 + 5 + 22);

	const prefetchPath = computeDataflowLatencyCycles("weight-prefetch");
	assert.equal(prefetchPath.blocks.length, 4);
	assert.ok(prefetchPath.totalCycles > 0);
	assert.ok(RTL_MODULE_BLOCKS.every((b) => b.ports.length > 0));
});

test("parseProtoSchema extracts RPCs and messages accurately from protobuf definitions", () => {
	const batchProto = PROTO_SCHEMA_FILES[0];
	const parsed = parseProtoSchema(batchProto.source);

	assert.equal(parsed.rpcs.length, 2);
	assert.equal(parsed.rpcs[0].name, "SubmitPartitionBatch");
	assert.equal(parsed.rpcs[0].requestType, "PartitionBatchRequest");
	assert.equal(parsed.rpcs[0].responseType, "BatchLeaseAck");
	assert.equal(parsed.messages.length, 3);
	assert.ok(parsed.messages[0].fields.includes("partition_id"));
});

test("generateGroundedDesignDoc achieves 100% contract symbol accuracy against selected protobuf schemas", () => {
	const schemaIds = ["proto-batch-pipeline", "proto-accel-telemetry"];
	const draft = generateGroundedDesignDoc({
		title: "Unified Batch & Telemetry Spec",
		templateId: "batch-migration",
		schemaIds,
		customContext: "Targeting 32 partitions at 12M events/day.",
	});

	const combined = `${draft.overview}\n${draft.architectureNotes}\n${draft.contractSection}\n${draft.rolloutPlan}`;
	const check = verifyDocContractAccuracy(combined, schemaIds);

	assert.equal(check.accuracyPct, 100);
	assert.ok(check.totalIndexedSymbols >= 8);
	assert.ok(combined.includes("SubmitPartitionBatch"));
	assert.ok(combined.includes("StreamBlockCounters"));
});
