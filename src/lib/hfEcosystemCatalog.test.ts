import test from "node:test";
import assert from "node:assert/strict";
import {
	HF_ECOSYSTEM_CATEGORIES,
	HF_ECOSYSTEM_PRODUCTS,
	buildStackInstallBundle,
	filterEcosystemProducts,
} from "./hfEcosystemCatalog";

test("HF_ECOSYSTEM_PRODUCTS includes all 38 tools across the exact 5 categories", () => {
	assert.equal(HF_ECOSYSTEM_CATEGORIES.length, 5);
	assert.equal(HF_ECOSYSTEM_PRODUCTS.length, 38);

	const counts: Record<string, number> = {};
	for (const item of HF_ECOSYSTEM_PRODUCTS) {
		counts[item.category] = (counts[item.category] ?? 0) + 1;
	}

	assert.equal(counts["hub-client"], 6);
	assert.equal(counts["deployment-inference"], 6);
	assert.equal(counts["core-ml"], 8);
	assert.equal(counts["training-optimization"], 10);
	assert.equal(counts["collaboration-extras"], 8);
});

test("filterEcosystemProducts filters cleanly by category, runtime, and search query", () => {
	const collab = filterEcosystemProducts(
		HF_ECOSYSTEM_PRODUCTS,
		"collaboration-extras",
		"all",
		"",
	);
	assert.equal(collab.length, 8);
	assert.ok(collab.some((p) => p.name === "Trackio"));
	assert.ok(collab.some((p) => p.name === "Reachy Mini"));
	assert.ok(collab.some((p) => p.name === "Xet"));

	const xetOnly = filterEcosystemProducts(
		HF_ECOSYSTEM_PRODUCTS,
		"all",
		"all",
		"Xet Protocol",
	);
	assert.equal(xetOnly.length, 1);
	assert.equal(xetOnly[0].id, "xet");

	const tsOnly = filterEcosystemProducts(
		HF_ECOSYSTEM_PRODUCTS,
		"all",
		"TypeScript / JS",
		"",
	);
	assert.ok(tsOnly.some((p) => p.id === "huggingface-js"));
	assert.ok(tsOnly.some((p) => p.id === "transformers-js"));
});

test("buildStackInstallBundle deduplicates pip and npm packages into one bootstrap script", () => {
	const bundle = buildStackInstallBundle([
		"transformers",
		"diffusers",
		"huggingface-js",
		"transformers-js",
		"xet",
	]);

	assert.ok(bundle.pipPackages.includes("transformers"));
	assert.ok(bundle.pipPackages.includes("diffusers"));
	assert.ok(bundle.pipPackages.includes("hf_xet"));
	assert.ok(bundle.npmPackages.includes("@huggingface/inference"));
	assert.ok(bundle.npmPackages.includes("@huggingface/transformers"));
	assert.ok(bundle.script.includes("pip install -U"));
	assert.ok(bundle.script.includes("npm install"));
});
