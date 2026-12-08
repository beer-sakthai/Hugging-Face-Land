import { useMemo, useState } from "react";
import {
	AlertTriangle,
	ArrowUpRight,
	BookOpen,
	Check,
	CheckCircle2,
	Code2,
	Copy,
	Download,
	Eye,
	FileCode2,
	ShieldCheck,
	Terminal,
} from "lucide-react";
import {
	formatDocBuilderBundleExport,
	HF_DOC_BUILDER_DOCS_URL,
	parseDocBuilderMdxPreview,
	type DocBuilderFile,
	type DocBuilderPackage,
} from "../../lib/hfDocBuilderEngine";
import { copyTextToClipboard } from "../../lib/clipboard";

type DocBuilderViewMode = "preview" | "raw" | "lint";

interface HfDocBuilderViewProps {
	docPackage: DocBuilderPackage;
	onInspectTaskNode: (taskId: string) => void;
	onToast?: (message: string) => void;
}

function triggerFileDownload(fileName: string, content: string, mime: string) {
	const blob = new Blob([content], { type: mime });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = fileName;
	document.body.appendChild(anchor);
	anchor.click();
	document.body.removeChild(anchor);
	URL.revokeObjectURL(url);
}

export function HfDocBuilderView({
	docPackage,
	onInspectTaskNode,
	onToast,
}: HfDocBuilderViewProps) {
	const [selectedPath, setSelectedPath] = useState<string>(
		docPackage.files[2]?.path ?? docPackage.files[0]?.path ?? "",
	);
	const [viewMode, setViewMode] = useState<DocBuilderViewMode>("preview");
	const [copiedId, setCopiedId] = useState<string | null>(null);

	const selectedFile: DocBuilderFile =
		docPackage.files.find((f) => f.path === selectedPath) ??
		docPackage.files[0];

	const previewBlocks = useMemo(() => {
		if (!selectedFile || selectedFile.kind === "toctree") return [];
		return parseDocBuilderMdxPreview(selectedFile.content);
	}, [selectedFile]);

	const handleCopy = async (id: string, text: string, label: string) => {
		const ok = await copyTextToClipboard(text);
		if (ok) {
			setCopiedId(id);
			window.setTimeout(() => setCopiedId(null), 1800);
			onToast?.(`Copied ${label}`);
		}
	};

	const handleDownloadSingle = () => {
		if (!selectedFile) return;
		const fileName = selectedFile.path.split("/").pop() ?? "doc.md";
		const mime =
			selectedFile.kind === "toctree"
				? "text/yaml;charset=utf-8"
				: "text/markdown;charset=utf-8";
		triggerFileDownload(fileName, selectedFile.content, mime);
		onToast?.(`Downloaded ${fileName}`);
	};

	const handleDownloadBundle = () => {
		const bundle = formatDocBuilderBundleExport(docPackage);
		const fileName = `${docPackage.packageName}-hf-doc-builder-bundle.md`;
		triggerFileDownload(fileName, bundle, "text/markdown;charset=utf-8");
		onToast?.(`Downloaded ${fileName}`);
	};

	const cliRows = [
		{
			id: "install",
			label: "Install CLI",
			command: docPackage.cli.install,
		},
		{
			id: "clone",
			label: "Clone Source",
			command: docPackage.cli.cloneRepo,
		},
		{
			id: "build",
			label: "Build HTML",
			command: docPackage.cli.buildHtml,
		},
		{
			id: "preview",
			label: "Live Preview",
			command: docPackage.cli.preview,
		},
	];

	return (
		<div className="space-y-5" data-testid="blueprint-doc-builder-view">
			{/* Top Summary & Export Bar */}
			<div className="surface-clover-secondary border border-[var(--border-clover)] rounded-xl px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div className="space-y-1 min-w-0">
					<div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[var(--accent-silver-muted)]">
						<BookOpen
							className="w-3.5 h-3.5 text-[var(--accent-gold)] shrink-0"
							aria-hidden="true"
						/>
						<a
							href={HF_DOC_BUILDER_DOCS_URL}
							target="_blank"
							rel="noreferrer"
							className="text-[var(--accent-gold)] hover:underline underline-offset-2 font-medium"
						>
							huggingface/doc-builder
						</a>
						<span aria-hidden="true">·</span>
						<span className="tabular-nums">
							{docPackage.files.length} files in {docPackage.docsRoot}
						</span>
						<span aria-hidden="true">·</span>
						<span
							data-testid="doc-builder-toc-status"
							className={
								docPackage.tocIntegrity.valid
									? "text-emerald-700 dark:text-emerald-400 font-semibold"
									: "text-red-700 dark:text-red-400 font-semibold"
							}
						>
							TOC Integrity:{" "}
							{docPackage.tocIntegrity.valid ? "Valid" : "Issues Found"}
						</span>
						<span aria-hidden="true">·</span>
						<span
							data-testid="doc-builder-lint-status"
							className={
								docPackage.lintIssues.length === 0
									? "text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums"
									: "text-red-700 dark:text-red-400 font-semibold tabular-nums"
							}
						>
							MDX Lint: {docPackage.lintIssues.length}{" "}
							{docPackage.lintIssues.length === 1 ? "issue" : "issues"}
						</span>
					</div>
					<p className="text-sm text-[var(--accent-silver)]">
						Live <span className="font-mono text-[var(--accent-silver-brighter)]">_toctree.yml</span>,{" "}
						<span className="font-mono text-[var(--accent-silver-brighter)]">{"[[autodoc]]"}</span>{" "}
						API stubs, and coverage-aware MDX docs compiled from your Blueprint task nodes.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2 shrink-0">
					<button
						type="button"
						data-testid="doc-builder-download-file-btn"
						onClick={handleDownloadSingle}
						className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
					>
						<Download className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Download File</span>
					</button>
					<button
						type="button"
						data-testid="doc-builder-download-bundle-btn"
						onClick={handleDownloadBundle}
						className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
					>
						<Download className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Download Doc-Builder Bundle</span>
					</button>
				</div>
			</div>

			{/* Two-Column Workspace: File Tree + CLI on Left, MDX Inspector / Preview on Right */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<aside
					aria-label="Doc-Builder source files and CLI"
					className="xl:col-span-4 space-y-5"
				>
					{/* File Tree */}
					<div className="surface-clover-secondary border border-[var(--border-clover)] rounded-xl overflow-hidden">
						<div className="px-5 py-3.5 border-b border-[var(--border-clover)]">
							<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
								Doc-Builder Source Tree
							</h2>
							<p className="text-xs font-mono text-[var(--accent-silver-muted)] mt-0.5">
								{docPackage.docsRoot}/
							</p>
						</div>

						<div className="divide-y divide-[var(--border-silver)]/60">
							{docPackage.files.map((file) => {
								const active = file.path === selectedFile?.path;
								const shortPath = file.path.replace(
									`${docPackage.docsRoot}/`,
									"",
								);

								return (
									<button
										key={file.path}
										type="button"
										data-testid={`doc-builder-file-${file.localSlug ?? "toctree"}`}
										aria-current={active ? "true" : undefined}
										onClick={() => {
											setSelectedPath(file.path);
											if (file.kind === "toctree" && viewMode === "preview") {
												setViewMode("raw");
											}
										}}
										className={`w-full text-left px-5 py-3 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-gold)] ${
											active
												? "bg-[var(--surface-active)]"
												: "hover:bg-[var(--surface-clover-hover)]"
										}`}
									>
										<div className="flex items-center justify-between gap-2 text-xs">
											<span
												className={`font-mono font-medium truncate ${
													active
														? "text-[var(--accent-gold)]"
														: "text-[var(--accent-silver-brighter)]"
												}`}
											>
												{shortPath}
											</span>
											<div className="flex items-center gap-2 shrink-0 font-mono text-[11px] tabular-nums">
												{file.autodocSymbols.length > 0 && (
													<span className="text-[var(--accent-silver-muted)]">
														{file.autodocSymbols.length} autodoc
													</span>
												)}
												{file.needsIntervention && (
													<span className="text-red-700 dark:text-red-400 font-semibold">
														&lt;50%
													</span>
												)}
											</div>
										</div>
										<p className="mt-0.5 text-xs text-[var(--accent-silver-muted)] truncate">
											{file.title}
										</p>
									</button>
								);
							})}
						</div>
					</div>

					{/* CLI Commands */}
					<div className="surface-clover-secondary border border-[var(--border-clover)] rounded-xl overflow-hidden">
						<div className="px-5 py-3.5 border-b border-[var(--border-clover)] flex items-center gap-2">
							<Terminal
								className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
								aria-hidden="true"
							/>
							<div>
								<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
									hf-doc-builder CLI
								</h2>
								<p className="text-xs text-[var(--accent-silver-muted)]">
									Build HTML or live-preview locally
								</p>
							</div>
						</div>

						<div className="divide-y divide-[var(--border-silver)]/60">
							{cliRows.map((row) => (
								<div key={row.id} className="px-5 py-3 space-y-1.5">
									<div className="flex items-center justify-between gap-2">
										<span className="text-xs font-medium text-[var(--accent-silver)]">
											{row.label}
										</span>
										<button
											type="button"
											data-testid={`doc-builder-copy-cli-${row.id}`}
											onClick={() =>
												void handleCopy(
													`cli-${row.id}`,
													row.command,
													`${row.label} command`,
												)
											}
											className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
										>
											{copiedId === `cli-${row.id}` ? (
												<>
													<Check
														className="w-3 h-3 text-[var(--accent-gold)]"
														aria-hidden="true"
													/>
													<span>Copied</span>
												</>
											) : (
												<>
													<Copy className="w-3 h-3" aria-hidden="true" />
													<span>Copy</span>
												</>
											)}
										</button>
									</div>
									<pre className="p-2.5 rounded-md bg-[var(--surface-control)] border border-[var(--border-silver)] text-[11px] font-mono text-[var(--accent-silver-brighter)] overflow-x-auto">
										<code>{row.command}</code>
									</pre>
								</div>
							))}
						</div>
					</div>
				</aside>

				{/* Right Panel: Selected Document Viewer & Linter */}
				<section
					aria-label="Doc-Builder MDX viewer"
					className="xl:col-span-8 surface-clover-secondary border border-[var(--border-clover)] rounded-xl overflow-hidden"
				>
					{/* Sub-Toolbar */}
					<div className="px-5 py-3.5 border-b border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-3">
						<div className="flex items-center gap-2 min-w-0">
							<FileCode2
								className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
								aria-hidden="true"
							/>
							<span className="font-mono text-xs font-semibold text-[var(--accent-silver-brighter)] truncate">
								{selectedFile?.path}
							</span>
						</div>

						<div className="flex flex-wrap items-center gap-2 shrink-0">
							<div
								role="tablist"
								aria-label="Doc-Builder document view mode"
								className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--surface-control)] border border-[var(--border-silver)]"
							>
								<button
									type="button"
									role="tab"
									aria-selected={viewMode === "preview"}
									disabled={selectedFile?.kind === "toctree"}
									data-testid="doc-builder-mode-preview"
									onClick={() => setViewMode("preview")}
									className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
										viewMode === "preview"
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
											: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
									}`}
								>
									<Eye className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Preview</span>
								</button>
								<button
									type="button"
									role="tab"
									aria-selected={viewMode === "raw"}
									data-testid="doc-builder-mode-raw"
									onClick={() => setViewMode("raw")}
									className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										viewMode === "raw"
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
											: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
									}`}
								>
									<Code2 className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Raw MDX</span>
								</button>
								<button
									type="button"
									role="tab"
									aria-selected={viewMode === "lint"}
									data-testid="doc-builder-mode-lint"
									onClick={() => setViewMode("lint")}
									className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										viewMode === "lint"
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
											: "text-[var(--accent-silver)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
									}`}
								>
									<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Integrity</span>
								</button>
							</div>

							{selectedFile?.taskId && (
								<button
									type="button"
									data-testid="doc-builder-open-task-btn"
									onClick={() => onInspectTaskNode(selectedFile.taskId as string)}
									className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
								>
									<span>Edit Task</span>
									<ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							)}

							<button
								type="button"
								data-testid="doc-builder-copy-file-btn"
								onClick={() =>
									selectedFile &&
									void handleCopy(
										"active-file",
										selectedFile.content,
										selectedFile.path,
									)
								}
								className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)]/60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
							>
								{copiedId === "active-file" ? (
									<>
										<Check
											className="w-3.5 h-3.5 text-[var(--accent-gold)]"
											aria-hidden="true"
										/>
										<span>Copied</span>
									</>
								) : (
									<>
										<Copy className="w-3.5 h-3.5" aria-hidden="true" />
										<span>Copy</span>
									</>
								)}
							</button>
						</div>
					</div>

					{/* Body */}
					{viewMode === "lint" ? (
						<div
							data-testid="doc-builder-integrity-panel"
							className="p-6 space-y-6"
						>
							<div className="space-y-2">
								<h3 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
									Table of Contents Integrity (check_toc_integrity)
								</h3>
								<div className="rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] p-4 space-y-2 text-xs">
									<div className="flex items-center gap-2 font-medium">
										{docPackage.tocIntegrity.valid ? (
											<CheckCircle2
												className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
												aria-hidden="true"
											/>
										) : (
											<AlertTriangle
												className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0"
												aria-hidden="true"
											/>
										)}
										<span className="text-[var(--accent-silver-brighter)]">
											{docPackage.tocIntegrity.valid
												? `All ${docPackage.tocIntegrity.diskLocals.length} generated MDX docs are declared in _toctree.yml with zero orphan or missing files.`
												: "Mismatch detected between _toctree.yml entries and docs on disk."}
										</span>
									</div>
									<p className="font-mono text-[11px] text-[var(--accent-silver-muted)] tabular-nums">
										Referenced entries:{" "}
										{docPackage.tocIntegrity.referencedLocals.join(", ")}
									</p>
								</div>
							</div>

							<div className="space-y-2">
								<h3 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
									MDX &amp; [[autodoc]] CI Linter
								</h3>
								{docPackage.lintIssues.length === 0 ? (
									<div className="rounded-lg border border-[var(--border-silver)] bg-[var(--surface-control)] p-4 flex items-center gap-2 text-xs text-[var(--accent-silver-brighter)]">
										<CheckCircle2
											className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0"
											aria-hidden="true"
										/>
										<span>
											0 lint errors across all{" "}
											{docPackage.files.length - 1} MDX documents (blank lines
											after [[autodoc]], balanced &lt;Tip&gt; and
											&lt;hfoptions&gt; tags verified).
										</span>
									</div>
								) : (
									<ul className="divide-y divide-[var(--border-silver)]/60 rounded-lg border border-red-500/40 bg-red-500/5">
										{docPackage.lintIssues.map((issue, idx) => (
											<li
												key={`${issue.filePath}-${issue.line}-${idx}`}
												className="px-4 py-3 text-xs space-y-0.5"
											>
												<p className="font-mono text-red-700 dark:text-red-400 font-semibold">
													{issue.filePath}:{issue.line} · {issue.rule}
												</p>
												<p className="text-[var(--accent-silver)]">
													{issue.message}
												</p>
											</li>
										))}
									</ul>
								)}
							</div>
						</div>
					) : viewMode === "raw" || selectedFile?.kind === "toctree" ? (
						<div className="bg-[var(--surface-clover-dark)] overflow-x-auto">
							<pre
								data-testid="doc-builder-raw-code"
								className="p-5 text-[13px] font-mono leading-6 text-[var(--accent-silver-brighter)]"
							>
								<code>{selectedFile?.content}</code>
							</pre>
						</div>
					) : (
						<div
							data-testid="doc-builder-mdx-preview"
							className="p-6 sm:p-7 space-y-5"
						>
							{previewBlocks.map((block, idx) => {
								if (block.type === "heading") {
									const cleanHeading = block.text.replace(/`/g, "");
									if (block.level === 1) {
										return (
											<h2
												key={idx}
												className="font-editorial text-2xl font-bold tracking-tight text-[var(--accent-silver-brighter)] pb-3 border-b border-[var(--border-silver)]/70"
											>
												{cleanHeading}
											</h2>
										);
									}
									return (
										<h3
											key={idx}
											className="text-base font-semibold text-[var(--accent-silver-brighter)] pt-2"
										>
											{cleanHeading}
										</h3>
									);
								}

								if (block.type === "tip") {
									return (
										<div
											key={idx}
											className={`rounded-lg border px-4 py-3.5 flex items-start gap-3 text-sm leading-6 ${
												block.warning
													? "border-red-600/35 bg-red-600/10 text-red-900 dark:border-red-500/40 dark:bg-red-500/10 dark:text-red-200"
													: "border-emerald-600/35 bg-emerald-600/10 text-emerald-900 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-200"
											}`}
										>
											{block.warning ? (
												<AlertTriangle
													className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-1"
													aria-hidden="true"
												/>
											) : (
												<CheckCircle2
													className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-1"
													aria-hidden="true"
												/>
											)}
											<p>{block.text.replace(/\*\*/g, "")}</p>
										</div>
									);
								}

								if (block.type === "autodoc") {
									return (
										<div
											key={idx}
											data-testid="doc-builder-autodoc-block"
											className="rounded-lg border border-[var(--border-clover)] bg-[var(--surface-control)] px-4 py-3.5 space-y-2"
										>
											<div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
												<span className="text-[var(--accent-gold)] font-semibold">
													[[autodoc]] {block.symbol}
												</span>
												<span className="text-[var(--accent-silver-muted)]">
													hf-doc-builder API reference
												</span>
											</div>
											{block.methods.length > 0 && (
												<div className="text-xs font-mono text-[var(--accent-silver)]">
													Members: {block.methods.join(" · ")}
												</div>
											)}
										</div>
									);
								}

								if (block.type === "code") {
									return (
										<pre
											key={idx}
											className="p-4 rounded-lg bg-[var(--surface-clover-dark)] border border-[var(--border-silver)] text-xs font-mono leading-6 text-[var(--accent-silver-brighter)] overflow-x-auto"
										>
											<code>{block.code}</code>
										</pre>
									);
								}

								if (block.type === "table") {
									return (
										<div
											key={idx}
											className="overflow-x-auto rounded-lg border border-[var(--border-silver)]"
										>
											<table className="w-full border-collapse text-left text-xs">
												<thead>
													<tr className="bg-[var(--surface-control)] border-b border-[var(--border-silver)] text-[var(--accent-silver-muted)] font-semibold">
														{block.headers.map((header) => (
															<th
																key={header}
																scope="col"
																className="py-2.5 px-3.5"
															>
																{header}
															</th>
														))}
													</tr>
												</thead>
												<tbody className="divide-y divide-[var(--border-silver)]/60">
													{block.rows.map((cells, rIdx) => (
														<tr key={rIdx}>
															{cells.map((cell, cIdx) => (
																<td
																	key={cIdx}
																	className="py-2.5 px-3.5 font-mono tabular-nums text-[var(--accent-silver-brighter)]"
																>
																	{cell.replace(/\*\*/g, "").replace(/`/g, "")}
																</td>
															))}
														</tr>
													))}
												</tbody>
											</table>
										</div>
									);
								}

								if (block.type === "list") {
									return (
										<ul
											key={idx}
											className="list-disc list-inside space-y-1.5 text-sm text-[var(--accent-silver)] leading-6"
										>
											{block.items.map((item, itemIdx) => (
												<li key={itemIdx}>
													{item.replace(/\*\*/g, "").replace(/`/g, "")}
												</li>
											))}
										</ul>
									);
								}

								return (
									<p
										key={idx}
										className="text-sm text-[var(--accent-silver)] leading-6"
									>
										{block.text.replace(/\*\*/g, "").replace(/`/g, "")}
									</p>
								);
							})}
						</div>
					)}
				</section>
			</div>
		</div>
	);
}
