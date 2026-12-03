import { useMemo, useState } from "react";
import { Check, RotateCcw, Search } from "lucide-react";
import {
	CLI_BENCHMARK_PROFILES,
	computeBenchmarkSummary,
	computeFlakeTriageStats,
	filterFlakeTickets,
	FLAKE_ROOT_CAUSES,
	type BenchmarkProfile,
	type FlakeRootCauseId,
	type FlakeTicket,
} from "../../lib/qaLabEngine";

interface FlakeTriageAndBenchmarksProps {
	tickets: FlakeTicket[];
	onToggleTicket: (id: string, status: "open" | "resolved") => Promise<void>;
	onBatchResolveCause: (
		rootCauseId: FlakeRootCauseId,
		status: "open" | "resolved",
	) => Promise<void>;
}

const PROFILES: BenchmarkProfile[] = ["pr-smoke", "staging-e2e", "full-nightly"];

export function FlakeTriageAndBenchmarks({
	tickets,
	onToggleTicket,
	onBatchResolveCause,
}: FlakeTriageAndBenchmarksProps) {
	const [profile, setProfile] = useState<BenchmarkProfile>("staging-e2e");
	const [causeFilter, setCauseFilter] = useState<"all" | FlakeRootCauseId>(
		"all",
	);
	const [statusFilter, setStatusFilter] = useState<"all" | "open" | "resolved">(
		"all",
	);
	const [query, setQuery] = useState("");
	const [selectedTicketId, setSelectedTicketId] = useState<string>(
		tickets[0]?.id ?? "QA-101",
	);

	const bench = useMemo(() => computeBenchmarkSummary(profile), [profile]);
	const stats = useMemo(() => computeFlakeTriageStats(tickets), [tickets]);
	const filteredTickets = useMemo(
		() => filterFlakeTickets(tickets, causeFilter, statusFilter, query),
		[tickets, causeFilter, statusFilter, query],
	);

	const selectedTicket =
		tickets.find((t) => t.id === selectedTicketId) ?? filteredTickets[0];

	return (
		<div className="space-y-6">
			{/* 4-Column Summary Strip */}
			<section
				aria-label="QA automation and flake triage metrics"
				className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4"
			>
				<div className="p-5 border-b border-r border-slate-200 lg:border-b-0">
					<p className="text-xs font-medium text-slate-500">
						Flaky Backlog Triaged
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{stats.openCount} / {stats.total}
					</p>
					<p className="mt-1 text-xs text-slate-500 tabular-nums">
						{stats.resolvedCount} resolved · {stats.orderDependentCount}{" "}
						order-dependent
					</p>
				</div>

				<div className="p-5 border-b border-slate-200 lg:border-b-0 lg:border-r">
					<p className="text-xs font-medium text-slate-500">
						Root Causes Isolated
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950">
						3
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Analyzed across CI logs & dep graphs
					</p>
				</div>

				<div className="p-5 border-r border-slate-200">
					<p className="text-xs font-medium text-slate-500">
						CLI Wrapper Speedup
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#9A6B12]">
						{bench.speedupFactor}x
					</p>
					<p className="mt-1 text-xs text-slate-500 tabular-nums">
						{bench.timeSavedPct}% faster ({bench.totalWrapperSec}s vs{" "}
						{bench.totalBaselineSec}s)
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Manual QA Reclaimed
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{bench.weeklyQaHoursSaved.toFixed(1)} hrs/wk
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Automated staging E2E & failure video
					</p>
				</div>
			</section>

			{/* 3 Core Root-Cause Clusters */}
			<section aria-label="Three isolated flake root causes" className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 className="text-base font-semibold text-slate-950">
							Three Core Root Causes (43-Ticket Backlog Analysis)
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Select a root cause cluster to filter affected tickets or apply
							the verified remediation across the cluster
						</p>
					</div>
					{causeFilter !== "all" && (
						<button
							type="button"
							onClick={() => setCauseFilter("all")}
							className="text-xs font-medium text-amber-800 hover:text-amber-950 cursor-pointer"
						>
							Show All 43 Tickets
						</button>
					)}
				</div>

				<div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
					{FLAKE_ROOT_CAUSES.map((cause) => {
						const counts = stats.byCause[cause.id];
						const isSelected = causeFilter === cause.id;
						const allResolved = counts.open === 0;

						return (
							<div
								key={cause.id}
								className={`bg-white border rounded-xl p-5 flex flex-col justify-between transition-colors ${
									isSelected ? "border-amber-600" : "border-slate-200"
								}`}
							>
								<div>
									<div className="flex items-center justify-between gap-2 text-xs">
										<button
											type="button"
											onClick={() =>
												setCauseFilter(isSelected ? "all" : cause.id)
											}
											className="font-mono font-semibold text-amber-800 hover:underline cursor-pointer"
										>
											{counts.total} tickets
										</button>
										<span
											className={`font-mono tabular-nums font-medium ${
												allResolved ? "text-[#9A6B12]" : "text-slate-600"
											}`}
										>
											{counts.open} open · {counts.resolved} fixed
										</span>
									</div>

									<button
										type="button"
										onClick={() =>
											setCauseFilter(isSelected ? "all" : cause.id)
										}
										className="mt-2 text-left text-sm font-semibold text-slate-950 hover:text-amber-800 transition-colors cursor-pointer"
									>
										{cause.title}
									</button>

									<p className="mt-2 text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-2">
										{cause.ciSignature}
									</p>
									<p className="mt-2.5 text-xs leading-5 text-slate-600">
										{cause.remediationSummary}
									</p>
								</div>

								<div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
									<button
										type="button"
										onClick={() =>
											setCauseFilter(isSelected ? "all" : cause.id)
										}
										className="text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
									>
										{isSelected ? "Clear Filter" : "Filter Backlog"}
									</button>

									<button
										type="button"
										onClick={() =>
											void onBatchResolveCause(
												cause.id,
												allResolved ? "open" : "resolved",
											)
										}
										className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
											allResolved
												? "text-slate-700 border border-slate-300 bg-white hover:bg-slate-50"
												: "text-white bg-slate-950 hover:bg-slate-800"
										}`}
									>
										{allResolved ? (
											<>
												<RotateCcw className="w-3 h-3" aria-hidden="true" />
												<span>Reopen Cluster</span>
											</>
										) : (
											<>
												<Check className="w-3 h-3" aria-hidden="true" />
												<span>Apply Fix ({counts.open})</span>
											</>
										)}
									</button>
								</div>
							</div>
						);
					})}
				</div>
			</section>

			{/* Split: Filterable 43-Ticket Backlog + Selected Ticket Trace */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="Flaky test backlog table"
					className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
						<div className="relative">
							<Search
								className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
								aria-hidden="true"
							/>
							<label htmlFor="flake-search" className="sr-only">
								Search flaky test tickets
							</label>
							<input
								id="flake-search"
								type="search"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder="Search ticket ID, suite, or race..."
								className="h-8 w-64 pl-8 pr-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
							/>
						</div>

						<div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg self-start sm:self-auto">
							{(["all", "open", "resolved"] as const).map((st) => (
								<button
									key={st}
									type="button"
									onClick={() => setStatusFilter(st)}
									className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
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

					<div className="max-h-[340px] overflow-y-auto overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
								<tr className="text-xs font-medium text-slate-500">
									<th className="py-2.5 px-4">Ticket</th>
									<th className="py-2.5 px-3">Suite & Failure</th>
									<th className="py-2.5 px-3 text-right">Flake %</th>
									<th className="py-2.5 px-3">State</th>
									<th className="py-2.5 px-4 text-right">Action</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{filteredTickets.length === 0 ? (
									<tr>
										<td
											colSpan={5}
											className="py-8 px-4 text-center text-slate-500"
										>
											No tickets match the current filter.
										</td>
									</tr>
								) : (
									filteredTickets.map((ticket) => {
										const isSelected = ticket.id === selectedTicket?.id;
										return (
											<tr
												key={ticket.id}
												className={
													isSelected
														? "bg-amber-50/50"
														: "hover:bg-slate-50/60"
												}
											>
												<td className="py-2.5 px-4 font-mono font-medium text-slate-900 whitespace-nowrap">
													<button
														type="button"
														onClick={() => setSelectedTicketId(ticket.id)}
														className="hover:text-amber-800 cursor-pointer"
													>
														{ticket.id}
													</button>
												</td>
												<td className="py-2.5 px-3">
													<button
														type="button"
														onClick={() => setSelectedTicketId(ticket.id)}
														className="text-left cursor-pointer"
													>
														<p className="font-medium text-slate-900">
															{ticket.title}
														</p>
														<p className="text-slate-500 font-mono">
															{ticket.suite}
															{ticket.orderDependent ? " · order-dependent" : ""}
														</p>
													</button>
												</td>
												<td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
													{ticket.flakeRatePct}%
												</td>
												<td
													className={`py-2.5 px-3 font-medium whitespace-nowrap ${
														ticket.status === "resolved"
															? "text-[#9A6B12]"
															: "text-amber-700"
													}`}
												>
													{ticket.status === "resolved" ? "Resolved" : "Open"}
												</td>
												<td className="py-2.5 px-4 text-right whitespace-nowrap">
													<button
														type="button"
														onClick={() =>
															void onToggleTicket(
																ticket.id,
																ticket.status === "resolved"
																	? "open"
																	: "resolved",
															)
														}
														className="text-xs font-medium text-slate-700 hover:text-slate-950 underline underline-offset-2 cursor-pointer"
													>
														{ticket.status === "resolved"
															? "Reopen"
															: "Mark Fixed"}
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

				{/* Selected Ticket Root-Cause Inspector */}
				<section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5">
					{selectedTicket ? (
						<div className="space-y-4">
							<div>
								<div className="flex items-center justify-between text-xs text-slate-500">
									<span className="font-mono font-semibold text-amber-800">
										{selectedTicket.id}
									</span>
									<span className="font-mono tabular-nums">
										{selectedTicket.flakeRatePct}% flake rate
									</span>
								</div>
								<h3 className="mt-1 text-sm font-semibold text-slate-950">
									{selectedTicket.title}
								</h3>
								<p className="mt-1 text-xs font-mono text-slate-500">
									{selectedTicket.suite}
								</p>
							</div>

							<div className="pt-3 border-t border-slate-100">
								<p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
									CI Failure Log Signature
								</p>
								<pre className="mt-2 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono text-slate-800 whitespace-pre-wrap">
									{selectedTicket.ciSignature}
								</pre>
							</div>

							<div>
								<p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
									Proposed Remediation
								</p>
								<p className="mt-1.5 text-xs leading-5 text-slate-700">
									{selectedTicket.proposedFix}
								</p>
							</div>

							<button
								type="button"
								onClick={() =>
									void onToggleTicket(
										selectedTicket.id,
										selectedTicket.status === "resolved" ? "open" : "resolved",
									)
								}
								className="w-full py-2 px-4 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
							>
								{selectedTicket.status === "resolved"
									? "Reopen Ticket"
									: "Verify & Resolve Ticket"}
							</button>
						</div>
					) : null}
				</section>
			</div>

			{/* CLI Test Runner Wrapper Comparative Benchmark Table */}
			<section
				aria-label="CLI test runner wrapper benchmark table"
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
					<div>
						<h2 className="text-sm font-semibold text-slate-950">
							CLI Test Runner Wrapper vs. Baseline Benchmark
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Subagent-prototyped CLI wrapper benchmarked across core test
							runner operations
						</p>
					</div>

					<div
						role="group"
						aria-label="Benchmark suite profile"
						className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto"
					>
						{PROFILES.map((p) => (
							<button
								key={p}
								type="button"
								onClick={() => setProfile(p)}
								className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
									profile === p
										? "bg-white text-slate-950 shadow-xs"
										: "text-slate-600 hover:text-slate-950"
								}`}
							>
								{CLI_BENCHMARK_PROFILES[p].label}
							</button>
						))}
					</div>
				</div>

				<div className="overflow-x-auto">
					<table className="w-full text-left border-collapse">
						<thead>
							<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
								<th className="py-2.5 px-5">Operation</th>
								<th className="py-2.5 px-4 text-right">Baseline</th>
								<th className="py-2.5 px-4 text-right">CLI Wrapper</th>
								<th className="py-2.5 px-4 text-right">Speedup</th>
								<th className="py-2.5 px-5">Optimization Notes</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-100 text-xs">
							{bench.rows.map((row) => {
								const ratio = (row.baselineSec / row.wrapperSec).toFixed(2);
								return (
									<tr key={row.id} className="hover:bg-slate-50/60">
										<td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">
											{row.operation}
										</td>
										<td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
											{row.baselineSec.toFixed(1)}s
										</td>
										<td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-950 whitespace-nowrap">
											{row.wrapperSec.toFixed(1)}s
										</td>
										<td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-[#9A6B12] whitespace-nowrap">
											{ratio}x
										</td>
										<td className="py-3 px-5 text-slate-600">{row.notes}</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</section>
		</div>
	);
}
