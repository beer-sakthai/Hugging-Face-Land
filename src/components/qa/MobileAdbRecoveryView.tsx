import { useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Play, RotateCcw, ShieldCheck } from "lucide-react";
import {
	buildMobileRunSteps,
	type MobileRunRecord,
	type MobileStepStatus,
} from "../../lib/qaLabEngine";

interface MobileAdbRecoveryViewProps {
	mobileRuns: MobileRunRecord[];
	onRecordRun: (payload: {
		leaseExpired: boolean;
		recoveredAutomatically: boolean;
		durationSec: number;
	}) => Promise<void>;
}

export function MobileAdbRecoveryView({
	mobileRuns,
	onRecordRun,
}: MobileAdbRecoveryViewProps) {
	const [simulateLeaseExpiry, setSimulateLeaseExpiry] = useState(true);
	const [running, setRunning] = useState(false);
	const [stepStatuses, setStepStatuses] = useState<
		Record<string, MobileStepStatus>
	>({});
	const [logs, setLogs] = useState<string[]>([]);
	const timersRef = useRef<number[]>([]);

	const steps = useMemo(
		() => buildMobileRunSteps(simulateLeaseExpiry),
		[simulateLeaseExpiry],
	);

	useEffect(() => {
		return () => {
			for (const id of timersRef.current) window.clearTimeout(id);
		};
	}, []);

	const clearTimers = () => {
		for (const id of timersRef.current) window.clearTimeout(id);
		timersRef.current = [];
	};

	const handleReset = () => {
		clearTimers();
		setRunning(false);
		setStepStatuses({});
		setLogs([]);
	};

	const handleStartSuite = () => {
		clearTimers();
		setRunning(true);
		setLogs([
			`[${new Date().toLocaleTimeString()}] Starting autonomous mobile integration suite (18 specs)...`,
		]);

		const initial: Record<string, MobileStepStatus> = {};
		for (const step of steps) initial[step.id] = "pending";
		setStepStatuses(initial);

		steps.forEach((step, idx) => {
			const startDelay = idx * 420;
			const startTimer = window.setTimeout(() => {
				setStepStatuses((prev) => ({
					...prev,
					[step.id]: step.isFaultStep
						? "fault"
						: step.isRecoveryStep
							? "recovering"
							: "running",
				}));
				setLogs((prev) => [
					...prev,
					`$ ${step.command}`,
					`  -> ${step.detail}`,
				]);
			}, startDelay);
			timersRef.current.push(startTimer);

			const completeTimer = window.setTimeout(() => {
				setStepStatuses((prev) => ({
					...prev,
					[step.id]: step.isFaultStep ? "fault" : "completed",
				}));

				if (idx === steps.length - 1) {
					setRunning(false);
					void onRecordRun({
						leaseExpired: simulateLeaseExpiry,
						recoveredAutomatically: simulateLeaseExpiry,
						durationSec: simulateLeaseExpiry ? 94 : 62,
					});
				}
			}, startDelay + 360);
			timersRef.current.push(completeTimer);
		});
	};

	return (
		<div className="space-y-6">
			{/* Control Bar */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
				<div>
					<h2 className="text-base font-semibold text-slate-950">
						Autonomous Mobile Integration & ADB Lease Recovery
					</h2>
					<p className="text-xs text-slate-600 mt-0.5">
						Multi-step staging mobile suite that intercepts remote device lease
						expiry, renews the lease, reconnects ADB, and completes all 18 tests
						without manual intervention.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-4 shrink-0">
					<label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none">
						<input
							type="checkbox"
							checked={simulateLeaseExpiry}
							disabled={running}
							onChange={(e) => {
								handleReset();
								setSimulateLeaseExpiry(e.target.checked);
							}}
							className="w-4 h-4 rounded border-slate-300 text-slate-950 focus:ring-amber-600"
						/>
						<span>Simulate Device Lease Expiry</span>
					</label>

					<button
						type="button"
						disabled={running}
						onClick={handleStartSuite}
						className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
					>
						<Play className="w-3.5 h-3.5" aria-hidden="true" />
						<span>{running ? "Executing Suite..." : "Run Mobile Suite"}</span>
					</button>

					{logs.length > 0 && !running && (
						<button
							type="button"
							onClick={handleReset}
							className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
						>
							<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Reset</span>
						</button>
					)}
				</div>
			</section>

			{/* Main Split: Multi-Step Execution Pipeline + ADB Recovery Log & Run History */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="Mobile integration step timeline"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5"
				>
					<h3 className="text-sm font-semibold text-slate-950 mb-4">
						Autonomous Execution Pipeline ({steps.length} Steps)
					</h3>

					<ol className="space-y-3">
						{steps.map((step, index) => {
							const st = stepStatuses[step.id] ?? "pending";
							const statusLabel =
								st === "fault"
									? "Fault Intercepted"
									: st === "recovering"
										? "Recovering"
										: st === "running"
											? "Running"
											: st === "completed"
												? "Completed"
												: "Pending";

							const borderClass =
								st === "fault"
									? "border-amber-400 bg-amber-50/60"
									: st === "recovering" || st === "running"
										? "border-slate-900 bg-slate-50"
										: st === "completed"
											? "border-[#DFC278] bg-[#FAF3DF]/30"
											: "border-slate-200 bg-white";

							return (
								<li
									key={step.id}
									className={`rounded-lg border p-3.5 transition-colors ${borderClass}`}
								>
									<div className="flex items-start justify-between gap-3">
										<div className="flex items-start gap-2.5 min-w-0">
											{st === "fault" ? (
												<AlertTriangle
													className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
													aria-hidden="true"
												/>
											) : st === "completed" ? (
												step.isRecoveryStep ? (
													<ShieldCheck
														className="w-4 h-4 text-[#9A6B12] shrink-0 mt-0.5"
														aria-hidden="true"
													/>
												) : (
													<CheckCircle2
														className="w-4 h-4 text-[#9A6B12] shrink-0 mt-0.5"
														aria-hidden="true"
													/>
												)
											) : (
												<span className="w-4 h-4 text-xs font-mono text-slate-400 shrink-0 text-center mt-0.5">
													{index + 1}
												</span>
											)}
											<div className="min-w-0">
												<p className="text-sm font-medium text-slate-950">
													{step.label}
												</p>
												<p className="mt-0.5 text-xs font-mono text-slate-500 truncate">
													{step.command}
												</p>
											</div>
										</div>
										<span
											className={`text-xs font-medium whitespace-nowrap shrink-0 ${
												st === "fault"
													? "text-amber-800"
													: st === "completed"
														? "text-[#9A6B12]"
														: "text-slate-500"
											}`}
										>
											{statusLabel}
										</span>
									</div>
								</li>
							);
						})}
					</ol>
				</section>

				<div className="xl:col-span-5 space-y-6">
					<section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
						<div className="px-5 py-3.5 border-b border-slate-200">
							<h3 className="text-sm font-semibold text-slate-950">
								Live ADB Transport & Recovery Transcript
							</h3>
						</div>
						<div className="p-4 bg-slate-950 text-slate-100 min-h-[210px] max-h-[260px] overflow-y-auto font-mono text-xs leading-5">
							{logs.length === 0 ? (
								<p className="text-slate-400">
									Click Run Mobile Suite to trace device provisioning, ADB
									disconnect recovery, and test completion.
								</p>
							) : (
								logs.map((line, i) => (
									<div
										key={i}
										className={
											line.includes("error:") || line.includes("offline")
												? "text-amber-300"
												: line.startsWith("$")
													? "text-slate-200 font-medium"
													: "text-slate-400"
										}
									>
										{line}
									</div>
								))
							)}
						</div>
					</section>

					<section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
						<div className="px-5 py-3.5 border-b border-slate-200">
							<h3 className="text-sm font-semibold text-slate-950">
								Completed Autonomous Runs ({mobileRuns.length})
							</h3>
						</div>
						<div className="overflow-x-auto">
							<table className="w-full text-left border-collapse">
								<thead>
									<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
										<th className="py-2.5 px-4">Run ID</th>
										<th className="py-2.5 px-3">ADB Recovery</th>
										<th className="py-2.5 px-3 text-right">Specs</th>
										<th className="py-2.5 px-4 text-right">Time</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100 text-xs">
									{mobileRuns.map((run) => (
										<tr key={run.id} className="hover:bg-slate-50/60">
											<td className="py-2.5 px-4 font-mono text-slate-900">
												{run.id}
											</td>
											<td className="py-2.5 px-3 text-slate-700">
												{run.leaseExpired
													? run.recoveredAutomatically
														? "Lease Renewed"
														: "Failed"
													: "Nominal"}
											</td>
											<td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#9A6B12]">
												{run.passedTests}/{run.totalTests}
											</td>
											<td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600">
												{run.durationSec}s
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</section>
				</div>
			</div>
		</div>
	);
}
