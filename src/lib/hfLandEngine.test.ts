import assert from "node:assert/strict";
import test from "node:test";
import {
	computeBlueprintProgress,
	computeTrainingEstimate,
	DEFAULT_CHECKLIST_STATE,
	DEFAULT_HF_IDENTITY,
	DEFAULT_HF_TRAINING_CONFIG,
	filterEcosystemStack,
	generateTaskArtifacts,
	getRecommendedAssetsForModality,
	HF_TASKS,
	runClientSidePromptAnalysis,
} from "./hfLandEngine";

test("computeTrainingEstimate fits QLoRA 7B on L4-24GB and flags full BF16 OOM on L4-24GB", () => {
	const qlora = computeTrainingEstimate(
		{ ...DEFAULT_HF_TRAINING_CONFIG, precision: "nf4-qlora", targetGpu: "L4-24GB" },
		"llm-chat",
	);
	const fullBf16 = computeTrainingEstimate(
		{
			...DEFAULT_HF_TRAINING_CONFIG,
			precision: "bf16",
			maxSeqLen: 4096,
			batchSize: 16,
			targetGpu: "L4-24GB",
		},
		"llm-chat",
	);

	assert.equal(qlora.fitsInGpu, true);
	assert.ok(qlora.totalVramGb < 23);
	assert.equal(fullBf16.fitsInGpu, false);
	assert.ok(fullBf16.totalVramGb > 24);
});

test("generateTaskArtifacts interpolates customized project identity across all 6 tasks", () => {
	const customIdentity = {
		...DEFAULT_HF_IDENTITY,
		projectName: "Hugging Face Land",
		hfUsername: "acme-ml",
		baseModelId: "meta-llama/Llama-3.1-8B-Instruct",
		datasetId: "OpenAssistant/oasst2",
		cloudTarget: "gcp" as const,
	};

	for (const task of HF_TASKS) {
		const files = generateTaskArtifacts(
			task.id,
			customIdentity,
			DEFAULT_HF_TRAINING_CONFIG,
			"inference-endpoints",
		);
		assert.ok(files.length >= 2, `Expected at least 2 files for ${task.id}`);
		const combined = files.map((f) => f.content).join("\n");
		assert.ok(
			combined.includes("Llama-3.1-8B-Instruct") ||
				combined.includes("acme-ml") ||
				combined.includes("useInference"),
			`Expected identity interpolation in ${task.id}`,
		);
	}
});

test("computeBlueprintProgress and filterEcosystemStack compute accurate counts", () => {
	const progress = computeBlueprintProgress(DEFAULT_CHECKLIST_STATE);
	assert.equal(progress.total, 20);
	assert.equal(progress.completed, 4);
	assert.equal(progress.percent, 20);

	const trainingItems = filterEcosystemStack("Training & Optimization", "peft");
	assert.equal(trainingItems.length, 1);
	assert.match(trainingItems[0].name, /PEFT/);
});

test("getRecommendedAssetsForModality and runClientSidePromptAnalysis return grounded data", () => {
	const rag = getRecommendedAssetsForModality("embeddings-rag");
	assert.equal(rag.sampleRows.length, 4);
	assert.ok(rag.recommendedModels.includes("BAAI/bge-m3"));

	const analysis = runClientSidePromptAnalysis(
		"Explain how QLoRA fine-tuning fits in 24GB VRAM",
	);
	assert.equal(analysis.detectedIntent, "Training & Evaluation");
	assert.equal(analysis.sanitizationStatus, "clean");
	assert.ok(analysis.estimatedTokens > 5);
});
