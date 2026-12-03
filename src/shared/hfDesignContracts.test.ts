import assert from "node:assert/strict";
import test from "node:test";
import {
	canRoleMutate,
	computeDesignReadiness,
	CreateHfFeatureSchema,
	CreateHfProjectSchema,
	generateHfModelCardMarkdown,
	PUBLIC_HF_DESIGN_SHOWCASE,
	slugifyHfTitle,
} from "./hfDesignContracts.ts";

test("CreateHfProjectSchema validates valid HF repo IDs and rejects invalid formats", () => {
	const ok = CreateHfProjectSchema.safeParse({
		title: "Qwen 2.5 Coder Spaces UI",
		hfRepoId: "Qwen/Qwen2.5-Coder-7B-Instruct",
		modality: "llm-chat",
		hardwareTier: "l4-24gb",
		servingMode: "inference-endpoints",
		designSystemTheme: "obsidian-gold",
		license: "apache-2.0",
		summary: "Structured Hugging Face Spaces design system with live token latency benchmarks.",
		tags: ["transformers", "safetensors"],
	});
	assert.equal(ok.success, true);

	const badRepo = CreateHfProjectSchema.safeParse({
		title: "Invalid Repo",
		hfRepoId: "not-a-valid-repo-without-slash",
		summary: "This should fail repo ID regex validation.",
	});
	assert.equal(badRepo.success, false);
});

test("computeDesignReadiness weights P0 features higher and reaches 100% when all verified", () => {
	assert.equal(computeDesignReadiness([]), 0);

	const mixed = computeDesignReadiness([
		{ priority: "p0", status: "verified" },
		{ priority: "p1", status: "planned" },
	]);
	assert.equal(mixed, 60);

	const full = computeDesignReadiness([
		{ priority: "p0", status: "verified" },
		{ priority: "p2", status: "verified" },
	]);
	assert.equal(full, 100);
});

test("generateHfModelCardMarkdown emits valid YAML frontmatter and feature checklist", () => {
	const sample = PUBLIC_HF_DESIGN_SHOWCASE[0];
	const md = generateHfModelCardMarkdown(sample);
	assert.match(md, /^---\nlicense: llama3\.1/);
	assert.match(md, /pipeline_tag: text-generation/);
	assert.match(md, /meta-llama\/Llama-3\.1-8B-Instruct/);
	assert.match(md, /- \[x\] \*\*Structured YAML Frontmatter & License Gate\*\*/);
});

test("RBAC role helper and feature schema enforce strict boundaries", () => {
	assert.equal(canRoleMutate("admin"), true);
	assert.equal(canRoleMutate("architect"), true);
	assert.equal(canRoleMutate("viewer"), false);
	assert.equal(slugifyHfTitle("FLUX.1-dev · Copper Studio!"), "flux-1-dev-copper-studio");

	const badFeature = CreateHfFeatureSchema.safeParse({
		category: "model-card",
		title: "Hi",
		specification: "short",
	});
	assert.equal(badFeature.success, false);
});
