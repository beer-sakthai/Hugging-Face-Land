import { useMemo, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import {
	computeFeatureRemovalSummary,
	FEATURE_REMOVAL_PHASES,
	type CleanupPrStatus,
	type FeatureRemovalPr,
} from "../../lib/codebaseAuditEngine";

interface FeatureRemovalViewProps {
	prs: FeatureRemovalPr[];
	onUpdatePrStatus: (id: string, status: CleanupPrStatus) => Promise<void>;
}

const NEXT_STATUS: Record<CleanupPrStatus, CleanupPrStatus | null> = {
	draft: "in-review",
	"in-review": "approved",
	approved: "merged",
	merged: null,
};

function formatPrStatus(status: CleanupPrStatus): {
	label: string;
	className: string;
} {
	switch (status) {
		case "merged":
			return { label: "Merged", className: "text-[#9A6B12]" };
		case "approved":
			return { label: "Approved", className: "text-blue-700" };
		case "in-review":
			return { label: "In Review", className: "text-amber-700" };
		default:
			return { label: "Draft", className: "text-slate-600" };
	}
}

export function FeatureRemovalView({
	prs,
	onUpdatePrStatus,
}: FeatureRemovalViewProps) {
	const [selectedPrId, setSelectedPrId] = useState<string>(prs[0]?.id ?? "");
	const [busyId, setBusyId] = useState<string | null>(null);

	const summary = useMemo(
		() => computeFeatureRemovalSummary(FEATURE_REMOVAL_PHASES, prs),
		[prs],
	);

	const activePr = prs.find((p) => p.id === selectedPrId) ?? prs[0];

	const handleAdvance = async (pr: FeatureRemovalPr) => {
		const next = NEXT_STATUS[pr.status];
		if (!next) return;
		setBusyId(pr.id);
		try {
			await onUpdatePrStatus(pr.id, next);
		} finally {
			setBusyId(null);
		}
	};

	const handleResetPr = async (pr: FeatureRemovalPr) => {
		setBusyId(pr.id);
		try {
			await onUpdatePrStatus(pr.id, "draft");
		} finally {
			setBusyId(null);
		}
	};

	return (
		<div className="space-y-6">
			{/* 4-Column Feature Removal Metrics */}
			<section
				aria-label="Unlaunched feature removal metrics"
				className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
			>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Cross-Repo Scope Mapped
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.totalFiles} files
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Source · 38 string tables · 14 DB schemas
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Unused Code Eliminated
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#9A6B12]">
						{summary.removedLoc.toLocaleString()} /{" "}
						{summary.totalLoc.toLocaleString()}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{summary.percentComplete}% of 16,000 target LOC removed
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Files Cleared
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.removedFiles} / {summary.totalFiles}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Across 5 connected repositories
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Cleanup PR Sequence
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.mergedPrCount} / {prs.length}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Ordered 4-phase dependency rollout
					</p>
				</div>
			</section>

			{/* Progress Bar */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2 text-xs">
					<span className="font-semibold text-slate-950">
						Unlaunched Feature Removal Progress —{" "}
						<span className="font-mono text-amber-800">
							v2_tiered_billing_preview
						</span>
					</span>
					<span className="font-mono tabular-nums text-slate-600">
						-{summary.removedLoc.toLocaleString()} LOC merged ({summary.percentComplete}
						%)
					</span>
				</div>
				<div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
					<div
						className="h-full bg-[#B8860B] transition-all duration-300"
						style={{ width: `${summary.percentComplete}%` }}
					/>
				</div>
			</section>

			{/* Main Split: 4-Phase Ordered Removal Plan + Selected PR Diff Preview */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="Phased feature removal sequence"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h2 className="text-sm font-semibold text-slate-950">
							Phased Removal Sequence & Generated Cleanup PRs
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Cross-repository references ordered from flags and string tables
							down to SQL drop migrations
						</p>
					</div>

					<div className="divide-y divide-slate-100">
						{FEATURE_REMOVAL_PHASES.map((phase) => {
							const pr = prs.find((item) => item.phaseId === phase.id);
							if (!pr) return null;
							const statusMeta = formatPrStatus(pr.status);
							const nextStatus = NEXT_STATUS[pr.status];
							const isSelected = activePr?.id === pr.id;
							const prevPr =
								phase.dependsOnPhase !== null
									? prs.find(
											(item) => item.phaseId === `phase-${phase.dependsOnPhase}`,
										)
									: null;
							const waitingOnPrior =
								nextStatus === "merged" &&
								prevPr !== null &&
								prevPr !== undefined &&
								prevPr.status !== "merged";

							return (
								<div
									key={phase.id}
									className={`p-5 transition-colors ${
										isSelected ? "bg-amber-50/50" : "hover:bg-slate-50/70"
									}`}
								>
									<div className="flex flex-wrap items-start justify-between gap-3">
										<button
											type="button"
											onClick={() => setSelectedPrId(pr.id)}
											className="text-left flex-1 min-w-0 cursor-pointer"
										>
											<div className="flex flex-wrap items-center gap-2 text-xs font-mono">
												<span className="font-semibold text-amber-800">
													Phase 0{phase.phaseNumber}
												</span>
												<span className="text-slate-400">·</span>
												<span className="text-slate-600">PR #{pr.prNumber}</span>
												<span className="text-slate-400">·</span>
												<span className={`font-semibold ${statusMeta.className}`}>
													{statusMeta.label}
												</span>
											</div>
											<h3 className="mt-1 text-sm font-semibold text-slate-950">
												{phase.title}
											</h3>
											<p className="mt-1 text-xs text-slate-600">
												{phase.artifactScope}
											</p>
											<p className="mt-1.5 text-xs font-mono tabular-nums text-slate-500">
												{phase.fileCount} files · -{phase.locCount.toLocaleString()}{" "}
												LOC · {phase.repos.join(", ")}
											</p>
										</button>

										<div className="flex items-center gap-2 shrink-0">
											{nextStatus ? (
												<button
													type="button"
													disabled={busyId === pr.id || waitingOnPrior}
													onClick={() => void handleAdvance(pr)}
													className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
														waitingOnPrior
															? "bg-slate-100 text-slate-400 cursor-not-allowed"
															: "bg-slate-950 text-white hover:bg-slate-800"
													}`}
												>
													<span>
														{waitingOnPrior
															? `Await Phase 0${phase.dependsOnPhase}`
															: nextStatus === "in-review"
																? "Submit Review"
																: nextStatus === "approved"
																	? "Approve PR"
																	: "Merge Cleanup PR"}
													</span>
													{!waitingOnPrior && (
														<ArrowRight
															className="w-3.5 h-3.5"
															aria-hidden="true"
														/>
													)}
												</button>
											) : (
												<button
													type="button"
													disabled={busyId === pr.id}
													onClick={() => void handleResetPr(pr)}
													className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#7A5209] border border-[#DFC278] bg-[#FAF3DF] hover:bg-[#F3E6C0] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
												>
													<Check className="w-3.5 h-3.5" aria-hidden="true" />
													<span>Merged (Reset)</span>
												</button>
											)}
										</div>
									</div>
								</div>
							);
						})}
					</div>
				</section>

				{/* Right: Cleanup PR Inspector */}
				<aside
					aria-label="Selected cleanup pull request preview"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 min-w-0"
				>
					{activePr ? (
						<>
							<div>
								<div className="flex items-center justify-between gap-2 text-xs font-mono">
									<span className="font-semibold text-amber-800">
										PR #{activePr.prNumber}
									</span>
									<span
										className={`font-semibold ${formatPrStatus(activePr.status).className}`}
									>
										{formatPrStatus(activePr.status).label}
									</span>
								</div>
								<h3 className="mt-1 text-base font-semibold text-slate-950">
									{activePr.title}
								</h3>
								<p className="mt-1 text-xs font-mono tabular-nums text-slate-500">
									{activePr.filesChanged} files deleted · -
									{activePr.locRemoved.toLocaleString()} lines
								</p>
							</div>

							<div className="pt-3 border-t border-slate-100 space-y-2">
								<p className="text-xs font-semibold text-slate-500">
									Mapped Reference Layers
								</p>
								<ul className="space-y-1 text-xs text-slate-700">
									{activePr.touchedAreas.map((area) => (
										<li key={area} className="font-mono">
											· {area}
										</li>
									))}
								</ul>
							</div>

							<div className="pt-3 border-t border-slate-100">
								<p className="text-xs font-semibold text-slate-500">
									Generated Cleanup Diff
								</p>
								<pre className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono leading-5 text-slate-800 whitespace-pre-wrap break-words">
									{activePr.diffPreview}
								</pre>
							</div>
						</>
					) : null}
				</aside>
			</div>
		</div>
	);
}
