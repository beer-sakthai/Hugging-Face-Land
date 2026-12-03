import { useMemo } from "react";
import { RotateCcw, Zap } from "lucide-react";
import {
	computeBatchPipelineMetrics,
	DEFAULT_BATCH_CONFIG,
	HIGH_CONCURRENCY_PRESET,
} from "../lib/architectureEngine";
import type { BatchExecutionMode, BatchPipelineConfig } from "../types";

interface BatchPartitionTunerProps {
	config: BatchPipelineConfig;
	onChangeConfig: (next: BatchPipelineConfig) => Promise<void>;
}

const EXECUTION_MODES: Array<{
	id: BatchExecutionMode;
	label: string;
	hint: string;
}> = [
	{
		id: "sequential",
		label: "Sequential Row-by-Row",
		hint: "Single-record commits with narrow worker pool (hits multi-hour timeouts)",
	},
	{
		id: "micro-batch",
		label: "Micro-Batch Workers",
		hint: "Moderate buffered writes with partition-level leases",
	},
	{
		id: "high-concurrency-batch",
		label: "High-Concurrency Batch",
		hint: "Parallel partition workers with large coalesced batch flushes",
	},
];

export function BatchPartitionTuner({
	config,
	onChangeConfig,
}: BatchPartitionTunerProps) {
	const summary = useMemo(
		() => computeBatchPipelineMetrics(config),
		[config],
	);

	const updateField = (patch: Partial<BatchPipelineConfig>) => {
		void onChangeConfig({ ...config, ...patch });
	};

	const activeModeMeta = EXECUTION_MODES.find(
		(m) => m.id === config.executionMode,
	);

	return (
		<div className="space-y-6">
			{/* Action strip for comparing baseline timeout vs optimized batch preset */}
			<div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div>
					<h2 className="text-base font-semibold text-slate-900">
						Partitioned Event Pipeline Concurrency Tuner
					</h2>
					<p className="text-xs text-slate-600 mt-0.5">
						Tune worker concurrency and batch sizing across{" "}
						<span className="font-mono tabular-nums">
							{config.partitionCount}
						</span>{" "}
						partitions processing{" "}
						<span className="font-mono tabular-nums">
							{config.eventsPerDayMillions}M
						</span>{" "}
						events/day.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2.5">
					<button
						type="button"
						onClick={() => void onChangeConfig({ ...DEFAULT_BATCH_CONFIG })}
						className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
					>
						<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Sequential Baseline</span>
					</button>
					<button
						type="button"
						onClick={() =>
							void onChangeConfig({
								...HIGH_CONCURRENCY_PRESET,
								eventsPerDayMillions: config.eventsPerDayMillions,
								partitionCount: config.partitionCount,
							})
						}
						className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
					>
						<Zap className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Apply High-Concurrency Batch Preset</span>
					</button>
				</div>
			</div>

			{/* 4-column performance KPI bar */}
			<section
				aria-label="Batch pipeline runtime metrics"
				className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4"
			>
				<div className="p-5 border-b border-r border-slate-200 lg:border-b-0">
					<p className="text-xs font-medium text-slate-500">
						Estimated Wall-Clock Runtime
					</p>
					<p
						data-testid="batch-runtime-value"
						className={`mt-2 text-2xl font-bold font-mono tabular-nums ${
							summary.exceedsTimeout ? "text-red-700" : "text-emerald-700"
						}`}
					>
						{summary.formattedRuntime}
					</p>
					<p
						className={`mt-1 text-xs font-medium ${
							summary.exceedsTimeout ? "text-red-700" : "text-emerald-700"
						}`}
					>
						{summary.exceedsTimeout
							? `Exceeds ${summary.slaTargetMinutes}m SLA · Timeout Risk`
							: `Within ${summary.slaTargetMinutes}m SLA · Nominal`}
					</p>
				</div>

				<div className="p-5 border-b border-slate-200 lg:border-b-0 lg:border-r">
					<p className="text-xs font-medium text-slate-500">
						Aggregate Throughput
					</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						{summary.throughputEventsPerSec.toLocaleString()}
					</p>
					<p className="mt-1 text-xs text-slate-500">events / second</p>
				</div>

				<div className="p-5 border-r border-slate-200">
					<p className="text-xs font-medium text-slate-500">
						Speedup vs Sequential
					</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						{summary.speedupVsSequential.toFixed(1)}x
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{config.concurrencyWorkers} active workers ·{" "}
						{config.batchSize.toLocaleString()} batch
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Bottleneck Partition
					</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						P{String(summary.bottleneckPartitionId).padStart(2, "0")}
					</p>
					<p className="mt-1 text-xs text-slate-500 truncate">
						{activeModeMeta?.hint}
					</p>
				</div>
			</section>

			{/* Controls + Partition Skew Visualizer */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
				{/* Left: Tuning parameters */}
				<section
					aria-label="Pipeline execution tuning controls"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5"
				>
					<div>
						<p className="text-xs font-semibold text-slate-700 mb-2">
							Execution Architecture
						</p>
						<div
							role="group"
							aria-label="Batch execution mode"
							className="grid grid-cols-1 gap-2"
						>
							{EXECUTION_MODES.map((mode) => {
								const active = config.executionMode === mode.id;
								return (
									<button
										key={mode.id}
										type="button"
										onClick={() => updateField({ executionMode: mode.id })}
										className={`text-left px-3.5 py-2.5 rounded-lg border transition-colors cursor-pointer ${
											active
												? "bg-slate-900 text-white border-slate-900"
												: "bg-white text-slate-800 border-slate-200 hover:bg-slate-50"
										}`}
									>
										<p className="text-xs font-semibold">{mode.label}</p>
										<p
											className={`text-xs mt-0.5 ${
												active ? "text-slate-300" : "text-slate-500"
											}`}
										>
											{mode.hint}
										</p>
									</button>
								);
							})}
						</div>
					</div>

					<div className="space-y-4 pt-2 border-t border-slate-200">
						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label
									htmlFor="events-volume-slider"
									className="font-medium text-slate-700"
								>
									Daily Event Volume
								</label>
								<span className="font-mono font-semibold text-slate-900 tabular-nums">
									{config.eventsPerDayMillions}M / day
								</span>
							</div>
							<input
								id="events-volume-slider"
								type="range"
								min={2}
								max={30}
								step={1}
								value={config.eventsPerDayMillions}
								onChange={(e) =>
									updateField({ eventsPerDayMillions: Number(e.target.value) })
								}
								className="w-full accent-slate-900 cursor-pointer"
							/>
						</div>

						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label
									htmlFor="partition-count-slider"
									className="font-medium text-slate-700"
								>
									Partition Count
								</label>
								<span className="font-mono font-semibold text-slate-900 tabular-nums">
									{config.partitionCount} partitions
								</span>
							</div>
							<input
								id="partition-count-slider"
								type="range"
								min={8}
								max={64}
								step={4}
								value={config.partitionCount}
								onChange={(e) =>
									updateField({ partitionCount: Number(e.target.value) })
								}
								className="w-full accent-slate-900 cursor-pointer"
							/>
						</div>

						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label
									htmlFor="concurrency-workers-slider"
									className="font-medium text-slate-700"
								>
									Concurrent Worker Pool
								</label>
								<span className="font-mono font-semibold text-slate-900 tabular-nums">
									{config.concurrencyWorkers} workers
								</span>
							</div>
							<input
								id="concurrency-workers-slider"
								type="range"
								min={1}
								max={32}
								step={1}
								value={config.concurrencyWorkers}
								onChange={(e) =>
									updateField({ concurrencyWorkers: Number(e.target.value) })
								}
								className="w-full accent-slate-900 cursor-pointer"
							/>
						</div>

						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label
									htmlFor="batch-size-slider"
									className="font-medium text-slate-700"
								>
									Coalesced Batch Size
								</label>
								<span className="font-mono font-semibold text-slate-900 tabular-nums">
									{config.batchSize.toLocaleString()} events
								</span>
							</div>
							<input
								id="batch-size-slider"
								type="range"
								min={100}
								max={5000}
								step={100}
								value={config.batchSize}
								onChange={(e) =>
									updateField({ batchSize: Number(e.target.value) })
								}
								className="w-full accent-slate-900 cursor-pointer"
							/>
						</div>
					</div>
				</section>

				{/* Right: Live partition completion bar chart */}
				<section
					aria-label="Per-partition completion time distribution"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between"
				>
					<div>
						<div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200">
							<div>
								<h3 className="text-sm font-semibold text-slate-900">
									Partition Load & Completion Profile
								</h3>
								<p className="text-xs text-slate-500 mt-0.5">
									Relative drain duration across all {summary.partitions.length}{" "}
									partitions (bottleneck highlighted)
								</p>
							</div>
							<span className="text-xs font-mono text-slate-600 tabular-nums">
								Effective parallelism:{" "}
								{Math.min(config.concurrencyWorkers, config.partitionCount)}x
							</span>
						</div>

						<div className="mt-6 h-52 flex items-end gap-1 pt-4">
							{summary.partitions.map((part) => {
								const isBottleneck =
									part.partitionId === summary.bottleneckPartitionId;
								return (
									<div
										key={part.partitionId}
										title={`Partition P${String(part.partitionId).padStart(2, "0")}: ${part.eventsCount.toLocaleString()} events · ${part.estimatedSeconds}s`}
										className="flex-1 h-full flex flex-col justify-end group"
									>
										<div
											className={`w-full rounded-t-sm transition-all duration-150 ${
												isBottleneck
													? summary.exceedsTimeout
														? "bg-red-600"
														: "bg-blue-600"
													: summary.exceedsTimeout
														? "bg-amber-400/90 group-hover:bg-amber-500"
														: "bg-slate-800/80 group-hover:bg-slate-900"
											}`}
											style={{
												height: `${Math.max(14, part.utilizationPct)}%`,
											}}
										/>
									</div>
								);
							})}
						</div>
						<div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500 tabular-nums">
							<span>P00</span>
							<span>
								P{String(Math.floor(summary.partitions.length / 2)).padStart(2, "0")}
							</span>
							<span>
								P{String(summary.partitions.length - 1).padStart(2, "0")}
							</span>
						</div>
					</div>

					{/* Concrete before/after tuning comparison */}
					<div className="mt-6 pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
						<div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
							<p className="font-semibold text-slate-900">
								Why sequential runs timed out
							</p>
							<p className="text-slate-600 mt-1">
								Row-by-row writes with 2 workers serialize across hot partitions
								and trigger 60-minute job timeouts under 12M+ daily event loads.
							</p>
						</div>
						<div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200/80">
							<p className="font-semibold text-slate-900">
								High-concurrency batch impact
							</p>
							<p className="text-slate-600 mt-1">
								Coalescing 2,500-event batches across 24 concurrent partition
								workers eliminates per-row RPC overhead and cuts runtime to
								minutes.
							</p>
						</div>
					</div>
				</section>
			</div>
		</div>
	);
}
