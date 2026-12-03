import { useMemo, useState } from "react";
import { Check, GitPullRequestArrow, RotateCcw } from "lucide-react";
import {
	canFinalizeDocsPr,
	DOC_SECTION_REVISIONS,
	type DocLintError,
	type DocsPrStatus,
} from "../../lib/bizOpsEngine";

interface DocsPrBacklogViewProps {
	lintErrors: DocLintError[];
	prStatus: DocsPrStatus;
	onToggleLintError: (id: string, resolved: boolean) => Promise<void>;
	onFixAllLintErrors: (resolved: boolean) => Promise<void>;
	onUpdatePrStatus: (status: DocsPrStatus) => Promise<void>;
}

export function DocsPrBacklogView({
	lintErrors,
	prStatus,
	onToggleLintError,
	onFixAllLintErrors,
	onUpdatePrStatus,
}: DocsPrBacklogViewProps) {
	const [busy, setBusy] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);

	const remainingCount = useMemo(
		() => lintErrors.filter((e) => !e.resolved).length,
		[lintErrors],
	);
	const readyToFinalize = canFinalizeDocsPr(lintErrors);

	const handleFixAll = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			await onFixAllLintErrors(remainingCount > 0);
		} finally {
			setBusy(false);
		}
	};

	const handleAdvancePr = async () => {
		setBusy(true);
		setErrorMsg(null);
		try {
			const next: DocsPrStatus =
				prStatus === "draft"
					? "ready-for-review"
					: prStatus === "ready-for-review"
						? "approved"
						: "draft";
			await onUpdatePrStatus(next);
		} catch (err) {
			setErrorMsg(
				err instanceof Error
					? err.message
					: "Resolve all 12 linter errors first.",
			);
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className="space-y-6">
			{/* Top Summary + PR Finalizer Banner */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div className="space-y-1">
					<div className="flex flex-wrap items-center gap-2 text-xs font-mono">
						<span className="font-semibold text-amber-800">PR #2194</span>
						<span className="text-slate-400">·</span>
						<span
							className={`font-semibold ${
								prStatus === "approved"
									? "text-[#9A6B12]"
									: prStatus === "ready-for-review"
										? "text-blue-700"
										: "text-slate-600"
							}`}
						>
							{prStatus === "approved"
								? "Approved by Engineering"
								: prStatus === "ready-for-review"
									? "Ready for Engineering Review"
									: "Draft — Blocked on Linter"}
						</span>
						<span className="text-slate-400">·</span>
						<span className="tabular-nums text-slate-600">
							{remainingCount} remaining of {lintErrors.length} linter errors
						</span>
					</div>
					<h2 className="text-base font-bold text-slate-950">
						Public Developer Documentation Backlog Refresh
					</h2>
					<p className="text-xs text-slate-600">
						Revise outdated auth, pagination, and webhook sections, resolve all
						12 docs linter errors, and finalize the pull request for engineering
						review.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2.5 shrink-0">
					<button
						type="button"
						disabled={busy}
						onClick={() => void handleFixAll()}
						className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
					>
						{remainingCount > 0 ? (
							<>
								<Check className="w-3.5 h-3.5" aria-hidden="true" />
								<span>Auto-Fix All 12 Linter Errors</span>
							</>
						) : (
							<>
								<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
								<span>Reopen Linter Errors</span>
							</>
						)}
					</button>

					<button
						type="button"
						disabled={busy || (!readyToFinalize && prStatus === "draft")}
						onClick={() => void handleAdvancePr()}
						className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
							readyToFinalize || prStatus !== "draft"
								? "bg-slate-950 text-white hover:bg-slate-800"
								: "bg-slate-100 text-slate-400 cursor-not-allowed"
						}`}
					>
						<GitPullRequestArrow className="w-3.5 h-3.5" aria-hidden="true" />
						<span>
							{prStatus === "draft"
								? "Finalize Engineering PR"
								: prStatus === "ready-for-review"
									? "Mark Approved"
									: "Return PR to Draft"}
						</span>
					</button>
				</div>
			</section>

			{errorMsg && (
				<div
					role="alert"
					className="px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
				>
					{errorMsg}
				</div>
			)}

			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left: 12-Linter-Error Checklist */}
				<section
					aria-label="Twelve public documentation linter errors"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
						<div>
							<h3 className="text-sm font-semibold text-slate-950">
								Docs Linter Diagnostics ({lintErrors.length - remainingCount} /{" "}
								{lintErrors.length} Resolved)
							</h3>
							<p className="text-xs text-slate-500 mt-0.5">
								Markdown, OpenAPI schema, dead link, and code example checks
							</p>
						</div>
						<span
							className={`text-xs font-mono font-semibold ${
								remainingCount === 0 ? "text-[#9A6B12]" : "text-amber-700"
							}`}
						>
							{remainingCount === 0 ? "0 errors" : `${remainingCount} failing`}
						</span>
					</div>

					<div className="divide-y divide-slate-100 max-h-[470px] overflow-y-auto">
						{lintErrors.map((err) => (
							<div
								key={err.id}
								className="px-5 py-3 flex items-start justify-between gap-3 hover:bg-slate-50/70"
							>
								<div className="min-w-0 space-y-0.5">
									<div className="flex flex-wrap items-center gap-2 text-xs font-mono">
										<span className="font-semibold text-slate-900">
											{err.ruleCode}
										</span>
										<span className="text-slate-400">·</span>
										<span className="text-slate-500 break-all">
											{err.filePath}:{err.line}
										</span>
										<span className="text-slate-400">·</span>
										<span
											className={
												err.resolved
													? "text-[#9A6B12] font-semibold"
													: "text-red-700 font-semibold"
											}
										>
											{err.resolved ? "Fixed" : "Failing"}
										</span>
									</div>
									<p className="text-xs text-slate-700">{err.message}</p>
								</div>

								<button
									type="button"
									onClick={() => void onToggleLintError(err.id, !err.resolved)}
									className="text-xs font-medium text-slate-700 hover:text-slate-950 underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
								>
									{err.resolved ? "Reopen" : "Fix"}
								</button>
							</div>
						))}
					</div>
				</section>

				{/* Right: Revised Outdated Documentation Sections */}
				<section
					aria-label="Revised outdated documentation sections"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h3 className="text-sm font-semibold text-slate-950">
							Revised Outdated Sections ({DOC_SECTION_REVISIONS.length})
						</h3>
						<p className="text-xs text-slate-500 mt-0.5">
							PM-verified copy updates bundled in PR #2194
						</p>
					</div>

					<div className="divide-y divide-slate-100">
						{DOC_SECTION_REVISIONS.map((sec) => (
							<div key={sec.id} className="p-5 space-y-2.5">
								<div>
									<p className="text-sm font-semibold text-slate-950">
										{sec.title}
									</p>
									<p className="text-xs font-mono text-slate-500">
										{sec.filePath}
									</p>
								</div>
								<div className="p-3 rounded-lg bg-red-50/60 border border-red-100 text-xs font-mono text-red-900 whitespace-pre-wrap break-words">
									- {sec.outdatedExcerpt}
								</div>
								<div className="p-3 rounded-lg bg-[#FAF3DF]/60 border border-[#EAD59B] text-xs font-mono text-[#3D2904] whitespace-pre-wrap break-words">
									+ {sec.revisedExcerpt}
								</div>
							</div>
						))}
					</div>
				</section>
			</div>
		</div>
	);
}
