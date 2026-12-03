import { useMemo, useState } from "react";
import { ArrowRight, Check, Search } from "lucide-react";
import heroStudioImg from "../../assets/images/hero_hf_land_studio_1796080079651.jpg";
import trainingClusterImg from "../../assets/images/hf_training_cluster_1796080080765.jpg";
import edgeDeploymentImg from "../../assets/images/hf_edge_deployment_1796080080431.jpg";
import {
	computeBlueprintProgress,
	computeTrainingEstimate,
	filterEcosystemStack,
	getRecommendedAssetsForModality,
	HF_TASKS,
	type HfCloudTarget,
	type HfEcosystemItem,
	type HfModality,
	type HfProjectIdentity,
	type HfServingMode,
	type HfTrainingConfig,
	type HfWebStack,
} from "../../lib/hfLandEngine";

interface HfOverviewViewProps {
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	servingMode: HfServingMode;
	checklistState: Record<string, boolean>;
	onUpdateIdentity: (next: Partial<HfProjectIdentity>) => Promise<void>;
	onOpenTask: (taskId: string) => void;
	onNavigate: (
		section: "blueprint" | "data-train" | "inference-lab" | "ship-scale",
	) => void;
}

const MODALITIES: Array<{ id: HfModality; label: string }> = [
	{ id: "llm-chat", label: "LLM / Chat" },
	{ id: "vision-timm", label: "Vision (timm)" },
	{ id: "diffusers-media", label: "Image & Audio (Diffusers)" },
	{ id: "embeddings-rag", label: "Embeddings / RAG" },
];

const WEB_STACKS: Array<{ id: HfWebStack; label: string }> = [
	{ id: "nextjs-ts", label: "Next.js + TypeScript + Tailwind" },
	{ id: "react-vite-ts", label: "React + Vite + Express + TypeScript" },
	{ id: "python-gradio", label: "Python + Gradio" },
];

const CLOUDS: Array<{ id: HfCloudTarget; label: string }> = [
	{ id: "hf-spaces", label: "Hugging Face Spaces" },
	{ id: "aws", label: "AWS (SageMaker / ECS)" },
	{ id: "gcp", label: "Google Cloud (Cloud Run / TPUs)" },
	{ id: "azure", label: "Microsoft Azure" },
];

const ECOSYSTEM_LAYERS: Array<"all" | HfEcosystemItem["layer"]> = [
	"all",
	"Workspace & Data",
	"Core ML",
	"Training & Optimization",
	"Serving & Cloud",
	"App & Collaboration",
];

function formatServingModeLabel(mode: HfServingMode): string {
	switch (mode) {
		case "inference-providers":
			return "Inference Providers";
		case "inference-endpoints":
			return "Dedicated Endpoints";
		case "tei-embeddings":
			return "Text Embeddings (TEI)";
	}
}

export function HfOverviewView({
	identity,
	trainingConfig,
	servingMode,
	checklistState,
	onUpdateIdentity,
	onOpenTask,
	onNavigate,
}: HfOverviewViewProps) {
	const [draft, setDraft] = useState<HfProjectIdentity>(identity);
	const [savingIdentity, setSavingIdentity] = useState(false);
	const [savedNotice, setSavedNotice] = useState(false);
	const [layerFilter, setLayerFilter] = useState<
		"all" | HfEcosystemItem["layer"]
	>("all");
	const [stackQuery, setStackQuery] = useState("");
	const [heroImgFailed, setHeroImgFailed] = useState(false);
	const [trainImgFailed, setTrainImgFailed] = useState(false);
	const [edgeImgFailed, setEdgeImgFailed] = useState(false);

	const progress = useMemo(
		() => computeBlueprintProgress(checklistState),
		[checklistState],
	);
	const trainingEst = useMemo(
		() => computeTrainingEstimate(trainingConfig, identity.modality),
		[trainingConfig, identity.modality],
	);
	const modalityRec = useMemo(
		() => getRecommendedAssetsForModality(identity.modality),
		[identity.modality],
	);
	const filteredStack = useMemo(
		() => filterEcosystemStack(layerFilter, stackQuery),
		[layerFilter, stackQuery],
	);

	const handleModalitySelect = (nextModality: HfModality) => {
		const rec = getRecommendedAssetsForModality(nextModality);
		setDraft((prev) => ({
			...prev,
			modality: nextModality,
			baseModelId: rec.recommendedModels[0],
			datasetId: rec.recommendedDatasets[0],
		}));
	};

	const handleApplyIdentity = async (e: React.FormEvent) => {
		e.preventDefault();
		setSavingIdentity(true);
		setSavedNotice(false);
		try {
			await onUpdateIdentity(draft);
			setSavedNotice(true);
			setTimeout(() => setSavedNotice(false), 2400);
		} finally {
			setSavingIdentity(false);
		}
	};

	return (
		<div className="space-y-12">
			{/* Hero Split: Dominant Proposition + Sunlit Studio Architecture */}
			<section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
				<div className="lg:col-span-6 flex flex-col justify-center py-2">
					<div className="flex flex-wrap items-center gap-2 text-xs font-medium text-amber-800">
						<span>Open-Weight Model-to-Web-App Blueprint</span>
						<span aria-hidden="true">·</span>
						<span>6 Structured Engineering Phases</span>
					</div>

					<h1 className="mt-4 text-[clamp(2.25rem,3.8vw,3.5rem)] font-bold tracking-tight leading-[1.08] text-slate-950 [text-wrap:balance]">
						Take any Hugging Face model from dataset to live web app.
					</h1>

					<p className="mt-5 text-base leading-7 text-slate-600 max-w-xl">
						Configure your model modality, inspect remote splits, size QLoRA
						training memory, stream server-side inference without exposing{" "}
						<span className="font-mono text-sm text-slate-800">HF_TOKEN</span>,
						and generate production containers in one workspace.
					</p>

					<div className="mt-7 flex flex-wrap items-center gap-4">
						<button
							type="button"
							onClick={() => onOpenTask("task-1")}
							className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
						>
							<span>Start Task 1 Blueprint</span>
							<ArrowRight className="w-4 h-4" aria-hidden="true" />
						</button>

						<button
							type="button"
							onClick={() => onNavigate("inference-lab")}
							className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-slate-700 hover:text-slate-950 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
						>
							<span>Test Streaming Inference</span>
						</button>
					</div>

					<div className="mt-7 pt-5 border-t border-slate-200 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
						<span>Active Project: {identity.projectName}</span>
						<span aria-hidden="true">·</span>
						<span className="font-mono text-slate-700">
							{identity.baseModelId}
						</span>
						<span aria-hidden="true">·</span>
						<span>Safetensors & Server-Side Auth</span>
					</div>
				</div>

				<div className="lg:col-span-6">
					<div className="h-full min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
						{!heroImgFailed ? (
							<img
								src={heroStudioImg}
								alt="Sunlit architectural machine learning engineering studio with amber optical compute modules"
								referrerPolicy="no-referrer"
								onError={() => setHeroImgFailed(true)}
								className="w-full h-full object-cover"
							/>
						) : (
							<div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-100 to-amber-50">
								<p className="text-sm font-semibold text-slate-900">
									Hugging Face Land Architecture Studio
								</p>
								<p className="mt-1 text-xs text-slate-600">
									Six-phase pipeline from Hub datasets to production web serving
								</p>
							</div>
						)}
					</div>
				</div>
			</section>

			{/* Full-Width 4-Column Pipeline Snapshot Strip */}
			<section
				aria-label="Active blueprint metrics"
				className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4"
			>
				<div className="p-5 border-b border-r border-slate-200 lg:border-b-0">
					<p className="text-xs font-medium text-slate-500">
						Blueprint Verification
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{progress.completed} / {progress.total}
					</p>
					<p className="mt-1 text-xs text-slate-500 tabular-nums">
						{progress.percent}% checklist items verified
					</p>
				</div>

				<div className="p-5 border-b border-slate-200 lg:border-b-0 lg:border-r">
					<p className="text-xs font-medium text-slate-500">
						Selected Modality
					</p>
					<p className="mt-2 text-lg font-bold text-slate-950 truncate">
						{modalityRec.label}
					</p>
					<p className="mt-1 text-xs font-mono text-slate-500 truncate">
						{modalityRec.coreLibrary}
					</p>
				</div>

				<div className="p-5 border-r border-slate-200">
					<p className="text-xs font-medium text-slate-500">
						Estimated Training VRAM
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{trainingEst.totalVramGb} GB
					</p>
					<p
						className={`mt-1 text-xs font-medium ${
							trainingEst.fitsInGpu ? "text-amber-800" : "text-red-700"
						}`}
					>
						{trainingEst.fitsInGpu
							? `Fits ${trainingConfig.targetGpu} (${trainingEst.headroomGb} GB headroom)`
							: `Exceeds ${trainingConfig.targetGpu} limit`}
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Active Serving Mode
					</p>
					<p className="mt-2 text-lg font-bold text-slate-950 truncate">
						{formatServingModeLabel(servingMode)}
					</p>
					<p className="mt-1 text-xs text-slate-500 truncate">
						Zero client-side token exposure
					</p>
				</div>
			</section>

			{/* Section 1: Interactive Project Identity Configurator */}
			<section
				aria-label="Project identity configurator"
				className="bg-white border border-slate-200 rounded-xl p-6"
			>
				<div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-slate-200">
					<div>
						<h2 className="text-lg font-semibold tracking-tight text-slate-950">
							Section 1. Project Identity & Stack Configuration
						</h2>
						<p className="mt-1 text-sm text-slate-600">
							Customize the blueprint parameters once — every script, training
							YAML, API route, Dockerfile, and Model Card updates automatically.
						</p>
					</div>
					{savedNotice && (
						<span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 whitespace-nowrap">
							<Check className="w-3.5 h-3.5" aria-hidden="true" />
							Blueprint identity saved
						</span>
					)}
				</div>

				<form
					onSubmit={(e) => void handleApplyIdentity(e)}
					className="mt-5 grid grid-cols-1 md:grid-cols-12 gap-4"
				>
					<div className="md:col-span-4">
						<label
							htmlFor="hf-project-name"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Project Name
						</label>
						<input
							id="hf-project-name"
							type="text"
							value={draft.projectName}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, projectName: e.target.value }))
							}
							className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						/>
					</div>

					<div className="md:col-span-4">
						<label
							htmlFor="hf-username"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Hugging Face Handle / Org
						</label>
						<input
							id="hf-username"
							type="text"
							value={draft.hfUsername}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, hfUsername: e.target.value }))
							}
							className="w-full h-9 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						/>
					</div>

					<div className="md:col-span-4">
						<label
							htmlFor="hf-cloud-target"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Target Hardware / Cloud
						</label>
						<select
							id="hf-cloud-target"
							value={draft.cloudTarget}
							onChange={(e) =>
								setDraft((prev) => ({
									...prev,
									cloudTarget: e.target.value as HfCloudTarget,
								}))
							}
							className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						>
							{CLOUDS.map((cloud) => (
								<option key={cloud.id} value={cloud.id}>
									{cloud.label}
								</option>
							))}
						</select>
					</div>

					<div className="md:col-span-6">
						<span className="block text-xs font-medium text-slate-600 mb-1.5">
							Model Modality
						</span>
						<div
							role="group"
							aria-label="Model modality selector"
							className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
						>
							{MODALITIES.map((mod) => {
								const active = draft.modality === mod.id;
								return (
									<button
										key={mod.id}
										type="button"
										onClick={() => handleModalitySelect(mod.id)}
										className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											active
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										{mod.label}
									</button>
								);
							})}
						</div>
					</div>

					<div className="md:col-span-6">
						<label
							htmlFor="hf-web-stack"
							className="block text-xs font-medium text-slate-600 mb-1.5"
						>
							Target Web Stack
						</label>
						<select
							id="hf-web-stack"
							value={draft.webStack}
							onChange={(e) =>
								setDraft((prev) => ({
									...prev,
									webStack: e.target.value as HfWebStack,
								}))
							}
							className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						>
							{WEB_STACKS.map((stack) => (
								<option key={stack.id} value={stack.id}>
									{stack.label}
								</option>
							))}
						</select>
					</div>

					<div className="md:col-span-6">
						<label
							htmlFor="hf-base-model"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Base Model ID (Hub)
						</label>
						<input
							id="hf-base-model"
							type="text"
							value={draft.baseModelId}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, baseModelId: e.target.value }))
							}
							className="w-full h-9 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						/>
					</div>

					<div className="md:col-span-6">
						<label
							htmlFor="hf-dataset-id"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Dataset ID (Hub)
						</label>
						<input
							id="hf-dataset-id"
							type="text"
							value={draft.datasetId}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, datasetId: e.target.value }))
							}
							className="w-full h-9 px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						/>
					</div>

					<div className="md:col-span-9">
						<label
							htmlFor="hf-core-goal"
							className="block text-xs font-medium text-slate-600 mb-1"
						>
							Core Goal
						</label>
						<input
							id="hf-core-goal"
							type="text"
							value={draft.coreGoal}
							onChange={(e) =>
								setDraft((prev) => ({ ...prev, coreGoal: e.target.value }))
							}
							className="w-full h-9 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						/>
					</div>

					<div className="md:col-span-3 flex items-end">
						<button
							type="submit"
							disabled={savingIdentity}
							className="w-full h-9 px-4 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
						>
							{savingIdentity ? "Saving..." : "Apply Blueprint Config"}
						</button>
					</div>
				</form>
			</section>

			{/* 6-Phase Master Pipeline Map */}
			<section aria-label="Six phase execution roadmap" className="space-y-4">
				<div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
					<div>
						<h2 className="text-xl font-bold tracking-tight text-slate-950">
							Six-Phase Model-to-Web-App Roadmap
						</h2>
						<p className="mt-1 text-sm text-slate-600">
							Work strictly one phase at a time. Select any task to inspect
							generated code artifacts and verify deliverables.
						</p>
					</div>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
					{HF_TASKS.map((task) => {
						const counts = progress.perTask[task.id] ?? {
							completed: 0,
							total: task.checklist.length,
						};
						const isComplete =
							counts.total > 0 && counts.completed === counts.total;

						return (
							<button
								key={task.id}
								type="button"
								onClick={() => onOpenTask(task.id)}
								className="card-clover-interactive group text-left bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between cursor-pointer"
							>
								<div>
									<div className="flex items-center justify-between gap-2 text-xs text-slate-500">
										<span className="font-mono font-medium text-amber-800">
											Phase 0{task.phase}
										</span>
										<span
											className={`font-mono tabular-nums font-medium ${
												isComplete ? "text-amber-800" : "text-slate-600"
											}`}
										>
											{counts.completed}/{counts.total} verified
										</span>
									</div>

									<h3 className="mt-2 text-base font-semibold text-slate-950 group-hover:text-amber-800 transition-colors">
										{task.title}
									</h3>

									<p className="mt-2 text-sm leading-6 text-slate-600">
										{task.summary}
									</p>
								</div>

								<div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
									<span className="truncate">
										{task.hfTools.slice(0, 4).join(" · ")}
									</span>
									<ArrowRight
										className="w-3.5 h-3.5 text-slate-400 group-hover:text-slate-900 shrink-0 transition-colors"
										aria-hidden="true"
									/>
								</div>
							</button>
						);
					})}
				</div>
			</section>

			{/* Asymmetric Capability Showcase with Bespoke Photography */}
			<section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
				<div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
					<div className="sm:col-span-5 bg-slate-100 min-h-[220px]">
						{!trainImgFailed ? (
							<img
								src={trainingClusterImg}
								alt="Anodized titanium and gold compact GPU training workstation on studio workbench"
								referrerPolicy="no-referrer"
								onError={() => setTrainImgFailed(true)}
								className="w-full h-full object-cover"
							/>
						) : (
							<div className="w-full h-full flex items-center justify-center p-6 text-xs text-slate-600">
								QLoRA & Safetensors Training Rig
							</div>
						)}
					</div>
					<div className="sm:col-span-7 p-6 flex flex-col justify-between">
						<div>
							<p className="text-xs font-medium text-amber-800">
								Tasks 01 & 02 · Data & Fine-Tuning
							</p>
							<h3 className="mt-2 text-lg font-semibold text-slate-950">
								Single-GPU QLoRA sizing & Dataset Viewer checks
							</h3>
							<p className="mt-2 text-sm leading-6 text-slate-600">
								Preview split schemas over HTTP before downloading gigabytes,
								verify 4-bit Bitsandbytes memory fit on an L4 or A100, and
								compare Lighteval deltas before shipping weights.
							</p>
						</div>
						<div className="mt-5">
							<button
								type="button"
								onClick={() => onNavigate("data-train")}
								className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-950 hover:text-amber-800 transition-colors cursor-pointer"
							>
								<span>Open Dataset & Train Workbench</span>
								<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
							</button>
						</div>
					</div>
				</div>

				<div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
					<div className="h-44 bg-slate-100 overflow-hidden">
						{!edgeImgFailed ? (
							<img
								src={edgeDeploymentImg}
								alt="Optical glass prism refracting amber light rays across architectural white grid"
								referrerPolicy="no-referrer"
								onError={() => setEdgeImgFailed(true)}
								className="w-full h-full object-cover"
							/>
						) : (
							<div className="w-full h-full flex items-center justify-center p-6 text-xs text-slate-600">
								Serverless to Dedicated Inference Routing
							</div>
						)}
					</div>
					<div className="p-6 flex-1 flex flex-col justify-between">
						<div>
							<p className="text-xs font-medium text-amber-800">
								Tasks 03 to 06 · Serving & Scale
							</p>
							<h3 className="mt-2 text-lg font-semibold text-slate-950">
								Serverless dev to scale-to-zero endpoints
							</h3>
							<p className="mt-2 text-sm leading-6 text-slate-600">
								Switch from Inference Providers to dedicated Endpoints or TEI
								using environment variables alone, backed by SSE streaming and
								Docker launch manifests.
							</p>
						</div>
						<div className="mt-4">
							<button
								type="button"
								onClick={() => onNavigate("ship-scale")}
								className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-950 hover:text-amber-800 transition-colors cursor-pointer"
							>
								<span>Open Ship & Scale Controls</span>
								<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
							</button>
						</div>
					</div>
				</div>
			</section>

			{/* Official Hugging Face Ecosystem Stack Table */}
			<section
				aria-label="Official Hugging Face ecosystem stack"
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
					<div>
						<h2 className="text-base font-semibold text-slate-950">
							Official Hugging Face Ecosystem Stack
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Every library and service referenced across the six-phase
							blueprint
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-3">
						<div className="relative">
							<Search
								className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
								aria-hidden="true"
							/>
							<label htmlFor="eco-search" className="sr-only">
								Filter ecosystem libraries
							</label>
							<input
								id="eco-search"
								type="search"
								value={stackQuery}
								onChange={(e) => setStackQuery(e.target.value)}
								placeholder="Filter libraries or roles..."
								className="h-9 w-56 pl-8 pr-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
							/>
						</div>

						<div
							role="group"
							aria-label="Filter ecosystem by layer"
							className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg"
						>
							{ECOSYSTEM_LAYERS.map((layer) => {
								const active = layerFilter === layer;
								return (
									<button
										key={layer}
										type="button"
										onClick={() => setLayerFilter(layer)}
										className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											active
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										{layer === "all" ? "All Layers" : layer}
									</button>
								);
							})}
						</div>
					</div>
				</div>

				{filteredStack.length === 0 ? (
					<div className="px-6 py-10 text-center">
						<p className="text-sm font-medium text-slate-800">
							No ecosystem libraries match your filter
						</p>
						<button
							type="button"
							onClick={() => {
								setLayerFilter("all");
								setStackQuery("");
							}}
							className="mt-3 px-3.5 py-1.5 text-xs font-medium text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
						>
							Reset Filter
						</button>
					</div>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-6">Layer</th>
									<th className="py-2.5 px-4">Library / Service</th>
									<th className="py-2.5 px-4">Engineering Role</th>
									<th className="py-2.5 px-6 text-right">Blueprint Phase</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{filteredStack.map((item) => (
									<tr key={item.id} className="hover:bg-slate-50/60">
										<td className="py-3 px-6 font-medium text-slate-600 whitespace-nowrap">
											{item.layer}
										</td>
										<td className="py-3 px-4 font-semibold text-slate-950 whitespace-nowrap">
											{item.name}
										</td>
										<td className="py-3 px-4 text-slate-600">{item.role}</td>
										<td className="py-3 px-6 text-right whitespace-nowrap">
											<button
												type="button"
												onClick={() => onOpenTask(`task-${item.taskPhase}`)}
												className="font-mono font-medium text-amber-800 hover:text-amber-950 underline-offset-2 hover:underline cursor-pointer"
											>
												Task 0{item.taskPhase}
											</button>
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}
			</section>
		</div>
	);
}
