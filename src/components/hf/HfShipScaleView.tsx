import { useMemo, useState } from "react";
import { Check, CheckSquare, Copy, Square } from "lucide-react";
import {
	generateTaskArtifacts,
	HF_TASKS,
	type HfCloudTarget,
	type HfInferenceRun,
	type HfProjectIdentity,
	type HfServingMode,
	type HfTrainingConfig,
} from "../../lib/hfLandEngine";

interface HfShipScaleViewProps {
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	servingMode: HfServingMode;
	checklistState: Record<string, boolean>;
	inferenceRuns: HfInferenceRun[];
	onUpdateCloudTarget: (cloudTarget: HfCloudTarget) => Promise<void>;
	onToggleChecklist: (itemId: string, done: boolean) => Promise<void>;
}

const CLOUD_OPTIONS: Array<{ id: HfCloudTarget; label: string }> = [
	{ id: "hf-spaces", label: "HF Spaces (Docker)" },
	{ id: "aws", label: "AWS" },
	{ id: "gcp", label: "Google Cloud" },
	{ id: "azure", label: "Microsoft Azure" },
];

const AGENT_TOOLS = [
	{
		id: "dataset_viewer_lookup",
		label: "Dataset Viewer Lookup",
		detail: "Inspect Hub dataset schemas before prompting",
	},
	{
		id: "hub_model_card_fetch",
		label: "Model Card Verifier",
		detail: "Validate Safetensors and Apache-2.0 license tags",
	},
	{
		id: "lighteval_runner",
		label: "Lighteval Runner",
		detail: "Trigger regression evals prior to release",
	},
];

export function HfShipScaleView({
	identity,
	trainingConfig,
	servingMode,
	checklistState,
	inferenceRuns,
	onUpdateCloudTarget,
	onToggleChecklist,
}: HfShipScaleViewProps) {
	const [selectedTools, setSelectedTools] = useState<string[]>([
		"dataset_viewer_lookup",
		"hub_model_card_fetch",
	]);
	const [activeManifest, setActiveManifest] = useState<
		"dockerfile" | "model-card" | "agent"
	>("dockerfile");
	const [copied, setCopied] = useState(false);

	const task5Files = useMemo(
		() =>
			generateTaskArtifacts(
				"task-5",
				identity,
				trainingConfig,
				servingMode,
				selectedTools,
			),
		[identity, trainingConfig, servingMode, selectedTools],
	);

	const task6Files = useMemo(
		() =>
			generateTaskArtifacts("task-6", identity, trainingConfig, servingMode),
		[identity, trainingConfig, servingMode],
	);

	const activeCodeFile =
		activeManifest === "dockerfile"
			? task6Files[0]
			: activeManifest === "model-card"
				? task6Files[1]
				: task5Files[0];

	const launchChecklist = useMemo(() => {
		const t5 = HF_TASKS.find((t) => t.id === "task-5")?.checklist ?? [];
		const t6 = HF_TASKS.find((t) => t.id === "task-6")?.checklist ?? [];
		return [...t5, ...t6];
	}, []);

	const avgTtft =
		inferenceRuns.length === 0
			? 0
			: Math.round(
					inferenceRuns.reduce((sum, r) => sum + r.ttftMs, 0) /
						inferenceRuns.length,
				);

	const avgSpeed =
		inferenceRuns.length === 0
			? 0
			: Number(
					(
						inferenceRuns.reduce((sum, r) => sum + r.tokensPerSec, 0) /
						inferenceRuns.length
					).toFixed(1),
				);

	const toggleTool = (toolId: string) => {
		setSelectedTools((prev) =>
			prev.includes(toolId)
				? prev.length > 1
					? prev.filter((id) => id !== toolId)
					: prev
				: [...prev, toolId],
		);
	};

	const handleCopy = async () => {
		if (!activeCodeFile) return;
		try {
			await navigator.clipboard.writeText(activeCodeFile.content);
			setCopied(true);
			setTimeout(() => setCopied(false), 1800);
		} catch {
			// Ignore if clipboard blocked
		}
	};

	return (
		<div className="space-y-6">
			{/* Header + Cloud Target Switcher */}
			<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-950">
						Agents, Benchmarking & Cloud Launch
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Configure modular <span className="font-mono text-slate-800">smolagents</span>{" "}
						tooling, audit inference latency, and generate production launch
						artifacts for your cloud target.
					</p>
				</div>

				<div
					role="group"
					aria-label="Production cloud target"
					className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start lg:self-auto"
				>
					{CLOUD_OPTIONS.map((cloud) => {
						const active = identity.cloudTarget === cloud.id;
						return (
							<button
								key={cloud.id}
								type="button"
								onClick={() => void onUpdateCloudTarget(cloud.id)}
								className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									active
										? "bg-white text-slate-950 shadow-xs"
										: "text-slate-600 hover:text-slate-950"
								}`}
							>
								{cloud.label}
							</button>
						);
					})}
				</div>
			</div>

			{/* Benchmark & Readiness KPI Strip */}
			<section className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4">
				<div className="p-5 border-b border-r border-slate-200 lg:border-b-0">
					<p className="text-xs font-medium text-slate-500">Avg TTFT</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{avgTtft} ms
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Across {inferenceRuns.length} measured runs
					</p>
				</div>

				<div className="p-5 border-b border-slate-200 lg:border-b-0 lg:border-r">
					<p className="text-xs font-medium text-slate-500">
						Stream Throughput
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{avgSpeed} tok/s
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Server-side SSE streaming
					</p>
				</div>

				<div className="p-5 border-r border-slate-200">
					<p className="text-xs font-medium text-slate-500">
						Checkpoint Format
					</p>
					<p className="mt-2 text-lg font-bold font-mono text-slate-950">
						.safetensors
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Backed by Hub Xet storage
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Scale-to-Zero Policy
					</p>
					<p className="mt-2 text-lg font-bold text-amber-800">
						Idle 15m · 0 min
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Controls dedicated GPU spend
					</p>
				</div>
			</section>

			{/* Main Split: Manifest & Agent Code Generator + Launch Checklist */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<div className="xl:col-span-7 space-y-6">
					{/* smolagents Tool Composer */}
					<section className="bg-white border border-slate-200 rounded-xl p-5">
						<h2 className="text-sm font-semibold text-slate-950">
							Task 05 · Modular smolagents Toolset
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Toggle tools to regenerate <span className="font-mono">ml/agents/agent.py</span> below
						</p>
						<div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
							{AGENT_TOOLS.map((tool) => {
								const enabled = selectedTools.includes(tool.id);
								return (
									<button
										key={tool.id}
										type="button"
										onClick={() => {
											toggleTool(tool.id);
											setActiveManifest("agent");
										}}
										className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
											enabled
												? "border-amber-600 bg-amber-50/50"
												: "border-slate-200 hover:bg-slate-50"
										}`}
									>
										<p className="text-xs font-semibold text-slate-950">
											{tool.label}
										</p>
										<p className="mt-1 text-xs text-slate-500 leading-5">
											{tool.detail}
										</p>
									</button>
								);
							})}
						</div>
					</section>

					{/* Production Artifact Viewer */}
					<section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
						<div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
							<div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
								<button
									type="button"
									onClick={() => setActiveManifest("dockerfile")}
									className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
										activeManifest === "dockerfile"
											? "bg-white text-slate-950 shadow-xs"
											: "text-slate-600 hover:text-slate-950"
									}`}
								>
									Dockerfile
								</button>
								<button
									type="button"
									onClick={() => setActiveManifest("model-card")}
									className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
										activeManifest === "model-card"
											? "bg-white text-slate-950 shadow-xs"
											: "text-slate-600 hover:text-slate-950"
									}`}
								>
									ml/MODEL_CARD.md
								</button>
								<button
									type="button"
									onClick={() => setActiveManifest("agent")}
									className={`px-3 py-1.5 text-xs font-mono font-medium rounded-md transition-colors cursor-pointer ${
										activeManifest === "agent"
											? "bg-white text-slate-950 shadow-xs"
											: "text-slate-600 hover:text-slate-950"
									}`}
								>
									ml/agents/agent.py
								</button>
							</div>

							<button
								type="button"
								onClick={() => void handleCopy()}
								className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 border border-slate-300 bg-white rounded-lg transition-colors cursor-pointer"
							>
								{copied ? (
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
						</div>

						{activeCodeFile && (
							<div className="bg-slate-50/60 overflow-x-auto">
								<pre className="p-5 text-[13px] font-mono leading-6 text-slate-800">
									<code>{activeCodeFile.content}</code>
								</pre>
							</div>
						)}
					</section>
				</div>

				{/* Launch & QA Verification Checklist */}
				<section
					aria-label="Production launch checklist"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5"
				>
					<h2 className="text-sm font-semibold text-slate-950">
						Tasks 05 & 06 · Production Launch Checklist
					</h2>
					<p className="text-xs text-slate-500 mt-0.5">
						Verify tests, HTTPS endpoints, scale-to-zero limits, and Hub Model
						Card before publishing
					</p>

					<div className="mt-4 space-y-2.5">
						{launchChecklist.map((item) => {
							const done = Boolean(checklistState[item.id]);
							return (
								<button
									key={item.id}
									type="button"
									onClick={() => void onToggleChecklist(item.id, !done)}
									className="w-full text-left flex items-start gap-2.5 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
								>
									{done ? (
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
											done ? "line-through text-slate-500" : "text-slate-800"
										}`}
									>
										{item.label}
									</span>
								</button>
							);
						})}
					</div>
				</section>
			</div>
		</div>
	);
}
