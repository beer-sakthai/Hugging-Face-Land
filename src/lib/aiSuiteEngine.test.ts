import test from "node:test";
import assert from "node:assert/strict";
import {
	computeCosineSimilarity,
	DECISION_PRESETS,
	DEFAULT_SEMANTIC_CORPUS,
	estimateBase64ByteLength,
	isValidBase64Payload,
	isValidDecisionQuestionKey,
	normalizeHexColor,
	rankByCosineSimilarity,
	resolveSupportedDocMimeType,
	SAMPLE_EDITABLE_LAYERED_SVG,
} from "./aiSuiteEngine.ts";

test("computeCosineSimilarity returns exact values for parallel, orthogonal, and opposite vectors", () => {
	assert.equal(computeCosineSimilarity([1, 0, 0], [1, 0, 0]), 1);
	assert.equal(computeCosineSimilarity([1, 0], [0, 1]), 0);
	assert.ok(Math.abs(computeCosineSimilarity([1, 2], [-1, -2]) + 1) < 1e-12);
	assert.equal(computeCosineSimilarity([], []), 0);
	assert.equal(computeCosineSimilarity([1, 2], [1]), 0);
});

test("rankByCosineSimilarity orders candidates descending and attaches 1-based rank", () => {
	const ranked = rankByCosineSimilarity(
		[1, 0],
		[
			{ id: "b", title: "Orthogonal", category: "cat", text: "t", vector: [0, 1] },
			{ id: "a", title: "Exact", category: "cat", text: "t", vector: [0.9, 0.1] },
			{ id: "c", title: "Opposite", category: "cat", text: "t", vector: [-1, 0] },
		],
		2,
	);
	assert.equal(ranked.length, 2);
	assert.equal(ranked[0].id, "a");
	assert.equal(ranked[0].rank, 1);
	assert.ok(ranked[0].scorePercent > 90);
	assert.equal(ranked[1].id, "b");
	assert.equal(ranked[1].rank, 2);
	assert.equal(ranked[1].scorePercent, 0);
});

test("resolveSupportedDocMimeType validates pdf, docx, xlsx, pptx and rejects unsupported formats", () => {
	assert.equal(resolveSupportedDocMimeType("spec.pdf"), "application/pdf");
	assert.equal(
		resolveSupportedDocMimeType("brief.DOCX"),
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	);
	assert.equal(
		resolveSupportedDocMimeType("budget.xlsx"),
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	);
	assert.equal(
		resolveSupportedDocMimeType("deck.pptx"),
		"application/vnd.openxmlformats-officedocument.presentationml.presentation",
	);
	assert.equal(resolveSupportedDocMimeType("script.exe", "application/octet-stream"), null);
	assert.equal(resolveSupportedDocMimeType("page.html", "text/html"), null);
});

test("base64 validation and byte length estimation work accurately", () => {
	const payload = Buffer.from("Hello Patchline!").toString("base64");
	assert.equal(isValidBase64Payload(payload), true);
	assert.equal(estimateBase64ByteLength(payload), 16);
	assert.equal(isValidBase64Payload("not-valid-base64!@#"), false);
	assert.equal(isValidBase64Payload(""), false);
});

test("decision question keys and built-in presets conform to Decisions API rules", () => {
	assert.equal(isValidDecisionQuestionKey("blocks_release"), true);
	assert.equal(isValidDecisionQuestionKey("owner-team-1"), true);
	assert.equal(isValidDecisionQuestionKey("bad key with spaces"), false);
	assert.equal(isValidDecisionQuestionKey("x".repeat(65)), false);
	assert.equal(isValidDecisionQuestionKey(""), false);

	for (const preset of DECISION_PRESETS) {
		const keys = Object.keys(preset.questions);
		assert.ok(keys.length >= 2);
		for (const key of keys) {
			assert.equal(isValidDecisionQuestionKey(key), true);
		}
	}
	assert.ok(DEFAULT_SEMANTIC_CORPUS.length >= 4);
	assert.ok(SAMPLE_EDITABLE_LAYERED_SVG.includes("<svg"));
	assert.ok(SAMPLE_EDITABLE_LAYERED_SVG.includes("<g "));
});

test("normalizeHexColor expands shorthand hex and falls back safely", () => {
	assert.equal(normalizeHexColor("#abc"), "#aabbcc");
	assert.equal(normalizeHexColor("#E6C87A"), "#e6c87a");
	assert.equal(normalizeHexColor("rgb(1,2,3)", "#112233"), "#112233");
});
