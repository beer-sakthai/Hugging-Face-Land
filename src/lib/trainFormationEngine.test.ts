import test from "node:test";
import assert from "node:assert/strict";
import {
	computeTrainingEstimate,
	DEFAULT_HF_IDENTITY,
	DEFAULT_HF_TRAINING_CONFIG,
} from "./hfLandEngine";
import {
	buildTrainFormationStages,
	buildTrainingCliCommand,
	computeMemorySegments,
	matchFormationPreset,
	TRAINING_FORMATION_PRESETS,
} from "./trainFormationEngine";

test("matchFormationPreset matches built-in presets and returns custom on edits", () => {
	assert.equal(matchFormationPreset(DEFAULT_HF_TRAINING_CONFIG), "fast-qlora");
	assert.equal(
		matchFormationPreset(TRAINING_FORMATION_PRESETS[2].config),
		"reasoning-grpo",
	);
	assert.equal(
		matchFormationPreset({ ...DEFAULT_HF_TRAINING_CONFIG, loraRank: 64 }),
		"custom",
	);
});

test("buildTrainFormationStages builds 5 ordered stages with live metrics and overflow guidance", () => {
	const fitEstimate = computeTrainingEstimate(
		DEFAULT_HF_TRAINING_CONFIG,
		DEFAULT_HF_IDENTITY.modality,
	);
	const fitStages = buildTrainFormationStages(
		DEFAULT_HF_IDENTITY,
		DEFAULT_HF_TRAINING_CONFIG,
		fitEstimate,
	);
	assert.equal(fitStages.length, 5);
	assert.equal(fitStages[0].stepNumber, "01");
	assert.equal(fitStages[4].stepNumber, "05");
	assert.equal(fitStages[4].roleLabel, "Fits GPU");
	assert.equal(fitStages[0].primaryMetric, "16,384 tok/step");

	const tightConfig = {
		...DEFAULT_HF_TRAINING_CONFIG,
		precision: "bf16" as const,
		batchSize: 16 as const,
		maxSeqLen: 4096 as const,
		trainer: "GRPOTrainer" as const,
		targetGpu: "L4-24GB" as const,
	};
	const overflowEstimate = computeTrainingEstimate(
		tightConfig,
		DEFAULT_HF_IDENTITY.modality,
	);
	const overflowStages = buildTrainFormationStages(
		DEFAULT_HF_IDENTITY,
		tightConfig,
		overflowEstimate,
	);
	assert.equal(overflowEstimate.fitsInGpu, false);
	assert.equal(overflowStages[4].roleLabel, "Exceeds VRAM");
	assert.equal(overflowStages[4].tone, "copper");
});

test("computeMemorySegments clamps total rendered bar width safely even when VRAM overflows", () => {
	const overflowEstimate = computeTrainingEstimate(
		{
			...DEFAULT_HF_TRAINING_CONFIG,
			precision: "bf16",
			batchSize: 16,
			maxSeqLen: 4096,
			trainer: "GRPOTrainer",
			targetGpu: "L4-24GB",
		},
		DEFAULT_HF_IDENTITY.modality,
	);
	const layout = computeMemorySegments(overflowEstimate, 1000);
	assert.ok(layout.baseWidth + layout.adapterWidth + layout.optimizerWidth <= 1000);
	assert.ok(layout.usedPct > 100);
	assert.ok(layout.overflowGb > 0);
});

test("buildTrainingCliCommand reflects active model, dataset, trainer, and hyperparameters", () => {
	const cmd = buildTrainingCliCommand(
		DEFAULT_HF_IDENTITY,
		TRAINING_FORMATION_PRESETS[2].config,
	);
	assert.match(cmd, /--model Qwen\/Qwen2\.5-7B-Instruct/);
	assert.match(cmd, /--trainer GRPOTrainer/);
	assert.match(cmd, /--lora_r 64/);
	assert.match(cmd, /--epochs 3/);
	assert.match(cmd, /--gpu H100-80GB/);
});
