import test from "node:test";
import assert from "node:assert/strict";
import {
	buildDocBuilderCliCommands,
	buildDocBuilderPackage,
	checkTocIntegrity,
	formatDocBuilderBundleExport,
	HF_DOC_BUILDER_REPO_URL,
	lintDocBuilderMdx,
	parseDocBuilderMdxPreview,
} from "./hfDocBuilderEngine.ts";
import { buildBlueprintCoverageReport } from "./blueprintCoverageReport.ts";
import {
	DEFAULT_HF_IDENTITY,
	DEFAULT_HF_TRAINING_CONFIG,
	generateTaskArtifacts,
	HF_TASKS,
} from "./hfLandEngine.ts";

test("buildDocBuilderCliCommands emits valid hf-doc-builder install, build, and preview commands", () => {
	const cli = buildDocBuilderCliCommands("Patchline LLM Studio");
	assert.equal(cli.packageName, "patchline_llm_studio");
	assert.match(cli.install, /pip install hf-doc-builder/);
	assert.ok(cli.cloneRepo.includes(HF_DOC_BUILDER_REPO_URL));
	assert.equal(
		cli.buildHtml,
		"doc-builder build patchline_llm_studio docs/source/en --build_dir _build/html --html",
	);
	assert.equal(
		cli.preview,
		"doc-builder preview patchline_llm_studio docs/source/en",
	);
});

test("buildDocBuilderPackage builds valid _toctree.yml, MDX docs, [[autodoc]] blocks, and passes integrity & lint checks", () => {
	const report = buildBlueprintCoverageReport({
		identity: DEFAULT_HF_IDENTITY,
		trainingConfig: DEFAULT_HF_TRAINING_CONFIG,
		servingMode: "inference-providers",
		checklistState: {},
		savedOverrides: {},
		generatedTestsByTask: {},
		pendingScenariosByTask: {},
		analysisByKey: {},
		generatedAt: "2026-12-06T13:20:00.000Z",
	});

	const taskSourcesByTask: Record<
		string,
		Array<{ path: string; content: string }>
	> = {};
	for (const task of HF_TASKS) {
		taskSourcesByTask[task.id] = generateTaskArtifacts(
			task.id,
			DEFAULT_HF_IDENTITY,
			DEFAULT_HF_TRAINING_CONFIG,
			"inference-providers",
		).map((file) => ({ path: file.path, content: file.content }));
	}

	const pkg = buildDocBuilderPackage({ report, taskSourcesByTask });

	assert.equal(pkg.files.length, 9); // _toctree.yml + index.md + coverage_audit.md + 6 tasks
	assert.equal(pkg.tocIntegrity.valid, true);
	assert.equal(pkg.tocIntegrity.orphanFiles.length, 0);
	assert.equal(pkg.tocIntegrity.missingFromDisk.length, 0);
	assert.equal(pkg.lintIssues.length, 0);

	const auditDoc = pkg.files.find((f) => f.localSlug === "coverage_audit");
	assert.ok(auditDoc);
	assert.match(auditDoc.content, /<Tip warning=\{true\}>/);
	assert.match(auditDoc.content, /Immediate Intervention/);

	const task1Doc = pkg.files.find((f) => f.taskId === "task-1");
	assert.ok(task1Doc);
	assert.match(task1Doc.content, /\[\[autodoc\]\]/);
	assert.ok(task1Doc.autodocSymbols.length > 0);

	const bundle = formatDocBuilderBundleExport(pkg);
	assert.match(bundle, /_toctree\.yml/);
	assert.match(bundle, /coverage_audit\.md/);
});

test("checkTocIntegrity detects orphan docs and missing _toctree.yml entries", () => {
	const toctree = `- sections:\n  - local: index\n    title: Overview\n  - local: ghost_page\n    title: Ghost\n  title: Docs\n`;
	const files = [
		{
			path: "docs/source/en/index.md",
			localSlug: "index",
			title: "Overview",
			kind: "overview" as const,
			content: "# Hi",
			autodocSymbols: [],
		},
		{
			path: "docs/source/en/unlisted.md",
			localSlug: "unlisted",
			title: "Unlisted",
			kind: "task" as const,
			content: "# Unlisted",
			autodocSymbols: [],
		},
	];

	const result = checkTocIntegrity(toctree, files);
	assert.equal(result.valid, false);
	assert.deepEqual(result.orphanFiles, ["unlisted"]);
	assert.deepEqual(result.missingFromDisk, ["ghost_page"]);
});

test("lintDocBuilderMdx flags missing blank lines after [[autodoc]] and unbalanced <Tip> tags", () => {
	const badMdx = [
		"# Bad Doc",
		"<Tip warning={true}>",
		"Missing closing tip",
		"[[autodoc]] my_pkg.MyClass",
		"    - run",
		"Immediate text without blank line!",
	].join("\n");

	const issues = lintDocBuilderMdx("docs/source/en/bad.md", badMdx);
	const rules = issues.map((i) => i.rule);
	assert.ok(rules.includes("AUTODOC_BLANK_LINE"));
	assert.ok(rules.includes("UNCLOSED_TIP"));
});

test("parseDocBuilderMdxPreview safely parses headings, <Tip>, [[autodoc]], tables, and code fences", () => {
	const mdx = [
		"# Phase 01",
		"",
		"<Tip warning={true}>",
		"Needs coverage now.",
		"</Tip>",
		"",
		"[[autodoc]] pkg.data.main",
		"    - validate",
		"",
		"| Col A | Col B |",
		"| :--- | ---: |",
		"| Row 1 | 50% |",
		"",
		"```bash",
		"doc-builder preview pkg docs/source/en",
		"```",
	].join("\n");

	const blocks = parseDocBuilderMdxPreview(mdx);
	assert.equal(blocks[0].type, "heading");
	assert.equal(blocks[1].type, "tip");
	if (blocks[1].type === "tip") {
		assert.equal(blocks[1].warning, true);
	}
	assert.equal(blocks[2].type, "autodoc");
	if (blocks[2].type === "autodoc") {
		assert.equal(blocks[2].symbol, "pkg.data.main");
		assert.deepEqual(blocks[2].methods, ["validate"]);
	}
	assert.equal(blocks[3].type, "table");
	assert.equal(blocks[4].type, "code");
});
