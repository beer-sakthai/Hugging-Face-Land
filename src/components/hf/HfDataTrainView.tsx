import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import {
	computeTrainingEstimate,
	getRecommendedAssetsForModality,
	type HfPrecision,
	type HfProjectIdentity,
	type HfTargetGpu,
	type HfTrainerType,
	type HfTrainingConfig,
} from "../../lib/hfLandEngine";

interface HfDataTrainViewProps {
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	onUpdateTraining: (next: Partial<HfTrainingConfig>) => Promise<void>;
}

const PRECISIONS: Array<{ id: HfPrecision; label: string }> = [
	{ id: "nf4-qlora", label: "NF4 QLoRA (4-bit)" },
	{ id: "bf16", label: "BF16 LoRA" },
	{ id: "fp16", label: "FP16 LoRA" },
];

const GPUS: Array<{ id: HfTargetGpu; label: string }> = [
	{ id: "L4-24GB", label: "NVIDIA L4 · 24 GB" },
	{ id: "A100-40GB", label: "NVIDIA A100 · 40 GB" },
	{ id: "H100-80GB", label: "NVIDIA H100 · 80 GB" },
];

const TRAINERS: HfTrainerType[] = ["SFTTrainer", "DPOTrainer", "GRPOTrainer"];
const RANKS: Array<8 | 16 | 32 | 64> = [8, 16, 32, 64];
const SEQ_LENS: Array<1024 | 2048 | 4096> = [1024, 2048, 4096];
const BATCH_SIZES: Array<4 | 8 | 16> = [4, 8, 16];

export function HfDataTrainView({
	identity,
	trainingConfig,
	onUpdateTraining,
}: HfDataTrainViewProps) {
	const [splitFilter, setSplitFilter] = useState<
		"all" | "train" | "validation" | "test"
	>("all");
	const [rowQuery, setRowQuery] = useState("");

	const modalityRec = useMemo(
		() => getRecommendedAssetsForModality(identity.modality),
		[identity.modality],
	);

	const estimate = useMemo(
		() => computeTrainingEstimate(trainingConfig, identity.modality),
		[trainingConfig, identity.modality],
	);

	const filteredRows = useMemo(() => {
		const q = rowQuery.trim().toLowerCase();
		return modalityRec.sampleRows.filter((row) => {
			if (splitFilter !== "all" && row.split !== splitFilter) return false;
			if (!q) return true;
			return Object.values(row).some((val) => val.toLowerCase().includes(q));
		});
	}, [modalityRec.sampleRows, splitFilter, rowQuery]);

	const columns = modalityRec.datasetSchema.map((s) => s.column);
	const vramPct = Math.min(
		100,
		Math.round((estimate.totalVramGb / estimate.gpuMemoryLimitGb) * 100),
	);

	return (
		<div className="space-y-6">
			{/* Header */}
			<div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-950">
						Dataset Viewer & Fine-Tuning Planner
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Inspect remote Hub schema splits for{" "}
						<span className="font-mono text-slate-800">
							{identity.datasetId}
						</span>{" "}
						and tune PEFT, Bitsandbytes, and TRL memory budgets before launching
						training.
					</p>
				</div>
				<div className="text-xs text-slate-500 flex items-center gap-2">
					<span>Core Library</span>
					<span aria-hidden="true">·</span>
					<span className="font-mono font-medium text-slate-800">
						{modalityRec.coreLibrary}
					</span>
				</div>
			</div>

			{/* Task 2: Memory-Efficient Fine-Tuning Configurator + VRAM Telemetry */}
			<section
				aria-label="Training memory and throughput planner"
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
					<div>
						<h2 className="text-base font-semibold text-slate-950">
							Task 02 · QLoRA / PEFT VRAM & Safetensors Sizing
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Adjust quantization, LoRA rank, sequence length, and GPU tier to
							prevent out-of-memory failures before running dry-run steps
						</p>
					</div>

					<span
						className={`text-xs font-semibold whitespace-nowrap ${
							estimate.fitsInGpu ? "text-amber-800" : "text-red-700"
						}`}
					>
						{estimate.fitsInGpu
							? `Safe fit · ${estimate.headroomGb} GB VRAM headroom`
							: `OOM Risk · Exceeds ${trainingConfig.targetGpu} by ${Math.abs(estimate.headroomGb)} GB`}
					</span>
				</div>

				{/* Controls */}
				<div className="p-6 border-b border-slate-200 bg-slate-50/50 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
					<div className="lg:col-span-2">
						<label
							htmlFor="hf-precision-select"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Quantization & Precision
						</label>
						<select
							id="hf-precision-select"
							value={trainingConfig.precision}
							onChange={(e) =>
								void onUpdateTraining({
									precision: e.target.value as HfPrecision,
								})
							}
							className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						>
							{PRECISIONS.map((p) => (
								<option key={p.id} value={p.id}>
									{p.label}
								</option>
							))}
						</select>
					</div>

					<div className="lg:col-span-2">
						<label
							htmlFor="hf-gpu-select"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Target GPU Hardware
						</label>
						<select
							id="hf-gpu-select"
							value={trainingConfig.targetGpu}
							onChange={(e) =>
								void onUpdateTraining({
									targetGpu: e.target.value as HfTargetGpu,
								})
							}
							className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						>
							{GPUS.map((g) => (
								<option key={g.id} value={g.id}>
									{g.label}
								</option>
							))}
						</select>
					</div>

					<div>
						<label
							htmlFor="hf-trainer-select"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							TRL Trainer
						</label>
						<select
							id="hf-trainer-select"
							value={trainingConfig.trainer}
							onChange={(e) =>
								void onUpdateTraining({
									trainer: e.target.value as HfTrainerType,
								})
							}
							className="w-full h-9 px-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						>
							{TRAINERS.map((tr) => (
								<option key={tr} value={tr}>
									{tr}
								</option>
							))}
						</select>
					</div>

					<div>
						<label
							htmlFor="hf-rank-select"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							LoRA Rank (r)
						</label>
						<select
							id="hf-rank-select"
							value={trainingConfig.loraRank}
							onChange={(e) =>
								void onUpdateTraining({
									loraRank: Number(e.target.value) as 8 | 16 | 32 | 64,
								})
							}
							className="w-full h-9 px-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						>
							{RANKS.map((r) => (
								<option key={r} value={r}>
									r = {r} (alpha {r * 2})
								</option>
							))}
						</select>
					</div>

					<div className="lg:col-span-3">
						<span className="block text-xs font-medium text-slate-600 mb-1.5">
							Max Sequence Length
						</span>
						<div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
							{SEQ_LENS.map((len) => {
								const active = trainingConfig.maxSeqLen === len;
								return (
									<button
										key={len}
										type="button"
										onClick={() => void onUpdateTraining({ maxSeqLen: len })}
										className={`flex-1 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
											active
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										{len} tok
									</button>
								);
							})}
						</div>
					</div>

					<div className="lg:col-span-3">
						<span className="block text-xs font-medium text-slate-600 mb-1.5">
							Per-Device Batch Size
						</span>
						<div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
							{BATCH_SIZES.map((bs) => {
								const active = trainingConfig.batchSize === bs;
								return (
									<button
										key={bs}
										type="button"
										onClick={() => void onUpdateTraining({ batchSize: bs })}
										className={`flex-1 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
											active
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										batch {bs}
									</button>
								);
							})}
						</div>
					</div>
				</div>

				{/* Memory Bar & Telemetry Breakdown */}
				<div className="p-6 space-y-5">
					<div>
						<div className="flex items-center justify-between text-xs mb-2">
							<span className="font-medium text-slate-700">
								Total Projected GPU Memory Usage
							</span>
							<span className="font-mono font-semibold tabular-nums text-slate-950">
								{estimate.totalVramGb} GB / {estimate.gpuMemoryLimitGb} GB (
								{vramPct}%)
							</span>
						</div>
						<div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden flex">
							<div
								style={{
									width: `${Math.min(
										100,
										(estimate.baseWeightsGb / estimate.gpuMemoryLimitGb) * 100,
									)}%`,
								}}
								className="bg-slate-900 transition-all duration-200"
								title={`Base weights: ${estimate.baseWeightsGb} GB`}
							/>
							<div
								style={{
									width: `${Math.min(
										100,
										(estimate.adapterAndGradientsGb /
											estimate.gpuMemoryLimitGb) *
											100,
									)}%`,
								}}
								className="bg-amber-600 transition-all duration-200"
								title={`LoRA & gradients: ${estimate.adapterAndGradientsGb} GB`}
							/>
							<div
								style={{
									width: `${Math.min(
										100,
										(estimate.optimizerAndActivationGb /
											estimate.gpuMemoryLimitGb) *
											100,
									)}%`,
								}}
								className={
									estimate.fitsInGpu
										? "bg-amber-300 transition-all duration-200"
										: "bg-red-600 transition-all duration-200"
								}
								title={`Optimizer & activations: ${estimate.optimizerAndActivationGb} GB`}
							/>
						</div>
						<div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-slate-500 font-mono tabular-nums">
							<span>Base Weights: {estimate.baseWeightsGb} GB</span>
							<span>PEFT Adapters: {estimate.adapterAndGradientsGb} GB</span>
							<span>
								Optimizer & Activations: {estimate.optimizerAndActivationGb} GB
							</span>
						</div>
					</div>

					<div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-slate-100">
						<div>
							<p className="text-xs text-slate-500">Training Throughput</p>
							<p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
								{estimate.tokensPerSec.toLocaleString()} tok/s
							</p>
						</div>
						<div>
							<p className="text-xs text-slate-500">Est. Epoch Runtime</p>
							<p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
								{estimate.estimatedMinutes} min
							</p>
						</div>
						<div>
							<p className="text-xs text-slate-500">Safetensors Export</p>
							<p className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
								{estimate.safetensorsSizeGb} GB
							</p>
						</div>
						<div>
							<p className="text-xs text-slate-500">Dry-Run Check</p>
							<p className="mt-1 text-xs font-mono text-slate-800 pt-1">
								python ml/train/train.py --max_steps 10
							</p>
						</div>
					</div>
				</div>
			</section>

			{/* Bottom Split: Task 1 Dataset Viewer + Task 2 Lighteval Benchmarks */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Task 1 Dataset Viewer */}
				<section
					aria-label="Dataset Viewer sample rows"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
						<div>
							<h2 className="text-sm font-semibold text-slate-950">
								Task 01 · Dataset Viewer Schema & Sample Rows
							</h2>
							<p className="text-xs font-mono text-slate-500 mt-0.5">
								{identity.datasetId}
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-2">
							<div className="relative">
								<Search
									className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
									aria-hidden="true"
								/>
								<label htmlFor="dataset-row-search" className="sr-only">
									Filter dataset rows
								</label>
								<input
									id="dataset-row-search"
									type="search"
									value={rowQuery}
									onChange={(e) => setRowQuery(e.target.value)}
									placeholder="Search rows..."
									className="h-8 w-40 pl-8 pr-2.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
								/>
							</div>

							<div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
								{(["all", "train", "validation", "test"] as const).map(
									(split) => (
										<button
											key={split}
											type="button"
											onClick={() => setSplitFilter(split)}
											className={`px-2 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
												splitFilter === split
													? "bg-white text-slate-950 shadow-xs"
													: "text-slate-600 hover:text-slate-950"
											}`}
										>
											{split}
										</button>
									),
								)}
							</div>
						</div>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									{columns.map((col) => (
										<th key={col} className="py-2.5 px-4 font-mono">
											{col}
										</th>
									))}
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{filteredRows.length === 0 ? (
									<tr>
										<td
											colSpan={columns.length}
											className="py-8 px-4 text-center text-slate-500"
										>
											No sample rows match the active split and search query.
										</td>
									</tr>
								) : (
									filteredRows.map((row, idx) => (
										<tr key={idx} className="hover:bg-slate-50/60">
											{columns.map((col) => (
												<td
													key={col}
													className="py-3 px-4 text-slate-700 align-top max-w-[260px] truncate"
													title={row[col]}
												>
													{col === columns[0] || col === "token_count" ? (
														<span className="font-mono tabular-nums text-slate-900">
															{row[col]}
														</span>
													) : (
														row[col]
													)}
												</td>
											))}
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
				</section>

				{/* Task 2 Lighteval Benchmark Comparison */}
				<section
					aria-label="Lighteval benchmark comparison"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h2 className="text-sm font-semibold text-slate-950">
							Task 02 · Lighteval & Trackio Benchmark Delta
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Base checkpoint vs. fine-tuned Safetensors model
						</p>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-5">Benchmark</th>
									<th className="py-2.5 px-4 text-right">Base</th>
									<th className="py-2.5 px-4 text-right">Fine-Tuned</th>
									<th className="py-2.5 px-5 text-right">Delta</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{modalityRec.benchmarks.map((row) => {
									const delta = Number(
										(row.fineTunedScore - row.baselineScore).toFixed(2),
									);
									const lowerIsBetter = row.suite.includes("Lower Better");
									const improved = lowerIsBetter ? delta < 0 : delta > 0;
									return (
										<tr key={row.suite} className="hover:bg-slate-50/60">
											<td className="py-3.5 px-5">
												<p className="font-medium text-slate-950">{row.suite}</p>
												<p className="text-slate-500">{row.metric}</p>
											</td>
											<td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600">
												{row.baselineScore}
											</td>
											<td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-950">
												{row.fineTunedScore}
											</td>
											<td
												className={`py-3.5 px-5 text-right font-mono tabular-nums font-medium ${
													improved ? "text-amber-800" : "text-amber-700"
												}`}
											>
												{delta > 0 ? `+${delta}` : delta}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
