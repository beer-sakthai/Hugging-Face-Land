import { useMemo, useState } from "react";
import { Check, Link2Off, RotateCcw } from "lucide-react";
import {
	computeDecommissionSummary,
	isLegacyPrUnblocked,
	type CleanupPrStatus,
	type LegacyCallerRef,
	type LegacyDecommissionPr,
} from "../../lib/codebaseAuditEngine";

interface LegacyDecommissionViewProps {
	refs: LegacyCallerRef[];
	prs: LegacyDecommissionPr[];
	onToggleRef: (id: string, decoupled: boolean) => Promise<void>;
	onUpdatePrStatus: (id: string, status: CleanupPrStatus) => Promise<void>;
}

const REF_TYPE_LABELS: Record<LegacyCallerRef["referenceType"], string> = {
	"bazel-build": "Bazel Build Target",
	"shared-library": "Shared Library",
	"proto-import": "Protobuf Import",
	"runtime-shim": "Runtime Shim",
};

export function LegacyDecommissionView({
	refs,
	prs,
	onToggleRef,
	onUpdatePrStatus,
}: LegacyDecommissionViewProps) {
	const [busyId, setBusyId] = useState<string | null>(null);
	const [prError, setPrError] = useState<string | null>(null);

	const summary = useMemo(
		() => computeDecommissionSummary(refs, prs),
		[refs, prs],
	);

	const handleToggleRef = async (ref: LegacyCallerRef) => {
		setBusyId(ref.id);
		setPrError(null);
		try {
			await onToggleRef(ref.id, !ref.decoupled);
		} finally {
			setBusyId(null);
		}
	};

	const handleMergePr = async (pr: LegacyDecommissionPr) => {
		setBusyId(pr.id);
		setPrError(null);
		try {
			await onUpdatePrStatus(
				pr.id,
				pr.status === "merged" ? "approved" : "merged",
			);
		} catch (err) {
			setPrError(
				err instanceof Error
					? err.message
					: "Decouple all blocking build and library references first.",
			);
		} finally {
			setBusyId(null);
		}
	};

	const pctRemoved =
		summary.totalDeprecatedLoc > 0
			? Math.round((summary.eliminatedLoc / summary.totalDeprecatedLoc) * 100)
			: 0;

	return (
		<div className="space-y-6">
			{/* 4-Column Decommissioning Metrics */}
			<section
				aria-label="Legacy codebase decommissioning metrics"
				className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
			>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Deprecated Codebase Scope
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.totalDeprecatedLoc.toLocaleString()} LOC
					</p>
					<p className="mt-1 text-xs text-slate-500">
						legacy-monolith-billing post-migration
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Blocking Build & Lib Callers
					</p>
					<p
						className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
							summary.remainingCallers === 0
								? "text-[#9A6B12]"
								: "text-amber-700"
						}`}
					>
						{summary.remainingCallers} / {summary.totalCallers}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Bazel targets · shared libs · protos
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Deprecated LOC Removed
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#9A6B12]">
						{summary.eliminatedLoc.toLocaleString()}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{pctRemoved}% decommissioned across waves
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Decommission Waves
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.mergedPrCount} merged · {summary.readyPrCount} ready
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Auto-unblocks as references decouple
					</p>
				</div>
			</section>

			{prError && (
				<div
					role="alert"
					className="px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-900"
				>
					{prError}
				</div>
			)}

			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left: Remaining Callers & Shared Dependency Decoupler */}
				<section
					aria-label="Remaining build and shared library callers"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h2 className="text-sm font-semibold text-slate-950">
							Traced Build & Shared Library Callers
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Decouple each remaining downstream build target, proto import, or
							shared library reference to unblock deletion PRs
						</p>
					</div>

					<div className="divide-y divide-slate-100">
						{refs.map((ref) => (
							<div
								key={ref.id}
								className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
							>
								<div className="min-w-0 space-y-1">
									<div className="flex flex-wrap items-center gap-2 text-xs font-mono">
										<span className="font-semibold text-slate-950">
											{ref.callerService}
										</span>
										<span className="text-slate-400">·</span>
										<span className="text-slate-600">
											{REF_TYPE_LABELS[ref.referenceType]}
										</span>
										<span className="text-slate-400">·</span>
										<span
											className={
												ref.decoupled
													? "text-[#9A6B12] font-semibold"
													: "text-amber-700 font-semibold"
											}
										>
											{ref.decoupled ? "Decoupled" : "Blocking"}
										</span>
									</div>
									<p className="text-xs font-mono text-slate-700 break-all">
										{ref.targetSymbol} ({ref.filePath})
									</p>
									<p className="text-xs text-slate-500">
										{ref.replacementNote}
									</p>
								</div>

								<button
									type="button"
									disabled={busyId === ref.id}
									onClick={() => void handleToggleRef(ref)}
									className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										ref.decoupled
											? "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
											: "bg-slate-950 text-white hover:bg-slate-800"
									}`}
								>
									{ref.decoupled ? (
										<>
											<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Restore Ref</span>
										</>
									) : (
										<>
											<Link2Off className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Decouple Reference</span>
										</>
									)}
								</button>
							</div>
						))}
					</div>
				</section>

				{/* Right: Decommissioning Pull Request Waves (~40,000 LOC) */}
				<section
					aria-label="Legacy decommissioning pull requests"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h2 className="text-sm font-semibold text-slate-950">
							Decommissioning Pull Requests (~40,000 LOC)
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Each wave unlocks automatically once its blocking callers are
							decoupled
						</p>
					</div>

					<div className="divide-y divide-slate-100">
						{prs.map((pr) => {
							const unblocked = isLegacyPrUnblocked(pr, refs);
							const blockingCount = pr.requiredRefIds.filter(
								(reqId) => !refs.find((r) => r.id === reqId)?.decoupled,
							).length;

							return (
								<div key={pr.id} className="p-5 space-y-3">
									<div className="flex items-center justify-between gap-2 text-xs font-mono">
										<span className="font-semibold text-amber-800">
											PR #{pr.prNumber}
										</span>
										<span
											className={`font-semibold ${
												pr.status === "merged"
													? "text-[#9A6B12]"
													: unblocked
														? "text-blue-700"
														: "text-amber-700"
											}`}
										>
											{pr.status === "merged"
												? "Merged"
												: unblocked
													? "Ready to Merge"
													: `Blocked (${blockingCount} refs)`}
										</span>
									</div>

									<div>
										<h3 className="text-sm font-semibold text-slate-950">
											{pr.title}
										</h3>
										<p className="mt-1 text-xs leading-5 text-slate-600">
											{pr.summary}
										</p>
									</div>

									<div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
										<span className="text-xs font-mono tabular-nums text-slate-500">
											-{pr.locRemoved.toLocaleString()} LOC · {pr.filesDeleted}{" "}
											files
										</span>

										<button
											type="button"
											disabled={
												busyId === pr.id ||
												(!unblocked && pr.status !== "merged")
											}
											onClick={() => void handleMergePr(pr)}
											className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
												pr.status === "merged"
													? "border border-[#DFC278] bg-[#FAF3DF] text-[#7A5209] hover:bg-[#F3E6C0]"
													: unblocked
														? "bg-slate-950 text-white hover:bg-slate-800"
														: "bg-slate-100 text-slate-400 cursor-not-allowed"
											}`}
										>
											{pr.status === "merged" ? (
												<>
													<Check className="w-3.5 h-3.5" aria-hidden="true" />
													<span>Merged (Reopen)</span>
												</>
											) : unblocked ? (
												<span>Merge Decommission PR</span>
											) : (
												<span>Blocked by Callers</span>
											)}
										</button>
									</div>
								</div>
							);
						})}
					</div>
				</section>
			</div>
		</div>
	);
}
