import test from "node:test";
import assert from "node:assert/strict";
import {
	CHAPTER_1_LESSONS,
	COURSE_QUIZ_QUESTIONS,
	calculateCourseProgress,
	computeAttentionMatrix,
	computeInferenceSimulation,
	gradeCourseAssessment,
	runPipelineSimulation,
} from "./llmCourseEngine";

test("Chapter 1 syllabus covers all 11 official Hugging Face LLM Course sections", () => {
	assert.equal(CHAPTER_1_LESSONS.length, 11);
	assert.equal(CHAPTER_1_LESSONS[0].sectionNumber, "1.1");
	assert.equal(CHAPTER_1_LESSONS[0].title, "Introduction");
	assert.equal(CHAPTER_1_LESSONS[10].sectionNumber, "1.11");
	assert.equal(CHAPTER_1_LESSONS[10].title, "Certification exam");
});

test("runPipelineSimulation handles sentiment, zero-shot, NER, and fill-mask deterministically", () => {
	const sentiment = runPipelineSimulation(
		"sentiment-analysis",
		"I love how fast and helpful Transformers are!",
	);
	assert.ok(sentiment.bars && sentiment.bars[0].label === "POSITIVE");
	assert.ok(sentiment.bars[0].score > 0.7);

	const zeroShot = runPipelineSimulation(
		"zero-shot-classification",
		"This course teaches Transformers and LLM fine-tuning.",
		"education, politics, business",
	);
	assert.ok(zeroShot.bars && zeroShot.bars[0].label === "education");

	const ner = runPipelineSimulation(
		"ner",
		"My name is Sylvain and I work at Hugging Face in Brooklyn.",
	);
	assert.ok(ner.entities && ner.entities.length >= 3);
	assert.ok(ner.entities.some((e) => e.word === "Hugging Face" && e.entity === "ORG"));

	const mask = runPipelineSimulation(
		"fill-mask",
		"This course will teach you all about <mask> models.",
	);
	assert.ok(mask.bars && mask.bars.length === 4);
});

test("computeAttentionMatrix enforces bidirectional encoder vs causal decoder masking invariants", () => {
	const tokens = ["The", "model", "read", "docs"];
	const enc = computeAttentionMatrix(tokens, "encoder");
	const dec = computeAttentionMatrix(tokens, "decoder");

	// Encoder allows full N x N attention
	assert.equal(enc.mask[0][3], true);
	assert.ok(enc.weights[0][3] > 0);

	// Decoder blocks future positions (j > i)
	assert.equal(dec.mask[0][1], false);
	assert.equal(dec.mask[1][3], false);
	assert.equal(dec.weights[0][1], 0);
	assert.equal(dec.weights[0][0], 1);

	// Every row sums to ~1.0
	for (const row of dec.weights) {
		const sum = row.reduce((a, b) => a + b, 0);
		assert.ok(Math.abs(sum - 1) < 0.01);
	}
});

test("computeInferenceSimulation scales KV cache with context and sharpens softmax at low temperature", () => {
	const shortFp16 = computeInferenceSimulation({
		contextLength: 1024,
		outputTokens: 256,
		quantization: "fp16",
		temperature: 0.2,
		topP: 0.9,
		modelParamsB: 8,
	});
	const longFp16 = computeInferenceSimulation({
		contextLength: 16384,
		outputTokens: 256,
		quantization: "fp16",
		temperature: 1.4,
		topP: 0.9,
		modelParamsB: 8,
	});
	const shortInt4 = computeInferenceSimulation({
		contextLength: 1024,
		outputTokens: 256,
		quantization: "int4",
		temperature: 0.2,
		topP: 0.9,
		modelParamsB: 8,
	});

	assert.ok(longFp16.kvCacheGb > shortFp16.kvCacheGb * 5);
	assert.ok(shortInt4.weightsVramGb < shortFp16.weightsVramGb);
	// Lower temperature sharpens probability mass onto top-1 token
	assert.ok(shortFp16.distribution[0].probability > longFp16.distribution[0].probability);
});

test("gradeCourseAssessment and calculateCourseProgress compute exact scores and thresholds", () => {
	const certQuestions = COURSE_QUIZ_QUESTIONS.filter((q) => q.assessment === "cert-exam");
	const perfectAnswers: Record<string, number> = {};
	for (const q of certQuestions) {
		perfectAnswers[q.id] = q.correctIndex;
	}
	const perfect = gradeCourseAssessment("cert-exam", perfectAnswers);
	assert.equal(perfect.scorePercent, 100);
	assert.equal(perfect.passed, true);

	const failing = gradeCourseAssessment("cert-exam", { [certQuestions[0].id]: 0 });
	assert.equal(failing.passed, false);

	const progress = calculateCourseProgress(["ch1-1", "ch1-2", "ch1-3"]);
	assert.equal(progress.completedCount, 3);
	assert.equal(progress.totalLessons, 11);
	assert.equal(progress.percent, 27);
});
