import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, RotateCcw, Search, Terminal } from "lucide-react";
import {
	computeTrainingEstimate,
	getRecommendedAssetsForModality,
	type HfPrecision,
	type HfProjectIdentity,
	type HfTargetGpu,
	type HfTrainerType,
	type HfTrainingConfig,
} from "../../lib/hfLandEngine";
import {
	buildTrainingCliCommand,
	matchFormationPreset,
	TRAINING_FORMATION_PRESETS,
} from "../../lib/trainFormationEngine";
import { copyTextToClipboard } from "../../lib/clipboard";
import { TrainFormationPipeline } from "./TrainFormationPipeline";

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
const EPOCH_OPTIONS: Array<1 | 2 | 3> = [1, 2, 3];

export function HfDataTrainView({
	identity,
	trainingConfig,
	onUpdateTraining,
}: HfDataTrainViewProps) {
	const [splitFilter, setSplitFilter] = useState<
		"all" | "train" | "validation" | "test"
	>("all");
	const [rowQuery, setRowQuery] = useState("");
	const [selectedRowIdx, setSelectedRowIdx] = useState<number>(0);
	const [copiedCmd, setCopiedCmd] = useState(false);
	const copyTimerRef = useRef<number | null>(null);

	useEffect(() => {
		return () => {
			if (copyTimerRef.current !== null) {
				window.clearTimeout(copyTimerRef.current);
			}
		};
	}, []);

	const modalityRec = useMemo(
		() => getRecommendedAssetsForModality(identity.modality),
		[identity.modality],
	);

	const estimate = useMemo(
		() => computeTrainingEstimate(trainingConfig, identity.modality),
		[trainingConfig, identity.modality],
	);

	const activePresetId = useMemo(
		() => matchFormationPreset(trainingConfig),
		[trainingConfig],
	);

	const cliCommand = useMemo(
		() => buildTrainingCliCommand(identity, trainingConfig),
		[identity, trainingConfig],
	);

	const filteredRows = useMemo(() => {
		const q = rowQuery.trim().toLowerCase();
		return modalityRec.sampleRows.filter((row) => {
			if (splitFilter !== "all" && row.split !== splitFilter) return false;
			if (!q) return true;
			return Object.values(row).some((val) => val.toLowerCase().includes(q));
		});
	}, [modalityRec.sampleRows, splitFilter, rowQuery]);

	const activeRow =
		filteredRows[selectedRowIdx] ?? filteredRows[0] ?? null;

	const columns = modalityRec.datasetSchema.map((s) => s.column);

	const handleCopyCli = async () => {
		const ok = await copyTextToClipboard(cliCommand);
		if (!ok) return;
		setCopiedCmd(true);
		if (copyTimerRef.current !== null) {
			window.clearTimeout(copyTimerRef.current);
		}
		copyTimerRef.current = window.setTimeout(() => {
			setCopiedCmd(false);
		}, 2000);
	};

	const handleAutoFitGpu = () => {
		if (trainingConfig.precision !== "nf4-qlora") {
			void onUpdateTraining({ precision: "nf4-qlora", batchSize: 4 });
			return;
		}
		void onUpdateTraining({
			batchSize: 4,
			maxSeqLen: 1024,
			loraRank: 8,
		});
	};

	return (
		<div className="space-y-6" data-testid="hf-data-train-view">
			{/* Elevated 5D/6D Hero Formation Header */}
			<section className="dimension-hero bg-gradient-to-br from-[var(--surface-clover-secondary)] via-[var(--surface-clover-secondary)] to-[var(--surface-active)]/40 border border-[var(--border-clover)] rounded-2xl overflow-hidden">
				<div className="h-px w-full metallic-hairline" aria-hidden="true" />
				<div className="p-5 sm:p-6 space-y-5">
					<div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
						<div className="max-w-3xl">
							<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
								<span className="text-[var(--accent-gold)] font-medium">
									Data &amp; Training Formation
								</span>
								<span aria-hidden="true">·</span>
								<span className="font-mono text-[var(--accent-silver)]">
									{modalityRec.coreLibrary}
								</span>
								<span aria-hidden="true">·</span>
								<span className="font-mono truncate max-w-[260px]">
									{identity.baseModelId}
								</span>
							</div>

							<h1 className="mt-2 font-editorial text-2xl sm:text-3xl lg:text-[2rem] leading-[1.14] font-semibold tracking-tight text-[var(--accent-gold)] text-balance">
								Training Formation &amp; Dataset Studio
							</h1>

							<p className="mt-2 text-sm text-[var(--accent-silver-muted)] leading-relaxed max-w-2xl">
								Design your end-to-end training formation from{" "}
								<span className="font-mono text-[var(--accent-silver)]">
									{identity.datasetId}
								</span>{" "}
								to Safetensors export, verify GPU memory headroom, and inspect sample rows before launching a run.
							</p>
						</div>

						{/* One-Click Training Formation Presets */}
						<div className="flex flex-col items-start xl:items-end gap-2 shrink-0">
							<span className="text-xs font-medium text-[var(--accent-silver-muted)]">
								Formation Preset{" "}
								{activePresetId === "custom" ? "· Custom" : ""}
							</span>
							<div
								role="group"
								aria-label="Training formation presets"
								data-testid="formation-preset-switcher"
								className="grid grid-cols-1 sm:inline-flex items-stretch sm:items-center gap-1 p-1 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-clover)] w-full sm:w-auto"
							>
								{TRAINING_FORMATION_PRESETS.map((preset) => {
									const active = activePresetId === preset.id;
									return (
										<button
											key={preset.id}
											type="button"
											aria-pressed={active}
											onClick={() => void onUpdateTraining(preset.config)}
											className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
												active
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
											}`}
										>
											{preset.label}
										</button>
									);
								})}
							</div>
						</div>
					</div>

					{/* Live CLI Launch Bar */}
					<div className="pt-4 border-t border-[var(--border-clover)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
						<div className="flex items-center gap-2.5 min-w-0 flex-1 px-3 py-2 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]/80">
							<Terminal
								className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
								aria-hidden="true"
							/>
							<code
								data-testid="training-cli-command"
								className="text-xs font-mono text-[var(--accent-silver)] truncate"
								title={cliCommand}
							>
								{cliCommand}
							</code>
						</div>

						<div className="flex flex-wrap items-center gap-2 shrink-0">
							<button
								type="button"
								onClick={() => void handleCopyCli()}
								className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
							>
								{copiedCmd ? (
									<Check className="w-3.5 h-3.5" aria-hidden="true" />
								) : (
									<Copy className="w-3.5 h-3.5" aria-hidden="true" />
								)}
								<span>{copiedCmd ? "Copied Command" : "Copy Launch Command"}</span>
							</button>

							{activePresetId !== "fast-qlora" && (
								<button
									type="button"
									onClick={() =>
										void onUpdateTraining(TRAINING_FORMATION_PRESETS[0].config)
									}
									className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-[var(--border-clover-strong)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
								>
									<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Reset</span>
								</button>
							)}
						</div>
					</div>
				</div>
			</section>

			{/* 4-Column Full-Width KPI Strip */}
			<section
				aria-label="Training formation metrics summary"
				className="dimension-kpi-strip bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-[var(--border-silver)] overflow-hidden"
			>
				<div className="p-4 sm:p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Projected VRAM
					</p>
					<p
						className={`mt-2 text-2xl font-semibold font-mono tabular-nums leading-none ${
							estimate.fitsInGpu
								? "text-[var(--accent-gold)]"
								: "text-[var(--accent-copper)]"
						}`}
					>
						{estimate.totalVramGb}{" "}
						<span className="text-sm font-medium text-[var(--accent-silver-muted)]">
							/ {estimate.gpuMemoryLimitGb} GB
						</span>
					</p>
					<p className="mt-2 text-xs text-[var(--accent-silver-muted)] tabular-nums">
						{estimate.fitsInGpu
							? `${estimate.headroomGb} GB spare headroom`
							: `${Math.abs(estimate.headroomGb)} GB over capacity`}
					</p>
				</div>

				<div className="p-4 sm:p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Training Speed
					</p>
					<p className="mt-2 text-2xl font-semibold font-mono tabular-nums leading-none text-[var(--accent-silver-brighter)]">
						{estimate.tokensPerSec.toLocaleString()}{" "}
						<span className="text-sm font-medium text-[var(--accent-silver-muted)]">
							tok/s
						</span>
					</p>
					<p className="mt-2 text-xs text-[var(--accent-silver-muted)] font-mono tabular-nums">
						batch {trainingConfig.batchSize} · {trainingConfig.maxSeqLen} ctx
					</p>
				</div>

				<div className="p-4 sm:p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Estimated Duration
					</p>
					<p className="mt-2 text-2xl font-semibold font-mono tabular-nums leading-none text-[var(--accent-gold)]">
						{estimate.estimatedMinutes}{" "}
						<span className="text-sm font-medium text-[var(--accent-silver-muted)]">
							min
						</span>
					</p>
					<p className="mt-2 text-xs text-[var(--accent-silver-muted)] font-mono tabular-nums">
						{trainingConfig.epochs}{" "}
						{trainingConfig.epochs === 1 ? "epoch" : "epochs"} ·{" "}
						{trainingConfig.trainer}
					</p>
				</div>

				<div className="p-4 sm:p-5">
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Saved Model Output
					</p>
					<p className="mt-2 text-2xl font-semibold font-mono tabular-nums leading-none text-[var(--accent-silver-brighter)]">
						{estimate.safetensorsSizeGb}{" "}
						<span className="text-sm font-medium text-[var(--accent-silver-muted)]">
							GB
						</span>
					</p>
					<p className="mt-2 text-xs text-[var(--accent-silver-muted)] font-mono tabular-nums">
						LoRA r={trainingConfig.loraRank} · alpha={trainingConfig.loraRank * 2}
					</p>
				</div>
			</section>

			{/* Interactive 5-Stage Training Formation Blueprint & SVG VRAM Gauge */}
			<TrainFormationPipeline
				identity={identity}
				trainingConfig={trainingConfig}
				estimate={estimate}
				onAutoFitGpu={handleAutoFitGpu}
			/>

			{/* Hyperparameter & Hardware Formation Controls */}
			<section
				aria-label="Training formation controls"
				className="surface-clover-secondary border rounded-2xl overflow-hidden"
			>
				<div className="px-5 sm:px-6 py-4 border-b border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 className="text-base font-semibold text-[var(--accent-silver-brighter)]">
							Formation Parameters &amp; Hardware
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Tune precision, GPU target, adapter rank, sequence window, batch size, and training epochs.
						</p>
					</div>
				</div>

				<div className="p-5 sm:p-6 space-y-5">
					{/* Row 1: Architecture & Compute Selects */}
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
						<div>
							<label
								htmlFor="hf-precision-select"
								className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
							>
								Memory Precision
							</label>
							<select
								id="hf-precision-select"
								value={trainingConfig.precision}
								onChange={(e) =>
									void onUpdateTraining({
										precision: e.target.value as HfPrecision,
									})
								}
								className="w-full h-10 px-3 text-xs font-medium bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)] focus:border-[var(--accent-gold)] cursor-pointer"
							>
								{PRECISIONS.map((p) => (
									<option key={p.id} value={p.id}>
										{p.label}
									</option>
								))}
							</select>
						</div>

						<div>
							<label
								htmlFor="hf-gpu-select"
								className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
							>
								Graphics Card (GPU)
							</label>
							<select
								id="hf-gpu-select"
								value={trainingConfig.targetGpu}
								onChange={(e) =>
									void onUpdateTraining({
										targetGpu: e.target.value as HfTargetGpu,
									})
								}
								className="w-full h-10 px-3 text-xs font-medium bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)] focus:border-[var(--accent-gold)] cursor-pointer"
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
								className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
							>
								TRL Trainer Algorithm
							</label>
							<select
								id="hf-trainer-select"
								value={trainingConfig.trainer}
								onChange={(e) =>
									void onUpdateTraining({
										trainer: e.target.value as HfTrainerType,
									})
								}
								className="w-full h-10 px-3 text-xs font-mono font-medium bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)] focus:border-[var(--accent-gold)] cursor-pointer"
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
								className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
								className="w-full h-10 px-3 text-xs font-mono tabular-nums font-medium bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)] focus:border-[var(--accent-gold)] cursor-pointer"
							>
								{RANKS.map((r) => (
									<option key={r} value={r}>
										r = {r} (alpha {r * 2})
									</option>
								))}
							</select>
						</div>
					</div>

					{/* Row 2: Segmented Schedule Controls */}
					<div className="pt-4 border-t border-[var(--border-silver)]/70 grid grid-cols-1 md:grid-cols-3 gap-4">
						<div>
							<span className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5">
								Max Sequence Length
							</span>
							<div
								role="group"
								aria-label="Max sequence length"
								className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]"
							>
								{SEQ_LENS.map((len) => {
									const active = trainingConfig.maxSeqLen === len;
									return (
										<button
											key={len}
											type="button"
											aria-pressed={active}
											onClick={() => void onUpdateTraining({ maxSeqLen: len })}
											className={`flex-1 py-1.5 px-2 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
												active
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
											}`}
										>
											{len} tok
										</button>
									);
								})}
							</div>
						</div>

						<div>
							<span className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5">
								Per-Device Batch Size
							</span>
							<div
								role="group"
								aria-label="Per-device batch size"
								className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]"
							>
								{BATCH_SIZES.map((bs) => {
									const active = trainingConfig.batchSize === bs;
									return (
										<button
											key={bs}
											type="button"
											aria-pressed={active}
											onClick={() => void onUpdateTraining({ batchSize: bs })}
											className={`flex-1 py-1.5 px-2 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
												active
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
											}`}
										>
											batch {bs}
										</button>
									);
								})}
							</div>
						</div>

						<div>
							<span className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5">
								Training Epochs
							</span>
							<div
								role="group"
								aria-label="Training epochs"
								className="flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]"
							>
								{EPOCH_OPTIONS.map((ep) => {
									const active = trainingConfig.epochs === ep;
									return (
										<button
											key={ep}
											type="button"
											aria-pressed={active}
											onClick={() => void onUpdateTraining({ epochs: ep })}
											className={`flex-1 py-1.5 px-2 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
												active
													? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
											}`}
										>
											{ep} {ep === 1 ? "epoch" : "epochs"}
										</button>
									);
								})}
							</div>
						</div>
					</div>
				</div>
			</section>

			{/* Bottom Split: Dataset Viewer + Lighteval Benchmarks */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Dataset Viewer */}
				<section
					aria-label="Dataset Viewer sample rows"
					className="xl:col-span-7 surface-clover-secondary border rounded-2xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-[var(--border-clover)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
						<div>
							<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
								01. Dataset Viewer &amp; Sample Rows
							</h2>
							<p className="text-xs font-mono text-[var(--accent-silver-muted)] mt-0.5">
								{identity.datasetId} · {filteredRows.length} rows shown
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-2">
							<div className="relative">
								<Search
									className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
									aria-hidden="true"
								/>
								<label htmlFor="dataset-row-search" className="sr-only">
									Filter dataset rows
								</label>
								<input
									id="dataset-row-search"
									type="search"
									value={rowQuery}
									onChange={(e) => {
										setRowQuery(e.target.value);
										setSelectedRowIdx(0);
									}}
									placeholder="Search rows..."
									className="h-8 w-40 pl-8 pr-2.5 text-xs bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)] focus:border-[var(--accent-gold)]"
								/>
							</div>

							<div
								role="group"
								aria-label="Filter by dataset split"
								className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]"
							>
								{(["all", "train", "validation", "test"] as const).map(
									(split) => {
										const active = splitFilter === split;
										return (
											<button
												key={split}
												type="button"
												aria-pressed={active}
												onClick={() => {
													setSplitFilter(split);
													setSelectedRowIdx(0);
												}}
												className={`px-2 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
													active
														? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
														: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
												}`}
											>
												{split}
											</button>
										);
									},
								)}
							</div>
						</div>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-[var(--border-silver)] bg-[var(--surface-clover-dark)]/70 text-xs font-medium text-[var(--accent-silver-muted)]">
									{columns.map((col) => (
										<th key={col} className="py-2.5 px-4 font-mono">
											{col}
										</th>
									))}
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border-silver)]/60 text-xs">
								{filteredRows.length === 0 ? (
									<tr>
										<td
											colSpan={columns.length}
											className="py-8 px-4 text-center text-[var(--accent-silver-muted)]"
										>
											No sample rows match the active split and search query.
										</td>
									</tr>
								) : (
									filteredRows.map((row, idx) => {
										const isSelected = activeRow === row;
										return (
											<tr
												key={idx}
												onClick={() => setSelectedRowIdx(idx)}
												className={`cursor-pointer transition-colors ${
													isSelected
														? "bg-[var(--surface-active)]/70"
														: "hover:bg-[var(--surface-clover-hover)]/50"
												}`}
											>
												{columns.map((col) => (
													<td
														key={col}
														className="py-3 px-4 text-[var(--accent-silver)] align-top max-w-[240px] truncate"
														title={row[col]}
													>
														{col === columns[0] || col === "token_count" ? (
															<span className="font-mono tabular-nums text-[var(--accent-gold)]">
																{row[col]}
															</span>
														) : (
															row[col]
														)}
													</td>
												))}
											</tr>
										);
									})
								)}
							</tbody>
						</table>
					</div>

					{/* Selected Row Full Inspector */}
					{activeRow && (
						<div
							data-testid="dataset-row-inspector"
							className="px-5 py-4 border-t border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/60 space-y-2"
						>
							<div className="flex items-center justify-between gap-2 text-xs">
								<span className="font-medium text-[var(--accent-gold)]">
									Selected Row Preview
								</span>
								<span className="font-mono text-[11px] text-[var(--accent-silver-muted)]">
									Click any row above to inspect full fields
								</span>
							</div>
							<dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-xs">
								{columns.map((col) => (
									<div key={col} className="min-w-0">
										<dt className="font-mono text-[11px] text-[var(--accent-silver-muted)]">
											{col}
										</dt>
										<dd className="mt-0.5 text-[var(--accent-silver)] leading-relaxed break-words">
											{activeRow[col]}
										</dd>
									</div>
								))}
							</dl>
						</div>
					)}
				</section>

				{/* Lighteval Benchmark Comparison */}
				<section
					aria-label="Lighteval benchmark comparison"
					className="xl:col-span-5 surface-clover-secondary border rounded-2xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-[var(--border-clover)]">
						<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
							02. Lighteval &amp; Trackio Benchmark Delta
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Base checkpoint vs. fine-tuned Safetensors model
						</p>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-[var(--border-silver)] bg-[var(--surface-clover-dark)]/70 text-xs font-medium text-[var(--accent-silver-muted)]">
									<th className="py-2.5 px-5">Benchmark</th>
									<th className="py-2.5 px-4 text-right">Base</th>
									<th className="py-2.5 px-4 text-right">Fine-Tuned</th>
									<th className="py-2.5 px-5 text-right">Delta</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border-silver)]/60 text-xs">
								{modalityRec.benchmarks.map((row) => {
									const delta = Number(
										(row.fineTunedScore - row.baselineScore).toFixed(2),
									);
									const lowerIsBetter = row.suite.includes("Lower Better");
									const improved = lowerIsBetter ? delta < 0 : delta > 0;
									return (
										<tr
											key={row.suite}
											className="hover:bg-[var(--surface-clover-hover)]/40 transition-colors"
										>
											<td className="py-3.5 px-5">
												<p className="font-medium text-[var(--accent-silver-brighter)]">
													{row.suite}
												</p>
												<p className="text-[var(--accent-silver-muted)]">
													{row.metric}
												</p>
											</td>
											<td className="py-3.5 px-4 text-right font-mono tabular-nums text-[var(--accent-silver-muted)]">
												{row.baselineScore}
											</td>
											<td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-[var(--accent-silver-brighter)]">
												{row.fineTunedScore}
											</td>
											<td
												className={`py-3.5 px-5 text-right font-mono tabular-nums font-semibold ${
													improved
														? "text-[var(--accent-gold)]"
														: "text-[var(--accent-copper)]"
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
