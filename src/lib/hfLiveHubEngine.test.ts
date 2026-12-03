import test from "node:test";
import assert from "node:assert/strict";
import { HF_ECOSYSTEM_PRODUCTS } from "./hfEcosystemCatalog.ts";
import {
	formatCompactMetric,
	formatHfDate,
	mapEcosystemToolToHubQuery,
	normalizeHfDatasetItem,
	normalizeHfModelItem,
	normalizeHfPaperItem,
	normalizeHfSpaceItem,
	sanitizeHubUrl,
} from "./hfLiveHubEngine.ts";

test("mapEcosystemToolToHubQuery returns valid live query specs for all 38 HF ecosystem tools", () => {
	assert.equal(HF_ECOSYSTEM_PRODUCTS.length, 38);
	for (const tool of HF_ECOSYSTEM_PRODUCTS) {
		const spec = mapEcosystemToolToHubQuery(tool.id);
		assert.ok(["models", "datasets", "spaces", "papers"].includes(spec.kind));
		assert.ok(spec.label.length > 4);
	}
	assert.equal(mapEcosystemToolToHubQuery("diffusers").filter, "diffusers");
	assert.equal(mapEcosystemToolToHubQuery("gradio").kind, "spaces");
	assert.equal(mapEcosystemToolToHubQuery("datasets").kind, "datasets");
	assert.equal(mapEcosystemToolToHubQuery("lerobot").kind, "datasets");
});

test("normalizers parse real Hugging Face Hub payloads with real dates and safe URLs", () => {
	const model = normalizeHfModelItem({
		id: "kandinskylab/Kandinsky-ImageSR-2.0",
		likes: 554,
		downloads: 5452,
		trendingScore: 503,
		pipeline_tag: "image-to-image",
		library_name: "diffusers",
		tags: ["diffusers", "license:mit"],
		createdAt: "2026-11-24T08:51:19.000Z",
	});
	assert.ok(model);
	assert.equal(model.author, "kandinskylab");
	assert.equal(model.hubUrl, "https://huggingface.co/kandinskylab/Kandinsky-ImageSR-2.0");
	assert.equal(formatHfDate(model.updatedAt), "Nov 24, 2026");

	const dataset = normalizeHfDatasetItem({
		id: "Vyber07/cyber-security",
		author: "Vyber07",
		likes: 2375,
		downloads: 18400,
		lastModified: "2026-08-31T17:57:10.000Z",
		tags: ["security", "license:apache-2.0"],
	});
	assert.ok(dataset);
	assert.equal(dataset.hubUrl, "https://huggingface.co/datasets/Vyber07/cyber-security");
	assert.equal(formatHfDate(dataset.updatedAt), "Aug 31, 2026");

	const space = normalizeHfSpaceItem({
		id: "kandinskylab/Kandinsky-ImageSR-2.0-Demo",
		likes: 228,
		sdk: "gradio",
		createdAt: "2026-11-25T12:32:06.000Z",
	});
	assert.ok(space);
	assert.equal(space.hubUrl, "https://huggingface.co/spaces/kandinskylab/Kandinsky-ImageSR-2.0-Demo");
	assert.equal(space.libraryOrSdk, "gradio");

	const paper = normalizeHfPaperItem({
		publishedAt: "2026-11-27T19:00:00.000Z",
		paper: {
			id: "2611.38485",
			title: "Representation-Augmented Diffusions",
			upvotes: 42,
			authors: [{ name: "Farrin Marouf Sofian" }, { name: "Kushagra Pandey" }],
			summary: "Diffusion models achieve state-of-the-art sample quality.",
		},
	});
	assert.ok(paper);
	assert.equal(paper.hubUrl, "https://huggingface.co/papers/2611.38485");
	assert.equal(formatHfDate(paper.updatedAt), "Nov 27, 2026");
});

test("sanitizeHubUrl rejects unsafe schemes or traversal ids and formatCompactMetric formats cleanly", () => {
	assert.equal(sanitizeHubUrl("models", "javascript:alert(1)"), "https://huggingface.co/models");
	assert.equal(sanitizeHubUrl("models", "../etc/passwd"), "https://huggingface.co/models");
	assert.equal(formatCompactMetric(1_450_000), "1.4M");
	assert.equal(formatCompactMetric(18_400), "18.4k");
	assert.equal(formatCompactMetric(null), "—");
});
