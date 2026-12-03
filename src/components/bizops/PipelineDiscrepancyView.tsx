import { useMemo, useState } from "react";
import { Check, Rocket } from "lucide-react";
import {
	auditSchedulingDiscrepancy,
	SCHEDULING_TRANSACTIONS,
	type DiscrepancyFixState,
} from "../../lib/bizOpsEngine";

interface PipelineDiscrepancyViewProps {
	state: DiscrepancyFixState;
	onUpdateState: (patch: Partial<DiscrepancyFixState>) => Promise<void>;
}

const PIPELINE_STAGES = [
	{
		stage: "01",
		name: "Booking Write API",
		detail: "Receives concurrent slot reservations from regional workers",
		defectKey: "concurrency" as const,
	},
	{
		stage: "02",
		name: "Async Event Queue",
		detail: "Streams committed booking_slot_id transitions to warehouse",
		defectKey: null,
	},
	{
		stage: "03",
		name: "SQL Hourly Rollup",
		detail: "Aggregates allocated_hours across multi-segment booking joins",
		defectKey: "sql" as const,
	},
	{
		stage: "04",
		name: "Capacity Read View",
		detail: "Serves regional scheduling dashboards & executive reporting",
		defectKey: null,
	},
];

export function PipelineDiscrepancyView({
	state,
	onUpdateState,
}: PipelineDiscrepancyViewProps) {
	const [busy, setBusy] = useState(false);
	const [deployError, setDeployError] = useState<string | null>(null);

	const audit = useMemo(() => auditSchedulingDiscrepancy(state), [state]);

	const handlePatch = async (patch: Partial<DiscrepancyFixState>) => {
		setBusy(true);
		setDeployError(null);
		try {
			await onUpdateState(patch);
		} catch (err) {
			setDeployError(
				err instanceof Error ? err.message : "Unable to deploy fix.",
			);
		} finally {
			setBusy(false);
		}
	};

	const readyToDeploy =
		state.concurrencyLockApplied && state.sqlCteFixApplied;

	return (
		<div className="space-y-6">
			{/* 4-Column Discrepancy Audit Metrics */}
			<section
				aria-label="Scheduling discrepancy audit metrics"
				className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
			>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Double-Booked Slots
					</p>
					<p
						className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
							audit.doubleBookedSlots === 0
								? "text-[#9A6B12]"
								: "text-red-700"
						}`}
					>
						{audit.doubleBookedSlots} conflicts
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Across {audit.auditedRecords} audited transaction records
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						SQL Rollup Variance
					</p>
					<p
						className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
							audit.phantomHoursOvercount === 0
								? "text-[#9A6B12]"
								: "text-amber-700"
						}`}
					>
						{audit.phantomHoursOvercount > 0 ? "+" : ""}
						{audit.phantomHoursOvercount.toFixed(1)} hrs
					</p>
					<p className="mt-1 text-xs text-slate-500">
						LEFT JOIN multi-segment fan-out delta
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Root Causes Isolated
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						2 / 2
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Concurrency race · SQL aggregation bug
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Production Status
					</p>
					<p
						className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
							state.deployedToProd ? "text-[#9A6B12]" : "text-slate-950"
						}`}
					>
						{state.deployedToProd ? "Deployed" : "Staging"}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{state.deployedToProd
							? "Verified clean in single session"
							: "Apply both fixes to deploy"}
					</p>
				</div>
			</section>

			{/* Upstream Pipeline Trace Strip */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
				<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
					<div>
						<h2 className="text-sm font-semibold text-slate-950">
							Upstream Scheduling Data Pipeline Trace
						</h2>
						<p className="text-xs text-slate-600 mt-0.5">{audit.summaryText}</p>
					</div>

					<button
						type="button"
						disabled={busy || !readyToDeploy}
						onClick={() =>
							void handlePatch({ deployedToProd: !state.deployedToProd })
						}
						className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
							state.deployedToProd
								? "border border-[#DFC278] bg-[#FAF3DF] text-[#7A5209] hover:bg-[#F3E6C0]"
								: readyToDeploy
									? "bg-slate-950 text-white hover:bg-slate-800"
									: "bg-slate-100 text-slate-400 cursor-not-allowed"
						}`}
					>
						{state.deployedToProd ? (
							<>
								<Check className="w-3.5 h-3.5" aria-hidden="true" />
								<span>Verified Fix Deployed</span>
							</>
						) : (
							<>
								<Rocket className="w-3.5 h-3.5" aria-hidden="true" />
								<span>Deploy Verified Fix</span>
							</>
						)}
					</button>
				</div>

				{deployError && (
					<p role="alert" className="text-xs font-medium text-amber-800">
						{deployError}
					</p>
				)}

				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
					{PIPELINE_STAGES.map((st) => {
						const hasActiveDefect =
							(st.defectKey === "concurrency" &&
								!state.concurrencyLockApplied) ||
							(st.defectKey === "sql" && !state.sqlCteFixApplied);
						return (
							<div
								key={st.stage}
								className={`p-3.5 rounded-lg border ${
									hasActiveDefect
										? "border-amber-300 bg-amber-50/50"
										: "border-slate-200 bg-slate-50/40"
								}`}
							>
								<div className="flex items-center justify-between gap-2 text-xs font-mono">
									<span className="font-semibold text-slate-500">
										Stage {st.stage}
									</span>
									<span
										className={
											hasActiveDefect
												? "text-amber-800 font-semibold"
												: "text-[#9A6B12] font-semibold"
										}
									>
										{hasActiveDefect ? "Defect Isolated" : "Healthy"}
									</span>
								</div>
								<p className="mt-1 text-sm font-semibold text-slate-950">
									{st.name}
								</p>
								<p className="mt-1 text-xs text-slate-600">{st.detail}</p>
							</div>
						);
					})}
				</div>
			</section>

			{/* Two Root-Cause Fix Verifiers + Transaction Audit Table */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<div className="xl:col-span-6 space-y-4">
					<section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
						<div className="flex items-start justify-between gap-3">
							<div>
								<p className="text-xs font-mono text-amber-800 font-semibold">
									Defect 01 · Concurrency Race
								</p>
								<h3 className="text-sm font-semibold text-slate-950 mt-0.5">
									Enforce Row-Level Slot Lock on Concurrent Claims
								</h3>
							</div>
							<button
								type="button"
								disabled={busy}
								onClick={() =>
									void handlePatch({
										concurrencyLockApplied: !state.concurrencyLockApplied,
									})
								}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									state.concurrencyLockApplied
										? "border border-[#DFC278] bg-[#FAF3DF] text-[#7A5209]"
										: "bg-slate-950 text-white hover:bg-slate-800"
								}`}
							>
								{state.concurrencyLockApplied
									? "Concurrency Lock Applied"
									: "Apply Concurrency Lock"}
							</button>
						</div>
						<pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono leading-5 text-slate-800 whitespace-pre-wrap break-words">
							{`- SELECT id, status FROM booking_slots WHERE id = $1;\n+ SELECT id, status FROM booking_slots WHERE id = $1 FOR UPDATE SKIP LOCKED;`}
						</pre>
					</section>

					<section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
						<div className="flex items-start justify-between gap-3">
							<div>
								<p className="text-xs font-mono text-amber-800 font-semibold">
									Defect 02 · SQL Aggregation Bug
								</p>
								<h3 className="text-sm font-semibold text-slate-950 mt-0.5">
									Pre-Aggregate Booking Segments in CTE Before Rollup Join
								</h3>
							</div>
							<button
								type="button"
								disabled={busy}
								onClick={() =>
									void handlePatch({
										sqlCteFixApplied: !state.sqlCteFixApplied,
									})
								}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									state.sqlCteFixApplied
										? "border border-[#DFC278] bg-[#FAF3DF] text-[#7A5209]"
										: "bg-slate-950 text-white hover:bg-slate-800"
								}`}
							>
								{state.sqlCteFixApplied
									? "SQL CTE Fix Applied"
									: "Apply SQL CTE Fix"}
							</button>
						</div>
						<pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono leading-5 text-slate-800 whitespace-pre-wrap break-words">
							{`- SELECT region, SUM(s.hours) FROM bookings b LEFT JOIN segments s ON b.id = s.booking_id GROUP BY region;\n+ WITH dedup AS (SELECT DISTINCT booking_id, region, hours FROM bookings) SELECT region, SUM(hours) FROM dedup GROUP BY region;`}
						</pre>
					</section>
				</div>

				{/* Right: Audited Transaction Records */}
				<section
					aria-label="Audited scheduling transaction records"
					className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h3 className="text-sm font-semibold text-slate-950">
							Audited Scheduling Transaction Records
						</h3>
						<p className="text-xs text-slate-500 mt-0.5">
							Live verification against recorded double-allocations and segment
							fan-out
						</p>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-4">Transaction</th>
									<th className="py-2.5 px-3">Workers</th>
									<th className="py-2.5 px-3">Lock Status</th>
									<th className="py-2.5 px-4 text-right">Rollup Delta</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{SCHEDULING_TRANSACTIONS.map((tx) => {
									const collisionActive =
										tx.hasConcurrencyCollision &&
										!state.concurrencyLockApplied;
									const deltaActive = !state.sqlCteFixApplied
										? tx.sqlFanOutInflationHrs
										: 0;
									return (
										<tr key={tx.txId} className="hover:bg-slate-50/70">
											<td className="py-2.5 px-4">
												<p className="font-mono font-semibold text-slate-900">
													{tx.txId}
												</p>
												<p className="text-[11px] font-mono text-slate-500">
													{tx.region} · {tx.slotWindow}
												</p>
											</td>
											<td className="py-2.5 px-3 font-mono text-slate-600">
												{tx.workerId}
											</td>
											<td
												className={`py-2.5 px-3 font-medium whitespace-nowrap ${
													collisionActive
														? "text-red-700"
														: "text-[#9A6B12]"
												}`}
											>
												{collisionActive ? "Double Claim" : "Serialized"}
											</td>
											<td
												className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
													deltaActive > 0
														? "text-amber-700"
														: "text-[#9A6B12]"
												}`}
											>
												{deltaActive > 0 ? `+${deltaActive.toFixed(1)}` : "0.0"}{" "}
												hrs
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		</div>
	);
}
