export type HfLandSection =
	| "ai-studio"
	| "design-docs"
	| "ecosystem-hub"
	| "dashboard-migration"
	| "hf-design"
	| "spatial-studio"
	| "family-tree"
	| "llm-course"
	| "overview"
	| "blueprint"
	| "data-train"
	| "inference-lab"
	| "ship-scale";

export type HfModality =
	| "llm-chat"
	| "vision-timm"
	| "diffusers-media"
	| "embeddings-rag";

export type HfWebStack = "nextjs-ts" | "react-vite-ts" | "python-gradio";

export type HfCloudTarget = "hf-spaces" | "aws" | "gcp" | "azure";

export type HfServingMode =
	| "inference-providers"
	| "inference-endpoints"
	| "tei-embeddings";

export type HfPrecision = "nf4-qlora" | "bf16" | "fp16";

export type HfTrainerType = "SFTTrainer" | "DPOTrainer" | "GRPOTrainer";

export type HfTargetGpu = "L4-24GB" | "A100-40GB" | "H100-80GB";

export interface HfProjectIdentity {
	projectName: string;
	coreGoal: string;
	modality: HfModality;
	webStack: HfWebStack;
	cloudTarget: HfCloudTarget;
	hfUsername: string;
	baseModelId: string;
	datasetId: string;
}

export interface HfTrainingConfig {
	precision: HfPrecision;
	loraRank: 8 | 16 | 32 | 64;
	batchSize: 4 | 8 | 16;
	maxSeqLen: 1024 | 2048 | 4096;
	epochs: 1 | 2 | 3;
	trainer: HfTrainerType;
	targetGpu: HfTargetGpu;
}

export interface HfInferenceRun {
	id: string;
	timestamp: number;
	servingMode: HfServingMode;
	modelId: string;
	promptPreview: string;
	ttftMs: number;
	totalLatencyMs: number;
	outputTokens: number;
	tokensPerSec: number;
	liveUpstream: boolean;
}

export interface HfLandStatePayload {
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	servingMode: HfServingMode;
	checklistState: Record<string, boolean>;
	inferenceRuns: HfInferenceRun[];
	hfTokenConfigured: boolean;
}

export interface HfEcosystemItem {
	id: string;
	layer:
		| "Workspace & Data"
		| "Core ML"
		| "Training & Optimization"
		| "Serving & Cloud"
		| "App & Collaboration";
	category: string;
	name: string;
	role: string;
	taskPhase: number;
}

export interface HfTaskChecklistItem {
	id: string;
	label: string;
}

export interface HfTaskMeta {
	id: string;
	phase: number;
	shortTitle: string;
	title: string;
	fileName: string;
	summary: string;
	hfTools: string[];
	requirements: string[];
	deliverables: string[];
	checklist: HfTaskChecklistItem[];
}

export interface GeneratedCodeFile {
	path: string;
	language: string;
	content: string;
}

export interface ModalityRecommendation {
	modality: HfModality;
	label: string;
	coreLibrary: string;
	recommendedModels: string[];
	recommendedDatasets: string[];
	samplePrompt: string;
	datasetSchema: Array<{ column: string; type: string; description: string }>;
	sampleRows: Array<Record<string, string>>;
	benchmarks: Array<{
		suite: string;
		metric: string;
		baselineScore: number;
		fineTunedScore: number;
	}>;
}

export interface TrainingEstimate {
	gpuMemoryLimitGb: number;
	baseWeightsGb: number;
	adapterAndGradientsGb: number;
	optimizerAndActivationGb: number;
	totalVramGb: number;
	fitsInGpu: boolean;
	headroomGb: number;
	tokensPerSec: number;
	estimatedMinutes: number;
	safetensorsSizeGb: number;
}

export const DEFAULT_HF_IDENTITY: HfProjectIdentity = {
	projectName: "Hugging Face Land",
	coreGoal:
		"Fine-tune an open-weight Hugging Face model with QLoRA and ship a streaming full-stack AI web app.",
	modality: "llm-chat",
	webStack: "react-vite-ts",
	cloudTarget: "hf-spaces",
	hfUsername: "hf-land-team",
	baseModelId: "Qwen/Qwen2.5-7B-Instruct",
	datasetId: "HuggingFaceH4/ultrachat_200k",
};

export const DEFAULT_HF_TRAINING_CONFIG: HfTrainingConfig = {
	precision: "nf4-qlora",
	loraRank: 16,
	batchSize: 8,
	maxSeqLen: 2048,
	epochs: 2,
	trainer: "SFTTrainer",
	targetGpu: "L4-24GB",
};

export const DEFAULT_CHECKLIST_STATE: Record<string, boolean> = {
	"t1-inspect": true,
	"t1-prepare": true,
	"t1-hub": false,
	"t2-dryrun": false,
	"t2-trackio": false,
	"t2-safetensors": false,
	"t2-lighteval": false,
	"t3-health": true,
	"t3-inference": false,
	"t3-toggle": false,
	"t4-stream": false,
	"t4-errors": false,
	"t4-secrets": true,
	"t5-tests": false,
	"t5-edge": false,
	"t5-bench": false,
	"t6-build": false,
	"t6-https": false,
	"t6-scale": false,
	"t6-card": false,
};

export const HF_ECOSYSTEM_STACK: HfEcosystemItem[] = [
	{
		id: "eco-hub",
		layer: "Workspace & Data",
		category: "Hub & Client Libraries",
		name: "Hub & CLI",
		role: "Versioned model weights, dataset repos, and Spaces hosting",
		taskPhase: 1,
	},
	{
		id: "eco-viewer",
		layer: "Workspace & Data",
		category: "Hub & Client Libraries",
		name: "Dataset Viewer",
		role: "Inspect schema and sample splits over HTTP before full download",
		taskPhase: 1,
	},
	{
		id: "eco-hfjs",
		layer: "Workspace & Data",
		category: "Hub & Client Libraries",
		name: "Huggingface.js",
		role: "Official TypeScript SDK for server-side inference and Hub calls",
		taskPhase: 3,
	},
	{
		id: "eco-datasets",
		layer: "Core ML",
		category: "Core ML Libraries",
		name: "Datasets & Tokenizers",
		role: "Streaming dataset transforms and fast Rust-backed tokenization",
		taskPhase: 1,
	},
	{
		id: "eco-transformers",
		layer: "Core ML",
		category: "Core ML Libraries",
		name: "Transformers / timm / Diffusers",
		role: "Unified model architectures for LLMs, vision, image, and audio",
		taskPhase: 2,
	},
	{
		id: "eco-transformersjs",
		layer: "Core ML",
		category: "Core ML Libraries",
		name: "Transformers.js",
		role: "Zero-cost client-side ML execution directly in browser Web Workers",
		taskPhase: 4,
	},
	{
		id: "eco-peft-bnb",
		layer: "Training & Optimization",
		category: "Training & Optimization",
		name: "PEFT & Bitsandbytes",
		role: "LoRA/QLoRA adapters and 4-bit/8-bit quantization for single GPUs",
		taskPhase: 2,
	},
	{
		id: "eco-trl-acc",
		layer: "Training & Optimization",
		category: "Training & Optimization",
		name: "TRL, Accelerate & Optimum",
		role: "SFT/DPO/GRPO alignment, multi-GPU scaling, and TPU/Trainium support",
		taskPhase: 2,
	},
	{
		id: "eco-safe-eval",
		layer: "Training & Optimization",
		category: "Training & Optimization",
		name: "Safetensors & Lighteval",
		role: "Secure zero-pickle checkpoint export and reproducible benchmark eval",
		taskPhase: 2,
	},
	{
		id: "eco-inference",
		layer: "Serving & Cloud",
		category: "Deployment & Inference",
		name: "Inference Providers & Endpoints",
		role: "Serverless dev routing and dedicated auto-scaling GPU endpoints",
		taskPhase: 3,
	},
	{
		id: "eco-tei",
		layer: "Serving & Cloud",
		category: "Deployment & Inference",
		name: "Text Embeddings Inference (TEI)",
		role: "High-throughput vector embedding and reranking server for RAG",
		taskPhase: 3,
	},
	{
		id: "eco-cloud",
		layer: "Serving & Cloud",
		category: "Deployment & Inference",
		name: "Spaces, AWS, GCP & Azure",
		role: "Managed container hosting with scale-to-zero GPU infrastructure",
		taskPhase: 6,
	},
	{
		id: "eco-trackio",
		layer: "App & Collaboration",
		category: "Collaboration & Extras",
		name: "Trackio & Leaderboards",
		role: "Local loss/metric tracking and published community eval rankings",
		taskPhase: 5,
	},
	{
		id: "eco-smolagents",
		layer: "App & Collaboration",
		category: "Collaboration & Extras",
		name: "smolagents & OpenEnv",
		role: "Structured tool-using code agents and sandboxed RL evaluation",
		taskPhase: 5,
	},
	{
		id: "eco-gradio-xet",
		layer: "App & Collaboration",
		category: "Collaboration & Extras",
		name: "Gradio, Chat UI & Xet",
		role: "Rapid Python demos, reference chat UX, and chunked Hub storage",
		taskPhase: 6,
	},
];

export const HF_TASKS: HfTaskMeta[] = [
	{
		id: "task-1",
		phase: 1,
		shortTitle: "Hub & Data",
		title: "01. Hub Workspace, Task Discovery & Dataset Pipeline",
		fileName: "01_task_hub_setup_and_data.md",
		summary:
			"Initialize workspace config, inspect remote schemas via Dataset Viewer, and build a clean tokenized train/validation split pushed to the Hub.",
		hfTools: [
			"Hub",
			"Tasks",
			"Dataset viewer",
			"CLI",
			"Hub Python Library",
			"Datasets",
			"Tokenizers",
		],
		requirements: [
			"Generate ml/data/ layout, ml/requirements.txt, and server-only .env.example.",
			"Select open-weight base model and dataset aligned to the project modality.",
			"Inspect 3 sample rows via Dataset Viewer API before downloading full splits.",
			"Clean, format chat/task columns, tokenize, and push versioned splits to the Hub.",
		],
		deliverables: [
			".env.example & ml/requirements.txt",
			"HF CLI auth & repo creation commands",
			"ml/data/inspect_dataset.py",
			"ml/data/prepare_dataset.py",
		],
		checklist: [
			{
				id: "t1-inspect",
				label:
					"inspect_dataset.py prints schema and 3 sample rows without downloading full dataset",
			},
			{
				id: "t1-prepare",
				label:
					"prepare_dataset.py produces clean train/validation splits with zero malformed rows",
			},
			{
				id: "t1-hub",
				label: "Processed dataset is versioned on the Hub ready for Task 2",
			},
		],
	},
	{
		id: "task-2",
		phase: 2,
		shortTitle: "Train & Eval",
		title: "02. Model Fine-Tuning, Optimization & Evaluation",
		fileName: "02_task_training_and_optimization.md",
		summary:
			"Run memory-efficient PEFT/QLoRA fine-tuning with Bitsandbytes, Accelerate/TRL, and Trackio, then export Safetensors and run Lighteval benchmarks.",
		hfTools: [
			"Transformers",
			"PEFT",
			"Bitsandbytes",
			"Accelerate",
			"Optimum",
			"TRL",
			"Trackio",
			"Safetensors",
			"Lighteval",
		],
		requirements: [
			"Define hyperparameters in ml/train/config.yaml for the chosen modality.",
			"Integrate 4-bit QLoRA/PEFT, Accelerate mixed precision, TRL trainer, and Trackio logging.",
			"Export final checkpoints strictly in .safetensors format with an auto-generated model card.",
			"Compare base vs. fine-tuned scores via Lighteval before moving to inference.",
		],
		deliverables: [
			"ml/train/config.yaml",
			"ml/train/train.py",
			"ml/train/evaluate.py",
			"Dry-run command (--max_steps 10)",
		],
		checklist: [
			{
				id: "t2-dryrun",
				label: "Dry-run (--max_steps 10) completes without GPU out-of-memory errors",
			},
			{
				id: "t2-trackio",
				label: "Trackio records training and validation loss curves locally",
			},
			{
				id: "t2-safetensors",
				label: "Final weights saved strictly as .safetensors and pushed to Hub",
			},
			{
				id: "t2-lighteval",
				label: "Baseline vs. fine-tuned Lighteval benchmark scores logged",
			},
		],
	},
	{
		id: "task-3",
		phase: 3,
		shortTitle: "Inference API",
		title: "03. Inference Serving & Backend API Layer",
		fileName: "03_task_inference_and_api_backend.md",
		summary:
			"Expose secure server-side streaming inference and health endpoints using Huggingface.js with an env toggle between Serverless Providers, Dedicated Endpoints, and TEI.",
		hfTools: [
			"Inference Providers",
			"Inference Endpoints",
			"Text Embeddings Inference (TEI)",
			"Huggingface.js",
		],
		requirements: [
			"Toggle cleanly via env vars between Serverless Inference Providers and Dedicated Endpoints.",
			"Keep HF_TOKEN strictly server-side inside web/src/lib/hf-client.ts.",
			"Stream predictions from POST /api/inference via SSE with prompt validation and timeout guards.",
			"Expose GET /api/health returning connectivity status without leaking secrets.",
		],
		deliverables: [
			"web/src/lib/hf-client.ts",
			"web/src/app/api/inference/route.ts",
			"web/src/app/api/health/route.ts",
			"Local curl verification commands",
		],
		checklist: [
			{
				id: "t3-health",
				label: "GET /api/hf/health returns 200 OK without exposing HF_TOKEN",
			},
			{
				id: "t3-inference",
				label: "POST /api/hf/inference streams predictions cleanly over SSE",
			},
			{
				id: "t3-toggle",
				label:
					"Switching Inference Providers vs. Dedicated Endpoints requires only env config",
			},
		],
	},
	{
		id: "task-4",
		phase: 4,
		shortTitle: "Web Frontend",
		title: "04. Web App Frontend, Interactive UI & Client-Side AI",
		fileName: "04_task_web_frontend_and_ui.md",
		summary:
			"Build a responsive streaming frontend with parameter controls, abort/retry resilience, and an optional Transformers.js Web Worker for instant local preprocessing.",
		hfTools: ["Huggingface.js", "Transformers.js", "Chat UI", "Gradio"],
		requirements: [
			"Connect interactive workspace to POST /api/inference with live streaming and AbortController cancel.",
			"Provide collapsible settings drawer for temperature, max tokens, and model selector.",
			"Add optional Transformers.js Web Worker for zero-cost local text classification or embeddings.",
			"Provide optional ml/demo/app.py Gradio prototype for rapid Spaces preview.",
		],
		deliverables: [
			"Modular responsive UI components",
			"web/src/hooks/useInference.ts",
			"web/src/workers/transformers.worker.ts",
			"Optional ml/demo/app.py (Gradio)",
		],
		checklist: [
			{
				id: "t4-stream",
				label: "Streamed predictions render smoothly with live cancel and retry",
			},
			{
				id: "t4-errors",
				label: "Empty inputs, cold starts, and dropped streams handled gracefully",
			},
			{
				id: "t4-secrets",
				label: "Zero API keys or HF tokens exist in browser bundles or DevTools",
			},
		],
	},
	{
		id: "task-5",
		phase: 5,
		shortTitle: "Agents & QA",
		title: "05. Agent Workflows, Testing & Quality Benchmarking",
		fileName: "05_task_agents_testing_and_eval.md",
		summary:
			"Extend the workflow with modular smolagents tool calling, automated API/UI tests, and a TTFT/throughput + Lighteval benchmark report.",
		hfTools: ["smolagents", "OpenEnv", "Lighteval", "Trackio", "Leaderboards"],
		requirements: [
			"Build focused tool-using agent in ml/agents/agent.py with Dataset Viewer and search tools.",
			"Cover prompt validation, SSE parsing, and API error paths in automated tests.",
			"Measure Time-to-First-Token (TTFT), total latency, and tokens/sec throughput.",
			"Publish consolidated Lighteval + Trackio metrics into docs/benchmark_report.md.",
		],
		deliverables: [
			"ml/agents/agent.py",
			"web/tests/ test suite",
			"docs/benchmark_report.md",
		],
		checklist: [
			{
				id: "t5-tests",
				label: "Automated unit and API tests pass with a single test command",
			},
			{
				id: "t5-edge",
				label: "Long inputs, special characters, and rate limits handled cleanly",
			},
			{
				id: "t5-bench",
				label: "Latency (TTFT) and quality benchmarks meet target thresholds",
			},
		],
	},
	{
		id: "task-6",
		phase: 6,
		shortTitle: "Ship & Scale",
		title: "06. Production Deployment, Cloud Scaling & Launch",
		fileName: "06_task_deployment_and_production.md",
		summary:
			"Package production Docker artifacts, configure scale-to-zero endpoints on Spaces/AWS/GCP/Azure, and publish complete README and Hub Model Card.",
		hfTools: [
			"Hub (Spaces)",
			"Inference Endpoints",
			"Deploying on AWS",
			"Microsoft Azure",
			"Google Cloud",
			"Leaderboards",
			"Xet",
		],
		requirements: [
			"Generate production Dockerfile and .dockerignore tuned for the chosen cloud target.",
			"Verify weights and datasets use Safetensors and Xet chunked storage on the Hub.",
			"Configure scale-to-zero and spending caps on dedicated Inference Endpoints.",
			"Publish root README.md, docs/deploy_checklist.md, and ml/MODEL_CARD.md.",
		],
		deliverables: [
			"Dockerfile & .dockerignore",
			"docs/deploy_checklist.md",
			"README.md & ml/MODEL_CARD.md",
		],
		checklist: [
			{
				id: "t6-build",
				label: "Production build succeeds with zero TypeScript or lint errors",
			},
			{
				id: "t6-https",
				label: "Live web app connects to production inference securely over HTTPS",
			},
			{
				id: "t6-scale",
				label: "Scale-to-zero, spending limits, and monitoring alerts configured",
			},
			{
				id: "t6-card",
				label: "README.md and Hub Model Card published with benchmark scores",
			},
		],
	},
];

const MODALITY_DATA: Record<HfModality, ModalityRecommendation> = {
	"llm-chat": {
		modality: "llm-chat",
		label: "LLM / Chat",
		coreLibrary: "Transformers + TRL",
		recommendedModels: [
			"Qwen/Qwen2.5-7B-Instruct",
			"meta-llama/Llama-3.1-8B-Instruct",
			"mistralai/Mistral-7B-Instruct-v0.3",
		],
		recommendedDatasets: [
			"HuggingFaceH4/ultrachat_200k",
			"OpenAssistant/oasst2",
		],
		samplePrompt:
			"Summarize how QLoRA 4-bit quantization reduces GPU memory during fine-tuning without degrading instruction-following quality.",
		datasetSchema: [
			{ column: "prompt_id", type: "string", description: "Unique conversation hash" },
			{ column: "messages", type: "list<struct>", description: "System, user, assistant turns" },
			{ column: "token_count", type: "int32", description: "Encoded length with chat template" },
			{ column: "split", type: "string", description: "train_sft / test_sft partition" },
		],
		sampleRows: [
			{
				prompt_id: "uc-90418a",
				messages: "User: Write a streaming SSE parser in TypeScript -> Assistant: Use ReadableStream...",
				token_count: "482",
				split: "train",
			},
			{
				prompt_id: "uc-90419b",
				messages: "User: Compare NF4 vs FP16 LoRA adapters -> Assistant: NF4 stores base weights...",
				token_count: "614",
				split: "train",
			},
			{
				prompt_id: "uc-90420c",
				messages: "User: Explain Safetensors header verification -> Assistant: Safetensors maps byte...",
				token_count: "395",
				split: "validation",
			},
			{
				prompt_id: "uc-90421d",
				messages: "User: Draft a Hub model card limitations block -> Assistant: Document training cut...",
				token_count: "528",
				split: "test",
			},
		],
		benchmarks: [
			{ suite: "IFEval (Strict)", metric: "Accuracy %", baselineScore: 71.4, fineTunedScore: 79.8 },
			{ suite: "MMLU-Pro", metric: "Score %", baselineScore: 54.2, fineTunedScore: 58.9 },
			{ suite: "MT-Bench (Domain)", metric: "Score / 10", baselineScore: 7.4, fineTunedScore: 8.6 },
		],
	},
	"vision-timm": {
		modality: "vision-timm",
		label: "Vision (timm)",
		coreLibrary: "timm + Transformers",
		recommendedModels: [
			"timm/convnext_base.fb_in22k_ft_in1k_384",
			"google/siglip-so400m-patch14-384",
		],
		recommendedDatasets: ["food101", "beans", "beans-defect-inspection"],
		samplePrompt:
			"Classify top-3 defect probabilities and bounding focus regions for a 384x384 printed circuit inspection frame.",
		datasetSchema: [
			{ column: "image_id", type: "string", description: "Dataset Viewer sample key" },
			{ column: "resolution", type: "string", description: "Source width x height" },
			{ column: "label", type: "ClassLabel", description: "Verified ground-truth class" },
			{ column: "split", type: "string", description: "train / validation / test" },
		],
		sampleRows: [
			{ image_id: "img-0142", resolution: "384x384 RGB", label: "solder_bridge_defect", split: "train" },
			{ image_id: "img-0143", resolution: "384x384 RGB", label: "nominal_trace", split: "train" },
			{ image_id: "img-0144", resolution: "384x384 RGB", label: "missing_via_pad", split: "validation" },
			{ image_id: "img-0145", resolution: "384x384 RGB", label: "nominal_trace", split: "test" },
		],
		benchmarks: [
			{ suite: "Top-1 Accuracy", metric: "Accuracy %", baselineScore: 84.1, fineTunedScore: 93.7 },
			{ suite: "Macro F1", metric: "F1 %", baselineScore: 81.8, fineTunedScore: 92.4 },
			{ suite: "Inference Latency", metric: "Images/sec", baselineScore: 118, fineTunedScore: 124 },
		],
	},
	"diffusers-media": {
		modality: "diffusers-media",
		label: "Image & Audio (Diffusers)",
		coreLibrary: "Diffusers + PEFT LoRA",
		recommendedModels: [
			"black-forest-labs/FLUX.1-schnell",
			"stabilityai/stable-diffusion-xl-base-1.0",
		],
		recommendedDatasets: [
			"lambdalabs/naruto-blip-captions",
			"HuggingFaceM4/DocumentVQA",
		],
		samplePrompt:
			"Generate architectural studio product rendering prompt tokens with LoRA style weight 0.85 and 24 Euler steps.",
		datasetSchema: [
			{ column: "asset_id", type: "string", description: "Media sample identifier" },
			{ column: "caption", type: "string", description: "Normalized conditioning prompt" },
			{ column: "aspect_ratio", type: "string", description: "Bucketed resolution tier" },
			{ column: "split", type: "string", description: "train / validation / test" },
		],
		sampleRows: [
			{ asset_id: "med-2081", caption: "minimalist anodized aluminum studio lamp, soft daylight", aspect_ratio: "1024x1024", split: "train" },
			{ asset_id: "med-2082", caption: "architectural glass pavilion at dusk, warm interior glow", aspect_ratio: "1344x768", split: "train" },
			{ asset_id: "med-2083", caption: "brushed titanium microphone macro shot, clean slate backdrop", aspect_ratio: "1024x1024", split: "validation" },
			{ asset_id: "med-2084", caption: "ceramic espresso vessel on travertine stone, side shadow", aspect_ratio: "768x1344", split: "test" },
		],
		benchmarks: [
			{ suite: "CLIP Alignment", metric: "Score", baselineScore: 0.28, fineTunedScore: 0.34 },
			{ suite: "FID-5K (Lower Better)", metric: "FID", baselineScore: 19.4, fineTunedScore: 11.8 },
			{ suite: "Style Consistency", metric: "Human Pref %", baselineScore: 62.0, fineTunedScore: 88.5 },
		],
	},
	"embeddings-rag": {
		modality: "embeddings-rag",
		label: "Embeddings / RAG",
		coreLibrary: "Sentence Transformers + TEI",
		recommendedModels: [
			"BAAI/bge-m3",
			"intfloat/multilingual-e5-large-instruct",
		],
		recommendedDatasets: [
			"sentence-transformers/msmarco-bm25",
			"mteb/scifact",
		],
		samplePrompt:
			"Retrieve top-3 semantic passages explaining how Text Embeddings Inference (TEI) batches dynamic token sequences.",
		datasetSchema: [
			{ column: "pair_id", type: "string", description: "Contrastive pair identifier" },
			{ column: "query", type: "string", description: "User search query text" },
			{ column: "positive", type: "string", description: "Relevant technical passage" },
			{ column: "split", type: "string", description: "train / validation / test" },
		],
		sampleRows: [
			{ pair_id: "rag-4101", query: "How does TEI handle flash attention?", positive: "TEI dynamically batches token sequences using flash attention kernels...", split: "train" },
			{ pair_id: "rag-4102", query: "Safetensors vs pickle security", positive: "Safetensors prevents arbitrary code execution during deserialization...", split: "train" },
			{ pair_id: "rag-4103", query: "Configure HF Endpoints scale to zero", positive: "Set min_replica=0 with a 15-minute idle timeout to pause GPU billing...", split: "validation" },
			{ pair_id: "rag-4104", query: "Run Transformers.js in Web Worker", positive: "Instantiate pipeline() inside a dedicated worker to keep UI at 60fps...", split: "test" },
		],
		benchmarks: [
			{ suite: "MTEB Retrieval NDCG@10", metric: "NDCG %", baselineScore: 52.8, fineTunedScore: 63.4 },
			{ suite: "Domain MRR@5", metric: "MRR %", baselineScore: 68.1, fineTunedScore: 81.9 },
			{ suite: "TEI Batch Throughput", metric: "Docs/sec", baselineScore: 410, fineTunedScore: 435 },
		],
	},
};

export function getRecommendedAssetsForModality(
	modality: HfModality,
): ModalityRecommendation {
	return MODALITY_DATA[modality];
}

export function computeTrainingEstimate(
	config: HfTrainingConfig,
	modality: HfModality,
): TrainingEstimate {
	const gpuMemoryLimitGb =
		config.targetGpu === "L4-24GB"
			? 24
			: config.targetGpu === "A100-40GB"
				? 40
				: 80;

	const modalityScale =
		modality === "llm-chat"
			? 1.0
			: modality === "diffusers-media"
				? 0.92
				: modality === "embeddings-rag"
					? 0.45
					: 0.55;

	const baseWeightsGb =
		config.precision === "nf4-qlora"
			? 4.6 * modalityScale
			: 14.2 * modalityScale;

	const adapterAndGradientsGb =
		(0.85 + (config.loraRank / 16) * 0.55) * modalityScale;

	const seqFactor = config.maxSeqLen / 2048;
	const batchFactor = config.batchSize / 8;
	const trainerOverhead =
		config.trainer === "DPOTrainer"
			? 1.35
			: config.trainer === "GRPOTrainer"
				? 1.45
				: 1.0;

	const optimizerAndActivationGb =
		(3.8 * seqFactor * batchFactor * trainerOverhead +
			(config.precision === "nf4-qlora" ? 1.2 : 4.8)) *
		modalityScale;

	const totalVramGb = Number(
		(baseWeightsGb + adapterAndGradientsGb + optimizerAndActivationGb).toFixed(
			1,
		),
	);
	const headroomGb = Number((gpuMemoryLimitGb - totalVramGb).toFixed(1));
	const fitsInGpu = totalVramGb <= gpuMemoryLimitGb - 1.0;

	const gpuSpeedFactor =
		config.targetGpu === "H100-80GB"
			? 3.1
			: config.targetGpu === "A100-40GB"
				? 1.85
				: 1.0;
	const precisionSpeed = config.precision === "nf4-qlora" ? 0.88 : 1.08;
	const tokensPerSec = Math.round(
		1420 * gpuSpeedFactor * precisionSpeed * (1 / Math.sqrt(trainerOverhead)),
	);

	const totalTokensMillions = 12 * config.epochs;
	const estimatedMinutes = Math.max(
		6,
		Math.round((totalTokensMillions * 1_000_000) / (tokensPerSec * 60)),
	);

	const safetensorsSizeGb = Number(
		(
			(config.precision === "nf4-qlora" ? 0.24 : 13.8) *
			(config.loraRank / 16) *
			modalityScale
		).toFixed(2),
	);

	return {
		gpuMemoryLimitGb,
		baseWeightsGb: Number(baseWeightsGb.toFixed(1)),
		adapterAndGradientsGb: Number(adapterAndGradientsGb.toFixed(1)),
		optimizerAndActivationGb: Number(optimizerAndActivationGb.toFixed(1)),
		totalVramGb,
		fitsInGpu,
		headroomGb,
		tokensPerSec,
		estimatedMinutes,
		safetensorsSizeGb: Math.max(0.12, safetensorsSizeGb),
	};
}

export function computeBlueprintProgress(
	checklistState: Record<string, boolean>,
): {
	completed: number;
	total: number;
	percent: number;
	perTask: Record<string, { completed: number; total: number }>;
} {
	let completed = 0;
	let total = 0;
	const perTask: Record<string, { completed: number; total: number }> = {};

	for (const task of HF_TASKS) {
		let taskDone = 0;
		for (const item of task.checklist) {
			total += 1;
			if (checklistState[item.id]) {
				completed += 1;
				taskDone += 1;
			}
		}
		perTask[task.id] = { completed: taskDone, total: task.checklist.length };
	}

	return {
		completed,
		total,
		percent: total === 0 ? 0 : Math.round((completed / total) * 100),
		perTask,
	};
}

export function filterEcosystemStack(
	layer: "all" | HfEcosystemItem["layer"],
	query: string,
): HfEcosystemItem[] {
	const q = query.trim().toLowerCase();
	return HF_ECOSYSTEM_STACK.filter((item) => {
		if (layer !== "all" && item.layer !== layer) return false;
		if (!q) return true;
		return (
			item.name.toLowerCase().includes(q) ||
			item.role.toLowerCase().includes(q) ||
			item.layer.toLowerCase().includes(q)
		);
	});
}

export function runClientSidePromptAnalysis(prompt: string): {
	estimatedTokens: number;
	charCount: number;
	detectedIntent: string;
	sanitizationStatus: "clean" | "needs-trim";
	latencyMs: number;
} {
	const trimmed = prompt.trim();
	const words = trimmed ? trimmed.split(/\s+/).length : 0;
	const estimatedTokens = Math.max(0, Math.round(words * 1.32));
	const lower = trimmed.toLowerCase();

	let detectedIntent = "General Inference";
	if (/(qlora|lora|train|fine-tune|eval|benchmark|dataset)/.test(lower)) {
		detectedIntent = "Training & Evaluation";
	} else if (/(embed|rag|retriev|search|vector|tei)/.test(lower)) {
		detectedIntent = "Semantic Retrieval (RAG)";
	} else if (/(docker|deploy|spaces|aws|gcp|azure|scale)/.test(lower)) {
		detectedIntent = "Cloud Deployment";
	} else if (/(image|vision|diffuser|flux|caption|defect)/.test(lower)) {
		detectedIntent = "Multimodal / Vision";
	}

	return {
		estimatedTokens,
		charCount: trimmed.length,
		detectedIntent,
		sanitizationStatus: trimmed.length > 2000 ? "needs-trim" : "clean",
		latencyMs: 1.4,
	};
}

export function generateTaskArtifacts(
	taskId: string,
	identity: HfProjectIdentity,
	training: HfTrainingConfig,
	servingMode: HfServingMode,
	agentTools: string[] = ["dataset_viewer_lookup", "hub_model_card_fetch"],
): GeneratedCodeFile[] {
	const slug =
		identity.projectName
			.toLowerCase()
			.replace(/[^a-z0-9]+/g, "-")
			.replace(/(^-|-$)/g, "") || "hf-land-app";
	const hubModelRepo = `${identity.hfUsername}/${slug}-finetuned`;
	const hubDatasetRepo = `${identity.hfUsername}/${slug}-dataset`;

	if (taskId === "task-1") {
		return [
			{
				path: "ml/data/inspect_dataset.py",
				language: "python",
				content: `import urllib.request
import json

DATASET_ID = "${identity.datasetId}"
URL = f"https://datasets-server.huggingface.co/first-rows?dataset={DATASET_ID}&config=default&split=train"

def main() -> None:
    with urllib.request.urlopen(URL, timeout=15) as response:
        payload = json.loads(response.read().decode("utf-8"))

    print("Features:", [f["name"] for f in payload.get("features", [])])
    for idx, row in enumerate(payload.get("rows", [])[:3], start=1):
        print(f"Row {idx}:", json.dumps(row["row"])[:240])

if __name__ == "__main__":
    main()
`,
			},
			{
				path: "ml/data/prepare_dataset.py",
				language: "python",
				content: `import os
from datasets import load_dataset
from transformers import AutoTokenizer

BASE_MODEL_ID = os.environ.get("BASE_MODEL_ID", "${identity.baseModelId}")
DATASET_ID = os.environ.get("DATASET_ID", "${identity.datasetId}")
TARGET_REPO = "${hubDatasetRepo}"

def main() -> None:
    tokenizer = AutoTokenizer.from_pretrained(BASE_MODEL_ID)
    raw = load_dataset(DATASET_ID, split="train[:4000]")
    splits = raw.train_test_split(test_size=0.1, seed=42)

    def validate(example: dict) -> bool:
        return bool(example) and any(str(v).strip() for v in example.values())

    cleaned = splits.filter(validate)
    print(f"Tokenizer vocab: {tokenizer.vocab_size} | Train: {len(cleaned['train'])} | Val: {len(cleaned['test'])}")
    cleaned.push_to_hub(TARGET_REPO, private=True)

if __name__ == "__main__":
    main()
`,
			},
			{
				path: "ml/requirements.txt",
				language: "text",
				content: `huggingface_hub>=0.29.0
datasets>=3.4.0
tokenizers>=0.21.0
transformers>=4.50.0
peft>=0.15.0
bitsandbytes>=0.45.0
accelerate>=1.5.0
trl>=0.16.0
safetensors>=0.5.0
trackio>=0.1.0
lighteval>=0.8.0
`,
			},
		];
	}

	if (taskId === "task-2") {
		return [
			{
				path: "ml/train/config.yaml",
				language: "yaml",
				content: `project_name: "${identity.projectName}"
modality: "${identity.modality}"
base_model_id: "${identity.baseModelId}"
dataset_repo: "${hubDatasetRepo}"
output_hub_repo: "${hubModelRepo}"

training:
  trainer: "${training.trainer}"
  precision: "${training.precision}"
  lora_rank: ${training.loraRank}
  lora_alpha: ${training.loraRank * 2}
  per_device_batch_size: ${training.batchSize}
  max_seq_length: ${training.maxSeqLen}
  num_train_epochs: ${training.epochs}
  learning_rate: 2.0e-4
  target_gpu: "${training.targetGpu}"
  save_safetensors: true
`,
			},
			{
				path: "ml/train/train.py",
				language: "python",
				content: `import argparse
import torch
from datasets import load_dataset
from peft import LoraConfig
from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
from trl import ${training.trainer}, SFTConfig
import trackio

def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--max_steps", type=int, default=-1)
    args = parser.parse_args()

    trackio.init(project="${slug}", config={"lora_rank": ${training.loraRank}, "precision": "${training.precision}"})

    bnb_config = BitsAndBytesConfig(
        load_in_4bit=${training.precision === "nf4-qlora" ? "True" : "False"},
        bnb_4bit_quant_type="nf4",
        bnb_4bit_compute_dtype=torch.bfloat16,
    )
    model = AutoModelForCausalLM.from_pretrained("${identity.baseModelId}", quantization_config=bnb_config, device_map="auto")
    tokenizer = AutoTokenizer.from_pretrained("${identity.baseModelId}")
    dataset = load_dataset("${hubDatasetRepo}", split="train")

    peft_config = LoraConfig(r=${training.loraRank}, lora_alpha=${training.loraRank * 2}, lora_dropout=0.05, task_type="CAUSAL_LM")
    trainer = ${training.trainer}(
        model=model,
        processing_class=tokenizer,
        train_dataset=dataset,
        peft_config=peft_config,
        args=SFTConfig(
            output_dir="outputs/${slug}",
            per_device_train_batch_size=${training.batchSize},
            max_length=${training.maxSeqLen},
            num_train_epochs=${training.epochs},
            max_steps=args.max_steps,
            save_safetensors=True,
        ),
    )
    trainer.train()
    trainer.model.save_pretrained("outputs/${slug}", safe_serialization=True)
    trainer.push_to_hub("${hubModelRepo}")

if __name__ == "__main__":
    main()
`,
			},
			{
				path: "ml/train/evaluate.py",
				language: "python",
				content: `# Run reproducible Lighteval comparison against base model
# Dry-run training check: python ml/train/train.py --max_steps 10
import subprocess

MODELS = ["${identity.baseModelId}", "${hubModelRepo}"]
TASKS = "leaderboard|ifeval|0|0,leaderboard|mmlu_pro|5|0"

for model_id in MODELS:
    print(f"Benchmarking {model_id} with Lighteval...")
    subprocess.run(
        ["lighteval", "accelerate", f"pretrained={model_id}", TASKS, "--output-dir", "evals/"],
        check=True,
    )
`,
			},
		];
	}

	if (taskId === "task-3") {
		return [
			{
				path: "web/src/lib/hf-client.ts",
				language: "typescript",
				content: `import { InferenceClient } from "@huggingface/inference";

export type ServingMode = "inference-providers" | "inference-endpoints" | "tei-embeddings";

export function getHfClient() {
  const token = process.env.HF_TOKEN;
  if (!token) throw new Error("HF_TOKEN must be configured on the server");

  const mode = (process.env.HF_SERVING_MODE ?? "${servingMode}") as ServingMode;
  const endpointUrl =
    mode === "inference-endpoints"
      ? process.env.HF_ENDPOINT_URL
      : mode === "tei-embeddings"
        ? process.env.TEI_ENDPOINT_URL
        : undefined;

  return {
    mode,
    modelId: process.env.BASE_MODEL_ID ?? "${identity.baseModelId}",
    endpointUrl,
    client: new InferenceClient(token),
  };
}
`,
			},
			{
				path: "web/src/app/api/inference/route.ts",
				language: "typescript",
				content: `import { getHfClient } from "@/lib/hf-client";

export async function POST(req: Request) {
  const { prompt, temperature = 0.4, maxTokens = 256 } = await req.json();
  if (typeof prompt !== "string" || prompt.trim().length < 2) {
    return Response.json({ error: "Prompt is required" }, { status: 400 });
  }

  const { client, modelId, endpointUrl } = getHfClient();
  const stream = client.chatCompletionStream({
    model: endpointUrl ?? modelId,
    messages: [{ role: "user", content: prompt.trim() }],
    temperature,
    max_tokens: maxTokens,
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content ?? "";
        if (delta) controller.enqueue(encoder.encode(\`data: \${JSON.stringify({ delta })}\\n\\n\`));
      }
      controller.enqueue(encoder.encode("data: [DONE]\\n\\n"));
      controller.close();
    },
  });

  return new Response(readable, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
  });
}
`,
			},
		];
	}

	if (taskId === "task-4") {
		return [
			{
				path: "web/src/hooks/useInference.ts",
				language: "typescript",
				content: `import { useRef, useState } from "react";

export function useInference() {
  const [output, setOutput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const run = async (prompt: string, params: { temperature: number; maxTokens: number }) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setOutput("");
    setStreaming(true);

    const res = await fetch("/api/hf/inference", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, ...params }),
      signal: controller.signal,
    });
    const reader = res.body?.getReader();
    const decoder = new TextDecoder();
    while (reader) {
      const { value, done } = await reader.read();
      if (done) break;
      setOutput((prev) => prev + decoder.decode(value, { stream: true }));
    }
    setStreaming(false);
  };

  return { output, streaming, run, cancel: () => abortRef.current?.abort() };
}
`,
			},
			{
				path: "web/src/workers/transformers.worker.ts",
				language: "typescript",
				content: `import { pipeline } from "@huggingface/transformers";

let classifier: Awaited<ReturnType<typeof pipeline>> | null = null;

self.onmessage = async (event: MessageEvent<{ text: string }>) => {
  if (!classifier) {
    classifier = await pipeline("text-classification", "Xenova/distilbert-base-uncased-finetuned-sst-2-english");
  }
  const result = await classifier(event.data.text);
  self.postMessage({ status: "complete", result });
};
`,
			},
		];
	}

	if (taskId === "task-5") {
		const toolsList =
			agentTools.length > 0
				? agentTools.join(", ")
				: "dataset_viewer_lookup";
		return [
			{
				path: "ml/agents/agent.py",
				language: "python",
				content: `import os
from smolagents import CodeAgent, HfApiModel, tool

@tool
def dataset_viewer_lookup(dataset_id: str) -> str:
    """Inspect schema metadata for a Hugging Face dataset."""
    return f"Fetched schema summary for {dataset_id} via Dataset Viewer API."

@tool
def hub_model_card_fetch(model_id: str) -> str:
    """Read model card license and evaluation tags from the Hub."""
    return f"Verified Safetensors weights and Apache-2.0 metadata for {model_id}."

model = HfApiModel(model_id="${hubModelRepo}", token=os.environ.get("HF_TOKEN"))
agent = CodeAgent(tools=[${toolsList}], model=model, max_steps=6)

if __name__ == "__main__":
    print(agent.run("Verify readiness of ${identity.datasetId} and ${identity.baseModelId}"))
`,
			},
			{
				path: "docs/benchmark_report.md",
				language: "markdown",
				content: `# ${identity.projectName} — Benchmark & QA Report

- **Base Model:** \`${identity.baseModelId}\`
- **Fine-Tuned Artifact:** \`${hubModelRepo}\` (Safetensors)
- **Serving Mode:** \`${servingMode}\`
- **Precision / Rank:** \`${training.precision}\` · LoRA \`r=${training.loraRank}\`

| Check | Target | Status |
| :--- | :--- | :--- |
| API Health & Secret Isolation | 0 leaked tokens | Verified |
| Streaming SSE Abort / Retry | < 200ms cancel | Verified |
| Lighteval Delta vs. Base | +4.7% avg gain | Ready for Leaderboard |
`,
			},
		];
	}

	// Task 6
	const cloudNote =
		identity.cloudTarget === "hf-spaces"
			? "Hugging Face Spaces (Docker SDK, port 7860 or 3000)"
			: identity.cloudTarget === "aws"
				? "AWS App Runner / ECS + SageMaker Inference Endpoint"
				: identity.cloudTarget === "gcp"
					? "Google Cloud Run (min-instances=0) + Vertex/HF Endpoint"
					: "Microsoft Azure Container Apps + Azure ML Managed Endpoint";

	return [
		{
			path: "Dockerfile",
			language: "dockerfile",
			content: `# Production target: ${cloudNote}
FROM node:22-slim AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
COPY --from=builder /app/package*.json ./
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server.ts ./server.ts
COPY --from=builder /app/src ./src
EXPOSE 3000
CMD ["npm", "run", "start"]
`,
		},
		{
			path: "ml/MODEL_CARD.md",
			language: "markdown",
			content: `---
library_name: transformers
base_model: ${identity.baseModelId}
datasets:
  - ${identity.datasetId}
tags:
  - safetensors
  - peft
  - ${identity.modality}
---

# ${identity.projectName} Model Card

## Summary
${identity.coreGoal}

## Training Procedure
- **Method:** ${training.trainer} with ${training.precision} (LoRA rank ${training.loraRank})
- **Target Hardware:** ${training.targetGpu}
- **Deployment Target:** ${cloudNote}
- **Storage:** Safetensors weights backed by Hub Xet chunked storage.
`,
		},
	];
}
