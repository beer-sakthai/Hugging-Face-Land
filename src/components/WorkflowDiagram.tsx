import { useState } from "react";
import {
	AlertTriangle,
	CheckCircle2,
	Clock,
	Loader2,
	Play,
	RotateCcw,
	ShieldCheck,
	XCircle,
} from "lucide-react";
import type { StepDefinition, StepStatus, WorkflowStatus } from "../types";

interface WorkflowDiagramProps {
	steps: StepDefinition[];
	stepStatuses: Record<string, StepStatus>;
	currentStep: string | null;
	instanceId: string | null;
	workflowStatus: WorkflowStatus;
	isStarting: boolean;
	decisionNote?: string;
	onStartWorkflow: () => void;
	onResetWorkflow: () => void;
	onSubmitDecision: (approved: boolean, comment: string) => Promise<void>;
}

function getStatusMeta(status: StepStatus): {
	label: string;
	textClass: string;
	borderClass: string;
	bgClass: string;
} {
	switch (status) {
		case "completed":
			return {
				label: "Completed",
				textClass: "text-emerald-700",
				borderClass: "border-emerald-200",
				bgClass: "bg-emerald-50/40",
			};
		case "running":
			return {
				label: "Running",
				textClass: "text-blue-700",
				borderClass: "border-blue-300",
				bgClass: "bg-blue-50/60",
			};
		case "waiting":
			return {
				label: "Awaiting Gate",
				textClass: "text-amber-700",
				borderClass: "border-amber-300",
				bgClass: "bg-amber-50/60",
			};
		case "rolled_back":
			return {
				label: "Rejected",
				textClass: "text-red-700",
				borderClass: "border-red-200",
				bgClass: "bg-red-50/50",
			};
		case "skipped":
			return {
				label: "Skipped",
				textClass: "text-slate-400",
				borderClass: "border-slate-200",
				bgClass: "bg-slate-50/60",
			};
		case "error":
			return {
				label: "Failed",
				textClass: "text-red-700",
				borderClass: "border-red-300",
				bgClass: "bg-red-50",
			};
		default:
			return {
				label: "Pending",
				textClass: "text-slate-500",
				borderClass: "border-slate-200",
				bgClass: "bg-white",
			};
	}
}

function StepIcon({ status }: { status: StepStatus }) {
	switch (status) {
		case "completed":
			return (
				<CheckCircle2
					className="w-4 h-4 text-emerald-600 shrink-0"
					aria-hidden="true"
				/>
			);
		case "running":
			return (
				<Loader2
					className="w-4 h-4 text-blue-600 animate-spin shrink-0"
					aria-hidden="true"
				/>
			);
		case "waiting":
			return (
				<Clock
					className="w-4 h-4 text-amber-600 shrink-0"
					aria-hidden="true"
				/>
			);
		case "rolled_back":
		case "error":
			return (
				<XCircle className="w-4 h-4 text-red-600 shrink-0" aria-hidden="true" />
			);
		default:
			return (
				<span
					aria-hidden="true"
					className="w-4 h-4 rounded-full border-2 border-slate-300 shrink-0 inline-block"
				/>
			);
	}
}

export function WorkflowDiagram({
	steps,
	stepStatuses,
	currentStep,
	instanceId,
	workflowStatus,
	isStarting,
	decisionNote,
	onStartWorkflow,
	onResetWorkflow,
	onSubmitDecision,
}: WorkflowDiagramProps) {
	const [comment, setComment] = useState("");
	const [submittingDecision, setSubmittingDecision] = useState(false);

	const mainSteps = steps.filter((step) => !step.isRollbackBranch);
	const rollbackStep = steps.find((step) => step.isRollbackBranch);

	const isIdle = workflowStatus === "idle" && !isStarting;
	const isTerminal =
		workflowStatus === "completed" ||
		workflowStatus === "rolled_back" ||
		workflowStatus === "error";

	const handleDecision = async (approved: boolean) => {
		if (!instanceId || submittingDecision) return;
		setSubmittingDecision(true);
		try {
			await onSubmitDecision(
				approved,
				comment.trim() ||
					(approved
						? "Approved via SecOps production gate"
						: "Rejected at gate — canary anomaly flagged"),
			);
			setComment("");
		} finally {
			setSubmittingDecision(false);
		}
	};

	return (
		<section
			aria-label="Live state machine execution diagram"
			className="bg-white border border-slate-200 rounded-xl flex flex-col h-full overflow-hidden"
		>
			<div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
				<div>
					<h2 className="text-sm font-semibold text-slate-900">
						Execution Graph
					</h2>
					<p className="text-xs text-slate-500 font-mono tabular-nums">
						{instanceId ? `Run ${instanceId}` : "Ready to execute"}
					</p>
				</div>

				<div className="flex items-center gap-2">
					{isTerminal && (
						<button
							type="button"
							onClick={onResetWorkflow}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
						>
							<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Reset Run</span>
						</button>
					)}
					{isIdle && (
						<button
							type="button"
							onClick={onStartWorkflow}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
						>
							<Play className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Start Run</span>
						</button>
					)}
				</div>
			</div>

			<div className="p-5 flex-1 overflow-auto">
				{workflowStatus === "completed" && (
					<div
						role="status"
						className="mb-4 px-4 py-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5"
					>
						<ShieldCheck
							className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0"
							aria-hidden="true"
						/>
						<div className="text-xs text-emerald-900">
							<p className="font-semibold">Production rollout verified</p>
							{decisionNote && (
								<p className="text-emerald-800 mt-0.5">{decisionNote}</p>
							)}
						</div>
					</div>
				)}

				{workflowStatus === "rolled_back" && (
					<div
						role="status"
						className="mb-4 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-2.5"
					>
						<AlertTriangle
							className="w-4 h-4 text-amber-700 mt-0.5 shrink-0"
							aria-hidden="true"
						/>
						<div className="text-xs text-amber-900">
							<p className="font-semibold">
								Automated rollback completed safely
							</p>
							{decisionNote && (
								<p className="text-amber-800 mt-0.5">{decisionNote}</p>
							)}
						</div>
					</div>
				)}

				<ol className="space-y-0">
					{mainSteps.map((step, index) => {
						const status = stepStatuses[step.name] ?? "pending";
						const meta = getStatusMeta(status);
						const isCurrent = currentStep === step.name;
						const showGateControls =
							step.id === "security-approval" && status === "waiting";

						return (
							<li key={step.id} className="relative">
								<div
									data-step-id={step.id}
									data-step-status={status}
									className={`rounded-lg border px-4 py-3 transition-colors ${meta.borderClass} ${meta.bgClass} ${
										isCurrent ? "ring-2 ring-blue-600/15" : ""
									}`}
								>
									<div className="flex items-start justify-between gap-3">
										<div className="flex items-start gap-2.5 min-w-0">
											<div className="mt-0.5">
												<StepIcon status={status} />
											</div>
											<div className="min-w-0">
												<p className="text-sm font-semibold text-slate-900 leading-tight">
													{index + 1}. {step.label}
												</p>
												<p className="text-xs text-slate-500 mt-0.5">
													{step.description}
												</p>
											</div>
										</div>
										<span
											className={`text-xs font-medium whitespace-nowrap shrink-0 ${meta.textClass}`}
										>
											{meta.label}
										</span>
									</div>

									{showGateControls && (
										<div className="mt-3 pt-3 border-t border-amber-200/80 space-y-2.5">
											<div>
												<label
													htmlFor="gate-decision-note"
													className="block text-xs font-medium text-slate-700 mb-1"
												>
													Approval or Rollback Note (optional)
												</label>
												<input
													id="gate-decision-note"
													type="text"
													value={comment}
													onChange={(e) => setComment(e.target.value)}
													placeholder="e.g. Canary metrics clean, promote to prod"
													className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
												/>
											</div>
											<div className="flex flex-wrap items-center gap-2">
												<button
													type="button"
													disabled={submittingDecision}
													onClick={() => void handleDecision(true)}
													className="px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
												>
													Approve Production
												</button>
												<button
													type="button"
													disabled={submittingDecision}
													onClick={() => void handleDecision(false)}
													className="px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-300 hover:bg-red-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
												>
													Reject & Rollback
												</button>
											</div>
										</div>
									)}
								</div>

								{index < mainSteps.length - 1 && (
									<div aria-hidden="true" className="flex justify-center h-5">
										<div className="w-px h-full bg-slate-300" />
									</div>
								)}
							</li>
						);
					})}
				</ol>

				{rollbackStep && (
					<div className="mt-4 pt-4 border-t border-dashed border-slate-200">
						<p className="text-xs font-medium text-slate-500 mb-2">
							Rejection fallback branch (from Step 4)
						</p>
						{(() => {
							const status = stepStatuses[rollbackStep.name] ?? "pending";
							const meta = getStatusMeta(status);
							return (
								<div
									data-step-id={rollbackStep.id}
									data-step-status={status}
									className={`rounded-lg border px-4 py-3 transition-colors ${meta.borderClass} ${meta.bgClass}`}
								>
									<div className="flex items-start justify-between gap-3">
										<div className="flex items-start gap-2.5 min-w-0">
											<div className="mt-0.5">
												<StepIcon status={status} />
											</div>
											<div className="min-w-0">
												<p className="text-sm font-semibold text-slate-900 leading-tight">
													{rollbackStep.label}
												</p>
												<p className="text-xs text-slate-500 mt-0.5">
													{rollbackStep.description}
												</p>
											</div>
										</div>
										<span
											className={`text-xs font-medium whitespace-nowrap shrink-0 ${meta.textClass}`}
										>
											{meta.label}
										</span>
									</div>
								</div>
							);
						})()}
					</div>
				)}
			</div>
		</section>
	);
}
