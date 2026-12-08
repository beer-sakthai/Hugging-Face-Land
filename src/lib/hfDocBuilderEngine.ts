import type { BlueprintCoverageReport } from "./blueprintCoverageReport.ts";
import { detectAddedTaskNodeLogic } from "./blueprintTestSuggester.ts";

export const HF_DOC_BUILDER_REPO_URL =
	"https://github.com/huggingface/doc-builder.git";
export const HF_DOC_BUILDER_DOCS_URL =
	"https://github.com/huggingface/doc-builder";

export interface DocBuilderFile {
	path: string;
	localSlug: string | null;
	title: string;
	kind: "toctree" | "overview" | "audit" | "task";
	content: string;
	taskId?: string;
	needsIntervention?: boolean;
	autodocSymbols: string[];
}

export interface TocIntegrityResult {
	valid: boolean;
	referencedLocals: string[];
	diskLocals: string[];
	orphanFiles: string[];
	missingFromDisk: string[];
}

export interface DocBuilderLintIssue {
	filePath: string;
	line: number;
	rule:
		| "AUTODOC_BLANK_LINE"
		| "UNCLOSED_TIP"
		| "UNCLOSED_HFOPTIONS"
		| "EMPTY_DOC";
	severity: "error" | "warning";
	message: string;
}

export interface DocBuilderCliCommands {
	packageName: string;
	docsDir: string;
	install: string;
	cloneRepo: string;
	buildMdx: string;
	buildHtml: string;
	preview: string;
}

export interface DocBuilderPackage {
	packageName: string;
	docsRoot: string;
	repoUrl: string;
	generatedAt: string;
	files: DocBuilderFile[];
	tocIntegrity: TocIntegrityResult;
	lintIssues: DocBuilderLintIssue[];
	cli: DocBuilderCliCommands;
}

export type DocBuilderPreviewBlock =
	| { type: "heading"; level: 1 | 2 | 3; text: string }
	| { type: "tip"; warning: boolean; text: string }
	| { type: "autodoc"; symbol: string; methods: string[] }
	| { type: "code"; language: string; code: string }
	| { type: "table"; headers: string[]; rows: string[][] }
	| { type: "list"; items: string[] }
	| { type: "paragraph"; text: string };

function slugifyPackageName(raw: string): string {
	const cleaned = raw
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "");
	return cleaned || "hf_blueprint";
}

function slugifyTaskTitle(phase: number, shortTitle: string): string {
	const suffix = shortTitle
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "_")
		.replace(/^_+|_+$/g, "");
	return `tasks/0${phase}_${suffix || `phase_${phase}`}`;
}

export function buildDocBuilderCliCommands(
	packageName: string,
	docsDir = "docs/source/en",
): DocBuilderCliCommands {
	const pkg = slugifyPackageName(packageName);
	return {
		packageName: pkg,
		docsDir,
		install: "pip install hf-doc-builder watchdog",
		cloneRepo: `git clone ${HF_DOC_BUILDER_REPO_URL} && cd doc-builder && pip install -e .`,
		buildMdx: `doc-builder build ${pkg} ${docsDir} --build_dir _build/mdx`,
		buildHtml: `doc-builder build ${pkg} ${docsDir} --build_dir _build/html --html`,
		preview: `doc-builder preview ${pkg} ${docsDir}`,
	};
}

export function checkTocIntegrity(
	toctreeYaml: string,
	files: DocBuilderFile[],
): TocIntegrityResult {
	const referencedLocals: string[] = [];
	const seenRefs = new Set<string>();

	for (const rawLine of toctreeYaml.replace(/\r\n/g, "\n").split("\n")) {
		const match = rawLine.match(/^\s*-?\s*local:\s*["']?([^"'\s#]+)["']?\s*$/);
		if (match) {
			const slug = match[1].trim();
			if (slug && !seenRefs.has(slug)) {
				seenRefs.add(slug);
				referencedLocals.push(slug);
			}
		}
	}

	const diskLocals = files
		.filter((file) => file.kind !== "toctree" && Boolean(file.localSlug))
		.map((file) => file.localSlug as string);
	const diskSet = new Set(diskLocals);

	const orphanFiles = diskLocals.filter((slug) => !seenRefs.has(slug));
	const missingFromDisk = referencedLocals.filter((slug) => !diskSet.has(slug));

	return {
		valid: orphanFiles.length === 0 && missingFromDisk.length === 0,
		referencedLocals,
		diskLocals,
		orphanFiles,
		missingFromDisk,
	};
}

export function lintDocBuilderMdx(
	filePath: string,
	content: string,
): DocBuilderLintIssue[] {
	const issues: DocBuilderLintIssue[] = [];
	const normalized = content.replace(/\r\n/g, "\n");
	const trimmed = normalized.trim();

	if (!trimmed) {
		issues.push({
			filePath,
			line: 1,
			rule: "EMPTY_DOC",
			severity: "error",
			message: "Document file is empty.",
		});
		return issues;
	}

	const lines = normalized.split("\n");
	let inCodeFence = false;
	let tipBalance = 0;
	let hfOptionsBalance = 0;

	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		if (/^\s*```/.test(line)) {
			inCodeFence = !inCodeFence;
			continue;
		}
		if (inCodeFence) continue;

		// Check [[autodoc]] trailing blank-line rule (accounting for indented method filters)
		if (/^\[\[autodoc\]\]\s+\S+/.test(line.trim())) {
			let endIdx = i;
			while (
				endIdx + 1 < lines.length &&
				/^\s+-\s+\S+/.test(lines[endIdx + 1])
			) {
				endIdx += 1;
			}
			const nextLine = lines[endIdx + 1];
			if (nextLine !== undefined && nextLine.trim() !== "") {
				issues.push({
					filePath,
					line: endIdx + 1,
					rule: "AUTODOC_BLANK_LINE",
					severity: "error",
					message:
						"doc-builder requires an empty line immediately after every [[autodoc]] block.",
				});
			}
		}

		const openTips = (line.match(/<Tip(?:\s+[^>]*)?>/g) ?? []).length;
		const closeTips = (line.match(/<\/Tip>/g) ?? []).length;
		tipBalance += openTips - closeTips;

		const openOpts = (line.match(/<hfoptions(?:\s+[^>]*)?>/g) ?? []).length;
		const closeOpts = (line.match(/<\/hfoptions>/g) ?? []).length;
		hfOptionsBalance += openOpts - closeOpts;
	}

	if (tipBalance !== 0) {
		issues.push({
			filePath,
			line: lines.length,
			rule: "UNCLOSED_TIP",
			severity: "error",
			message: `Unbalanced <Tip> component tags (net delta ${tipBalance}).`,
		});
	}

	if (hfOptionsBalance !== 0) {
		issues.push({
			filePath,
			line: lines.length,
			rule: "UNCLOSED_HFOPTIONS",
			severity: "error",
			message: `Unbalanced <hfoptions> component tags (net delta ${hfOptionsBalance}).`,
		});
	}

	return issues;
}

export function buildDocBuilderPackage(input: {
	report: BlueprintCoverageReport;
	taskSourcesByTask: Record<string, Array<{ path: string; content: string }>>;
	packageName?: string;
}): DocBuilderPackage {
	const { report, taskSourcesByTask } = input;
	const docsRoot = "docs/source/en";
	const pkgName = slugifyPackageName(input.packageName ?? report.projectName);
	const cli = buildDocBuilderCliCommands(pkgName, docsRoot);

	const taskEntries = report.rows.map((row) => ({
		row,
		localSlug: slugifyTaskTitle(row.phase, row.shortTitle),
	}));

	const toctreeLines: string[] = [
		`- sections:`,
		`  - local: index`,
		`    title: Blueprint Overview`,
		`  - local: coverage_audit`,
		`    title: Test Coverage Audit`,
		`  title: Get Started`,
		`- sections:`,
	];

	for (const { row, localSlug } of taskEntries) {
		toctreeLines.push(`  - local: ${localSlug}`);
		toctreeLines.push(`    title: "0${row.phase}. ${row.title}"`);
	}
	toctreeLines.push(`  title: Execution Task Nodes`);

	const toctreeContent = `${toctreeLines.join("\n")}\n`;

	const indexTip =
		report.immediateCount > 0
			? `<Tip warning={true}>\n\n${report.immediateCount} of ${report.totalTasks} blueprint task nodes are currently below 50% test coverage and require immediate intervention. See [Test Coverage Audit](./coverage_audit) for remediation actions.\n\n</Tip>`
			: `<Tip>\n\nAll ${report.totalTasks} blueprint task nodes currently meet or exceed the 50% coverage threshold (aggregate ${report.overallCoveragePct}%).\n\n</Tip>`;

	const indexContent = [
		`<!-- Generated for huggingface/doc-builder (${HF_DOC_BUILDER_REPO_URL}) -->`,
		`# ${report.projectName} Blueprint Documentation`,
		``,
		indexTip,
		``,
		`This documentation package is structured for **Hugging Face \`doc-builder\`** (\`hf-doc-builder\`) with validated \`_toctree.yml\` navigation, MDX callout components, and \`[[autodoc]]\` API reference tags for \`${report.baseModelId}\`.`,
		``,
		`## Configuration Snapshot`,
		``,
		`| Field | Value |`,
		`| :--- | :--- |`,
		`| Base Model | \`${report.baseModelId}\` |`,
		`| Dataset | \`${report.datasetId}\` |`,
		`| Training Profile | \`${report.fineTuneMethod}\` |`,
		`| Serving Mode | \`${report.servingMode}\` |`,
		`| Aggregate Coverage | **${report.overallCoveragePct}%** (${report.totalCoveredFiles}/${report.totalTestableFiles} testable files) |`,
		``,
		`## Build & Live Preview with \`hf-doc-builder\``,
		``,
		`<hfoptions id="doc-builder-cli">`,
		`<hfoption id="Build HTML">`,
		``,
		"```bash",
		cli.install,
		cli.buildHtml,
		"```",
		``,
		`</hfoption>`,
		`<hfoption id="Live Preview">`,
		``,
		"```bash",
		cli.preview,
		"```",
		``,
		`</hfoption>`,
		`</hfoptions>`,
		``,
	].join("\n");

	const auditCallout =
		report.immediateCount > 0
			? [
					`<Tip warning={true}>`,
					``,
					`**Immediate Coverage Intervention Required:** ${report.immediateCount} task ${report.immediateCount === 1 ? "node" : "nodes"} fall below 50% test coverage (${report.immediateNodes.map((n) => `Phase 0${n.phase}: ${n.coveragePct}%`).join(", ")}).`,
					``,
					`</Tip>`,
				].join("\n")
			: [
					`<Tip>`,
					``,
					`**Coverage Healthy:** No blueprint task nodes require immediate intervention.`,
					``,
					`</Tip>`,
				].join("\n");

	const auditMatrixRows = report.rows.map((row) => {
		const statusLabel =
			row.intervention === "immediate"
				? "Immediate Intervention"
				: row.intervention === "monitor"
					? "Monitor (50–85%)"
					: "Healthy (>85%)";
		return `| Phase 0${row.phase} | ${row.title} | ${row.coveragePct}% | ${statusLabel} | ${row.coveredFileCount}/${row.testableFileCount} | ${row.pendingScenarioCount} |`;
	});

	const coverageAuditContent = [
		`# Blueprint Test Coverage Audit`,
		``,
		auditCallout,
		``,
		`Report ID: \`${report.reportId}\` · Aggregate Coverage: **${report.overallCoveragePct}%** · Checklist Progress: **${report.checklistCompleted}/${report.checklistTotal}** (${report.checklistPct}%).`,
		``,
		`## Task Node Coverage Matrix`,
		``,
		`| Phase | Task Node | Coverage | Status | Files Covered | Queued Scenarios |`,
		`| :--- | :--- | ---: | :--- | ---: | ---: |`,
		...auditMatrixRows,
		``,
		`## Priority Remediation Actions`,
		``,
		...(report.immediateNodes.length > 0
			? report.immediateNodes.map(
					(node) =>
						`- **Phase 0${node.phase} (${node.coveragePct}%)** — ${node.title}: ${node.recommendedAction}`,
				)
			: [
					`- All ${report.totalTasks} blueprint phases exceed the 50% immediate-intervention floor.`,
				]),
		``,
	].join("\n");

	const files: DocBuilderFile[] = [
		{
			path: `${docsRoot}/_toctree.yml`,
			localSlug: null,
			title: "_toctree.yml",
			kind: "toctree",
			content: toctreeContent,
			autodocSymbols: [],
		},
		{
			path: `${docsRoot}/index.md`,
			localSlug: "index",
			title: "Blueprint Overview",
			kind: "overview",
			content: indexContent,
			autodocSymbols: [],
		},
		{
			path: `${docsRoot}/coverage_audit.md`,
			localSlug: "coverage_audit",
			title: "Test Coverage Audit",
			kind: "audit",
			content: coverageAuditContent,
			needsIntervention: report.immediateCount > 0,
			autodocSymbols: [],
		},
	];

	for (const { row, localSlug } of taskEntries) {
		const sources = taskSourcesByTask[row.taskId] ?? [];
		const symbolSet = new Set<string>();
		const autodocBlocks: string[] = [];

		for (const source of sources) {
			const diff = detectAddedTaskNodeLogic("", source.content, source.path);
			const moduleName = source.path
				.replace(/\.[^.]+$/, "")
				.replace(/[/-]+/g, ".");
			for (const sym of diff.detectedSymbols.slice(0, 6)) {
				const qualified = `${pkgName}.${moduleName}.${sym}`;
				if (!symbolSet.has(qualified)) {
					symbolSet.add(qualified);
				}
			}
			if (diff.detectedSymbols.length > 0) {
				const primary = diff.detectedSymbols[0];
				const extras = diff.detectedSymbols.slice(1, 5);
				const blockLines = [`[[autodoc]] ${pkgName}.${moduleName}.${primary}`];
				for (const extra of extras) {
					blockLines.push(`    - ${extra}`);
				}
				autodocBlocks.push(blockLines.join("\n"));
			}
		}

		const tipBlock =
			row.intervention === "immediate"
				? `<Tip warning={true}>\n\n**Coverage Intervention (${row.coveragePct}%):** ${row.recommendedAction}\n\n</Tip>`
				: `<Tip>\n\n**Coverage Status (${row.coveragePct}%):** ${row.recommendedAction}\n\n</Tip>`;

		const artifactList =
			sources.length > 0
				? sources.map((s) => `- \`${s.path}\``)
				: [`- \`${row.fileName}\``];

		const taskLines: string[] = [
			`# Phase 0${row.phase}: ${row.title}`,
			``,
			tipBlock,
			``,
			`Blueprint spec: \`${row.fileName}\` · Ecosystem tools: ${row.hfTools.join(", ")}.`,
			``,
			`## Artifacts`,
			``,
			...artifactList,
			``,
			`## API Reference (\`[[autodoc]]\`)`,
			``,
		];

		if (autodocBlocks.length > 0) {
			for (const block of autodocBlocks) {
				taskLines.push(block);
				taskLines.push(``); // Mandatory empty line after every [[autodoc]] block
			}
		} else {
			taskLines.push(
				`No exported Python or TypeScript symbols detected yet in this phase. Add callable functions in the Task Node Editor to populate \`[[autodoc]]\` entries.`,
			);
			taskLines.push(``);
		}

		files.push({
			path: `${docsRoot}/${localSlug}.md`,
			localSlug,
			title: `0${row.phase}. ${row.shortTitle}`,
			kind: "task",
			content: taskLines.join("\n"),
			taskId: row.taskId,
			needsIntervention: row.intervention === "immediate",
			autodocSymbols: Array.from(symbolSet),
		});
	}

	const tocIntegrity = checkTocIntegrity(toctreeContent, files);
	const lintIssues: DocBuilderLintIssue[] = [];
	for (const file of files) {
		if (file.kind !== "toctree") {
			lintIssues.push(...lintDocBuilderMdx(file.path, file.content));
		}
	}

	return {
		packageName: pkgName,
		docsRoot,
		repoUrl: HF_DOC_BUILDER_REPO_URL,
		generatedAt: report.generatedAt,
		files,
		tocIntegrity,
		lintIssues,
		cli,
	};
}

/**
 * Safely parses a `huggingface/doc-builder` MDX document into typed blocks
 * for React rendering without raw HTML injection.
 */
export function parseDocBuilderMdxPreview(
	content: string,
): DocBuilderPreviewBlock[] {
	const lines = content.replace(/\r\n/g, "\n").split("\n");
	const blocks: DocBuilderPreviewBlock[] = [];
	let i = 0;

	while (i < lines.length) {
		const raw = lines[i];
		const trimmed = raw.trim();

		if (
			!trimmed ||
			trimmed.startsWith("<!--") ||
			/^<\/?hfoptions(?:\s+[^>]*)?>$/.test(trimmed) ||
			/^<\/?hfoption(?:\s+[^>]*)?>$/.test(trimmed)
		) {
			i += 1;
			continue;
		}

		// Heading
		const headingMatch = trimmed.match(/^(#{1,3})\s+(.+)$/);
		if (headingMatch) {
			blocks.push({
				type: "heading",
				level: headingMatch[1].length as 1 | 2 | 3,
				text: headingMatch[2].trim(),
			});
			i += 1;
			continue;
		}

		// <Tip> callout
		const tipOpen = trimmed.match(/^<Tip(?:\s+warning=\{(true|false)\})?>$/);
		if (tipOpen) {
			const warning = tipOpen[1] === "true";
			const tipLines: string[] = [];
			i += 1;
			while (i < lines.length && lines[i].trim() !== "</Tip>") {
				if (lines[i].trim()) tipLines.push(lines[i].trim());
				i += 1;
			}
			i += 1; // skip </Tip>
			blocks.push({
				type: "tip",
				warning,
				text: tipLines.join(" "),
			});
			continue;
		}

		// [[autodoc]] directive
		const autodocMatch = trimmed.match(/^\[\[autodoc\]\]\s+(.+)$/);
		if (autodocMatch) {
			const symbol = autodocMatch[1].trim();
			const methods: string[] = [];
			i += 1;
			while (i < lines.length && /^\s+-\s+(.+)$/.test(lines[i])) {
				const m = lines[i].match(/^\s+-\s+(.+)$/);
				if (m) methods.push(m[1].trim());
				i += 1;
			}
			blocks.push({ type: "autodoc", symbol, methods });
			continue;
		}

		// Code fence
		const fenceMatch = trimmed.match(/^```([a-zA-Z0-9_-]*)$/);
		if (fenceMatch) {
			const language = fenceMatch[1] || "text";
			const codeLines: string[] = [];
			i += 1;
			while (i < lines.length && !lines[i].trim().startsWith("```")) {
				codeLines.push(lines[i]);
				i += 1;
			}
			i += 1; // skip closing fence
			blocks.push({
				type: "code",
				language,
				code: codeLines.join("\n"),
			});
			continue;
		}

		// Markdown table
		if (
			trimmed.startsWith("|") &&
			i + 1 < lines.length &&
			/^\|[\s:|-]+\|$/.test(lines[i + 1].trim())
		) {
			const parseCells = (rowLine: string) =>
				rowLine
					.trim()
					.replace(/^\||\|$/g, "")
					.split("|")
					.map((c) => c.trim());
			const headers = parseCells(lines[i]);
			i += 2; // skip header + divider
			const rows: string[][] = [];
			while (i < lines.length && lines[i].trim().startsWith("|")) {
				rows.push(parseCells(lines[i]));
				i += 1;
			}
			blocks.push({ type: "table", headers, rows });
			continue;
		}

		// Unordered list
		if (/^-\s+/.test(trimmed)) {
			const items: string[] = [];
			while (i < lines.length && /^-\s+/.test(lines[i].trim())) {
				items.push(lines[i].trim().replace(/^-\s+/, ""));
				i += 1;
			}
			blocks.push({ type: "list", items });
			continue;
		}

		// Paragraph
		const paraLines: string[] = [trimmed];
		i += 1;
		while (
			i < lines.length &&
			lines[i].trim() !== "" &&
			!/^(#{1,3}\s|<Tip|<\/?hfoption|\[\[autodoc\]\]|```|\||-\s)/.test(
				lines[i].trim(),
			)
		) {
			paraLines.push(lines[i].trim());
			i += 1;
		}
		blocks.push({ type: "paragraph", text: paraLines.join(" ") });
	}

	return blocks;
}

export function formatDocBuilderBundleExport(pkg: DocBuilderPackage): string {
	const sections: string[] = [
		`# Hugging Face doc-builder Bundle (${pkg.packageName})`,
		``,
		`Source toolchain: ${pkg.repoUrl}`,
		`Generated: ${pkg.generatedAt}`,
		``,
		`## CLI Quickstart`,
		"```bash",
		pkg.cli.install,
		pkg.cli.buildHtml,
		pkg.cli.preview,
		"```",
		``,
	];

	for (const file of pkg.files) {
		const fence = file.kind === "toctree" ? "yaml" : "markdown";
		sections.push(`---`, ``, `## \`${file.path}\``, ``, `\`\`\`${fence}`, file.content.trimEnd(), `\`\`\``, ``);
	}

	return sections.join("\n");
}
