import { useMemo, useState } from "react";
import {
	CheckSquare,
	FileCode2,
	GitPullRequest,
	Plus,
	Square,
} from "lucide-react";
import { sliceWorkItemsIntoPRs } from "../lib/patchingEngine";
import type {
	HardeningTask,
	PrSlicingStrategy,
	PrStatus,
} from "../types";

interface ReleasePrsViewProps {
	tasks: HardeningTask[];
	prStrategy: PrSlicingStrategy;
	maxLoc: number;
	prStatusOverrides: Record<string, PrStatus>;
	prChecklistOverrides: Record<string, boolean>;
	onUpdateConfig: (next: {
		prStrategy?: PrSlicingStrategy;
		maxLoc?: number;
	}) => Promise<void>;
	onUpdatePr: (
		prId: string,
		patch: { status?: PrStatus; checkId?: string; done?: boolean },
	) => Promise<void>;
	onAddTask: (payload: {
		title: string;
		service: string;
		riskTier: "low" | "medium" | "high";
		estimatedAdded: number;
		checklistNote: string;
	}) => Promise<{ ok: boolean; error?: string }>;
}

const STRATEGIES: Array<{ id: PrSlicingStrategy; label: string }> = [
	{ id: "service-boundary", label: "By Service Boundary" },
	{ id: "risk-scope", label: "By Risk Scope" },
	{ id: "review-budget", label: "By LOC Budget" },
];

const SERVICES = [
	"patch-orchestrator",
	"advisory-ingestor",
	"canary-verifier",
	"fleet-dashboard",
	"auth-gateway",
];

const PR_STATUSES: Array<{ id: PrStatus; label: string }> = [
	{ id: "draft", label: "Draft" },
	{ id: "in-review", label: "In Review" },
	{ id: "approved", label: "Approved" },
	{ id: "merged", label: "Merged" },
];

function formatPrStatus(status: PrStatus): { label: string; className: string } {
	switch (status) {
		case "merged":
			return { label: "Merged", className: "text-emerald-700" };
		case "approved":
			return { label: "Approved", className: "text-blue-700" };
		case "in-review":
			return { label: "In Review", className: "text-amber-700" };
		default:
			return { label: "Draft", className: "text-slate-600" };
	}
}

function formatRisk(risk: "low" | "medium" | "high"): {
	label: string;
	className: string;
} {
	switch (risk) {
		case "high":
			return { label: "High Risk", className: "text-red-700" };
		case "medium":
			return { label: "Medium Risk", className: "text-amber-700" };
		default:
			return { label: "Low Risk", className: "text-slate-600" };
	}
}

export function ReleasePrsView({
	tasks,
	prStrategy,
	maxLoc,
	prStatusOverrides,
	prChecklistOverrides,
	onUpdateConfig,
	onUpdatePr,
	onAddTask,
}: ReleasePrsViewProps) {
	const slicedPrs = useMemo(
		() =>
			sliceWorkItemsIntoPRs(
				tasks,
				prStrategy,
				maxLoc,
				prStatusOverrides,
				prChecklistOverrides,
			),
		[tasks, prStrategy, maxLoc, prStatusOverrides, prChecklistOverrides],
	);

	const [selectedPrId, setSelectedPrId] = useState<string>("");
	const selectedPr =
		slicedPrs.find((pr) => pr.id === selectedPrId) ?? slicedPrs[0];

	const [title, setTitle] = useState("");
	const [service, setService] = useState(SERVICES[0]);
	const [riskTier, setRiskTier] = useState<"low" | "medium" | "high">("medium");
	const [estimatedAdded, setEstimatedAdded] = useState("110");
	const [checklistNote, setChecklistNote] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	const totalDiffLines = slicedPrs.reduce((sum, pr) => sum + pr.totalDiffLines, 0);
	const avgLinesPerPr =
		slicedPrs.length === 0 ? 0 : Math.round(totalDiffLines / slicedPrs.length);
	const readyCount = slicedPrs.filter(
		(pr) => pr.status === "approved" || pr.status === "merged",
	).length;

	const handleSubmitTask = async (e: React.FormEvent) => {
		e.preventDefault();
		setFormError(null);
		const trimmed = title.trim();
		if (trimmed.length < 4) {
			setFormError("Enter a task title of at least 4 characters.");
			return;
		}
		const addedNum = Number(estimatedAdded);
		if (!Number.isFinite(addedNum) || addedNum < 10 || addedNum > 400) {
			setFormError("Estimated added lines must be between 10 and 400.");
			return;
		}
		setSubmitting(true);
		try {
			const result = await onAddTask({
				title: trimmed,
				service,
				riskTier,
				estimatedAdded: Math.round(addedNum),
				checklistNote: checklistNote.trim(),
			});
			if (!result.ok) {
				setFormError(result.error ?? "Failed to add hardening task.");
			} else {
				setTitle("");
				setChecklistNote("");
				setEstimatedAdded("110");
			}
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div className="space-y-6">
			{/* Page header */}
			<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-900">
						Production Release & PR Plan
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Split cross-service production hardening into small, dependency-ordered
						pull requests sized for fast team review.
					</p>
				</div>

				<div
					role="group"
					aria-label="PR slicing strategy"
					className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start lg:self-auto"
				>
					{STRATEGIES.map((strat) => {
						const active = prStrategy === strat.id;
						return (
							<button
								key={strat.id}
								type="button"
								onClick={() => void onUpdateConfig({ prStrategy: strat.id })}
								className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									active
										? "bg-white text-slate-900 shadow-xs"
										: "text-slate-600 hover:text-slate-900"
								}`}
							>
								{strat.label}
							</button>
						);
					})}
				</div>
			</div>

			{/* KPI Strip + Max LOC Budget Control */}
			<section
				aria-label="Pull request sizing metrics"
				className="bg-white border border-slate-200 rounded-xl grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
			>
				<div className="p-5 border-b sm:border-r border-slate-200 lg:border-b-0">
					<p className="text-xs font-medium text-slate-500">Planned Pull Requests</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						{slicedPrs.length}
					</p>
					<p className="mt-1 text-xs text-slate-500 tabular-nums">
						Across {tasks.length} hardening tasks
					</p>
				</div>

				<div className="p-5 border-b lg:border-b-0 lg:border-r border-slate-200">
					<p className="text-xs font-medium text-slate-500">Average PR Size</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						{avgLinesPerPr} LOC
					</p>
					<p className="mt-1 text-xs text-slate-500 tabular-nums">
						{totalDiffLines} total diff lines
					</p>
				</div>

				<div className="p-5 border-b sm:border-b-0 sm:border-r border-slate-200">
					<p className="text-xs font-medium text-slate-500">Ready to Merge</p>
					<p className="mt-2 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
						{readyCount} / {slicedPrs.length}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Approved or merged pull requests
					</p>
				</div>

				<div className="p-5 flex flex-col justify-between">
					<div className="flex items-center justify-between gap-2">
						<label
							htmlFor="max-loc-range"
							className="text-xs font-medium text-slate-500"
						>
							Max LOC per PR
						</label>
						<span className="text-sm font-semibold font-mono tabular-nums text-slate-900">
							{maxLoc} LOC
						</span>
					</div>
					<input
						id="max-loc-range"
						type="range"
						min={140}
						max={460}
						step={20}
						value={maxLoc}
						onChange={(e) =>
							void onUpdateConfig({ maxLoc: Number(e.target.value) })
						}
						className="mt-3 w-full accent-slate-900 cursor-pointer"
					/>
					<p className="mt-1 text-xs text-slate-500">
						Tighten budget to split oversized diffs automatically
					</p>
				</div>
			</section>

			{/* Main split: Sliced PR Queue + Selected PR Review Inspector */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="Pull request queue"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-sm font-semibold text-slate-900">
								Dependency-Ordered PR Stack
							</h2>
							<p className="text-xs text-slate-500 mt-0.5">
								Select a pull request to inspect files, dependencies, and review checks
							</p>
						</div>
						<span className="text-xs font-mono text-slate-500 tabular-nums">
							{slicedPrs.length} PRs
						</span>
					</div>

					<div className="divide-y divide-slate-100">
						{slicedPrs.map((pr) => {
							const active = pr.id === selectedPr?.id;
							const statusMeta = formatPrStatus(pr.status);
							const riskMeta = formatRisk(pr.riskTier);
							const completedChecks = pr.checklist.filter((c) => c.done).length;

							return (
								<button
									key={pr.id}
									type="button"
									onClick={() => setSelectedPrId(pr.id)}
									className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
										active ? "bg-blue-50/50" : "hover:bg-slate-50/80"
									}`}
								>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div className="flex items-center gap-2 min-w-0">
											<GitPullRequest
												className="w-4 h-4 text-slate-400 shrink-0"
												aria-hidden="true"
											/>
											<span className="text-xs font-mono font-semibold text-slate-500 tabular-nums">
												#{pr.prNumber}
											</span>
											<span className="text-sm font-medium text-slate-900 truncate">
												{pr.title}
											</span>
										</div>

										<span
											className={`text-xs font-medium whitespace-nowrap ${statusMeta.className}`}
										>
											{statusMeta.label}
										</span>
									</div>

									<div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
										<span className="font-mono text-slate-700">{pr.service}</span>
										<span className={riskMeta.className}>{riskMeta.label}</span>
										<span className="font-mono tabular-nums">
											<span className="text-emerald-700">+{pr.addedLines}</span>{" "}
											<span className="text-red-700">-{pr.deletedLines}</span>
										</span>
										<span className="font-mono text-slate-500">
											{pr.reviewerGroup}
										</span>
										<span className="tabular-nums">
											{completedChecks}/{pr.checklist.length} checks
										</span>
										{pr.dependsOnPrNumbers.length > 0 && (
											<span className="font-mono text-slate-600">
												After {pr.dependsOnPrNumbers.map((n) => `#${n}`).join(", ")}
											</span>
										)}
									</div>
								</button>
							);
						})}
					</div>
				</section>

				{/* Selected PR Inspector */}
				<section
					aria-label="Pull request review inspector"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					{selectedPr ? (
						<>
							<div className="px-5 py-4 border-b border-slate-200">
								<div className="flex items-center justify-between gap-2">
									<span className="text-xs font-mono text-slate-500">
										PR #{selectedPr.prNumber} · {selectedPr.service}
									</span>
									<span className="text-xs font-mono tabular-nums text-slate-700">
										+{selectedPr.addedLines} / -{selectedPr.deletedLines}
									</span>
								</div>
								<h2 className="mt-1 text-base font-semibold text-slate-900">
									{selectedPr.title}
								</h2>
								<p className="mt-1 text-xs text-slate-500">
									Assigned reviewers:{" "}
									<span className="font-mono text-slate-700">
										{selectedPr.reviewerGroup}
									</span>
								</p>

								<div
									role="group"
									aria-label="Pull request review status"
									className="mt-3 flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
								>
									{PR_STATUSES.map((st) => {
										const active = selectedPr.status === st.id;
										return (
											<button
												key={st.id}
												type="button"
												onClick={() =>
													void onUpdatePr(selectedPr.id, { status: st.id })
												}
												className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
													active
														? "bg-white text-slate-900 shadow-xs"
														: "text-slate-600 hover:text-slate-900"
												}`}
											>
												{st.label}
											</button>
										);
									})}
								</div>
							</div>

							<div className="p-5 space-y-5">
								<div>
									<h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
										Verification Checklist
									</h3>
									<div className="mt-2.5 space-y-2">
										{selectedPr.checklist.map((item) => (
											<button
												key={item.id}
												type="button"
												onClick={() =>
													void onUpdatePr(selectedPr.id, {
														checkId: item.id,
														done: !item.done,
													})
												}
												className="w-full flex items-start gap-2.5 text-left p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
											>
												{item.done ? (
													<CheckSquare
														className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
														aria-hidden="true"
													/>
												) : (
													<Square
														className="w-4 h-4 text-slate-400 shrink-0 mt-0.5"
														aria-hidden="true"
													/>
												)}
												<span
													className={`text-xs leading-5 ${
														item.done
															? "line-through text-slate-500"
															: "text-slate-800"
													}`}
												>
													{item.label}
												</span>
											</button>
										))}
									</div>
								</div>

								<div>
									<h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
										Scoped Files ({selectedPr.files.length})
									</h3>
									<ul className="mt-2 space-y-1.5">
										{selectedPr.files.map((file) => (
											<li
												key={file}
												className="flex items-center gap-2 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200/80 rounded-md px-2.5 py-1.5"
											>
												<FileCode2
													className="w-3.5 h-3.5 text-slate-400 shrink-0"
													aria-hidden="true"
												/>
												<span className="truncate">{file}</span>
											</li>
										))}
									</ul>
								</div>
							</div>
						</>
					) : null}
				</section>
			</div>

			{/* Add Hardening Task Form */}
			<section
				aria-label="Add production hardening work item"
				className="bg-white border border-slate-200 rounded-xl p-5"
			>
				<div className="mb-4">
					<h2 className="text-sm font-semibold text-slate-900">
						Add Production Hardening Work Item
					</h2>
					<p className="text-xs text-slate-500 mt-0.5">
						New work items are automatically sliced into the active PR stack based on
						your strategy and max LOC budget.
					</p>
				</div>

				<form
					onSubmit={(e) => void handleSubmitTask(e)}
					className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
				>
					<div className="md:col-span-4">
						<label
							htmlFor="task-title-input"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Task Title
						</label>
						<input
							id="task-title-input"
							type="text"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							placeholder="e.g., Add mTLS cert pinning for runner"
							className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						/>
					</div>

					<div className="md:col-span-2">
						<label
							htmlFor="task-service-select"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Target Service
						</label>
						<select
							id="task-service-select"
							value={service}
							onChange={(e) => setService(e.target.value)}
							className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						>
							{SERVICES.map((svc) => (
								<option key={svc} value={svc}>
									{svc}
								</option>
							))}
						</select>
					</div>

					<div className="md:col-span-2">
						<label
							htmlFor="task-risk-select"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Risk Tier
						</label>
						<select
							id="task-risk-select"
							value={riskTier}
							onChange={(e) =>
								setRiskTier(e.target.value as "low" | "medium" | "high")
							}
							className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						>
							<option value="low">Low</option>
							<option value="medium">Medium</option>
							<option value="high">High</option>
						</select>
					</div>

					<div className="md:col-span-2">
						<label
							htmlFor="task-loc-input"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Est. Added LOC
						</label>
						<input
							id="task-loc-input"
							type="number"
							min={10}
							max={400}
							value={estimatedAdded}
							onChange={(e) => setEstimatedAdded(e.target.value)}
							className="w-full h-9 px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						/>
					</div>

					<div className="md:col-span-2">
						<button
							type="submit"
							disabled={submitting}
							className="w-full h-9 inline-flex items-center justify-center gap-1.5 px-4 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
						>
							<Plus className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Add to PR Plan</span>
						</button>
					</div>

					<div className="md:col-span-12">
						<label
							htmlFor="task-checklist-input"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Review Verification Note (Optional)
						</label>
						<input
							id="task-checklist-input"
							type="text"
							value={checklistNote}
							onChange={(e) => setChecklistNote(e.target.value)}
							placeholder="e.g., Verify staging rollback drill completes under 30s"
							className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						/>
					</div>
				</form>

				{formError && (
					<p role="alert" className="mt-3 text-xs font-medium text-red-700">
						{formError}
					</p>
				)}
			</section>
		</div>
	);
}
