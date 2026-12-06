import { useState } from "react";
import { CodeDisplay } from "./CodeDisplay";
import { WorkflowDiagram } from "./WorkflowDiagram";
import { WORKFLOW_STEPS } from "../lib/patchingEngine";
import type {
	DataSourceMode,
	PatchWorkflowConfig,
	ServiceFleetItem,
	WorkflowRunSummary,
	WorkflowState,
} from "../types";

interface StateMachineViewProps {
	config: PatchWorkflowConfig;
	services: ServiceFleetItem[];
	sourceMode: DataSourceMode;
	workflowState: WorkflowState;
	runHistory: WorkflowRunSummary[];
	isStarting: boolean;
	onConfigChange: (next: PatchWorkflowConfig) => void;
	onStartWorkflow: () => void;
	onResetWorkflow: () => void;
	onSubmitDecision: (approved: boolean, comment: string) => Promise<void>;
}

function formatSourceLabel(mode: DataSourceMode): string {
	switch (mode) {
		case "legacy-v1":
			return "Legacy REST v1";
		case "dual-write":
			return "Dual-Write Shadow";
		case "stream-v2":
			return "Unified Event Stream v2";
	}
}

function formatClock(timestamp: number): string {
	return new Date(timestamp).toLocaleTimeString([], {
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
	});
}

function formatOutcome(status: WorkflowRunSummary["status"]): {
	label: string;
	className: string;
} {
	switch (status) {
		case "completed":
			return { label: "Patched", className: "text-emerald-700" };
		case "rolled_back":
			return { label: "Rolled Back", className: "text-amber-700" };
		case "waiting":
			return { label: "Awaiting Gate", className: "text-amber-700" };
		case "running":
			return { label: "Running", className: "text-blue-700" };
		case "error":
			return { label: "Error", className: "text-red-700" };
	}
}

export function StateMachineView({
	config,
	services,
	sourceMode,
	workflowState,
	runHistory,
	isStarting,
	onConfigChange,
	onStartWorkflow,
	onResetWorkflow,
	onSubmitDecision,
}: StateMachineViewProps) {
	const [traceTab, setTraceTab] = useState<"live" | "history">("live");

	const selectedService =
		services.find((s) => s.id === config.serviceId) ?? services[0];

	return (
		<div className="space-y-6">
			{/* Page header */}
			<div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-900">
						Automated Patching State Machine
					</h1>
					<div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
						<span>
							Active Data Source: {formatSourceLabel(sourceMode)}
						</span>
						<span aria-hidden="true">·</span>
						<span className="font-mono">
							{selectedService?.cveId ?? "CVE-2026-4108"}
						</span>
						<span aria-hidden="true">·</span>
						<span className="tabular-nums">
							{selectedService?.hostCount ?? 0} target hosts
						</span>
						<span aria-hidden="true">·</span>
						<span>
							{selectedService?.currentVersion === selectedService?.targetVersion
								? `${selectedService?.packageName} ${selectedService?.currentVersion} (patched)`
								: `${selectedService?.packageName} ${selectedService?.currentVersion} → ${selectedService?.targetVersion}`}
						</span>
					</div>
				</div>
			</div>

			{/* Primary split: State Machine Artifact + Live Execution Diagram */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
				<div className="xl:col-span-7">
					<CodeDisplay
						config={config}
						services={services}
						sourceMode={sourceMode}
						currentStep={workflowState.currentStep}
						workflowStatus={workflowState.workflowStatus}
						onConfigChange={onConfigChange}
					/>
				</div>

				<div className="xl:col-span-5">
					<WorkflowDiagram
						steps={WORKFLOW_STEPS}
						stepStatuses={workflowState.stepStatuses}
						currentStep={workflowState.currentStep}
						instanceId={workflowState.instanceId}
						workflowStatus={workflowState.workflowStatus}
						isStarting={isStarting}
						decisionNote={workflowState.decisionNote}
						onStartWorkflow={onStartWorkflow}
						onResetWorkflow={onResetWorkflow}
						onSubmitDecision={onSubmitDecision}
					/>
				</div>
			</div>

			{/* Execution trace & run history */}
			<section
				aria-label="Workflow execution trace and history"
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-5 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
					<div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
						<button
							type="button"
							onClick={() => setTraceTab("live")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
								traceTab === "live"
									? "bg-white text-slate-900 shadow-xs"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							Live Execution Trace ({workflowState.logs.length})
						</button>
						<button
							type="button"
							onClick={() => setTraceTab("history")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
								traceTab === "history"
									? "bg-white text-slate-900 shadow-xs"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							Recent Patch Runs ({runHistory.length})
						</button>
					</div>

					<p className="text-xs text-slate-500">
						{workflowState.instanceId
							? `Streaming state transitions for ${workflowState.serviceName}`
							: "Start a run to inspect live step transitions and timings"}
					</p>
				</div>

				{traceTab === "live" ? (
					workflowState.logs.length === 0 ? (
						<div className="px-5 py-8 text-center">
							<p className="text-sm font-medium text-slate-700">
								No transitions recorded yet for the current session
							</p>
							<p className="text-xs text-slate-500 mt-1">
								Configure canary parameters above and select Run Patch Workflow
								to stream durable step transitions in real time.
							</p>
						</div>
					) : (
						<div className="overflow-x-auto">
							<table className="w-full text-left border-collapse">
								<thead>
									<tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
										<th className="py-2.5 px-5">Time</th>
										<th className="py-2.5 px-4">Step</th>
										<th className="py-2.5 px-4">State</th>
										<th className="py-2.5 px-4">Event Detail</th>
										<th className="py-2.5 px-5 text-right">Duration</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100 text-xs">
									{workflowState.logs.map((entry) => (
										<tr key={entry.id} className="hover:bg-slate-50/70">
											<td className="py-2.5 px-5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
												{formatClock(entry.timestamp)}
											</td>
											<td className="py-2.5 px-4 font-mono font-medium text-slate-800 whitespace-nowrap">
												{entry.stepName}
											</td>
											<td className="py-2.5 px-4 whitespace-nowrap text-slate-700 capitalize">
												{entry.status.replace(/_/g, " ")}
											</td>
											<td className="py-2.5 px-4 text-slate-600">
												{entry.message}
											</td>
											<td className="py-2.5 px-5 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
												{typeof entry.durationMs === "number"
													? `${entry.durationMs} ms`
													: "—"}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)
				) : (
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/60 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-5">Run ID</th>
									<th className="py-2.5 px-4">Service & Advisory</th>
									<th className="py-2.5 px-4">Data Source</th>
									<th className="py-2.5 px-4">Outcome</th>
									<th className="py-2.5 px-5">Audit Note</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{runHistory.map((run) => {
									const outcome = formatOutcome(run.status);
									return (
										<tr key={run.instanceId} className="hover:bg-slate-50/70">
											<td className="py-2.5 px-5 font-mono tabular-nums text-slate-600 whitespace-nowrap">
												{run.instanceId}
											</td>
											<td className="py-2.5 px-4 text-slate-900 whitespace-nowrap">
												<span className="font-medium">{run.serviceName}</span>
												<span className="text-slate-400 mx-1.5">·</span>
												<span className="font-mono text-slate-600">
													{run.cveId}
												</span>
											</td>
											<td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
												{formatSourceLabel(run.sourceMode)}
											</td>
											<td
												className={`py-2.5 px-4 font-medium whitespace-nowrap ${outcome.className}`}
											>
												{outcome.label}
											</td>
											<td className="py-2.5 px-5 text-slate-600">
												{run.decisionNote ?? "In progress"}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</section>
		</div>
	);
}
