import { useMemo, useState } from "react";
import { Play } from "lucide-react";
import {
	REGIONAL_TERRITORY_PLANS,
	simulateTerritorySync,
	type PaginationSyncMode,
	type TerritorySyncRunRecord,
} from "../../lib/bizOpsEngine";

interface TerritoryCapacitySyncViewProps {
	paginationMode: PaginationSyncMode;
	runs: TerritorySyncRunRecord[];
	onChangePaginationMode: (mode: PaginationSyncMode) => Promise<void>;
	onRunWeeklyPrep: (mode: PaginationSyncMode) => Promise<void>;
}

export function TerritoryCapacitySyncView({
	paginationMode,
	runs,
	onChangePaginationMode,
	onRunWeeklyPrep,
}: TerritoryCapacitySyncViewProps) {
	const [running, setRunning] = useState(false);

	const sim = useMemo(
		() => simulateTerritorySync(paginationMode),
		[paginationMode],
	);

	const handleRunPrep = async () => {
		setRunning(true);
		try {
			await onRunWeeklyPrep(paginationMode);
		} finally {
			setRunning(false);
		}
	};

	return (
		<div className="space-y-6">
			{/* 4-Column Territory Capacity & Sync Metrics */}
			<section
				aria-label="Regional territory capacity planning and sync metrics"
				className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
			>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Synced Territory Records
					</p>
					<p
						className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
							sim.skippedRows === 0 ? "text-[#9A6B12]" : "text-amber-700"
						}`}
					>
						{sim.recordsSynced} / {sim.recordsExpected}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Across 5 regional capacity territories
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Pagination Data Loss
					</p>
					<p
						className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
							sim.skippedRows === 0 ? "text-[#9A6B12]" : "text-red-700"
						}`}
					>
						{sim.skippedRows} skipped
					</p>
					<p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
						{sim.duplicateRows} duplicate rows detected
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Weekly Prep Script Time
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{paginationMode === "cursor-fixed" ? "19s" : "46s"}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Automated territory capacity export
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Sync Pagination Mode
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono text-slate-950">
						{paginationMode === "cursor-fixed" ? "Keyset" : "Offset"}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{paginationMode === "cursor-fixed"
							? "(updated_at, slot_id) deterministic cursor"
							: "Drifts under concurrent inserts"}
					</p>
				</div>
			</section>

			{/* Pagination Mode Toggle + Weekly Script Runner */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div>
					<h2 className="text-sm font-semibold text-slate-950">
						Scheduling Data Sync Pagination Diagnostic
					</h2>
					<p className="text-xs text-slate-600 mt-0.5">
						Switch from fragile SQL offset pagination to deterministic keyset
						cursors to eliminate skipped records during weekly territory prep.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 shrink-0">
					<div
						role="group"
						aria-label="Scheduling sync pagination mode"
						className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
					>
						<button
							type="button"
							onClick={() => void onChangePaginationMode("offset-bug")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								paginationMode === "offset-bug"
									? "bg-white text-slate-950 shadow-xs"
									: "text-slate-600 hover:text-slate-950"
							}`}
						>
							Offset Pagination (Bug)
						</button>
						<button
							type="button"
							onClick={() => void onChangePaginationMode("cursor-fixed")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								paginationMode === "cursor-fixed"
									? "bg-white text-slate-950 shadow-xs"
									: "text-slate-600 hover:text-slate-950"
							}`}
						>
							Cursor Keyset (Fixed)
						</button>
					</div>

					<button
						type="button"
						disabled={running}
						onClick={() => void handleRunPrep()}
						className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
					>
						<Play className="w-3.5 h-3.5" aria-hidden="true" />
						<span>
							{running ? "Running Prep..." : "Run Weekly Prep Script"}
						</span>
					</button>
				</div>
			</section>

			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left: Page-by-Page Sync Trace + Regional Territory Table */}
				<div className="xl:col-span-7 space-y-6">
					<section
						aria-label="Sync page trace"
						className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
					>
						<h3 className="text-sm font-semibold text-slate-950">
							Page-by-Page Scheduling Sync Trace
						</h3>
						<div className="space-y-2.5">
							{sim.pages.map((pg) => (
								<div
									key={pg.pageNumber}
									className={`p-3.5 rounded-lg border ${
										pg.issue
											? "border-red-200 bg-red-50/50"
											: "border-[#DFC278] bg-[#FAF3DF]/40"
									}`}
								>
									<div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
										<span className="font-semibold text-slate-950">
											Page {pg.pageNumber} · {pg.cursorRange}
										</span>
										<span className="tabular-nums font-semibold text-slate-700">
											{pg.rowsFetched} rows fetched
										</span>
									</div>
									<p
										className={`mt-1 text-xs ${
											pg.issue ? "text-red-800" : "text-[#7A5209]"
										}`}
									>
										{pg.issue ?? "Clean contiguous boundary · 0 skipped rows"}
									</p>
								</div>
							))}
						</div>
					</section>

					<section
						aria-label="Regional territory capacity allocation table"
						className="bg-white border border-slate-200 rounded-xl overflow-hidden"
					>
						<div className="px-5 py-3.5 border-b border-slate-200">
							<h3 className="text-sm font-semibold text-slate-950">
								Regional Territory Capacity Allocation (Weekly)
							</h3>
						</div>
						<div className="overflow-x-auto">
							<table className="w-full text-left border-collapse">
								<thead>
									<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
										<th className="py-2.5 px-5">Territory</th>
										<th className="py-2.5 px-3">Lead</th>
										<th className="py-2.5 px-3 text-right">Accounts</th>
										<th className="py-2.5 px-3 text-right">Allocated / Cap</th>
										<th className="py-2.5 px-5 text-right">Utilization</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100 text-xs">
									{REGIONAL_TERRITORY_PLANS.map((plan) => (
										<tr key={plan.id} className="hover:bg-slate-50/70">
											<td className="py-2.5 px-5 font-medium text-slate-900 whitespace-nowrap">
												{plan.region}
											</td>
											<td className="py-2.5 px-3 text-slate-600 whitespace-nowrap">
												{plan.lead}
											</td>
											<td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
												{plan.scheduledAccounts}
											</td>
											<td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
												{plan.allocatedHours} / {plan.weeklyCapacityHours}h
											</td>
											<td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-900">
												{plan.utilizationPct}%
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</section>
				</div>

				{/* Right: Persisted Weekly Sync Run History */}
				<section
					aria-label="Weekly territory prep script run history"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h3 className="text-sm font-semibold text-slate-950">
							Weekly Prep Script Runs ({runs.length})
						</h3>
						<p className="text-xs text-slate-500 mt-0.5">
							Recorded sync integrity across territory capacity executions
						</p>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-4">Run</th>
									<th className="py-2.5 px-3">Mode</th>
									<th className="py-2.5 px-3 text-right">Synced</th>
									<th className="py-2.5 px-4 text-right">Skipped</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{runs.map((run) => (
									<tr key={run.id} className="hover:bg-slate-50/70">
										<td className="py-2.5 px-4 font-mono font-semibold text-slate-900 whitespace-nowrap">
											{run.id}
										</td>
										<td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
											{run.paginationMode === "cursor-fixed"
												? "Keyset"
												: "Offset"}
										</td>
										<td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
											{run.recordsSynced}/{run.recordsExpected}
										</td>
										<td
											className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
												run.skippedRows === 0
													? "text-[#9A6B12]"
													: "text-red-700"
											}`}
										>
											{run.skippedRows}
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
