import { useMemo, useState } from "react";
import { Check, CheckSquare, Copy, FileCode2, Square } from "lucide-react";
import {
	computeBlueprintProgress,
	generateTaskArtifacts,
	HF_TASKS,
	type HfProjectIdentity,
	type HfServingMode,
	type HfTrainingConfig,
} from "../../lib/hfLandEngine";

interface HfBlueprintViewProps {
	activeTaskId: string;
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	servingMode: HfServingMode;
	checklistState: Record<string, boolean>;
	onSelectTask: (taskId: string) => void;
	onToggleChecklist: (itemId: string, done: boolean) => Promise<void>;
}

export function HfBlueprintView({
	activeTaskId,
	identity,
	trainingConfig,
	servingMode,
	checklistState,
	onSelectTask,
	onToggleChecklist,
}: HfBlueprintViewProps) {
	const [activeFileIndex, setActiveFileIndex] = useState(0);
	const [copiedPath, setCopiedPath] = useState<string | null>(null);

	const activeTask =
		HF_TASKS.find((t) => t.id === activeTaskId) ?? HF_TASKS[0];

	const progress = useMemo(
		() => computeBlueprintProgress(checklistState),
		[checklistState],
	);

	const artifacts = useMemo(
		() =>
			generateTaskArtifacts(
				activeTask.id,
				identity,
				trainingConfig,
				servingMode,
			),
		[activeTask.id, identity, trainingConfig, servingMode],
	);

	const safeFileIndex =
		activeFileIndex < artifacts.length ? activeFileIndex : 0;
	const selectedFile = artifacts[safeFileIndex];

	const handleSelectTask = (taskId: string) => {
		setActiveFileIndex(0);
		onSelectTask(taskId);
	};

	const handleCopy = async (path: string, content: string) => {
		try {
			await navigator.clipboard.writeText(content);
			setCopiedPath(path);
			setTimeout(() => setCopiedPath(null), 1800);
		} catch {
			// Clipboard API blocked in restricted iframe
		}
	};

	return (
		<div className="space-y-6">
			{/* Page Header */}
			<div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-950">
						Six-Task Execution Blueprint
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Execute one phase at a time with live-interpolated scripts for{" "}
						<span className="font-mono text-slate-800">
							{identity.baseModelId}
						</span>{" "}
						and persistent verification checklists.
					</p>
				</div>

				<div className="text-xs text-slate-600 flex items-center gap-2">
					<span>Overall Progress</span>
					<span aria-hidden="true">·</span>
					<span className="font-mono font-semibold tabular-nums text-slate-950">
						{progress.completed} / {progress.total} checks ({progress.percent}%)
					</span>
				</div>
			</div>

			{/* Two-column Task Navigator + Active Phase Workspace */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left rail: Task 1–6 selector */}
				<aside
					aria-label="Blueprint task list"
					className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-slate-200">
						<h2 className="text-sm font-semibold text-slate-950">
							Task Tracker (01 – 06)
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Verify each phase before moving to the next
						</p>
					</div>

					<div className="divide-y divide-slate-100">
						{HF_TASKS.map((task) => {
							const active = task.id === activeTask.id;
							const counts = progress.perTask[task.id] ?? {
								completed: 0,
								total: task.checklist.length,
							};
							const allDone =
								counts.total > 0 && counts.completed === counts.total;

							return (
								<button
									key={task.id}
									type="button"
									onClick={() => handleSelectTask(task.id)}
									className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
										active ? "bg-amber-50/60" : "hover:bg-slate-50/80"
									}`}
								>
									<div className="flex items-center justify-between gap-2 text-xs">
										<span
											className={`font-mono font-medium ${
												active ? "text-amber-800" : "text-slate-500"
											}`}
										>
											Phase 0{task.phase} · {task.shortTitle}
										</span>
										<span
											className={`font-mono tabular-nums font-medium ${
												allDone ? "text-amber-800" : "text-slate-500"
											}`}
										>
											{counts.completed}/{counts.total}
										</span>
									</div>
									<p className="mt-1 text-sm font-medium text-slate-950">
										{task.title.replace(/^0\d\.\s*/, "")}
									</p>
									<p className="mt-1 text-xs font-mono text-slate-500 truncate">
										{task.fileName}
									</p>
								</button>
							);
						})}
					</div>
				</aside>

				{/* Right panel: Task details, verification checklist, and live code artifacts */}
				<div className="xl:col-span-8 space-y-6">
					<section className="bg-white border border-slate-200 rounded-xl p-6">
						<div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
							<span className="font-mono text-amber-800 font-medium">
								Phase {activeTask.phase} of 6 · {activeTask.fileName}
							</span>
							<span>{activeTask.hfTools.join(" · ")}</span>
						</div>

						<h2 className="mt-2 text-xl font-bold tracking-tight text-slate-950">
							{activeTask.title}
						</h2>
						<p className="mt-2 text-sm leading-6 text-slate-600">
							{activeTask.summary}
						</p>

						<div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-slate-200">
							<div>
								<h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
									Step-by-Step Requirements
								</h3>
								<ol className="mt-3 space-y-2.5 text-sm text-slate-700 list-decimal list-inside">
									{activeTask.requirements.map((req) => (
										<li key={req} className="leading-6">
											{req}
										</li>
									))}
								</ol>
							</div>

							<div>
								<h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
									Verification Checklist
								</h3>
								<div className="mt-3 space-y-2">
									{activeTask.checklist.map((item) => {
										const checked = Boolean(checklistState[item.id]);
										return (
											<button
												key={item.id}
												type="button"
												onClick={() =>
													void onToggleChecklist(item.id, !checked)
												}
												className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
											>
												{checked ? (
													<CheckSquare
														className="w-4 h-4 text-amber-800 shrink-0 mt-0.5"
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
														checked
															? "line-through text-slate-500"
															: "text-slate-800"
													}`}
												>
													{item.label}
												</span>
											</button>
										);
									})}
								</div>
							</div>
						</div>
					</section>

					{/* Live Generated Code Artifacts */}
					<section
						aria-label="Generated code artifacts"
						className="bg-white border border-slate-200 rounded-xl overflow-hidden"
					>
						<div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
							<div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
								{artifacts.map((file, idx) => {
									const active = idx === safeFileIndex;
									return (
										<button
											key={file.path}
											type="button"
											onClick={() => setActiveFileIndex(idx)}
											className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
												active
													? "bg-white text-slate-950 shadow-xs"
													: "text-slate-600 hover:text-slate-950"
											}`}
										>
											<FileCode2
												className="w-3.5 h-3.5 text-slate-400"
												aria-hidden="true"
											/>
											<span>{file.path}</span>
										</button>
									);
								})}
							</div>

							{selectedFile && (
								<button
									type="button"
									onClick={() =>
										void handleCopy(selectedFile.path, selectedFile.content)
									}
									className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
								>
									{copiedPath === selectedFile.path ? (
										<>
											<Check
												className="w-3.5 h-3.5 text-amber-800"
												aria-hidden="true"
											/>
											<span>Copied</span>
										</>
									) : (
										<>
											<Copy className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Copy File</span>
										</>
									)}
								</button>
							)}
						</div>

						{selectedFile && (
							<div className="bg-slate-50/60 overflow-x-auto">
								<pre className="p-5 text-[13px] font-mono leading-6 text-slate-800">
									<code>{selectedFile.content}</code>
								</pre>
							</div>
						)}
					</section>
				</div>
			</div>
		</div>
	);
}
