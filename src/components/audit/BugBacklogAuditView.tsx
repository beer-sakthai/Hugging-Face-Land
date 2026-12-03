import { useMemo, useState } from "react";
import { Check, GitCommitHorizontal, RotateCcw, Search } from "lucide-react";
import {
	computeBugAuditSummary,
	filterBugAuditTickets,
	type BugAuditTicket,
	type BugAuditVerdict,
} from "../../lib/codebaseAuditEngine";

interface BugBacklogAuditViewProps {
	tickets: BugAuditTicket[];
	onToggleTicket: (id: string, status: "open" | "closed") => Promise<void>;
	onBulkCloseVerified: (action: "close" | "reopen") => Promise<void>;
}

function formatVerdict(verdict: BugAuditVerdict): {
	label: string;
	className: string;
} {
	switch (verdict) {
		case "resolved-commit":
			return { label: "Resolved by Commit", className: "text-[#9A6B12]" };
		case "obsolete":
			return { label: "Obsolete / Retired", className: "text-amber-700" };
		default:
			return { label: "Active Bug", className: "text-red-700" };
	}
}

export function BugBacklogAuditView({
	tickets,
	onToggleTicket,
	onBulkCloseVerified,
}: BugBacklogAuditViewProps) {
	const [verdictFilter, setVerdictFilter] = useState<
		"all" | "closable" | BugAuditVerdict
	>("all");
	const [statusFilter, setStatusFilter] = useState<"all" | "open" | "closed">(
		"all",
	);
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedId, setSelectedId] = useState<string>(tickets[0]?.id ?? "");
	const [busyBulk, setBusyBulk] = useState(false);

	const summary = useMemo(() => computeBugAuditSummary(tickets), [tickets]);
	const filteredTickets = useMemo(
		() =>
			filterBugAuditTickets(tickets, verdictFilter, statusFilter, searchQuery),
		[tickets, verdictFilter, statusFilter, searchQuery],
	);

	const activeTicket =
		tickets.find((t) => t.id === selectedId) ?? filteredTickets[0] ?? tickets[0];

	const handleBulkAction = async () => {
		setBusyBulk(true);
		try {
			await onBulkCloseVerified(
				summary.readyToCloseRemaining > 0 ? "close" : "reopen",
			);
		} finally {
			setBusyBulk(false);
		}
	};

	return (
		<div className="space-y-6">
			{/* 4-Column Quantitative Audit KPI Strip */}
			<section
				aria-label="Six-month microservice bug audit summary"
				className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
			>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						6-Month Backlog Audited
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.total}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{summary.openCount} open · {summary.closedCount} closed
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Verified Closable
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#9A6B12]">
						{summary.readyToCloseTotal} / {summary.total}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{summary.resolvedByCommit} fixed in git · {summary.obsolete} obsolete
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Confirmed Active Bugs
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.activeBugs}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Reproduced in recent production logs
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Parallel Audit Session
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						3.0 hrs
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Git history · deploy manifests · logs
					</p>
				</div>
			</section>

			{/* Bulk Action & Filter Toolbar */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div className="space-y-1">
					<h2 className="text-sm font-semibold text-slate-950">
						Parallel Subagent Commit & Log Verification
					</h2>
					<p className="text-xs text-slate-600">
						97 tickets matched merged fix commits, retired deployment manifests,
						and zero recent log errors across 6 microservices.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 shrink-0">
					<button
						type="button"
						disabled={busyBulk}
						onClick={() => void handleBulkAction()}
						className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
							summary.readyToCloseRemaining > 0
								? "bg-slate-950 text-white hover:bg-slate-800"
								: "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
						}`}
					>
						{summary.readyToCloseRemaining > 0 ? (
							<>
								<Check className="w-3.5 h-3.5" aria-hidden="true" />
								<span>
									Bulk Close Verified ({summary.readyToCloseRemaining})
								</span>
							</>
						) : (
							<>
								<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
								<span>Reopen 97 Audited Tickets</span>
							</>
						)}
					</button>
				</div>
			</section>

			{/* Main Split: 134-Ticket Audit Table + Commit/Manifest/Log Evidence Inspector */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="134-ticket microservice bug backlog table"
					className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200 flex flex-col gap-3">
						<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
							<div className="relative flex-1 max-w-sm">
								<label htmlFor="bug-audit-search" className="sr-only">
									Search bug tickets
								</label>
								<Search
									className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
									aria-hidden="true"
								/>
								<input
									id="bug-audit-search"
									type="search"
									value={searchQuery}
									onChange={(e) => setSearchQuery(e.target.value)}
									placeholder="Search BUG ID, service, or commit SHA..."
									className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
								/>
							</div>

							<div className="inline-flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start sm:self-auto">
								{(["all", "open", "closed"] as const).map((st) => (
									<button
										key={st}
										type="button"
										onClick={() => setStatusFilter(st)}
										className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											statusFilter === st
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										{st}
									</button>
								))}
							</div>
						</div>

						<div className="overflow-x-auto">
							<div
								role="group"
								aria-label="Filter bug audit verdicts"
								className="inline-flex flex-nowrap items-center gap-1 p-0.5 bg-slate-100 rounded-lg"
							>
								{(
									[
										{ id: "all", label: `All (${summary.total})` },
										{
											id: "closable",
											label: `Ready to Close (${summary.readyToCloseTotal})`,
										},
										{
											id: "resolved-commit",
											label: `Resolved (${summary.resolvedByCommit})`,
										},
										{
											id: "obsolete",
											label: `Obsolete (${summary.obsolete})`,
										},
										{
											id: "active-bug",
											label: `Active (${summary.activeBugs})`,
										},
									] as const
								).map((opt) => (
									<button
										key={opt.id}
										type="button"
										onClick={() => setVerdictFilter(opt.id)}
										className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											verdictFilter === opt.id
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										{opt.label}
									</button>
								))}
							</div>
						</div>
					</div>

					<div className="max-h-[460px] overflow-y-auto overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
								<tr className="text-xs font-medium text-slate-500">
									<th className="py-2.5 px-4">Ticket</th>
									<th className="py-2.5 px-3">Microservice & Report</th>
									<th className="py-2.5 px-3">Commit</th>
									<th className="py-2.5 px-3">Verdict</th>
									<th className="py-2.5 px-4 text-right">Action</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{filteredTickets.length === 0 ? (
									<tr>
										<td
											colSpan={5}
											className="py-10 px-4 text-center text-slate-500"
										>
											No bug tickets match the current filter.
										</td>
									</tr>
								) : (
									filteredTickets.map((ticket) => {
										const isSelected = activeTicket?.id === ticket.id;
										const verdictMeta = formatVerdict(ticket.verdict);
										return (
											<tr
												key={ticket.id}
												className={
													isSelected
														? "bg-amber-50/70"
														: "hover:bg-slate-50/80"
												}
											>
												<td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
													<button
														type="button"
														onClick={() => setSelectedId(ticket.id)}
														className="text-left hover:text-amber-700 cursor-pointer"
													>
														{ticket.id}
													</button>
												</td>
												<td className="py-2.5 px-3">
													<button
														type="button"
														onClick={() => setSelectedId(ticket.id)}
														className="text-left block w-full cursor-pointer"
													>
														<p className="font-medium text-slate-900">
															{ticket.title}
														</p>
														<p className="text-[11px] font-mono text-slate-500 mt-0.5">
															{ticket.service} · {ticket.ageDays}d old ·{" "}
															{ticket.status === "closed" ? "Closed" : "Open"}
														</p>
													</button>
												</td>
												<td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
													{ticket.commitSha ? ticket.commitSha : "—"}
												</td>
												<td
													className={`py-2.5 px-3 font-medium whitespace-nowrap ${verdictMeta.className}`}
												>
													{verdictMeta.label}
												</td>
												<td className="py-2.5 px-4 text-right whitespace-nowrap">
													<button
														type="button"
														onClick={() =>
															void onToggleTicket(
																ticket.id,
																ticket.status === "open" ? "closed" : "open",
															)
														}
														className="text-xs font-medium text-slate-700 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
													>
														{ticket.status === "open" ? "Close" : "Reopen"}
													</button>
												</td>
											</tr>
										);
									})
								)}
							</tbody>
						</table>
					</div>
				</section>

				{/* Right: Evidence Inspector */}
				<aside
					aria-label="Selected bug ticket audit evidence"
					className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
				>
					{activeTicket ? (
						<>
							<div className="space-y-1">
								<div className="flex items-center justify-between gap-2 text-xs font-mono">
									<span className="font-semibold text-amber-800">
										{activeTicket.id}
									</span>
									<span className="text-slate-500 tabular-nums">
										{activeTicket.ageDays} days open
									</span>
								</div>
								<h3 className="text-base font-semibold text-slate-950 leading-snug">
									{activeTicket.title}
								</h3>
								<p className="text-xs text-slate-500 font-mono">
									{activeTicket.service} ·{" "}
									<span className={formatVerdict(activeTicket.verdict).className}>
										{formatVerdict(activeTicket.verdict).label}
									</span>
								</p>
							</div>

							<div className="pt-3 border-t border-slate-100 space-y-3">
								<div>
									<p className="text-xs font-semibold text-slate-500">
										Linked Git Commit
									</p>
									{activeTicket.commitSha ? (
										<div className="mt-1.5 p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
											<p className="text-xs font-mono font-semibold text-slate-900 inline-flex items-center gap-1.5">
												<GitCommitHorizontal
													className="w-3.5 h-3.5 text-[#9A6B12]"
													aria-hidden="true"
												/>
												<span>commit {activeTicket.commitSha}</span>
											</p>
											<p className="text-xs text-slate-700">
												{activeTicket.commitSummary}
											</p>
										</div>
									) : (
										<p className="mt-1 text-xs text-slate-600">
											No resolving commit found in main branch history.
										</p>
									)}
								</div>

								<div>
									<p className="text-xs font-semibold text-slate-500">
										Deployment Manifest Check
									</p>
									<p className="mt-1 text-xs font-mono text-slate-700 break-all">
										{activeTicket.manifestRef}
									</p>
								</div>

								<div>
									<p className="text-xs font-semibold text-slate-500">
										Recent Production Log Audit
									</p>
									<p className="mt-1 text-xs leading-5 text-slate-700">
										{activeTicket.logEvidence}
									</p>
								</div>
							</div>

							<button
								type="button"
								onClick={() =>
									void onToggleTicket(
										activeTicket.id,
										activeTicket.status === "open" ? "closed" : "open",
									)
								}
								className="w-full px-4 py-2 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
							>
								{activeTicket.status === "open"
									? activeTicket.commitSha
										? `Close Ticket with Commit ${activeTicket.commitSha}`
										: "Mark Ticket Closed"
									: "Reopen Bug Ticket"}
							</button>
						</>
					) : null}
				</aside>
			</div>
		</div>
	);
}
