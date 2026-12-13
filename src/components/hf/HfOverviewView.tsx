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
		<div className="space-y-10" data-testid="hf-overview-view">
			{/* Hero Split: Dominant Proposition + Studio Architecture */}
			<section className="dimension-hero rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
				<div className="lg:col-span-6 flex flex-col justify-center">
					<div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[var(--accent-gold)]">
						<span>Model-to-Web-App Guide</span>
						<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
							·
						</span>
						<span>6 Simple Steps</span>
					</div>

					<h1 className="mt-3 font-editorial text-[clamp(2rem,3.6vw,3.15rem)] font-bold tracking-tight leading-[1.1] text-[var(--accent-silver-brighter)] [text-wrap:balance]">
						Turn any Hugging Face model into a live web app.
					</h1>

					<p className="mt-4 text-sm sm:text-base leading-7 text-[var(--accent-silver)] max-w-xl">
						Pick your model type, preview your dataset, check if your GPU has
						enough memory, test live responses safely, and get ready-to-launch
						files in one place.
					</p>

					<div className="mt-6 flex flex-wrap items-center gap-3">
						<button
							type="button"
							onClick={() => onOpenTask("task-1")}
							className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-[var(--cta-ink)] bg-[var(--cta-bg)] hover:bg-[var(--cta-hover)] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
						>
							<span>Start Step 1</span>
							<ArrowRight className="w-4 h-4" aria-hidden="true" />
						</button>

						<button
							type="button"
							onClick={() => onNavigate("inference-lab")}
							className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[var(--accent-silver-brighter)] border border-[var(--border-silver)] bg-[var(--surface-control)] hover:border-[var(--accent-gold)] hover:text-[var(--accent-gold)] rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
						>
							<span>Try Model Speed Lab</span>
						</button>
					</div>

					<div className="mt-6 pt-4 border-t border-[var(--border-silver)]/70 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
						<span>Current Project: {identity.projectName}</span>
						<span aria-hidden="true">·</span>
						<span className="font-mono text-[var(--accent-silver)]">
							{identity.baseModelId}
						</span>
						<span aria-hidden="true">·</span>
						<span className="text-[var(--accent-gold)]">Safe &amp; Ready to Share</span>
					</div>
				</div>

				<div className="lg:col-span-6">
					<div className="h-full min-h-[260px] lg:min-h-[360px] rounded-xl overflow-hidden border border-[var(--border-silver)] bg-[var(--surface-clover-dark)]">
						{!heroImgFailed ? (
							<img
								src={heroStudioImg}
								alt="Architectural machine learning engineering studio with amber optical compute modules"
								referrerPolicy="no-referrer"
								onError={() => setHeroImgFailed(true)}
								className="w-full h-full object-cover luxury-mono-media"
							/>
						) : (
							<div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[var(--surface-clover-dark)]">
								<p className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
									Hugging Face Land Architecture Studio
								</p>
								<p className="mt-1 text-xs text-[var(--accent-silver-muted)]">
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
				className="dimension-kpi-strip surface-clover-secondary border rounded-2xl grid grid-cols-2 lg:grid-cols-4 overflow-hidden"
			>
				<div className="p-5 border-b border-r border-[var(--border-silver)]/70 lg:border-b-0">
					<p className="text-xs font-medium text-[var(--accent-silver-muted)]">
						Checklist Done
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[var(--accent-silver-brighter)]">
						{progress.completed} / {progress.total}
					</p>
					<p className="mt-1 text-xs text-[var(--accent-silver-muted)] tabular-nums">
						{progress.percent}% of steps checked off
					</p>
				</div>

				<div className="p-5 border-b border-[var(--border-silver)]/70 lg:border-b-0 lg:border-r">
					<p className="text-xs font-medium text-[var(--accent-silver-muted)]">
						Model Type
					</p>
					<p className="mt-2 text-lg font-bold text-[var(--accent-silver-brighter)] truncate">
						{modalityRec.label}
					</p>
					<p className="mt-1 text-xs font-mono text-[var(--accent-gold)] truncate">
						{modalityRec.coreLibrary}
					</p>
				</div>

				<div className="p-5 border-r border-[var(--border-silver)]/70">
					<p className="text-xs font-medium text-[var(--accent-silver-muted)]">
						GPU Memory Needed
					</p>
					<p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[var(--accent-silver-brighter)]">
						{trainingEst.totalVramGb} GB
					</p>
					<p
						className={`mt-1 text-xs font-medium ${
							trainingEst.fitsInGpu
								? "text-[var(--accent-gold)]"
								: "text-[var(--accent-copper)]"
						}`}
					>
						{trainingEst.fitsInGpu
							? `Fits ${trainingConfig.targetGpu} (${trainingEst.headroomGb} GB spare)`
							: `Too large for ${trainingConfig.targetGpu}`}
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs font-medium text-[var(--accent-silver-muted)]">
						Model Run Mode
					</p>
					<p className="mt-2 text-lg font-bold text-[var(--accent-silver-brighter)] truncate">
						{formatServingModeLabel(servingMode)}
					</p>
					<p className="mt-1 text-xs text-[var(--accent-silver-muted)] truncate">
						Safe built-in mode (keys never exposed)
					</p>
				</div>
			</section>

			{/* Section 1: Interactive Project Identity Configurator */}
			<section
				aria-label="Project identity configurator"
				className="surface-clover-secondary border rounded-2xl p-6"
			>
				<div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-[var(--border-silver)]/70">
					<div>
						<h2 className="text-lg font-semibold tracking-tight text-[var(--accent-silver-brighter)]">
							Project Identity &amp; Stack Configuration
						</h2>
						<p className="mt-1 text-sm text-[var(--accent-silver-muted)]">
							Customize the blueprint parameters once — every script, training
							YAML, API route, Dockerfile, and Model Card updates automatically.
						</p>
					</div>
					{savedNotice && (
						<span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-gold)] whitespace-nowrap">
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
							className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
							className="w-full h-9 px-3 text-sm bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
						/>
					</div>

					<div className="md:col-span-4">
						<label
							htmlFor="hf-username"
							className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
							className="w-full h-9 px-3 text-sm font-mono bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
						/>
					</div>

					<div className="md:col-span-4">
						<label
							htmlFor="hf-cloud-target"
							className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
							className="w-full h-9 px-2.5 text-sm bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
						>
							{CLOUDS.map((cloud) => (
								<option key={cloud.id} value={cloud.id}>
									{cloud.label}
								</option>
							))}
						</select>
					</div>

					<div className="md:col-span-6">
						<span className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5">
							Model Modality
						</span>
						<div
							role="group"
							aria-label="Model modality selector"
							className="flex flex-wrap items-center gap-1 p-1 bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-xl"
						>
							{MODALITIES.map((mod) => {
								const active = draft.modality === mod.id;
								return (
									<button
										key={mod.id}
										type="button"
										aria-pressed={active}
										onClick={() => handleModalitySelect(mod.id)}
										className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
											active
												? "bg-[var(--surface-active)] text-[var(--accent-gold)] font-semibold border border-[var(--accent-gold-rich)]/55"
												: "border border-transparent text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)]"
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
							className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
							className="w-full h-10 px-3 text-sm bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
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
							className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
							className="w-full h-9 px-3 text-sm font-mono bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
						/>
					</div>

					<div className="md:col-span-6">
						<label
							htmlFor="hf-dataset-id"
							className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
							className="w-full h-9 px-3 text-sm font-mono bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
						/>
					</div>

					<div className="md:col-span-9">
						<label
							htmlFor="hf-core-goal"
							className="block text-xs font-medium text-[var(--accent-silver-muted)] mb-1.5"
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
							className="w-full h-9 px-3 text-sm bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
						/>
					</div>

					<div className="md:col-span-3 flex items-end">
						<button
							type="submit"
							disabled={savingIdentity}
							className="w-full h-9 px-4 text-xs font-semibold text-[var(--cta-ink)] bg-[var(--cta-bg)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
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
						<h2 className="text-xl font-bold tracking-tight text-[var(--accent-silver-brighter)]">
							Six-Phase Model-to-Web-App Roadmap
						</h2>
						<p className="mt-1 text-sm text-[var(--accent-silver-muted)]">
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
								className="card-clover-interactive surface-clover-secondary group text-left border rounded-2xl p-5 flex flex-col justify-between cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
							>
								<div>
									<div className="flex items-center justify-between gap-2 text-xs text-[var(--accent-silver-muted)]">
										<span className="font-mono font-semibold text-[var(--accent-gold)]">
											Phase 0{task.phase}
										</span>
										<span
											className={`font-mono tabular-nums font-medium ${
												isComplete
													? "text-[var(--accent-gold)]"
													: "text-[var(--accent-silver-muted)]"
											}`}
										>
											{counts.completed}/{counts.total} verified
										</span>
									</div>

									<h3 className="mt-2 text-base font-semibold text-[var(--accent-silver-brighter)] group-hover:text-[var(--accent-gold)] transition-colors">
										{task.title}
									</h3>

									<p className="mt-2 text-sm leading-6 text-[var(--accent-silver)]">
										{task.summary}
									</p>
								</div>

								<div className="mt-4 pt-3 border-t border-[var(--border-silver)]/60 flex items-center justify-between gap-2 text-xs text-[var(--accent-silver-muted)]">
									<span className="truncate">
										{task.hfTools.slice(0, 4).join(" · ")}
									</span>
									<ArrowRight
										className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] group-hover:text-[var(--accent-gold)] shrink-0 transition-colors"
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
				<div className="lg:col-span-7 card-clover-interactive surface-clover-secondary border rounded-2xl overflow-hidden grid grid-cols-1 sm:grid-cols-12 items-stretch">
					<div className="sm:col-span-5 bg-[var(--surface-clover-dark)] min-h-[220px]">
						{!trainImgFailed ? (
							<img
								src={trainingClusterImg}
								alt="Anodized titanium and gold compact GPU training workstation on studio workbench"
								referrerPolicy="no-referrer"
								onError={() => setTrainImgFailed(true)}
								className="w-full h-full object-cover luxury-mono-media"
							/>
						) : (
							<div className="w-full h-full flex items-center justify-center p-6 text-xs text-[var(--accent-silver-muted)]">
								QLoRA &amp; Safetensors Training Rig
							</div>
						)}
					</div>
					<div className="sm:col-span-7 p-6 flex flex-col justify-between">
						<div>
							<p className="text-xs font-semibold text-[var(--accent-gold)]">
								Tasks 01 &amp; 02 · Data &amp; Fine-Tuning
							</p>
							<h3 className="mt-2 text-lg font-semibold text-[var(--accent-silver-brighter)]">
								Single-GPU QLoRA sizing &amp; Dataset Viewer checks
							</h3>
							<p className="mt-2 text-sm leading-6 text-[var(--accent-silver)]">
								Preview split schemas over HTTP before downloading gigabytes,
								verify 4-bit Bitsandbytes memory fit on an L4 or A100, and
								compare Lighteval deltas before shipping weights.
							</p>
						</div>
						<div className="mt-5">
							<button
								type="button"
								onClick={() => onNavigate("data-train")}
								className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-gold)] hover:text-[var(--accent-silver-brighter)] transition-colors cursor-pointer"
							>
								<span>Open Dataset &amp; Train Workbench</span>
								<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
							</button>
						</div>
					</div>
				</div>

				<div className="lg:col-span-5 card-clover-interactive surface-clover-secondary border rounded-2xl overflow-hidden flex flex-col">
					<div className="h-44 bg-[var(--surface-clover-dark)] overflow-hidden">
						{!edgeImgFailed ? (
							<img
								src={edgeDeploymentImg}
								alt="Optical glass prism refracting amber light rays across architectural grid"
								referrerPolicy="no-referrer"
								onError={() => setEdgeImgFailed(true)}
								className="w-full h-full object-cover luxury-mono-media"
							/>
						) : (
							<div className="w-full h-full flex items-center justify-center p-6 text-xs text-[var(--accent-silver-muted)]">
								Serverless to Dedicated Inference Routing
							</div>
						)}
					</div>
					<div className="p-6 flex-1 flex flex-col justify-between">
						<div>
							<p className="text-xs font-semibold text-[var(--accent-gold)]">
								Tasks 03 to 06 · Serving &amp; Scale
							</p>
							<h3 className="mt-2 text-lg font-semibold text-[var(--accent-silver-brighter)]">
								Serverless dev to scale-to-zero endpoints
							</h3>
							<p className="mt-2 text-sm leading-6 text-[var(--accent-silver)]">
								Switch from Inference Providers to dedicated Endpoints or TEI
								using environment variables alone, backed by SSE streaming and
								Docker launch manifests.
							</p>
						</div>
						<div className="mt-4">
							<button
								type="button"
								onClick={() => onNavigate("ship-scale")}
								className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-gold)] hover:text-[var(--accent-silver-brighter)] transition-colors cursor-pointer"
							>
								<span>Open Ship &amp; Scale Controls</span>
								<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
							</button>
						</div>
					</div>
				</div>
			</section>

			{/* Official Hugging Face Ecosystem Stack Table */}
			<section
				aria-label="Official Hugging Face ecosystem stack"
				className="surface-clover-secondary border rounded-2xl overflow-hidden"
			>
				<div className="px-6 py-4 border-b border-[var(--border-silver)]/70 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
					<div>
						<h2 className="text-base font-semibold text-[var(--accent-silver-brighter)]">
							Official Hugging Face Ecosystem Stack
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Every library and service referenced across the six-phase
							blueprint
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-3">
						<div className="relative">
							<Search
								className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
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
								className="h-9 w-56 pl-8 pr-3 text-xs bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
							/>
						</div>

						<div
							role="group"
							aria-label="Filter ecosystem by layer"
							className="flex flex-wrap items-center gap-1 p-1 bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-xl"
						>
							{ECOSYSTEM_LAYERS.map((layer) => {
								const active = layerFilter === layer;
								return (
									<button
										key={layer}
										type="button"
										aria-pressed={active}
										onClick={() => setLayerFilter(layer)}
										className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
											active
												? "bg-[var(--surface-active)] text-[var(--accent-gold)] font-semibold border border-[var(--accent-gold-rich)]/55"
												: "border border-transparent text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)]"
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
						<p className="text-sm font-medium text-[var(--accent-silver-brighter)]">
							No ecosystem libraries match your filter
						</p>
						<button
							type="button"
							onClick={() => {
								setLayerFilter("all");
								setStackQuery("");
							}}
							className="mt-3 px-3.5 py-1.5 text-xs font-medium text-[var(--accent-silver-brighter)] bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg hover:border-[var(--accent-gold)] cursor-pointer"
						>
							Reset Filter
						</button>
					</div>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-[var(--border-silver)]/70 bg-[var(--surface-clover-dark)]/60 text-xs font-medium text-[var(--accent-silver-muted)]">
									<th className="py-2.5 px-6">Layer</th>
									<th className="py-2.5 px-4">Library / Service</th>
									<th className="py-2.5 px-4">Engineering Role</th>
									<th className="py-2.5 px-6 text-right">Blueprint Phase</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[var(--border-silver)]/50 text-xs">
								{filteredStack.map((item) => (
									<tr
										key={item.id}
										className="hover:bg-[var(--surface-active)]/40 transition-colors"
									>
										<td className="py-3 px-6 font-medium text-[var(--accent-silver-muted)] whitespace-nowrap">
											{item.layer}
										</td>
										<td className="py-3 px-4 font-semibold text-[var(--accent-silver-brighter)] whitespace-nowrap">
											{item.name}
										</td>
										<td className="py-3 px-4 text-[var(--accent-silver)]">
											{item.role}
										</td>
										<td className="py-3 px-6 text-right whitespace-nowrap">
											<button
												type="button"
												onClick={() => onOpenTask(`task-${item.taskPhase}`)}
												className="font-mono font-medium text-[var(--accent-gold)] hover:text-[var(--accent-silver-brighter)] underline-offset-2 hover:underline cursor-pointer"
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
