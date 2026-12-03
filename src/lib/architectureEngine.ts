import type {
	BatchExecutionMode,
	BatchPartitionMetric,
	BatchPipelineConfig,
	BatchPipelineSummary,
	EngineeringDesignDoc,
	ParsedProtoSummary,
	ProtoSchemaFile,
	RtlConnection,
	RtlDataflowPath,
	RtlModuleBlock,
} from "../types";

export const DEFAULT_BATCH_CONFIG: BatchPipelineConfig = {
	eventsPerDayMillions: 12,
	partitionCount: 32,
	executionMode: "sequential",
	concurrencyWorkers: 2,
	batchSize: 100,
};

export const HIGH_CONCURRENCY_PRESET: BatchPipelineConfig = {
	eventsPerDayMillions: 12,
	partitionCount: 32,
	executionMode: "high-concurrency-batch",
	concurrencyWorkers: 24,
	batchSize: 2500,
};

function modeEfficiencyFactor(mode: BatchExecutionMode): number {
	switch (mode) {
		case "sequential":
			return 1;
		case "micro-batch":
			return 3.4;
		case "high-concurrency-batch":
			return 7.8;
	}
}

export function formatDurationMinutes(minutes: number): string {
	if (minutes < 1) {
		const secs = Math.max(1, Math.round(minutes * 60));
		return `${secs}s`;
	}
	if (minutes < 60) {
		const wholeMin = Math.floor(minutes);
		const secs = Math.round((minutes - wholeMin) * 60);
		return secs === 0 ? `${wholeMin}m` : `${wholeMin}m ${secs}s`;
	}
	const hours = Math.floor(minutes / 60);
	const remMinutes = Math.round(minutes % 60);
	return remMinutes === 0 ? `${hours}h` : `${hours}h ${remMinutes}m`;
}

export function computeBatchPipelineMetrics(
	config: BatchPipelineConfig,
): BatchPipelineSummary {
	const totalEvents = Math.max(1, config.eventsPerDayMillions) * 1_000_000;
	const partitionCount = Math.max(4, Math.min(64, Math.round(config.partitionCount)));
	const workers = Math.max(1, Math.min(32, Math.round(config.concurrencyWorkers)));
	const batchSize = Math.max(50, Math.min(5000, Math.round(config.batchSize)));

	// Effective concurrency cannot exceed partition count
	const effectiveParallelism = Math.min(workers, partitionCount);

	// Per-worker throughput grows sublinearly with batch amortization + execution engine efficiency
	const batchAmortization = 1 + Math.log10(batchSize / 50) * 1.35;
	const baseEventsPerWorkerSec = 680;
	const perWorkerThroughput =
		baseEventsPerWorkerSec *
		modeEfficiencyFactor(config.executionMode) *
		batchAmortization;

	const aggregateThroughput = Math.round(
		perWorkerThroughput * effectiveParallelism,
	);

	// Deterministic partition skew profile (some hot keys on partitions 3, 11, 22)
	const basePerPartition = totalEvents / partitionCount;
	const partitions: BatchPartitionMetric[] = [];
	let totalPartitionWorkSec = 0;
	let maxPartitionSec = 0;
	let bottleneckPartitionId = 0;

	for (let i = 0; i < partitionCount; i++) {
		const skewWave =
			config.executionMode === "high-concurrency-batch"
				? 1 + (((i * 7) % 5) - 2) * 0.04
				: 1 + (((i * 11) % 7) - 3) * 0.09;
		const eventsCount = Math.round(basePerPartition * skewWave);
		const estimatedSeconds = Math.max(
			1,
			Math.round(eventsCount / perWorkerThroughput),
		);
		totalPartitionWorkSec += estimatedSeconds;
		if (estimatedSeconds > maxPartitionSec) {
			maxPartitionSec = estimatedSeconds;
			bottleneckPartitionId = i;
		}
		partitions.push({
			partitionId: i,
			eventsCount,
			estimatedSeconds,
			utilizationPct: 0,
			skewFactor: Number(skewWave.toFixed(2)),
		});
	}

	for (const part of partitions) {
		part.utilizationPct = Math.min(
			100,
			Math.round((part.estimatedSeconds / Math.max(1, maxPartitionSec)) * 100),
		);
	}

	// Wall-clock runtime accounts for scheduling waves across effectiveParallelism + tail bottleneck
	const waveRuntimeSec =
		totalPartitionWorkSec / effectiveParallelism +
		(config.executionMode === "sequential" ? maxPartitionSec * 0.45 : maxPartitionSec * 0.15);

	const totalRuntimeMinutes = Number((waveRuntimeSec / 60).toFixed(2));

	// Baseline sequential single-batch runtime for speedup comparison
	const seqPerWorker = baseEventsPerWorkerSec * (1 + Math.log10(100 / 50) * 1.35);
	const seqMinutes = totalEvents / (seqPerWorker * 2) / 60;
	const speedupVsSequential = Number(
		Math.max(1, seqMinutes / Math.max(0.05, totalRuntimeMinutes)).toFixed(1),
	);

	const slaTargetMinutes = 15;

	return {
		totalRuntimeMinutes,
		formattedRuntime: formatDurationMinutes(totalRuntimeMinutes),
		throughputEventsPerSec: aggregateThroughput,
		slaTargetMinutes,
		exceedsTimeout: totalRuntimeMinutes > slaTargetMinutes,
		speedupVsSequential,
		bottleneckPartitionId,
		partitions,
	};
}

export const RTL_MODULE_BLOCKS: RtlModuleBlock[] = [
	{
		id: "host-dma",
		name: "Host DMA Engine",
		shortName: "Host DMA",
		repoPath: "accel-rtl/io/host_dma_engine.sv",
		clockGhz: 1.0,
		pipelineCycles: 8,
		category: "ingress",
		summary:
			"Streams tensor descriptors and input tiles from PCIe Gen5 host memory into on-chip scratchpad banks with scatter-gather burst coalescing.",
		responsibilities: [
			"Decodes 64-byte DMA ring descriptors from host submission queue",
			"Maintains 16 outstanding AXI4 read/write burst transactions",
			"Asserts fence completion interrupts back to host driver",
		],
		ports: [
			{
				name: "pcie_rx_axis",
				direction: "in",
				widthBits: 512,
				bus: "data",
				protocol: "AXI4-Stream",
				peerBlockId: "sram-bank",
			},
			{
				name: "desc_cmd_if",
				direction: "out",
				widthBits: 128,
				bus: "control",
				protocol: "Valid/Ready",
				peerBlockId: "cmd-scheduler",
			},
			{
				name: "dma_sram_wr",
				direction: "out",
				widthBits: 512,
				bus: "memory",
				protocol: "Tile-Link",
				peerBlockId: "sram-bank",
			},
		],
		gridX: 0,
		gridY: 0,
	},
	{
		id: "cmd-scheduler",
		name: "Instruction Fetch & Scheduler",
		shortName: "Cmd Scheduler",
		repoPath: "accel-rtl/ctrl/cmd_dispatch_arb.sv",
		clockGhz: 1.25,
		pipelineCycles: 4,
		category: "control",
		summary:
			"Resolves scoreboard hazards across concurrent DMA, systolic compute, and vector post-processing queues so sub-blocks overlap without stalls.",
		responsibilities: [
			"Tracks read-after-write tile barriers across 8 SRAM bank slots",
			"Issues micro-op packets to systolic array and vector ALU",
			"Exposes live stall and utilization counters over APB CSR bus",
		],
		ports: [
			{
				name: "desc_cmd_if",
				direction: "in",
				widthBits: 128,
				bus: "control",
				protocol: "Valid/Ready",
				peerBlockId: "host-dma",
			},
			{
				name: "mat_uop_issue",
				direction: "out",
				widthBits: 96,
				bus: "control",
				protocol: "Credit-Flow",
				peerBlockId: "systolic-core",
			},
			{
				name: "vec_uop_issue",
				direction: "out",
				widthBits: 64,
				bus: "control",
				protocol: "Credit-Flow",
				peerBlockId: "vector-post",
			},
		],
		gridX: 1,
		gridY: 0,
	},
	{
		id: "sram-bank",
		name: "SRAM Scratchpad Bank (32 MB)",
		shortName: "SRAM Bank",
		repoPath: "accel-rtl/mem/sram_double_buf_bank.sv",
		clockGhz: 1.25,
		pipelineCycles: 3,
		category: "memory",
		summary:
			"Double-buffered on-chip SRAM partitioned into 16 conflict-free banks feeding activations and weights simultaneously to the systolic array.",
		responsibilities: [
			"Supports ping-pong buffering so DMA loads overlap active GEMM tiles",
			"Provides 1024-bit wide read ports for systolic weight/activation feeders",
			"Arbitrates writeback channels from Vector Post-Processor and HBM3",
		],
		ports: [
			{
				name: "dma_sram_wr",
				direction: "in",
				widthBits: 512,
				bus: "memory",
				protocol: "Tile-Link",
				peerBlockId: "host-dma",
			},
			{
				name: "act_tile_rd",
				direction: "out",
				widthBits: 1024,
				bus: "data",
				protocol: "Valid/Ready",
				peerBlockId: "systolic-core",
			},
			{
				name: "hbm_fill_if",
				direction: "inout",
				widthBits: 512,
				bus: "memory",
				protocol: "AXI4",
				peerBlockId: "noc-ring",
			},
		],
		gridX: 0,
		gridY: 1,
	},
	{
		id: "systolic-core",
		name: "Systolic Matrix Core (128x128)",
		shortName: "Systolic Core",
		repoPath: "accel-rtl/core/systolic_array_top.sv",
		clockGhz: 1.25,
		pipelineCycles: 16,
		category: "compute",
		summary:
			"Weight-stationary 128x128 FP8/BF16 MAC array executing dense matrix multiplication with staggered diagonal skew buffers.",
		responsibilities: [
			"Streams BF16 activations west-to-east across 128 processing element rows",
			"Accumulates FP32 partial sums north-to-south into drain FIFOs",
			"Gates idle columns automatically on sparse tile masks",
		],
		ports: [
			{
				name: "act_tile_rd",
				direction: "in",
				widthBits: 1024,
				bus: "data",
				protocol: "Valid/Ready",
				peerBlockId: "sram-bank",
			},
			{
				name: "mat_uop_issue",
				direction: "in",
				widthBits: 96,
				bus: "control",
				protocol: "Credit-Flow",
				peerBlockId: "cmd-scheduler",
			},
			{
				name: "psum_drain_bus",
				direction: "out",
				widthBits: 1024,
				bus: "data",
				protocol: "AXI4-Stream",
				peerBlockId: "vector-post",
			},
		],
		gridX: 1,
		gridY: 1,
	},
	{
		id: "vector-post",
		name: "Vector Post-Processor",
		shortName: "Vector ALU",
		repoPath: "accel-rtl/core/vector_epilogue_unit.sv",
		clockGhz: 1.25,
		pipelineCycles: 6,
		category: "compute",
		summary:
			"Applies fused bias add, RMSNorm, GeLU activation, and FP8 requantization directly on partial sums draining from the systolic core.",
		responsibilities: [
			"Eliminates extra SRAM round-trips via fused elementwise epilogue",
			"Packs quantized output tensors for NoC ring writeback",
			"Reports overflow/NaN telemetry flags to Command Scheduler",
		],
		ports: [
			{
				name: "psum_drain_bus",
				direction: "in",
				widthBits: 1024,
				bus: "data",
				protocol: "AXI4-Stream",
				peerBlockId: "systolic-core",
			},
			{
				name: "vec_uop_issue",
				direction: "in",
				widthBits: 64,
				bus: "control",
				protocol: "Credit-Flow",
				peerBlockId: "cmd-scheduler",
			},
			{
				name: "vec_wb_noc",
				direction: "out",
				widthBits: 512,
				bus: "data",
				protocol: "AXI4-Stream",
				peerBlockId: "noc-ring",
			},
		],
		gridX: 2,
		gridY: 1,
	},
	{
		id: "noc-ring",
		name: "NoC Ring Interconnect",
		shortName: "NoC Ring",
		repoPath: "accel-rtl/interconnect/bi_dir_ring_noc.sv",
		clockGhz: 1.25,
		pipelineCycles: 5,
		category: "memory",
		summary:
			"Bidirectional 512-bit credit-based ring fabric routing cacheline transfers between SRAM banks, Vector ALU writebacks, and HBM3 channels.",
		responsibilities: [
			"Routes shortest-hop clockwise/counter-clockwise flits without deadlock",
			"Enforces QoS priority lanes for weight prefetch vs writeback bursts",
			"Coalesces 64-byte beats into full HBM3 page bursts",
		],
		ports: [
			{
				name: "vec_wb_noc",
				direction: "in",
				widthBits: 512,
				bus: "data",
				protocol: "AXI4-Stream",
				peerBlockId: "vector-post",
			},
			{
				name: "hbm_fill_if",
				direction: "inout",
				widthBits: 512,
				bus: "memory",
				protocol: "AXI4",
				peerBlockId: "sram-bank",
			},
			{
				name: "hbm_ch_axi",
				direction: "inout",
				widthBits: 512,
				bus: "memory",
				protocol: "AXI4-HBM",
				peerBlockId: "hbm-ctrl",
			},
		],
		gridX: 1,
		gridY: 2,
	},
	{
		id: "hbm-ctrl",
		name: "HBM3 Memory Controller",
		shortName: "HBM3 Ctrl",
		repoPath: "accel-rtl/mem/hbm3_channel_ctrl.sv",
		clockGhz: 1.0,
		pipelineCycles: 22,
		category: "memory",
		summary:
			"Manages 8 pseudo-channels of off-chip HBM3 storage with out-of-order row-hit scheduling and inline ECC protection.",
		responsibilities: [
			"Reorders read/write commands to maximize open-page row buffer hits",
			"Performs single-bit ECC correction and double-bit error logging",
			"Streams large model weights into SRAM banks via NoC Ring",
		],
		ports: [
			{
				name: "hbm_ch_axi",
				direction: "inout",
				widthBits: 512,
				bus: "memory",
				protocol: "AXI4-HBM",
				peerBlockId: "noc-ring",
			},
		],
		gridX: 2,
		gridY: 2,
	},
];

export const RTL_CONNECTIONS: RtlConnection[] = [
	{
		id: "c-dma-sched",
		fromId: "host-dma",
		toId: "cmd-scheduler",
		bus: "control",
		label: "128b Descriptors",
		bandwidthGBs: 32,
	},
	{
		id: "c-dma-sram",
		fromId: "host-dma",
		toId: "sram-bank",
		bus: "memory",
		label: "512b Tile-Link",
		bandwidthGBs: 128,
	},
	{
		id: "c-sched-sys",
		fromId: "cmd-scheduler",
		toId: "systolic-core",
		bus: "control",
		label: "96b Matrix uOps",
		bandwidthGBs: 24,
	},
	{
		id: "c-sched-vec",
		fromId: "cmd-scheduler",
		toId: "vector-post",
		bus: "control",
		label: "64b Vector uOps",
		bandwidthGBs: 16,
	},
	{
		id: "c-sram-sys",
		fromId: "sram-bank",
		toId: "systolic-core",
		bus: "data",
		label: "1024b Act/Wgt",
		bandwidthGBs: 640,
	},
	{
		id: "c-sys-vec",
		fromId: "systolic-core",
		toId: "vector-post",
		bus: "data",
		label: "1024b FP32 pSum",
		bandwidthGBs: 640,
	},
	{
		id: "c-vec-noc",
		fromId: "vector-post",
		toId: "noc-ring",
		bus: "data",
		label: "512b Quantized WB",
		bandwidthGBs: 320,
	},
	{
		id: "c-noc-sram",
		fromId: "noc-ring",
		toId: "sram-bank",
		bus: "memory",
		label: "512b Fill/WB",
		bandwidthGBs: 320,
	},
	{
		id: "c-noc-hbm",
		fromId: "noc-ring",
		toId: "hbm-ctrl",
		bus: "memory",
		label: "512b AXI4-HBM",
		bandwidthGBs: 460,
	},
];

export const RTL_DATAFLOW_PATHS: RtlDataflowPath[] = [
	{
		id: "activation-compute",
		name: "Activation Compute Path",
		description:
			"Host DMA loads input tile into SRAM, Systolic Core runs 128x128 GEMM, Vector ALU applies fused RMSNorm+GeLU, and NoC writes back to HBM3.",
		blockIds: ["host-dma", "sram-bank", "systolic-core", "vector-post", "noc-ring", "hbm-ctrl"],
	},
	{
		id: "weight-prefetch",
		name: "Weight Prefetch Path",
		description:
			"HBM3 streams quantized weight tiles over the NoC Ring into the inactive ping-pong SRAM bank ahead of systolic execution.",
		blockIds: ["hbm-ctrl", "noc-ring", "sram-bank", "systolic-core"],
	},
	{
		id: "control-dispatch",
		name: "Command Dispatch & Hazard Sync",
		description:
			"Host DMA submits descriptor packets to Instruction Scheduler, which dispatches synchronized micro-ops to Systolic Core and Vector ALU.",
		blockIds: ["host-dma", "cmd-scheduler", "systolic-core", "vector-post"],
	},
];

export function computeDataflowLatencyCycles(pathId: string): {
	totalCycles: number;
	blocks: RtlModuleBlock[];
} {
	const path = RTL_DATAFLOW_PATHS.find((p) => p.id === pathId);
	if (!path) return { totalCycles: 0, blocks: [] };
	const blocks = path.blockIds
		.map((id) => RTL_MODULE_BLOCKS.find((b) => b.id === id))
		.filter((b): b is RtlModuleBlock => Boolean(b));
	const totalCycles = blocks.reduce((sum, b) => sum + b.pipelineCycles, 0);
	return { totalCycles, blocks };
}

export const PROTO_SCHEMA_FILES: ProtoSchemaFile[] = [
	{
		id: "proto-batch-pipeline",
		filename: "batch_pipeline.proto",
		serviceName: "BatchIngestCoordinator",
		packageName: "patchline.pipeline.v2",
		ownerTeam: "Data Pipelines",
		source: `syntax = "proto3";
package patchline.pipeline.v2;

service BatchIngestCoordinator {
  rpc SubmitPartitionBatch(PartitionBatchRequest) returns (BatchLeaseAck);
  rpc ReportPartitionProgress(PartitionCheckpoint) returns (CheckpointAck);
}

message PartitionBatchRequest {
  string job_id = 1;
  uint32 partition_id = 2;
  uint32 batch_size = 3;
  uint32 max_concurrency = 4;
  repeated bytes encoded_events = 5;
}

message BatchLeaseAck {
  string lease_token = 1;
  uint64 expires_at_ms = 2;
  uint32 assigned_worker_slot = 3;
}

message PartitionCheckpoint {
  string job_id = 1;
  uint32 partition_id = 2;
  uint64 committed_offset = 3;
  uint32 p95_batch_ms = 4;
}`,
	},
	{
		id: "proto-patch-orchestrator",
		filename: "patch_orchestrator.proto",
		serviceName: "PatchStateMachineService",
		packageName: "patchline.security.v3",
		ownerTeam: "Platform Security",
		source: `syntax = "proto3";
package patchline.security.v3;

service PatchStateMachineService {
  rpc StartPatchRun(StartPatchRunRequest) returns (PatchRunSnapshot);
  rpc SubmitPromotionGate(PromotionGateDecision) returns (PatchRunSnapshot);
}

message StartPatchRunRequest {
  string service_id = 1;
  string cve_id = 2;
  uint32 canary_percent = 3;
  bool require_secops_gate = 4;
}

message PromotionGateDecision {
  string instance_id = 1;
  bool approved = 2;
  string reviewer_identity = 3;
  string audit_note = 4;
}

message PatchRunSnapshot {
  string instance_id = 1;
  string current_step = 2;
  string rollout_phase = 3;
  string image_digest = 4;
}`,
	},
	{
		id: "proto-accel-telemetry",
		filename: "accel_telemetry.proto",
		serviceName: "AcceleratorTelemetryService",
		packageName: "patchline.hardware.v1",
		ownerTeam: "Silicon Systems",
		source: `syntax = "proto3";
package patchline.hardware.v1;

service AcceleratorTelemetryService {
  rpc StreamBlockCounters(CounterSubscribeRequest) returns (stream RtlBlockSample);
  rpc FetchDataflowTopology(TopologyQuery) returns (TopologySnapshot);
}

message CounterSubscribeRequest {
  string device_id = 1;
  repeated string rtl_block_ids = 2;
  uint32 sample_interval_ms = 3;
}

message RtlBlockSample {
  string rtl_block_id = 1;
  uint64 active_cycles = 2;
  uint64 stall_cycles = 3;
  float noc_bandwidth_gbs = 4;
}`,
	},
];

export function parseProtoSchema(source: string): ParsedProtoSummary {
	const rpcs: ParsedProtoSummary["rpcs"] = [];
	const messages: ParsedProtoSummary["messages"] = [];

	const rpcRegex =
		/rpc\s+(\w+)\s*\(\s*(?:stream\s+)?(\w+)\s*\)\s*returns\s*\(\s*(?:stream\s+)?(\w+)\s*\)/g;
	let rpcMatch = rpcRegex.exec(source);
	while (rpcMatch) {
		rpcs.push({
			name: rpcMatch[1],
			requestType: rpcMatch[2],
			responseType: rpcMatch[3],
		});
		rpcMatch = rpcRegex.exec(source);
	}

	const msgRegex = /message\s+(\w+)\s*\{([^}]*)\}/g;
	let msgMatch = msgRegex.exec(source);
	while (msgMatch) {
		const fieldLines = msgMatch[2]
			.split("\n")
			.map((l) => l.trim())
			.filter((l) => l && !l.startsWith("//"))
			.map((l) => {
				const parts = l.replace(/;$/, "").split(/\s+/);
				const eqIdx = parts.indexOf("=");
				return eqIdx > 0 ? parts[eqIdx - 1] : parts[1] ?? l;
			});
		messages.push({
			name: msgMatch[1],
			fields: fieldLines,
		});
		msgMatch = msgRegex.exec(source);
	}

	return { rpcs, messages };
}

export function verifyDocContractAccuracy(
	docText: string,
	selectedSchemaIds: string[],
): {
	matchedSymbols: string[];
	totalIndexedSymbols: number;
	accuracyPct: number;
} {
	const schemas = PROTO_SCHEMA_FILES.filter((s) =>
		selectedSchemaIds.includes(s.id),
	);
	const allSymbols = schemas.flatMap((schema) => {
		const parsed = parseProtoSchema(schema.source);
		return [
			schema.serviceName,
			...parsed.rpcs.map((r) => r.name),
			...parsed.messages.map((m) => m.name),
		];
	});

	const uniqueSymbols = Array.from(new Set(allSymbols));
	const matchedSymbols = uniqueSymbols.filter((sym) => docText.includes(sym));
	const accuracyPct =
		uniqueSymbols.length === 0
			? 100
			: Math.round((matchedSymbols.length / uniqueSymbols.length) * 100);

	return {
		matchedSymbols,
		totalIndexedSymbols: uniqueSymbols.length,
		accuracyPct,
	};
}

export function generateGroundedDesignDoc(params: {
	title: string;
	templateId: string;
	schemaIds: string[];
	customContext?: string;
}): Pick<
	EngineeringDesignDoc,
	"overview" | "architectureNotes" | "contractSection" | "rolloutPlan"
> {
	const schemas = PROTO_SCHEMA_FILES.filter((s) =>
		params.schemaIds.includes(s.id),
	);
	const effectiveSchemas =
		schemas.length > 0 ? schemas : [PROTO_SCHEMA_FILES[0]];

	const contractLines: string[] = [];
	const serviceNames: string[] = [];

	for (const schema of effectiveSchemas) {
		const parsed = parseProtoSchema(schema.source);
		serviceNames.push(`${schema.serviceName} (${schema.filename})`);
		contractLines.push(
			`Service ${schema.serviceName} [${schema.packageName}]:`,
		);
		for (const rpc of parsed.rpcs) {
			contractLines.push(
				`  - rpc ${rpc.name}(${rpc.requestType}) -> ${rpc.responseType}`,
			);
		}
		for (const msg of parsed.messages) {
			contractLines.push(
				`  - message ${msg.name} { ${msg.fields.join(", ")} }`,
			);
		}
	}

	const contextSentence = params.customContext?.trim()
		? ` Context note: ${params.customContext.trim()}`
		: "";

	const overview =
		params.templateId === "batch-migration"
			? `Eliminates multi-hour partition timeout failures by migrating event ingestion to a high-concurrency batch pool grounded in ${serviceNames.join(", ")}.${contextSentence}`
			: params.templateId === "accel-telemetry"
				? `Standardizes custom accelerator RTL block counter collection and dataflow topology reporting across ${serviceNames.join(", ")}.${contextSentence}`
				: `Defines the production rollout architecture and interface invariants across ${serviceNames.join(", ")} for zero-downtime team review.${contextSentence}`;

	const architectureNotes =
		params.templateId === "batch-migration"
			? `Workers acquire bounded partition leases via SubmitPartitionBatch with configurable batch_size and max_concurrency, flushing committed_offset checkpoints after each batch window so tail partitions finish in minutes instead of hours.`
			: params.templateId === "accel-telemetry"
				? `Telemetry collectors subscribe to per-block active_cycles, stall_cycles, and noc_bandwidth_gbs counters from the Command Scheduler CSR bus and correlate them with the live RTL block topology graph.`
				: `All state transitions remain idempotent across retries. Service interfaces use explicit protobuf message contracts so backend pipeline adapters and frontend consumers evolve in lockstep without breaking existing workflows.`;

	const rolloutPlan = [
		"1. Land protobuf contract updates and dual-read compatibility tests first (PR #1).",
		"2. Enable shadow traffic verification against production partitions with 15-minute SLA alerting (PR #2).",
		"3. Promote high-concurrency worker pool across all partitions behind canary error-budget guardrails (PR #3).",
	].join("\n");

	return {
		overview,
		architectureNotes,
		contractSection: contractLines.join("\n"),
		rolloutPlan,
	};
}

export const INITIAL_DESIGN_DOCS: EngineeringDesignDoc[] = [
	(() => {
		const generated = generateGroundedDesignDoc({
			title: "High-Concurrency Partitioned Batch Ingestion RFC",
			templateId: "batch-migration",
			schemaIds: ["proto-batch-pipeline", "proto-patch-orchestrator"],
		});
		return {
			id: "doc-batch-rfc-01",
			title: "High-Concurrency Partitioned Batch Ingestion RFC",
			templateId: "batch-migration",
			schemaIds: ["proto-batch-pipeline", "proto-patch-orchestrator"],
			author: "Elena Park",
			status: "in-review",
			updatedAt: "2026-11-30T11:20:00Z",
			...generated,
			comments: [
				{
					id: "cmt-1",
					author: "Marcus Chen",
					role: "Staff Data Engineer",
					body: "Verified PartitionBatchRequest and BatchLeaseAck fields match batch_pipeline.proto v2. Ready to approve once backpressure limit is noted.",
					createdAt: "2026-11-30T11:32:00Z",
				},
			],
		};
	})(),
	(() => {
		const generated = generateGroundedDesignDoc({
			title: "Custom Accelerator RTL Telemetry & Dataflow Indexing RFC",
			templateId: "accel-telemetry",
			schemaIds: ["proto-accel-telemetry"],
		});
		return {
			id: "doc-accel-rfc-02",
			title: "Custom Accelerator RTL Telemetry & Dataflow Indexing RFC",
			templateId: "accel-telemetry",
			schemaIds: ["proto-accel-telemetry"],
			author: "Devon Patel",
			status: "approved",
			updatedAt: "2026-11-29T16:45:00Z",
			...generated,
			comments: [
				{
					id: "cmt-2",
					author: "Priya Nair",
					role: "Silicon Architect",
					body: "Signal widths and StreamBlockCounters payload match accel_telemetry.proto. Approved for firmware integration.",
					createdAt: "2026-11-29T17:10:00Z",
				},
			],
		};
	})(),
];
