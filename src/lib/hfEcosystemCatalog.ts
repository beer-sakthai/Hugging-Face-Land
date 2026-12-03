import type { HfLandSection } from "./hfLandEngine";

export type HfEcosystemCategoryId =
	| "hub-client"
	| "deployment-inference"
	| "core-ml"
	| "training-optimization"
	| "collaboration-extras";

export type HfRuntimeTag =
	| "Python"
	| "TypeScript / JS"
	| "Cloud & Infra"
	| "Robotics & Protocol";

export type MetallicTone = "gold" | "silver" | "copper";

export interface HfEcosystemCategory {
	id: HfEcosystemCategoryId;
	label: string;
	shortLabel: string;
	summary: string;
	tone: MetallicTone;
}

export interface HfEcosystemProduct {
	id: string;
	name: string;
	category: HfEcosystemCategoryId;
	description: string;
	runtime: HfRuntimeTag;
	tone: MetallicTone;
	docsUrl: string;
	installCmd: string;
	quickstartCode: string;
	relatedIds: string[];
	workspaceSection?: HfLandSection;
	workspaceLabel?: string;
}

export const HF_ECOSYSTEM_CATEGORIES: HfEcosystemCategory[] = [
	{
		id: "hub-client",
		label: "Hub & Client Libraries",
		shortLabel: "Hub & Client",
		summary:
			"Git-backed model, dataset, and Space hosting with Python, TypeScript, CLI, and Dataset Viewer APIs.",
		tone: "gold",
	},
	{
		id: "deployment-inference",
		label: "Deployment & Inference",
		shortLabel: "Deployment",
		summary:
			"Serverless Inference Providers, dedicated endpoints, TEI embeddings, and managed AWS, Azure, and GCP runtimes.",
		tone: "copper",
	},
	{
		id: "core-ml",
		label: "Core ML Libraries",
		shortLabel: "Core ML",
		summary:
			"PyTorch, browser, vision, diffusion, embedding, tokenizer, and custom compute kernel building blocks.",
		tone: "gold",
	},
	{
		id: "training-optimization",
		label: "Training & Optimization",
		shortLabel: "Training & Opt",
		summary:
			"PEFT, Accelerate, Optimum, TRL, OpenEnv, Safetensors, Bitsandbytes, Lighteval, and accelerator runtimes.",
		tone: "copper",
	},
	{
		id: "collaboration-extras",
		label: "Collaboration & Extras",
		shortLabel: "Collab & Extras",
		summary:
			"Gradio UIs, Trackio experiment tracking, smolagents, LeRobot, Reachy Mini, Chat UI, Leaderboards, and Xet.",
		tone: "silver",
	},
];

export const HF_ECOSYSTEM_PRODUCTS: HfEcosystemProduct[] = [
	// 1. HUB & CLIENT LIBRARIES (6)
	{
		id: "hub",
		name: "Hub",
		category: "hub-client",
		description: "Host Git-based models, datasets, and Spaces on the HF Hub",
		runtime: "Cloud & Infra",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/hub",
		installCmd: "git lfs install && hf auth login",
		quickstartCode: `# Clone any model, dataset, or Space repository\ngit clone https://huggingface.co/meta-llama/Llama-3.1-8B-Instruct\ncd Llama-3.1-8B-Instruct && git lfs pull`,
		relatedIds: ["hub-python", "cli", "xet"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "hub-python",
		name: "Hub Python Library",
		category: "hub-client",
		description: "Python client to interact with the Hugging Face Hub",
		runtime: "Python",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/huggingface_hub",
		installCmd: "pip install -U huggingface_hub",
		quickstartCode: `from huggingface_hub import HfApi, hf_hub_download\n\napi = HfApi()\npath = hf_hub_download(repo_id="BAAI/bge-large-en-v1.5", filename="config.json")\napi.upload_folder(folder_path="./dist", repo_id="org/my-model")`,
		relatedIds: ["hub", "cli", "safetensors"],
		workspaceSection: "blueprint",
		workspaceLabel: "Open Six-Phase Blueprint",
	},
	{
		id: "cli",
		name: "CLI",
		category: "hub-client",
		description:
			"Tools for agents and humans to interact with all the Hugging Face services",
		runtime: "Python",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/huggingface_hub/guides/cli",
		installCmd: "pip install -U 'huggingface_hub[cli]'",
		quickstartCode: `hf auth whoami\nhf download meta-llama/Llama-3.1-8B-Instruct --local-dir ./weights\nhf upload org/release-v2 ./weights --commit-message "Publish weights"`,
		relatedIds: ["hub", "hub-python", "smolagents"],
		workspaceSection: "blueprint",
		workspaceLabel: "Open Six-Phase Blueprint",
	},
	{
		id: "huggingface-js",
		name: "Huggingface.js",
		category: "hub-client",
		description:
			"JavaScript libraries for Hugging Face with built-in TS types",
		runtime: "TypeScript / JS",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/huggingface.js",
		installCmd: "npm install @huggingface/inference @huggingface/hub",
		quickstartCode: `import { InferenceClient } from "@huggingface/inference";\n\nconst hf = new InferenceClient(process.env.HF_TOKEN);\nconst out = await hf.chatCompletion({\n  model: "meta-llama/Llama-3.1-8B-Instruct",\n  messages: [{ role: "user", content: "Summarize QLoRA." }],\n});`,
		relatedIds: ["inference-providers", "transformers-js", "chat-ui"],
		workspaceSection: "inference-lab",
		workspaceLabel: "Open Inference Lab",
	},
	{
		id: "tasks",
		name: "Tasks",
		category: "hub-client",
		description: "Explore demos, models, and datasets for any ML tasks",
		runtime: "Cloud & Infra",
		tone: "copper",
		docsUrl: "https://huggingface.co/tasks",
		installCmd: "pip install transformers datasets",
		quickstartCode: `from transformers import pipeline\n\n# Standardized task taxonomy across text, vision, audio, and multimodal\nclassifier = pipeline("zero-shot-classification")\nclassifier("Migrate pipeline to Stream v2", ["engineering", "billing"])`,
		relatedIds: ["transformers", "datasets", "hub"],
		workspaceSection: "llm-course",
		workspaceLabel: "Open Learn Hub",
	},
	{
		id: "dataset-viewer",
		name: "Dataset viewer",
		category: "hub-client",
		description: "API for metadata, stats, and content of HF Hub datasets",
		runtime: "Cloud & Infra",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/dataset-viewer",
		installCmd:
			"curl 'https://datasets-server.huggingface.co/rows?dataset=imdb&config=plain_text&split=train&offset=0&length=5'",
		quickstartCode: `const res = await fetch(\n  "https://datasets-server.huggingface.co/splits?dataset=HuggingFaceH4/ultrachat_200k"\n);\nconst { splits } = await res.json();`,
		relatedIds: ["datasets", "hub", "xet"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},

	// 2. DEPLOYMENT & INFERENCE (6)
	{
		id: "inference-providers",
		name: "Inference Providers",
		category: "deployment-inference",
		description: "Call 200k+ models hosted by our 10+ Inference partners",
		runtime: "Cloud & Infra",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/inference-providers",
		installCmd: "pip install -U huggingface_hub",
		quickstartCode: `from huggingface_hub import InferenceClient\n\nclient = InferenceClient(provider="auto")\ncompletion = client.chat.completions.create(\n    model="meta-llama/Llama-3.1-8B-Instruct",\n    messages=[{"role": "user", "content": "Explain KV cache."}],\n)`,
		relatedIds: ["huggingface-js", "inference-endpoints", "chat-ui"],
		workspaceSection: "inference-lab",
		workspaceLabel: "Open Inference Lab",
	},
	{
		id: "inference-endpoints",
		name: "Inference Endpoints (dedicated)",
		category: "deployment-inference",
		description:
			"Deploy models on dedicated & fully managed infrastructure on HF",
		runtime: "Cloud & Infra",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/inference-endpoints",
		installCmd: "pip install -U huggingface_hub",
		quickstartCode: `from huggingface_hub import create_inference_endpoint\n\nendpoint = create_inference_endpoint(\n    "llama-31-prod",\n    repository="meta-llama/Llama-3.1-8B-Instruct",\n    framework="pytorch", accelerator="gpu", instance_size="x1",\n    instance_type="nvidia-l4", region="us-east-1", vendor="aws",\n)`,
		relatedIds: ["inference-providers", "tei", "optimum"],
		workspaceSection: "inference-lab",
		workspaceLabel: "Open Inference Lab",
	},
	{
		id: "deploying-aws",
		name: "Deploying on AWS",
		category: "deployment-inference",
		description: "Train/deploy models from Hugging Face to AWS with DLCs",
		runtime: "Cloud & Infra",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/sagemaker",
		installCmd: "pip install sagemaker huggingface_hub",
		quickstartCode: `from sagemaker.huggingface import HuggingFaceModel\n\nhf_model = HuggingFaceModel(\n    env={"HF_MODEL_ID": "meta-llama/Llama-3.1-8B-Instruct"},\n    role=role, transformers_version="4.49", pytorch_version="2.5", py_version="py311",\n)\npredictor = hf_model.deploy(initial_instance_count=1, instance_type="ml.g5.2xlarge")`,
		relatedIds: ["aws-trainium", "inference-endpoints", "google-cloud"],
		workspaceSection: "ship-scale",
		workspaceLabel: "Open Ops & QA",
	},
	{
		id: "tei",
		name: "Text Embeddings Inference",
		category: "deployment-inference",
		description: "Serve embeddings models with TEI optimized toolkit",
		runtime: "Cloud & Infra",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/text-embeddings-inference",
		installCmd:
			"docker run --gpus all -p 8080:80 ghcr.io/huggingface/text-embeddings-inference:1.6 --model-id BAAI/bge-large-en-v1.5",
		quickstartCode: `curl 127.0.0.1:8080/embed \\\n  -X POST \\\n  -H 'Content-Type: application/json' \\\n  -d '{"inputs":"What is FlashAttention?"}'`,
		relatedIds: ["sentence-transformers", "inference-endpoints", "kernels"],
		workspaceSection: "inference-lab",
		workspaceLabel: "Open Inference Lab",
	},
	{
		id: "microsoft-azure",
		name: "Microsoft Azure",
		category: "deployment-inference",
		description: "Deploy Hugging Face models on Microsoft Azure",
		runtime: "Cloud & Infra",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/microsoft-azure",
		installCmd: "pip install azure-ai-ml azure-identity",
		quickstartCode: `from azure.ai.ml import MLClient\n\n# Deploy curated Hugging Face Model Catalog endpoints on Azure AI Foundry\nml_client.online_deployments.begin_create_or_update(hf_deployment)`,
		relatedIds: ["deploying-aws", "google-cloud", "inference-endpoints"],
		workspaceSection: "ship-scale",
		workspaceLabel: "Open Ops & QA",
	},
	{
		id: "google-cloud",
		name: "Google Cloud",
		category: "deployment-inference",
		description: "Train and Deploy Hugging Face models on Google Cloud",
		runtime: "Cloud & Infra",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/google-cloud",
		installCmd: "pip install google-cloud-aiplatform",
		quickstartCode: `from google.cloud import aiplatform\n\naiplatform.init(project="my-gcp-project", location="europe-west2")\nmodel = aiplatform.Model.upload(\n    display_name="hf-llama-31", serving_container_image_uri="us-docker.pkg.dev/deeplearning-platform-release/gcr.io/huggingface-pytorch-tgi-inference",\n)`,
		relatedIds: ["google-tpus", "deploying-aws", "microsoft-azure"],
		workspaceSection: "ship-scale",
		workspaceLabel: "Open Ops & QA",
	},

	// 3. CORE ML LIBRARIES (8)
	{
		id: "transformers",
		name: "Transformers",
		category: "core-ml",
		description: "State-of-the-art AI models for PyTorch",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/transformers",
		installCmd: "pip install -U transformers torch",
		quickstartCode: `from transformers import AutoModelForCausalLM, AutoTokenizer\n\nmodel_id = "meta-llama/Llama-3.1-8B-Instruct"\ntok = AutoTokenizer.from_pretrained(model_id)\nmodel = AutoModelForCausalLM.from_pretrained(model_id, device_map="auto")`,
		relatedIds: ["tokenizers", "peft", "trl", "accelerate"],
		workspaceSection: "llm-course",
		workspaceLabel: "Open Learn Hub",
	},
	{
		id: "diffusers",
		name: "Diffusers",
		category: "core-ml",
		description: "State-of-the-art Diffusion models in PyTorch",
		runtime: "Python",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/diffusers",
		installCmd: "pip install -U diffusers transformers accelerate",
		quickstartCode: `import torch\nfrom diffusers import FluxPipeline\n\npipe = FluxPipeline.from_pretrained("black-forest-labs/FLUX.1-dev", torch_dtype=torch.bfloat16)\npipe.enable_model_cpu_offload()\nimage = pipe("Brushed obsidian and 24K gold sculpture, studio rim lighting").images[0]`,
		relatedIds: ["transformers", "safetensors", "peft"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "datasets",
		name: "Datasets",
		category: "core-ml",
		description: "Access & share datasets for any ML tasks",
		runtime: "Python",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/datasets",
		installCmd: "pip install -U datasets",
		quickstartCode: `from datasets import load_dataset\n\nds = load_dataset("HuggingFaceH4/ultrachat_200k", split="train_sft", streaming=True)\nfor sample in ds.take(3):\n    print(sample["prompt"])`,
		relatedIds: ["dataset-viewer", "tokenizers", "trl"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "transformers-js",
		name: "Transformers.js",
		category: "core-ml",
		description: "State-of-the-art ML running directly in your browser",
		runtime: "TypeScript / JS",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/transformers.js",
		installCmd: "npm install @huggingface/transformers",
		quickstartCode: `import { pipeline } from "@huggingface/transformers";\n\nconst embedder = await pipeline("feature-extraction", "Xenova/bge-small-en-v1.5", {\n  device: "webgpu",\n});\nconst vec = await embedder("Zero-server local inference", { pooling: "mean", normalize: true });`,
		relatedIds: ["huggingface-js", "transformers", "optimum"],
		workspaceSection: "inference-lab",
		workspaceLabel: "Open Inference Lab",
	},
	{
		id: "tokenizers",
		name: "Tokenizers",
		category: "core-ml",
		description: "Fast tokenizers optimized for research & production",
		runtime: "Python",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/tokenizers",
		installCmd: "pip install -U tokenizers",
		quickstartCode: `from tokenizers import Tokenizer\n\ntok = Tokenizer.from_pretrained("meta-llama/Llama-3.1-8B-Instruct")\nencoded = tok.encode("Fast Rust-backed BPE tokenization.")\nprint(encoded.ids, encoded.tokens)`,
		relatedIds: ["transformers", "datasets", "kernels"],
		workspaceSection: "llm-course",
		workspaceLabel: "Open Learn Hub",
	},
	{
		id: "timm",
		name: "timm",
		category: "core-ml",
		description:
			"State-of-the-art vision models: layers, optimizers, and utilities",
		runtime: "Python",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/timm",
		installCmd: "pip install -U timm",
		quickstartCode: `import timm\n\nmodel = timm.create_model("eva02_large_patch14_448.mim_m38m_ft_in22k_in1k", pretrained=True)\nmodel.eval()`,
		relatedIds: ["transformers", "accelerate", "safetensors"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "sentence-transformers",
		name: "Sentence Transformers",
		category: "core-ml",
		description: "Embeddings, Retrieval, and Reranking",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://sbert.net/",
		installCmd: "pip install -U sentence-transformers",
		quickstartCode: `from sentence_transformers import SentenceTransformer\n\nmodel = SentenceTransformer("BAAI/bge-large-en-v1.5")\nembeddings = model.encode(["Dense vector retrieval", "Cross-encoder reranking"])`,
		relatedIds: ["tei", "transformers", "datasets"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "kernels",
		name: "Kernels",
		category: "core-ml",
		description: "Load and run compute kernels from the Hugging Face Hub",
		runtime: "Python",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/kernels",
		installCmd: "pip install -U kernels",
		quickstartCode: `from kernels import get_kernel\n\n# Dynamically load prebuilt CUDA/Triton kernels directly from the Hub\nactivation = get_kernel("kernels-community/activation")`,
		relatedIds: ["transformers", "optimum", "bitsandbytes"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},

	// 4. TRAINING & OPTIMIZATION (10)
	{
		id: "peft",
		name: "PEFT",
		category: "training-optimization",
		description: "Parameter-efficient finetuning for large language models",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/peft",
		installCmd: "pip install -U peft",
		quickstartCode: `from peft import LoraConfig, get_peft_model\n\nconfig = LoraConfig(r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"])\nmodel = get_peft_model(base_model, config)\nmodel.print_trainable_parameters()`,
		relatedIds: ["trl", "bitsandbytes", "transformers"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "accelerate",
		name: "Accelerate",
		category: "training-optimization",
		description: "Train PyTorch models with multi-GPU, TPU, mixed precision",
		runtime: "Python",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/accelerate",
		installCmd: "pip install -U accelerate",
		quickstartCode: `from accelerate import Accelerator\n\naccelerator = Accelerator(mixed_precision="bf16")\nmodel, optimizer, loader = accelerator.prepare(model, optimizer, loader)`,
		relatedIds: ["transformers", "peft", "trl"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "optimum",
		name: "Optimum",
		category: "training-optimization",
		description: "Optimize HF Transformers for faster training/inference",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/optimum",
		installCmd: "pip install -U optimum[onnxruntime]",
		quickstartCode: `from optimum.onnxruntime import ORTModelForSequenceClassification\n\nmodel = ORTModelForSequenceClassification.from_pretrained("distilbert-base-uncased", export=True)`,
		relatedIds: ["google-tpus", "aws-trainium", "transformers-js"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "aws-trainium",
		name: "AWS Trainium & Inferentia",
		category: "training-optimization",
		description: "Train/deploy Transformers/Diffusers on AWS",
		runtime: "Cloud & Infra",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/optimum-neuron",
		installCmd: "pip install optimum-neuron",
		quickstartCode: `from optimum.neuron import NeuronModelForCausalLM\n\nmodel = NeuronModelForCausalLM.from_pretrained(\n    "meta-llama/Llama-3.1-8B-Instruct", export=True, batch_size=1, sequence_length=2048\n)`,
		relatedIds: ["deploying-aws", "optimum", "transformers"],
		workspaceSection: "ship-scale",
		workspaceLabel: "Open Ops & QA",
	},
	{
		id: "google-tpus",
		name: "Google TPUs",
		category: "training-optimization",
		description: "Train and Deploy models on Google TPUs via Optimum.",
		runtime: "Cloud & Infra",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/optimum-tpu",
		installCmd: "pip install optimum-tpu",
		quickstartCode: `from optimum.tpu import fsdp_v2\n\n# Enable FSDP v2 sharding for multi-chip Cloud TPU v5e/v5p pods\nfsdp_v2.use_fsdp_v2()`,
		relatedIds: ["google-cloud", "optimum", "accelerate"],
		workspaceSection: "ship-scale",
		workspaceLabel: "Open Ops & QA",
	},
	{
		id: "trl",
		name: "TRL",
		category: "training-optimization",
		description: "Train transformers LMs with reinforcement learning",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/trl",
		installCmd: "pip install -U trl",
		quickstartCode: `from trl import SFTTrainer, SFTConfig\n\ntrainer = SFTTrainer(\n    model="meta-llama/Llama-3.1-8B-Instruct",\n    train_dataset=dataset,\n    args=SFTConfig(bf16=True, max_length=2048, output_dir="./sft-out"),\n)\ntrainer.train()`,
		relatedIds: ["peft", "openenv", "lighteval"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "openenv",
		name: "OpenEnv",
		category: "training-optimization",
		description: "Create and deploy agentic RL execution environments",
		runtime: "Python",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/trl",
		installCmd: "pip install -U openenv-core trl",
		quickstartCode: `# Provision sandboxed tool-use RL environments for GRPO agent training\nfrom openenv.core import EnvironmentClient\n\nenv = EnvironmentClient.connect("http://localhost:8000")\nobs = env.reset()`,
		relatedIds: ["trl", "smolagents", "lighteval"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "safetensors",
		name: "Safetensors",
		category: "training-optimization",
		description: "Safe way to store/distribute neural network weights",
		runtime: "Python",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/safetensors",
		installCmd: "pip install -U safetensors",
		quickstartCode: `from safetensors.torch import save_file, load_file\n\nsave_file(model.state_dict(), "model.safetensors")\nweights = load_file("model.safetensors", device="cuda")`,
		relatedIds: ["hub", "transformers", "diffusers"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "bitsandbytes",
		name: "Bitsandbytes",
		category: "training-optimization",
		description: "Optimize and quantize models with bitsandbytes",
		runtime: "Python",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/bitsandbytes",
		installCmd: "pip install -U bitsandbytes",
		quickstartCode: `from transformers import BitsAndBytesConfig\n\nbnb_cfg = BitsAndBytesConfig(\n    load_in_4bit=True, bnb_4bit_quant_type="nf4", bnb_4bit_use_double_quant=True\n)`,
		relatedIds: ["peft", "transformers", "kernels"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "lighteval",
		name: "Lighteval",
		category: "training-optimization",
		description:
			"All-in-one toolkit to evaluate LLMs across multiple backends",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/lighteval",
		installCmd: "pip install -U lighteval",
		quickstartCode: `lighteval accelerate \\\n  "model_name=meta-llama/Llama-3.1-8B-Instruct,dtype=bfloat16" \\\n  "leaderboard|mmlu_pro|5|0,leaderboard|gsm8k|5|0"`,
		relatedIds: ["leaderboards", "trl", "trackio"],
		workspaceSection: "ship-scale",
		workspaceLabel: "Open Ops & QA",
	},

	// 5. COLLABORATION & EXTRAS (8)
	{
		id: "gradio",
		name: "Gradio",
		category: "collaboration-extras",
		description: "Build ML demos and web apps with a few lines of Python",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://www.gradio.app/docs",
		installCmd: "pip install -U gradio",
		quickstartCode: `import gradio as gr\n\ndef respond(message, history):\n    return f"Verified response for: {message}"\n\ngr.ChatInterface(fn=respond, title="HF Spaces Demo").launch()`,
		relatedIds: ["hub", "chat-ui", "inference-providers"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "trackio",
		name: "Trackio",
		category: "collaboration-extras",
		description:
			"A lightweight, local-first, and free experiment tracking Python library",
		runtime: "Python",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/trackio",
		installCmd: "pip install -U trackio",
		quickstartCode: `import trackio\n\ntrackio.init(project="sft-llama31", config={"lr": 2e-4, "lora_r": 16})\ntrackio.log({"loss": 0.84, "eval_mmlu": 69.4})\ntrackio.finish()`,
		relatedIds: ["trl", "lighteval", "gradio"],
		workspaceSection: "data-train",
		workspaceLabel: "Open Dataset & Train",
	},
	{
		id: "smolagents",
		name: "smolagents",
		category: "collaboration-extras",
		description: "Smol library to build great agents in Python",
		runtime: "Python",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/smolagents",
		installCmd: "pip install -U smolagents",
		quickstartCode: `from smolagents import CodeAgent, InferenceClientModel\n\nagent = CodeAgent(tools=[], model=InferenceClientModel())\nagent.run("Calculate the 4-bit VRAM footprint of an 8B parameter model.")`,
		relatedIds: ["inference-providers", "openenv", "cli"],
		workspaceSection: "llm-course",
		workspaceLabel: "Open Learn Hub",
	},
	{
		id: "lerobot",
		name: "LeRobot",
		category: "collaboration-extras",
		description:
			"Making AI for Robotics more accessible with end-to-end learning",
		runtime: "Robotics & Protocol",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/lerobot",
		installCmd: "pip install -U lerobot",
		quickstartCode: `from lerobot.common.datasets.lerobot_dataset import LeRobotDataset\n\nds = LeRobotDataset("lerobot/pusht")\nprint("Frames:", len(ds), "Episodes:", ds.num_episodes)`,
		relatedIds: ["reachy-mini", "datasets", "hub"],
		workspaceSection: "spatial-studio",
		workspaceLabel: "Open 3D Spatial Studio",
	},
	{
		id: "reachy-mini",
		name: "Reachy Mini",
		category: "collaboration-extras",
		description:
			"Open-source expressive robot SDK for hackers and AI builders",
		runtime: "Robotics & Protocol",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/lerobot",
		installCmd: "pip install -U reachy-mini",
		quickstartCode: `from reachy_mini import ReachyMini\n\nwith ReachyMini() as mini:\n    mini.goto_target(head_pose={"pitch": 0.15, "yaw": -0.2}, duration=0.8)`,
		relatedIds: ["lerobot", "smolagents", "gradio"],
		workspaceSection: "spatial-studio",
		workspaceLabel: "Open 3D Spatial Studio",
	},
	{
		id: "chat-ui",
		name: "Chat UI",
		category: "collaboration-extras",
		description: "Open source chat frontend powering HuggingChat",
		runtime: "TypeScript / JS",
		tone: "gold",
		docsUrl: "https://huggingface.co/docs/chat-ui",
		installCmd: "git clone https://github.com/huggingface/chat-ui && npm install",
		quickstartCode: `# Configure .env.local with HF Inference Providers or local vLLM/TGI endpoint\nHF_TOKEN=hf_xxx\nMODELS='[{"name":"meta-llama/Llama-3.1-8B-Instruct"}]'\nnpm run dev`,
		relatedIds: ["huggingface-js", "inference-providers", "gradio"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "leaderboards",
		name: "Leaderboards",
		category: "collaboration-extras",
		description: "Create custom Leaderboards on Hugging Face",
		runtime: "Cloud & Infra",
		tone: "copper",
		docsUrl: "https://huggingface.co/docs/leaderboards",
		installCmd: "pip install -U gradio lighteval huggingface_hub",
		quickstartCode: `# Publish standardized Lighteval JSON results to a Hub Leaderboard Space\nhf upload org/eval-results ./results.json --repo-type dataset`,
		relatedIds: ["lighteval", "gradio", "hub"],
		workspaceSection: "hf-design",
		workspaceLabel: "Open HF Design Studio",
	},
	{
		id: "xet",
		name: "Xet",
		category: "collaboration-extras",
		description: "Xet Protocol Specification",
		runtime: "Robotics & Protocol",
		tone: "silver",
		docsUrl: "https://huggingface.co/docs/hub/xet",
		installCmd: "pip install -U hf_xet huggingface_hub",
		quickstartCode: `# Chunk-level deduplication for multi-gigabyte model checkpoints & datasets\nHF_HUB_ENABLE_HF_TRANSFER=0 pip install hf_xet\nhf download meta-llama/Llama-3.1-8B-Instruct`,
		relatedIds: ["hub", "safetensors", "dataset-viewer"],
		workspaceSection: "dashboard-migration",
		workspaceLabel: "Open Dashboard Migration",
	},
];

export const DEFAULT_STACK_IDS: string[] = [
	"hub",
	"transformers",
	"datasets",
	"peft",
	"trl",
	"inference-providers",
	"gradio",
];

export function filterEcosystemProducts(
	products: HfEcosystemProduct[],
	category: "all" | HfEcosystemCategoryId,
	runtime: "all" | HfRuntimeTag,
	query: string,
): HfEcosystemProduct[] {
	const q = query.trim().toLowerCase();
	return products.filter((item) => {
		if (category !== "all" && item.category !== category) return false;
		if (runtime !== "all" && item.runtime !== runtime) return false;
		if (!q) return true;
		return (
			item.name.toLowerCase().includes(q) ||
			item.description.toLowerCase().includes(q) ||
			item.runtime.toLowerCase().includes(q) ||
			item.installCmd.toLowerCase().includes(q)
		);
	});
}

export function buildStackInstallBundle(selectedIds: string[]): {
	pipPackages: string[];
	npmPackages: string[];
	cliSnippets: string[];
	script: string;
} {
	const selected = HF_ECOSYSTEM_PRODUCTS.filter((p) =>
		selectedIds.includes(p.id),
	);
	const pipPackages = new Set<string>();
	const npmPackages = new Set<string>();
	const cliSnippets: string[] = [];

	for (const item of selected) {
		const cmd = item.installCmd.trim();
		if (cmd.startsWith("pip install ")) {
			const tokens = cmd
				.replace(/^pip install\s+(-U\s+)?/, "")
				.split(/\s+/)
				.filter(Boolean);
			for (const tok of tokens) pipPackages.add(tok);
		} else if (cmd.startsWith("npm install ")) {
			const tokens = cmd
				.replace(/^npm install\s+/, "")
				.split(/\s+/)
				.filter(Boolean);
			for (const tok of tokens) npmPackages.add(tok);
		} else {
			cliSnippets.push(`# ${item.name}\n${cmd}`);
		}
	}

	const lines: string[] = [
		`# Hugging Face Stack Bootstrap (${selected.length} selected tools)`,
	];
	if (pipPackages.size > 0) {
		lines.push(`pip install -U ${Array.from(pipPackages).join(" ")}`);
	}
	if (npmPackages.size > 0) {
		lines.push(`npm install ${Array.from(npmPackages).join(" ")}`);
	}
	for (const snippet of cliSnippets) {
		lines.push("", snippet);
	}

	return {
		pipPackages: Array.from(pipPackages),
		npmPackages: Array.from(npmPackages),
		cliSnippets,
		script: lines.join("\n"),
	};
}
