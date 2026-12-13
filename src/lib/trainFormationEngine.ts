import type {
	HfProjectIdentity,
	HfTrainingConfig,
	TrainingEstimate,
} from "./hfLandEngine";

export type TrainingFormationPresetId =
	| "fast-qlora"
	| "balanced-sft"
	| "reasoning-grpo";

export interface TrainingFormationPreset {
	id: TrainingFormationPresetId;
	label: string;
	shortSummary: string;
	gpuBadge: string;
	config: HfTrainingConfig;
}

export type TrainFormationStageId =
	| "dataset"
	| "base-weights"
	| "lora-adapter"
	| "trainer-loop"
	| "checkpoint-eval";

export interface TrainFormationStage {
	id: TrainFormationStageId;
	stepNumber: string;
	title: string;
	roleLabel: string;
	primaryMetric: string;
	secondaryMetric: string;
	memoryGb: number | null;
	tone: "gold" | "copper" | "neutral";
	detailText: string;
	hfComponent: string;
}

export interface MemoryBarLayout {
	baseWidth: number;
	adapterWidth: number;
	optimizerWidth: number;
	usedPct: number;
	overflowGb: number;
}

export const TRAINING_FORMATION_PRESETS: readonly TrainingFormationPreset[] = [
	{
		id: "fast-qlora",
		label: "Fast QLoRA",
		shortSummary: "Lowest cost single-GPU run for rapid iteration",
		gpuBadge: "L4 · 24 GB",
		config: {
			precision: "nf4-qlora",
			loraRank: 16,
			batchSize: 8,
			maxSeqLen: 2048,
			epochs: 2,
			trainer: "SFTTrainer",
			targetGpu: "L4-24GB",
		},
	},
	{
		id: "balanced-sft",
		label: "Balanced BF16",
		shortSummary: "Full BF16 weights with higher adapter capacity",
		gpuBadge: "A100 · 40 GB",
		config: {
			precision: "bf16",
			loraRank: 32,
			batchSize: 8,
			maxSeqLen: 2048,
			epochs: 2,
			trainer: "SFTTrainer",
			targetGpu: "A100-40GB",
		},
	},
	{
		id: "reasoning-grpo",
		label: "Reasoning GRPO",
		shortSummary: "Long-context policy optimization for complex tasks",
		gpuBadge: "H100 · 80 GB",
		config: {
			precision: "bf16",
			loraRank: 64,
			batchSize: 16,
			maxSeqLen: 4096,
			epochs: 3,
			trainer: "GRPOTrainer",
			targetGpu: "H100-80GB",
		},
	},
] as const;

export function matchFormationPreset(
	config: HfTrainingConfig,
): TrainingFormationPresetId | "custom" {
	for (const preset of TRAINING_FORMATION_PRESETS) {
		const c = preset.config;
		if (
			c.precision === config.precision &&
			c.loraRank === config.loraRank &&
			c.batchSize === config.batchSize &&
			c.maxSeqLen === config.maxSeqLen &&
			c.epochs === config.epochs &&
			c.trainer === config.trainer &&
			c.targetGpu === config.targetGpu
		) {
			return preset.id;
		}
	}
	return "custom";
}

export function formatPrecisionShort(
	precision: HfTrainingConfig["precision"],
): string {
	if (precision === "nf4-qlora") return "NF4 4-bit";
	if (precision === "bf16") return "BF16";
	return "FP16";
}

export function formatTrainerSummary(
	trainer: HfTrainingConfig["trainer"],
): string {
	if (trainer === "DPOTrainer") {
		return "Direct preference alignment on chosen vs. rejected pairs";
	}
	if (trainer === "GRPOTrainer") {
		return "Group relative policy optimization with verifiable reward scoring";
	}
	return "Supervised instruction fine-tuning with packed token sequences";
}

export function buildTrainFormationStages(
	identity: HfProjectIdentity,
	config: HfTrainingConfig,
	estimate: TrainingEstimate,
): TrainFormationStage[] {
	const tokensPerStep = config.batchSize * config.maxSeqLen;
	const loraAlpha = config.loraRank * 2;
	const shortModel = identity.baseModelId.split("/").pop() ?? identity.baseModelId;
	const shortDataset = identity.datasetId.split("/").pop() ?? identity.datasetId;

	return [
		{
			id: "dataset",
			stepNumber: "01",
			title: "Dataset Stream",
			roleLabel: shortDataset,
			primaryMetric: `${tokensPerStep.toLocaleString()} tok/step`,
			secondaryMetric: `batch ${config.batchSize} · ${config.maxSeqLen} ctx`,
			memoryGb: null,
			tone: "neutral",
			hfComponent: "datasets + tokenizers",
			detailText: `Streams and packs ${identity.datasetId} into ${config.maxSeqLen}-token windows with per-device batch ${config.batchSize} (${tokensPerStep.toLocaleString()} tokens per forward pass).`,
		},
		{
			id: "base-weights",
			stepNumber: "02",
			title: "Base Model",
			roleLabel: shortModel,
			primaryMetric: `${estimate.baseWeightsGb} GB`,
			secondaryMetric: formatPrecisionShort(config.precision),
			memoryGb: estimate.baseWeightsGb,
			tone: "gold",
			hfComponent:
				config.precision === "nf4-qlora"
					? "transformers + bitsandbytes"
					: "transformers",
			detailText: `Loads frozen ${identity.baseModelId} weights in ${formatPrecisionShort(config.precision)} precision, occupying ${estimate.baseWeightsGb} GB of GPU VRAM.`,
		},
		{
			id: "lora-adapter",
			stepNumber: "03",
			title: "LoRA Adapter",
			roleLabel: `r=${config.loraRank} · alpha=${loraAlpha}`,
			primaryMetric: `${estimate.adapterAndGradientsGb} GB`,
			secondaryMetric: "Trainable PEFT",
			memoryGb: estimate.adapterAndGradientsGb,
			tone: "gold",
			hfComponent: "peft (LoRA)",
			detailText: `Injects low-rank adapter matrices (rank ${config.loraRank}, scaling alpha ${loraAlpha}) so only compact adapter weights and gradients update during backprop.`,
		},
		{
			id: "trainer-loop",
			stepNumber: "04",
			title: "Trainer Loop",
			roleLabel: config.trainer,
			primaryMetric: `${estimate.tokensPerSec.toLocaleString()} tok/s`,
			secondaryMetric: `${config.epochs} ${config.epochs === 1 ? "epoch" : "epochs"} · ~${estimate.estimatedMinutes} min`,
			memoryGb: estimate.optimizerAndActivationGb,
			tone: estimate.fitsInGpu ? "gold" : "copper",
			hfComponent: `trl (${config.trainer})`,
			detailText: `${formatTrainerSummary(config.trainer)}. Optimizer states and activations reserve ${estimate.optimizerAndActivationGb} GB on ${config.targetGpu}.`,
		},
		{
			id: "checkpoint-eval",
			stepNumber: "05",
			title: "Export & Eval",
			roleLabel: estimate.fitsInGpu ? "Fits GPU" : "Exceeds VRAM",
			primaryMetric: `${estimate.safetensorsSizeGb} GB`,
			secondaryMetric: estimate.fitsInGpu
				? `${estimate.headroomGb} GB spare`
				: `+${Math.abs(estimate.headroomGb)} GB over`,
			memoryGb: null,
			tone: estimate.fitsInGpu ? "gold" : "copper",
			hfComponent: "safetensors + lighteval",
			detailText: estimate.fitsInGpu
				? `Saves a ${estimate.safetensorsSizeGb} GB Safetensors checkpoint and evaluates against base benchmarks with ${estimate.headroomGb} GB memory headroom.`
				: `Current formation requires ${estimate.totalVramGb} GB on a ${estimate.gpuMemoryLimitGb} GB GPU. Lower batch size, shorten context, switch to NF4 QLoRA, or pick a larger GPU.`,
		},
	];
}

export function computeMemorySegments(
	estimate: TrainingEstimate,
	totalUnits = 1000,
): MemoryBarLayout {
	const limit = Math.max(1, estimate.gpuMemoryLimitGb);
	const rawBase = Math.max(0, (estimate.baseWeightsGb / limit) * totalUnits);
	const rawAdapter = Math.max(
		0,
		(estimate.adapterAndGradientsGb / limit) * totalUnits,
	);
	const rawOptimizer = Math.max(
		0,
		(estimate.optimizerAndActivationGb / limit) * totalUnits,
	);

	const rawTotal = rawBase + rawAdapter + rawOptimizer;
	const scale = rawTotal > totalUnits ? totalUnits / rawTotal : 1;

	const baseWidth = Math.round(rawBase * scale);
	const adapterWidth = Math.round(rawAdapter * scale);
	const optimizerWidth = Math.min(
		totalUnits - baseWidth - adapterWidth,
		Math.round(rawOptimizer * scale),
	);

	return {
		baseWidth,
		adapterWidth,
		optimizerWidth,
		usedPct: Math.round((estimate.totalVramGb / limit) * 100),
		overflowGb: Number(Math.max(0, estimate.totalVramGb - limit).toFixed(1)),
	};
}

export function buildTrainingCliCommand(
	identity: HfProjectIdentity,
	config: HfTrainingConfig,
): string {
	return [
		"python ml/train/train.py",
		`--model ${identity.baseModelId}`,
		`--dataset ${identity.datasetId}`,
		`--trainer ${config.trainer}`,
		`--precision ${config.precision}`,
		`--lora_r ${config.loraRank}`,
		`--seq_len ${config.maxSeqLen}`,
		`--batch_size ${config.batchSize}`,
		`--epochs ${config.epochs}`,
		`--gpu ${config.targetGpu}`,
	].join(" ");
}
