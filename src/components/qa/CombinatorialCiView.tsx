import { useState } from "react";
import { Check, MessageSquareWarning } from "lucide-react";
import type { CombinatorialReport } from "../../lib/qaLabEngine";

interface CombinatorialCiViewProps {
	reports: CombinatorialReport[];
	onReviewReport: (
		id: string,
		reviewStatus: "pending-review" | "approved" | "revision-requested",
		reviewerNote: string,
	) => Promise<void>;
}

function formatReviewStatus(status: CombinatorialReport["reviewStatus"]): {
	label: string;
	className: string;
} {
	switch (status) {
		case "approved":
			return { label: "Remediation Approved", className: "text-[#9A6B12]" };
		case "revision-requested":
			return { label: "Revision Requested", className: "text-amber-700" };
		default:
			return { label: "Pending Review", className: "text-slate-600" };
	}
}

export function CombinatorialCiView({
	reports,
	onReviewReport,
}: CombinatorialCiViewProps) {
	const [selectedId, setSelectedId] = useState<string>(reports[0]?.id ?? "");
	const [noteDraft, setNoteDraft] = useState("");
	const [saving, setSaving] = useState(false);

	const activeReport =
		reports.find((r) => r.id === selectedId) ?? reports[0];

	const handleReview = async (
		status: "approved" | "revision-requested",
	) => {
		if (!activeReport) return;
		setSaving(true);
		try {
			await onReviewReport(
				activeReport.id,
				status,
				noteDraft.trim() ||
					(status === "approved"
						? "Approved proposed UI fix for daily CI merge."
						: "Requested additional mobile viewport verification."),
			);
			setNoteDraft("");
		} finally {
			setSaving(false);
		}
	};

	if (!activeReport) return null;

	const reviewMeta = formatReviewStatus(activeReport.reviewStatus);

	return (
		<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
			{/* Left: Scheduled Daily Report List */}
			<aside
				aria-label="Scheduled daily combinatorial reports"
				className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-5 py-4 border-b border-slate-200">
					<h2 className="text-sm font-semibold text-slate-950">
						Scheduled Daily CI Reports ({reports.length})
					</h2>
					<p className="text-xs text-slate-500 mt-0.5">
						Combinatorial analytics UI sweeps with state captures and PR fixes
					</p>
				</div>

				<div className="divide-y divide-slate-100">
					{reports.map((report) => {
						const active = report.id === activeReport.id;
						const meta = formatReviewStatus(report.reviewStatus);
						return (
							<button
								key={report.id}
								type="button"
								onClick={() => setSelectedId(report.id)}
								className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
									active ? "bg-amber-50/60" : "hover:bg-slate-50/80"
								}`}
							>
								<div className="flex items-center justify-between gap-2 text-xs">
									<span className="font-mono text-slate-500">
										{report.runDate}
									</span>
									<span className={`font-medium ${meta.className}`}>
										{meta.label}
									</span>
								</div>
								<p className="mt-1 text-sm font-semibold text-slate-950">
									{report.platformArea}
								</p>
								<p className="mt-1 text-xs font-mono tabular-nums text-slate-600">
									{report.passedCombinations}/{report.totalCombinations} passed ·{" "}
									<span className="text-red-700 font-medium">
										{report.failedCombinations} failed
									</span>
								</p>
							</button>
						);
					})}
				</div>
			</aside>

			{/* Right: Combinatorial Matrix + Captured Failure Frame + Proposed Remediation */}
			<div className="xl:col-span-8 space-y-6">
				<section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
					<div className="flex flex-wrap items-start justify-between gap-3">
						<div>
							<p className="text-xs font-mono text-slate-500">
								{activeReport.runDate} · {activeReport.id}
							</p>
							<h2 className="mt-1 text-lg font-bold text-slate-950">
								{activeReport.platformArea}
							</h2>
						</div>
						<span className={`text-xs font-semibold ${reviewMeta.className}`}>
							{reviewMeta.label}
						</span>
					</div>

					{/* Visual Failure Frame + Summary */}
					<div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-4 border-t border-slate-100">
						<div className="md:col-span-5">
							<p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
								Captured Failure Viewport Frame
							</p>
							<div className="rounded-lg border border-slate-200 bg-slate-950 p-3">
								<svg
									viewBox="0 0 260 150"
									role="img"
									aria-label="Captured failing viewport wireframe highlighting overlapping sticky metric header"
									className="w-full h-auto"
								>
									<rect x="0" y="0" width="260" height="150" rx="6" fill="#0F172A" />
									<rect x="10" y="10" width="240" height="22" rx="4" fill="#1E293B" />
									<rect x="18" y="17" width="64" height="8" rx="2" fill="#94A3B8" />
									<rect x="196" y="16" width="46" height="10" rx="3" fill="#D97706" />
									<rect x="10" y="40" width="240" height="24" rx="4" fill="#1E293B" />
									<rect x="16" y="46" width="70" height="12" rx="2" fill="#DC2626" opacity="0.85" />
									<rect x="64" y="46" width="92" height="12" rx="2" fill="#F59E0B" opacity="0.7" />
									<text x="16" y="79" fill="#FCA5A5" fontSize="8.5" fontFamily="monospace">
										{activeReport.failingSelector.length > 38
											? `${activeReport.failingSelector.slice(0, 37)}…`
											: activeReport.failingSelector}
									</text>
									<rect x="10" y="90" width="240" height="16" rx="3" fill="#1E293B" />
									<rect x="10" y="112" width="240" height="16" rx="3" fill="#1E293B" />
									<rect x="10" y="134" width="160" height="8" rx="2" fill="#334155" />
								</svg>
							</div>
						</div>

						<div className="md:col-span-7 space-y-3 min-w-0">
							<div>
								<p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
									Failure Summary
								</p>
								<p className="mt-1 text-sm leading-6 text-slate-800">
									{activeReport.failureSummary}
								</p>
								<p className="mt-1 text-xs font-mono text-slate-500 break-all">
									Selector: {activeReport.failingSelector}
								</p>
							</div>

							<div>
								<p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
									Proposed Code Remediation
								</p>
								<p className="mt-1 text-xs leading-5 text-slate-700">
									{activeReport.proposedRemediation}
								</p>
								<pre className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono leading-5 text-slate-800 whitespace-pre-wrap break-words">
									{activeReport.diffSnippet}
								</pre>
							</div>
						</div>
					</div>

					{/* Review Action Bar */}
					<div className="pt-4 border-t border-slate-100 space-y-3">
						{activeReport.reviewerNote && (
							<p className="text-xs text-slate-600">
								Latest review note:{" "}
								<span className="font-medium text-slate-900">
									{activeReport.reviewerNote}
								</span>
							</p>
						)}
						<div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
							<label htmlFor="report-review-note" className="sr-only">
								Review note
							</label>
							<input
								id="report-review-note"
								type="text"
								value={noteDraft}
								onChange={(e) => setNoteDraft(e.target.value)}
								placeholder="Optional review note before approving remediation..."
								className="flex-1 h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
							/>
							<div className="flex items-center gap-2 shrink-0">
								<button
									type="button"
									disabled={saving}
									onClick={() => void handleReview("approved")}
									className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
								>
									<Check className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Approve Remediation</span>
								</button>
								<button
									type="button"
									disabled={saving}
									onClick={() => void handleReview("revision-requested")}
									className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
								>
									<MessageSquareWarning
										className="w-3.5 h-3.5"
										aria-hidden="true"
									/>
									<span>Request Revision</span>
								</button>
							</div>
						</div>
					</div>
				</section>

				{/* Combinatorial Matrix Table */}
				<section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
					<div className="px-5 py-3.5 border-b border-slate-200">
						<h3 className="text-sm font-semibold text-slate-950">
							Combinatorial Matrix Results ({activeReport.totalCombinations}{" "}
							States)
						</h3>
					</div>
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-5">Viewport</th>
									<th className="py-2.5 px-4">Theme</th>
									<th className="py-2.5 px-4">Dataset State</th>
									<th className="py-2.5 px-4">Outcome</th>
									<th className="py-2.5 px-5 text-right">Duration</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{activeReport.matrix.map((cell, idx) => (
									<tr
										key={idx}
										className={
											cell.status === "fail"
												? "bg-red-50/50"
												: "hover:bg-slate-50/60"
										}
									>
										<td className="py-2.5 px-5 font-medium text-slate-900">
											{cell.viewport}
										</td>
										<td className="py-2.5 px-4 text-slate-700">{cell.theme}</td>
										<td className="py-2.5 px-4 text-slate-700">
											{cell.datasetMode}
										</td>
										<td
											className={`py-2.5 px-4 font-semibold ${
												cell.status === "fail"
													? "text-red-700"
													: "text-[#9A6B12]"
											}`}
										>
											{cell.status === "fail" ? "Failed" : "Passed"}
										</td>
										<td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-600">
											{cell.durationMs} ms
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
