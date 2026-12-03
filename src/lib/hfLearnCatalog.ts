export type HfCourseId =
	| "llm-course"
	| "agents-course"
	| "context-course"
	| "smol-course"
	| "diffusion-course"
	| "computer-vision-course"
	| "ml-for-3d-course"
	| "audio-course"
	| "robotics-course"
	| "deep-rl-course"
	| "ml-games-course"
	| "cookbook";

export type HfCourseTrack =
	| "all"
	| "llms-agents"
	| "vision-3d-diffusion"
	| "audio-robotics"
	| "rl-games"
	| "cookbook";

export interface HfCourseUnit {
	id: string;
	label: string;
	title: string;
	durationMin: number;
	summary: string;
	keyConcepts: string[];
	codeSnippet: string;
}

export interface HfCourseDefinition {
	id: HfCourseId;
	title: string;
	shortTitle: string;
	track: Exclude<HfCourseTrack, "all">;
	trackLabel: string;
	officialUrl: string;
	level: "Beginner–Intermediate" | "Intermediate" | "Hands-On Recipes";
	certificate: boolean;
	libraries: string[];
	summary: string;
	labTitle: string;
	labSubtitle: string;
	units: HfCourseUnit[];
}

export interface HfLearnCatalogState {
	completedUnitKeys: string[]; // format: `${courseId}:${unitId}`
	bookmarkedCourseIds: HfCourseId[];
}

export const HF_LEARN_COURSES: HfCourseDefinition[] = [
	{
		id: "llm-course",
		title: "LLM Course",
		shortTitle: "LLM Course",
		track: "llms-agents",
		trackLabel: "LLMs & Agents",
		officialUrl: "https://huggingface.co/learn/llm-course/chapter1/1",
		level: "Beginner–Intermediate",
		certificate: true,
		libraries: ["transformers", "datasets", "tokenizers", "accelerate", "trl"],
		summary:
			"Master Natural Language Processing and Large Language Models from Transformer fundamentals and pipeline() to fine-tuning, Gradio Spaces, and reasoning models.",
		labTitle: "Interactive Chapter 1 Workbench (Sections 1.1–1.11)",
		labSubtitle:
			"Full interactive syllabus with pipeline() sandbox, self-attention arcs, attention masks, KV-cache simulator, bias probes, and quizzes.",
		units: [
			{
				id: "u0",
				label: "Chapter 0",
				title: "Setup & Hub Environment",
				durationMin: 10,
				summary: "Configure Python environments, PyTorch, and Hugging Face CLI authentication.",
				keyConcepts: ["Virtual environments", "HF CLI login", "Hub repositories"],
				codeSnippet: `pip install transformers datasets accelerate\nhuggingface-cli login`,
			},
			{
				id: "u1",
				label: "Chapter 1",
				title: "Transformer models (11 interactive sections)",
				durationMin: 95,
				summary: "NLP vs LLMs, pipeline(), self-attention, encoder/decoder/seq2seq, inference, bias, and quizzes.",
				keyConcepts: ["pipeline()", "Self-Attention", "Encoder/Decoder/Seq2Seq", "KV Cache"],
				codeSnippet: `from transformers import pipeline\nclassifier = pipeline("sentiment-analysis")\nprint(classifier("Transformers make open AI accessible."))`,
			},
			{
				id: "u2",
				label: "Chapters 2–4",
				title: "Using, Fine-Tuning & Sharing Transformers",
				durationMin: 120,
				summary: "AutoTokenizer, Trainer API, Accelerate training loops, and Model Cards on the Hub.",
				keyConcepts: ["AutoTokenizer", "Trainer API", "Model Cards"],
				codeSnippet: `from transformers import AutoTokenizer, AutoModelForSequenceClassification\ntok = AutoTokenizer.from_pretrained("distilbert-base-uncased")`,
			},
			{
				id: "u3",
				label: "Chapters 5–12",
				title: "Datasets, Tokenizers, Gradio Demos & Reasoning Models",
				durationMin: 180,
				summary: "Arrow streaming, Rust BPE tokenizers, Spaces demos, SFT/DPO, and GRPO reasoning.",
				keyConcepts: ["Datasets Arrow", "Rust Tokenizers", "SFT & DPO", "GRPO Reasoning"],
				codeSnippet: `from trl import GRPOTrainer, GRPOConfig\n# Train verifiable reasoning trajectories`,
			},
		],
	},
	{
		id: "agents-course",
		title: "AI Agents Course",
		shortTitle: "Agents Course",
		track: "llms-agents",
		trackLabel: "LLMs & Agents",
		officialUrl: "https://huggingface.co/learn/agents-course/unit0/introduction",
		level: "Beginner–Intermediate",
		certificate: true,
		libraries: ["smolagents", "LlamaIndex", "LangGraph", "transformers"],
		summary:
			"Go from agent fundamentals (Thought-Action-Observation loops and tool calling) to building, evaluating, and certifying production agents on the GAIA benchmark.",
		labTitle: "ReAct & CodeAgent Execution Trace Simulator",
		labSubtitle:
			"Compare smolagents, LlamaIndex, and LangGraph step by step across a multi-tool agentic RAG trajectory.",
		units: [
			{
				id: "u0",
				label: "Unit 0",
				title: "Onboarding & Setup",
				durationMin: 10,
				summary: "Course roadmap, Discord community, certification rules, and HF Inference Providers token setup.",
				keyConcepts: ["Certification requirements", "HF Inference Providers", "Python setup"],
				codeSnippet: `pip install smolagents huggingface_hub`,
			},
			{
				id: "u1",
				label: "Unit 1",
				title: "Introduction to Agents",
				durationMin: 35,
				summary: "How LLMs act as agent brains via chat templates, tool schemas, and the Thought-Action-Observation cycle.",
				keyConcepts: ["Thought-Action-Observation", "Tool JSON schemas", "Chat templates", "Stop sequences"],
				codeSnippet: `from smolagents import CodeAgent, DuckDuckGoSearchTool, InferenceClientModel\nagent = CodeAgent(tools=[DuckDuckGoSearchTool()], model=InferenceClientModel())\nagent.run("Find the release year of the Attention Is All You Need paper.")`,
			},
			{
				id: "u2",
				label: "Unit 2",
				title: "Frameworks: smolagents, LlamaIndex & LangGraph",
				durationMin: 50,
				summary: "Hands-on comparison of Python-native CodeAgents, LlamaIndex workflows, and stateful LangGraph graphs.",
				keyConcepts: ["CodeAgent vs ToolCallingAgent", "LlamaIndex AgentWorkflow", "LangGraph StateGraph"],
				codeSnippet: `from smolagents import tool\n\n@tool\ndef calc_vram(params_b: float, bytes_per_param: float) -> str:\n    """Estimate model weight VRAM in GB."""\n    return f"{params_b * bytes_per_param:.1f} GB"`,
			},
			{
				id: "u3",
				label: "Unit 3",
				title: "Use Case: Agentic RAG",
				durationMin: 40,
				summary: "Build dynamic retrieval agents that rewrite queries, inspect multiple knowledge bases, and verify citations.",
				keyConcepts: ["Query reformulation", "Retriever tools", "Source grounding"],
				codeSnippet: `# Retriever tool lets the agent decide when and how to search\nagent = CodeAgent(tools=[retriever_tool], model=model, max_steps=6)`,
			},
			{
				id: "u4",
				label: "Unit 4",
				title: "Final Project & GAIA Benchmark Evaluation",
				durationMin: 60,
				summary: "Evaluate your autonomous agent on real multi-step GAIA questions and submit scores to earn certification.",
				keyConcepts: ["GAIA benchmark", "Observability traces", "Error recovery"],
				codeSnippet: `# Score agent answers against GAIA ground-truth rubric\nprint({"score": "85%", "certificate_eligible": True})`,
			},
		],
	},
	{
		id: "context-course",
		title: "Context Course",
		shortTitle: "Context Course",
		track: "llms-agents",
		trackLabel: "LLMs & Agents",
		officialUrl: "https://huggingface.co/learn/context-course/unit0/introduction",
		level: "Intermediate",
		certificate: true,
		libraries: ["MCP", "Agent Skills", "Sub-agents", "Hooks"],
		summary:
			"Master context engineering for AI coding agents: progressive-disclosure Agent Skills, Model Context Protocol (MCP), plugins, sub-agents, hooks, and building a Nano Harness.",
		labTitle: "Context Window & Progressive Disclosure Simulator",
		labSubtitle:
			"Toggle Skills, MCP tool schemas, Plugins, Sub-agents, and Hooks to optimize token headroom and latency.",
		units: [
			{
				id: "u0",
				label: "Unit 0",
				title: "Onboarding to Context Engineering",
				durationMin: 10,
				summary: "Why structuring what enters the context window matters more than raw prompt length.",
				keyConcepts: ["Context rot", "Signal-to-noise ratio", "Coding agent harness"],
				codeSnippet: `# Progressive disclosure keeps baseline context lean\n# Load specialized instructions only when a task matches`,
			},
			{
				id: "u1",
				label: "Unit 1",
				title: "Agent Skills",
				durationMin: 30,
				summary: "Author modular SKILL.md folders with YAML frontmatter so agents discover and load domain playbooks on demand.",
				keyConcepts: ["SKILL.md frontmatter", "On-demand loading", "Reusable references & scripts"],
				codeSnippet: `---\nname: deploy-check\ndescription: Verify build, tests, and env vars before shipping\n---\n# Follow deterministic pre-flight steps`,
			},
			{
				id: "u2",
				label: "Unit 2",
				title: "Model Context Protocol (MCP)",
				durationMin: 35,
				summary: "Connect agents cleanly to issue trackers, databases, and internal APIs through standardized MCP servers.",
				keyConcepts: ["MCP tools & resources", "Transport stdio/SSE", "Schema token cost"],
				codeSnippet: `{\n  "mcpServers": {\n    "hf-hub": { "command": "npx", "args": ["-y", "@huggingface/mcp-server"] }\n  }\n}`,
			},
			{
				id: "u3",
				label: "Unit 3",
				title: "Plugins & Modular Workflows",
				durationMin: 25,
				summary: "Bundle skills, MCP servers, and commands into shareable team plugins with clear boundaries.",
				keyConcepts: ["Plugin manifests", "Scoped permissions", "Team distribution"],
				codeSnippet: `# Package skills + MCP connectors as a versioned workspace plugin`,
			},
			{
				id: "u4",
				label: "Unit 4",
				title: "Sub-agents & Multi-Agent Isolation",
				durationMin: 30,
				summary: "Delegate noisy exploration and verification into fresh sub-agent context windows so the main thread stays crisp.",
				keyConcepts: ["Context isolation", "Parallel worktrees", "Structured handoff summaries"],
				codeSnippet: `# Main orchestrator spawns focused sub-agent with minimal prompt\n# Sub-agent returns concise diff + test summary only`,
			},
			{
				id: "u5",
				label: "Unit 5–6",
				title: "Lifecycle Hooks & Nano Harness",
				durationMin: 45,
				summary: "Intercept tool calls with deterministic PreToolUse/PostToolUse hooks and build a minimal agent harness from scratch.",
				keyConcepts: ["PreToolUse guardrails", "PostToolUse auto-lint", "Nano agent loop"],
				codeSnippet: `while not done:\n    response = llm(messages, tools=schemas)\n    if not response.tool_calls: break\n    messages.extend(run_with_hooks(response.tool_calls))`,
			},
		],
	},
	{
		id: "smol-course",
		title: "a smol course",
		shortTitle: "a smol course",
		track: "llms-agents",
		trackLabel: "LLMs & Agents",
		officialUrl: "https://huggingface.co/learn/smol-course/unit0/1",
		level: "Intermediate",
		certificate: false,
		libraries: ["trl", "peft", "transformers", "lighteval"],
		summary:
			"Practical, fast-paced post-training playbook for compact open models (SmolLM2/3, SmolVLM): Instruction Tuning (SFT), Preference Alignment (DPO), VLM adaptation, and evaluation.",
		labTitle: "Smol Post-Training SFT -> DPO -> Eval Tuner",
		labSubtitle:
			"Configure compact model family, post-training stage, and LoRA rank to inspect VRAM, training speed, and benchmark gain.",
		units: [
			{
				id: "u0",
				label: "Unit 0",
				title: "Welcome & Local Fine-Tuning Setup",
				durationMin: 12,
				summary: "Why compact 360M–3B models unlock rapid iteration, low serving cost, and single-GPU post-training.",
				keyConcepts: ["Small Language Models", "TRL stack", "Chat templates"],
				codeSnippet: `pip install trl peft bitsandbytes lighteval`,
			},
			{
				id: "u1",
				label: "Unit 1",
				title: "Instruction Tuning (SFT)",
				durationMin: 40,
				summary: "Fine-tune SmolLM checkpoints on curated conversational datasets with SFTTrainer and LoRA adapters.",
				keyConcepts: ["SFTTrainer", "LoRA r/alpha", "Sequence packing", "Loss masking"],
				codeSnippet: `from trl import SFTTrainer, SFTConfig\ntrainer = SFTTrainer(\n    model="HuggingFaceTB/SmolLM2-1.7B",\n    train_dataset=dataset,\n    args=SFTConfig(packing=True, bf16=True),\n)`,
			},
			{
				id: "u2",
				label: "Unit 2",
				title: "Preference Alignment (DPO)",
				durationMin: 35,
				summary: "Align model tone, helpfulness, and refusal boundaries with Direct Preference Optimization on chosen/rejected pairs.",
				keyConcepts: ["Chosen vs Rejected pairs", "Beta KL penalty", "DPOTrainer"],
				codeSnippet: `from trl import DPOTrainer, DPOConfig\ntrainer = DPOTrainer(model=sft_model, args=DPOConfig(beta=0.1), train_dataset=pref_ds)`,
			},
			{
				id: "u3",
				label: "Unit 3",
				title: "Vision Language Models (SmolVLM)",
				durationMin: 30,
				summary: "Adapt lightweight multimodal VLMs to chart reading, document OCR, and visual QA on consumer GPUs.",
				keyConcepts: ["Vision encoder projection", "SmolVLM", "Multimodal SFT"],
				codeSnippet: `from transformers import AutoProcessor, AutoModelForVision2Seq\nmodel = AutoModelForVision2Seq.from_pretrained("HuggingFaceTB/SmolVLM-Instruct")`,
			},
			{
				id: "u4",
				label: "Unit 4",
				title: "Model Evaluation with LightEval",
				durationMin: 25,
				summary: "Run reproducible zero-shot and few-shot benchmarks plus LLM-as-a-judge checks before pushing to the Hub.",
				keyConcepts: ["LightEval harness", "IFEval & GSM8K", "Regression tracking"],
				codeSnippet: `lighteval accelerate "pretrained=your-org/smollm-sft" "leaderboard|ifeval|0|0"`,
			},
		],
	},
	{
		id: "diffusion-course",
		title: "Diffusion Course",
		shortTitle: "Diffusion Course",
		track: "vision-3d-diffusion",
		trackLabel: "Vision, 3D & Diffusion",
		officialUrl: "https://huggingface.co/learn/diffusion-course/unit0/1",
		level: "Intermediate",
		certificate: false,
		libraries: ["diffusers", "accelerate", "transformers", "peft"],
		summary:
			"Learn the theory and practice of diffusion models: forward noising, UNet/DiT denoising, Classifier-Free Guidance, Latent Stable Diffusion VAEs, DreamBooth/LoRA, and DDIM inversion.",
		labTitle: "Interactive Denoising Schedule & CFG Guidance Lab",
		labSubtitle:
			"Tune denoising steps, CFG scale, and scheduler to inspect the signal-to-noise denoising curve and latency.",
		units: [
			{
				id: "u0",
				label: "Unit 0",
				title: "Setup & Course Roadmap",
				durationMin: 10,
				summary: "Install diffusers, configure GPU notebooks, and explore community showcase Spaces.",
				keyConcepts: ["diffusers pipelines", "Hugging Face Hub weights", "GPU acceleration"],
				codeSnippet: `pip install diffusers transformers accelerate safetensors`,
			},
			{
				id: "u1",
				label: "Unit 1",
				title: "Introduction to Diffusion Models",
				durationMin: 45,
				summary: "Build an unconditional DDPM from scratch: noise schedules, UNet noise prediction, and iterative sampling.",
				keyConcepts: ["Forward diffusion", "UNet2DModel", "DDPMScheduler", "MSE noise loss"],
				codeSnippet: `from diffusers import DDPMPipeline\npipe = DDPMPipeline.from_pretrained("google/ddpm-celebahq-256").to("cuda")\nimage = pipe(num_inference_steps=30).images[0]`,
			},
			{
				id: "u2",
				label: "Unit 2",
				title: "Fine-Tuning, Guidance & Conditioning",
				durationMin: 40,
				summary: "Fine-tune checkpoints on custom aesthetics, add class conditioning, and steer sampling with Classifier-Free Guidance.",
				keyConcepts: ["Classifier-Free Guidance (CFG)", "LoRA fine-tuning", "Conditioning embeddings"],
				codeSnippet: `# Higher guidance_scale trades diversity for stronger prompt fidelity\nimage = pipe(prompt, guidance_scale=7.5, num_inference_steps=28).images[0]`,
			},
			{
				id: "u3",
				label: "Unit 3",
				title: "Stable Diffusion & Latent Diffusion",
				durationMin: 45,
				summary: "Dissect the three core modules: CLIP text encoder, Latent VAE compression, and Cross-Attention UNet/DiT.",
				keyConcepts: ["Latent VAE (8x compression)", "CLIP text cross-attention", "Noise scheduler swap"],
				codeSnippet: `from diffusers import StableDiffusionPipeline, DPMSolverMultistepScheduler\npipe = StableDiffusionPipeline.from_pretrained("stabilityai/stable-diffusion-2-1-base")\npipe.scheduler = DPMSolverMultistepScheduler.from_config(pipe.scheduler.config)`,
			},
			{
				id: "u4",
				label: "Unit 4",
				title: "DDIM Inversion, Distillation & Audio/Video",
				durationMin: 40,
				summary: "Invert real images into latent noise for editing, distill models to 4-step generation, and extend to audio/video.",
				keyConcepts: ["DDIM Inversion", "ControlNet & IP-Adapter", "Step distillation"],
				codeSnippet: `# Swap to 4-step distilled scheduler for interactive generation\npipe(prompt, num_inference_steps=4, guidance_scale=1.5)`,
			},
		],
	},
	{
		id: "computer-vision-course",
		title: "Community Computer Vision Course",
		shortTitle: "Computer Vision",
		track: "vision-3d-diffusion",
		trackLabel: "Vision, 3D & Diffusion",
		officialUrl: "https://huggingface.co/learn/computer-vision-course/unit0/welcome/welcome",
		level: "Beginner–Intermediate",
		certificate: true,
		libraries: ["timm", "transformers", "diffusers", "albumentations"],
		summary:
			"Community-built end-to-end vision track spanning image fundamentals and CNNs through Vision Transformers (ViTs), zero-shot CLIP/OWL-ViT, multimodal VLMs, video, and synthetic data.",
		labTitle: "ViT Patchify vs. CNN Receptive Field Explorer",
		labSubtitle:
			"Compare CNN backbones, Vision Transformer patch grids, CLIP zero-shot, and VLMs across token count and FLOPs.",
		units: [
			{
				id: "u0",
				label: "Unit 0–1",
				title: "Welcome & Fundamentals of Computer Vision",
				durationMin: 25,
				summary: "Digital image tensors, color spaces, feature extraction, and data augmentation pipelines.",
				keyConcepts: ["RGB tensors", "Spatial filters", "Data augmentation"],
				codeSnippet: `import timm\nmodel = timm.create_model("convnext_small.fb_in22k", pretrained=True)`,
			},
			{
				id: "u2",
				label: "Unit 2–3",
				title: "Convolutional Neural Networks & Vision Transformers",
				durationMin: 45,
				summary: "Compare local inductive biases of CNNs with global self-attention across 16x16 image patches in ViT.",
				keyConcepts: ["Patch embeddings", "CLS token", "Positional encoding", "Global attention"],
				codeSnippet: `from transformers import pipeline\nclf = pipeline("image-classification", model="google/vit-base-patch16-224")`,
			},
			{
				id: "u3",
				label: "Unit 4–6",
				title: "Multimodal VLMs, Generative Models & Zero-Shot CV",
				durationMin: 50,
				summary: "Open-vocabulary detection (OWL-ViT), segmentation (SAM), CLIP alignment, and VLM captioning.",
				keyConcepts: ["CLIP contrastive loss", "Zero-shot object detection", "Segment Anything (SAM)"],
				codeSnippet: `detector = pipeline("zero-shot-object-detection", model="google/owlvit-base-patch32")`,
			},
			{
				id: "u4",
				label: "Unit 7–13",
				title: "Video, 3D Vision, Synthetic Data & Ethics",
				durationMin: 60,
				summary: "Temporal video transformers, depth estimation, scene rendering, bias auditing, and deployment.",
				keyConcepts: ["Depth Anything", "Video classification", "Dataset fairness"],
				codeSnippet: `depth = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf")`,
			},
		],
	},
	{
		id: "ml-for-3d-course",
		title: "ML for 3D Course",
		shortTitle: "ML for 3D",
		track: "vision-3d-diffusion",
		trackLabel: "Vision, 3D & Diffusion",
		officialUrl: "https://huggingface.co/learn/ml-for-3d-course/unit0/introduction",
		level: "Intermediate",
		certificate: false,
		libraries: ["diffusers", "gradio", "gsplat", "trimesh"],
		summary:
			"Explore how modern machine learning represents, reconstructs, and generates 3D assets—covering meshes, point clouds, multi-view diffusion, Gaussian Splatting, and a Gradio 3D capstone.",
		labTitle: "3D Representation & Gaussian Splatting Trade-off Lab",
		labSubtitle:
			"Compare Point Clouds, Triangle Meshes, NeRFs, and 3D Gaussian Splatting with an interactive multi-view frustum visualizer.",
		units: [
			{
				id: "u0",
				label: "Unit 0",
				title: "Introduction & 3D Ecosystem Setup",
				durationMin: 12,
				summary: "Overview of generative 3D pipelines, datasets (Objaverse), and interactive Gradio Model3D demos.",
				keyConcepts: ["Objaverse dataset", "Gradio Model3D", "3D coordinate frames"],
				codeSnippet: `import gradio as gr\ngr.Interface(fn=generate_mesh, inputs="image", outputs=gr.Model3D()).launch()`,
			},
			{
				id: "u1",
				label: "Unit 1",
				title: "What is 3D? Meshes vs. Non-Meshes",
				durationMin: 30,
				summary: "Compare explicit representations (voxels, point clouds, meshes) against implicit neural fields (SDFs, NeRFs).",
				keyConcepts: ["Vertices & faces", "Point clouds", "Signed Distance Fields", "NeRF radiance fields"],
				codeSnippet: `# Explicit mesh exports directly to .glb/.obj for game engines and WebGL`,
			},
			{
				id: "u2",
				label: "Unit 2",
				title: "Multi-View Diffusion",
				durationMin: 35,
				summary: "Generate consistent 3D-aware camera viewpoints from a single image or text prompt using camera-conditioned diffusion.",
				keyConcepts: ["Camera extrinsics", "Multi-view consistency", "Zero123 / MVDream"],
				codeSnippet: `# Condition diffusion UNet on relative azimuth & elevation camera poses`,
			},
			{
				id: "u3",
				label: "Unit 3",
				title: "3D Gaussian Splatting",
				durationMin: 40,
				summary: "Real-time differentiable rasterization of anisotropic 3D Gaussians with spherical harmonics color.",
				keyConcepts: ["Anisotropic 3D Gaussians", "Differentiable tile rasterizer", "Real-time 100+ FPS"],
				codeSnippet: `# Each splat stores position (xyz), covariance (scale+rot), opacity, and SH color`,
			},
			{
				id: "u4",
				label: "Unit 4–5",
				title: "Mesh Extraction & Generative 3D Capstone",
				durationMin: 45,
				summary: "Extract textured UV meshes via Marching Cubes / FlexiCubes and deploy an image-to-3D Space.",
				keyConcepts: ["Marching Cubes", "UV texture baking", "Hugging Face Spaces 3D demo"],
				codeSnippet: `# Export clean watertight .glb asset ready for Blender, Unity, or Three.js`,
			},
		],
	},
	{
		id: "audio-course",
		title: "Audio Course",
		shortTitle: "Audio Course",
		track: "audio-robotics",
		trackLabel: "Audio & Robotics",
		officialUrl: "https://huggingface.co/learn/audio-course/chapter0/introduction",
		level: "Beginner–Intermediate",
		certificate: true,
		libraries: ["transformers", "datasets", "librosa", "soundfile"],
		summary:
			"Apply Transformers to speech and sound: digital waveforms, sampling rates, Mel-spectrograms, audio pipelines, fine-tuning Whisper for ASR, audio classification, and Text-to-Speech.",
		labTitle: "Waveform, Sampling Rate & Mel-Spectrogram Lab",
		labSubtitle:
			"Adjust sampling rate (8–44.1 kHz), FFT bins, and audio pipeline task to inspect Nyquist limits and spectrogram detail.",
		units: [
			{
				id: "u0",
				label: "Chapter 0–1",
				title: "Working with Audio Data & Spectrograms",
				durationMin: 30,
				summary: "Amplitude waveforms, Nyquist sampling theorem, STFT, and log-Mel spectrograms for neural encoders.",
				keyConcepts: ["Sampling rate (16 kHz)", "Nyquist frequency", "STFT & Mel-Spectrogram"],
				codeSnippet: `from datasets import load_dataset, Audio\nds = load_dataset("PolyAI/minds14", "en-US", split="train")\nds = ds.cast_column("audio", Audio(sampling_rate=16_000))`,
			},
			{
				id: "u1",
				label: "Chapter 2",
				title: "Audio Applications with pipeline()",
				durationMin: 35,
				summary: "Run audio classification, zero-shot sound tagging, Whisper ASR transcription, and speech synthesis.",
				keyConcepts: ["automatic-speech-recognition", "audio-classification", "text-to-audio"],
				codeSnippet: `from transformers import pipeline\nasr = pipeline("automatic-speech-recognition", model="openai/whisper-small")\nprint(asr("sample.wav")["text"])`,
			},
			{
				id: "u2",
				label: "Chapter 3–5",
				title: "Transformer Audio Architectures & Whisper Fine-Tuning",
				durationMin: 50,
				summary: "CTC vs Seq2Seq (Wav2Vec2 vs Whisper), Word Error Rate (WER), and streaming multilingual fine-tuning.",
				keyConcepts: ["CTC alignment", "Whisper encoder-decoder", "WER metric"],
				codeSnippet: `import evaluate\nwer = evaluate.load("wer")\nprint(wer.compute(predictions=["hello world"], references=["hello world"]))`,
			},
			{
				id: "u3",
				label: "Chapter 6–7",
				title: "Text-to-Speech, MusicGen & Real-World Apps",
				durationMin: 40,
				summary: "Neural audio codecs (EnCodec), SpeechT5/Bark/MusicGen generation, and deploying Gradio audio apps.",
				keyConcepts: ["Neural audio codecs", "TTS prosody", "Gradio Audio Space"],
				codeSnippet: `synth = pipeline("text-to-audio", model="facebook/musicgen-small")`,
			},
		],
	},
	{
		id: "robotics-course",
		title: "Robotics Course",
		shortTitle: "Robotics Course",
		track: "audio-robotics",
		trackLabel: "Audio & Robotics",
		officialUrl: "https://huggingface.co/learn/robotics-course/unit0/1",
		level: "Intermediate",
		certificate: false,
		libraries: ["lerobot", "pytorch", "gymnasium", "datasets"],
		summary:
			"Bridge classical kinematics and control with modern embodied AI using Hugging Face LeRobot: teleoperation datasets, ACT imitation learning, Diffusion Policies, and generalist VLAs (SmolVLA, pi0).",
		labTitle: "LeRobot Policy & Control Loop Simulator",
		labSubtitle:
			"Compare Classical IK/PID, ACT Imitation, Diffusion Policy, and SmolVLA across control frequency, chunking, and success rate.",
		units: [
			{
				id: "u0",
				label: "Unit 0–1",
				title: "Welcome & Introduction to Robot Learning (LeRobot)",
				durationMin: 25,
				summary: "How open datasets, affordable arms (SO-100/SO-101), and LeRobot unify simulation and real-world manipulation.",
				keyConcepts: ["LeRobotDataset format", "Teleoperation episodes", "Sim-to-Real transfer"],
				codeSnippet: `pip install lerobot\nlerobot-visualize-dataset --repo-id lerobot/pusht --episode-index 0`,
			},
			{
				id: "u1",
				label: "Unit 2",
				title: "Classical Robotics Foundations",
				durationMin: 35,
				summary: "Forward and inverse kinematics (FK/IK), coordinate transforms, dynamics, and PID feedback control loops.",
				keyConcepts: ["Joint vs Cartesian space", "Inverse kinematics", "PID control stability"],
				codeSnippet: `# Classical PID computes torque from position error, integral, and derivative\nu = kp * err + ki * integral_err + kd * deriv_err`,
			},
			{
				id: "u2",
				label: "Unit 3",
				title: "Imitation Learning & Action Chunking (ACT)",
				durationMin: 40,
				summary: "Overcome compounding covariate shift in behavior cloning by predicting smooth multi-step action chunks.",
				keyConcepts: ["Behavior cloning", "Covariate shift", "Action Chunking with Transformers (ACT)"],
				codeSnippet: `lerobot-train --dataset.repo_id=lerobot/aloha_sim_insertion_human --policy.type=act`,
			},
			{
				id: "u3",
				label: "Unit 4–5",
				title: "RL for Robotics & Diffusion Policies",
				durationMin: 45,
				summary: "Model multimodal manipulation trajectories via visuomotor Diffusion Policies and online RL fine-tuning.",
				keyConcepts: ["Multimodal action distributions", "Visuomotor Diffusion Policy", "Sample-efficient RL"],
				codeSnippet: `lerobot-train --dataset.repo_id=lerobot/pusht --policy.type=diffusion`,
			},
			{
				id: "u4",
				label: "Unit 6",
				title: "Generalist VLA Policies (SmolVLA & pi0)",
				durationMin: 40,
				summary: "Condition robot control directly on natural language instructions and camera streams using Vision-Language-Action models.",
				keyConcepts: ["Vision-Language-Action (VLA)", "SmolVLA", "Async inference on edge hardware"],
				codeSnippet: `lerobot-train --policy.path=lerobot/smolvla_base --dataset.repo_id=your-org/so101_pick`,
			},
		],
	},
	{
		id: "deep-rl-course",
		title: "Deep RL Course",
		shortTitle: "Deep RL Course",
		track: "rl-games",
		trackLabel: "RL & Games",
		officialUrl: "https://huggingface.co/learn/deep-rl-course/unit0/introduction",
		level: "Beginner–Intermediate",
		certificate: true,
		libraries: ["stable-baselines3", "gymnasium", "cleanrl", "sample-factory"],
		summary:
			"Hands-on Deep Reinforcement Learning from Markov Decision Processes and Q-Learning to DQN, Policy Gradients, Actor-Critic, Multi-Agent AI vs. AI, and PPO on LunarLander, Atari, and Doom.",
		labTitle: "RL Algorithm & Bellman Hyperparameter Lab",
		labSubtitle:
			"Tune algorithm (Q-Learning, DQN, PPO, Actor-Critic), discount gamma, and epsilon to inspect episode reward convergence.",
		units: [
			{
				id: "u0",
				label: "Unit 0–1",
				title: "Introduction to Deep RL & LunarLander",
				durationMin: 35,
				summary: "Agent-environment loop, rewards, exploration vs. exploitation trade-off, and training your first PPO lander.",
				keyConcepts: ["MDP (S, A, R, P, gamma)", "Exploration vs Exploitation", "Value vs Policy methods"],
				codeSnippet: `from stable_baselines3 import PPO\nimport gymnasium as gym\nenv = gym.make("LunarLander-v3")\nmodel = PPO("MlpPolicy", env, verbose=1).learn(total_timesteps=100_000)`,
			},
			{
				id: "u1",
				label: "Unit 2–3",
				title: "Tabular Q-Learning & Deep Q-Networks (Atari)",
				durationMin: 50,
				summary: "Temporal Difference updates, Bellman optimality equation, experience replay buffers, and target networks.",
				keyConcepts: ["Bellman equation", "Epsilon-greedy decay", "Replay buffer", "Target Q-network"],
				codeSnippet: `# Bellman TD update rule\nQ[s, a] = Q[s, a] + lr * (r + gamma * np.max(Q[s_next]) - Q[s, a])`,
			},
			{
				id: "u2",
				label: "Unit 4–6",
				title: "Policy Gradients, Unity ML-Agents & Actor-Critic",
				durationMin: 55,
				summary: "REINFORCE in PyTorch, Advantage Actor-Critic (A2C) variance reduction, and continuous robotics control.",
				keyConcepts: ["REINFORCE", "Advantage A(s,a)", "Continuous action spaces"],
				codeSnippet: `# Advantage reduces gradient variance by subtracting state baseline V(s)\nadvantage = returns - state_values`,
			},
			{
				id: "u3",
				label: "Unit 7–8",
				title: "Multi-Agent Self-Play & Proximal Policy Optimization (PPO)",
				durationMin: 60,
				summary: "Clipped surrogate objectives in PPO, parallel vectorized environments, and AI vs. AI SoccerTwos leagues.",
				keyConcepts: ["PPO clipped ratio", "Generalized Advantage Estimation", "Self-play ELO"],
				codeSnippet: `# PPO clips probability ratio r_t within [1 - eps, 1 + eps] for stable updates\nclipped = torch.clamp(ratio, 1.0 - clip_eps, 1.0 + clip_eps)`,
			},
		],
	},
	{
		id: "ml-games-course",
		title: "ML for Games Course",
		shortTitle: "ML for Games",
		track: "rl-games",
		trackLabel: "RL & Games",
		officialUrl: "https://huggingface.co/learn/ml-games-course/unit0/introduction",
		level: "Beginner–Intermediate",
		certificate: false,
		libraries: ["Unity Sentis", "transformers", "diffusers", "HF Inference API"],
		summary:
			"Build smarter games and faster studios: classical FSMs/Behavior Trees, local on-device NPCs in Unity Sentis, AI art/audio asset workflows, and LLM-powered interactive NPCs.",
		labTitle: "Unity Sentis & 60 FPS Game AI Budget Lab",
		labSubtitle:
			"Compare Behavior Trees, local Unity Sentis embedding routers, and cloud LLM dialogue against the 16.6 ms 60 FPS frame budget.",
		units: [
			{
				id: "u0",
				label: "Unit 0 + Bonus",
				title: "Game Design Doc & Classical Game AI",
				durationMin: 30,
				summary: "Plan AI-augmented mechanics responsibly alongside NavMeshes, Finite State Machines, and Behavior Trees.",
				keyConcepts: ["Game Design Document", "NavMesh pathfinding", "Behavior Trees & FSMs"],
				codeSnippet: `// Pair deterministic FSM state transitions with ML intent routing\nenum NpcState { Patrol, Investigate, Dialogue, Assist }`,
			},
			{
				id: "u1",
				label: "Unit 1",
				title: "Smart Robot NPC with Unity Sentis",
				durationMin: 40,
				summary: "Export sentence-transformers to ONNX and run local zero-latency natural-language command matching inside Unity.",
				keyConcepts: ["ONNX export", "Unity Sentis runtime", "Cosine similarity action routing"],
				codeSnippet: `// Run MiniLM embeddings locally in Unity Sentis with zero cloud latency\nvar worker = WorkerFactory.CreateWorker(BackendType.GPUCompute, runtimeModel);`,
			},
			{
				id: "u2",
				label: "Unit 2",
				title: "AI Tools for Game Asset Pipelines",
				durationMin: 35,
				summary: "Generate concept art, seamless PBR textures, 3D prototypes, and sound effects with open checkpoints.",
				keyConcepts: ["Seamless texture diffusion", "Voice & SFX synthesis", "Rapid prototyping"],
				codeSnippet: `# Generate tileable dungeon stone texture with diffusers\npipe("seamless mossy stone floor texture, top-down PBR albedo").images[0]`,
			},
			{
				id: "u3",
				label: "Unit 3",
				title: "LLM-Powered NPCs with Gigax & Cubzh",
				durationMin: 40,
				summary: "Constrain open LLMs to structured in-world NPC actions, lore memory, and persona guardrails.",
				keyConcepts: ["Constrained NPC actions", "World state memory", "Async dialogue streaming"],
				codeSnippet: `# Map LLM structured output into validated in-game verbs only\n{"npc": "blacksmith", "action": "offer_quest", "dialogue": "Bring me iron ore."}`,
			},
		],
	},
	{
		id: "cookbook",
		title: "Open-Source AI Cookbook",
		shortTitle: "AI Cookbook",
		track: "cookbook",
		trackLabel: "Cookbook",
		officialUrl: "https://huggingface.co/learn/cookbook/index",
		level: "Hands-On Recipes",
		certificate: false,
		libraries: ["transformers", "smolagents", "diffusers", "datasets", "trl"],
		summary:
			"Curated, production-ready notebooks contributed by Hugging Face and the open-source community for RAG, structured generation, multi-agent systems, VLMs, fine-tuning, and evaluation.",
		labTitle: "Interactive Open-Source AI Recipe Explorer",
		labSubtitle:
			"Filter practical end-to-end recipes by use case and inspect pipeline stages, checkpoints, and copyable starter code.",
		units: [
			{
				id: "u0",
				label: "Recipe Pack 1",
				title: "Advanced RAG, Reranking & Evaluation",
				durationMin: 25,
				summary: "Chunking, dense embeddings, cross-encoder rerankers, source citation highlighting, and LLM-as-a-judge RAG eval.",
				keyConcepts: ["Hybrid retrieval", "Cross-encoder reranking", "Faithfulness scoring"],
				codeSnippet: `# Two-stage retrieval: fast bi-encoder top-20 -> cross-encoder rerank top-5\nscores = reranker.predict([(query, doc) for doc in candidates])`,
			},
			{
				id: "u1",
				label: "Recipe Pack 2",
				title: "Structured Generation & Multi-Agent Orchestration",
				durationMin: 30,
				summary: "Constrained JSON schema outputs, manager/worker agent hierarchies, and browser/code tool execution.",
				keyConcepts: ["JSON grammar constraints", "Multi-agent delegation", "Tool sandboxing"],
				codeSnippet: `from smolagents import CodeAgent\nmanager = CodeAgent(tools=[], managed_agents=[web_agent, sql_agent], model=model)`,
			},
			{
				id: "u2",
				label: "Recipe Pack 3",
				title: "Multimodal VLM OCR & Fine-Tuning Recipes",
				durationMin: 30,
				summary: "PDF/invoice extraction with Qwen2.5-VL / SmolVLM and QLoRA domain adaptation with TRL.",
				keyConcepts: ["Document VLM OCR", "QLoRA 4-bit NF4", "Dataset curation"],
				codeSnippet: `# Extract structured invoice tables directly from page images with open VLMs`,
			},
		],
	},
];

export interface CookbookRecipe {
	id: string;
	category: "RAG" | "Agents" | "Multimodal" | "Fine-Tuning";
	title: string;
	models: string;
	summary: string;
	steps: string[];
	snippet: string;
}

export const COOKBOOK_RECIPES: CookbookRecipe[] = [
	{
		id: "rag-rerank",
		category: "RAG",
		title: "Advanced RAG with Cross-Encoder Reranking & Citations",
		models: "BAAI/bge-large-en-v1.5 + BAAI/bge-reranker-v2-m3 + Qwen2.5-7B-Instruct",
		summary: "Retrieve top-20 semantic passages, rerank to top-5 precision chunks, and highlight inline citations.",
		steps: [
			"Chunk markdown docs at 400 tokens with 60-token overlap",
			"Embed chunks with BGE and index via FAISS",
			"Rerank candidates with cross-encoder before prompt assembly",
		],
		snippet: `from sentence_transformers import CrossEncoder\nreranker = CrossEncoder("BAAI/bge-reranker-v2-m3")\ntop_docs = sorted(docs, key=lambda d: reranker.predict([(query, d)])[0], reverse=True)[:5]`,
	},
	{
		id: "rag-eval",
		category: "RAG",
		title: "Automated RAG Evaluation with LLM-as-a-Judge",
		models: "datasets + HuggingFaceH4/zephyr or Qwen2.5-72B-Instruct",
		summary: "Generate synthetic QA test pairs from your corpus and score faithfulness + context recall automatically.",
		steps: [
			"Sample grounded QA pairs from documentation sections",
			"Run candidate RAG pipeline across benchmark queries",
			"Grade factual consistency on a 1–5 rubric with rationale",
		],
		snippet: `rubric = "Score 1-5: Is every claim in the answer directly supported by retrieved context?"`,
	},
	{
		id: "multi-agent",
		category: "Agents",
		title: "Hierarchical Multi-Agent Research & Code Team",
		models: "smolagents + Qwen2.5-Coder-32B-Instruct",
		summary: "Separate web discovery, SQL querying, and Python verification into specialized managed agents.",
		steps: [
			"Define focused tools with strict docstrings and types",
			"Assign a manager agent to decompose user tasks",
			"Verify outputs with deterministic unit assertions",
		],
		snippet: `from smolagents import CodeAgent, InferenceClientModel\nresearch_agent = CodeAgent(tools=[search_tool], model=InferenceClientModel(), name="researcher")`,
	},
	{
		id: "structured-json",
		category: "Agents",
		title: "Guaranteed Structured JSON Output for Enterprise APIs",
		models: "transformers + Pydantic schema constraints",
		summary: "Constrain decoding logits so LLM responses strictly conform to typed JSON schemas every time.",
		steps: [
			"Declare strict Pydantic output schema with enums",
			"Pass response_format / grammar constraint to inference engine",
			"Validate parsed payload directly into downstream services",
		],
		snippet: `from pydantic import BaseModel\nclass TicketTriage(BaseModel):\n    severity: str\n    owner_team: str\n    summary: str`,
	},
	{
		id: "vlm-ocr",
		category: "Multimodal",
		title: "Vision-Language Document & Chart Extraction",
		models: "HuggingFaceTB/SmolVLM-Instruct / Qwen2.5-VL-7B",
		summary: "Convert scanned tables, technical diagrams, and receipts into clean JSON without brittle OCR rules.",
		steps: [
			"Rasterize PDF pages at 150 DPI",
			"Pass page image + structured extraction prompt to VLM",
			"Cross-check numeric totals programmatically",
		],
		snippet: `from transformers import pipeline\nvlm = pipeline("image-text-to-text", model="HuggingFaceTB/SmolVLM-Instruct")`,
	},
	{
		id: "qlora-sft",
		category: "Fine-Tuning",
		title: "Single-GPU QLoRA Fine-Tuning & Hub Deployment",
		models: "trl + peft + bitsandbytes (NF4)",
		summary: "Fine-tune a 7B–8B model on a single 24 GB L4 GPU using 4-bit NormalFloat quantization and LoRA.",
		steps: [
			"Load base checkpoint in 4-bit NF4 with bfloat16 compute",
			"Attach r=16 LoRA adapters to attention and MLP projections",
			"Push merged adapter + Model Card to Hugging Face Hub",
		],
		snippet: `from peft import LoraConfig\npeft_cfg = LoraConfig(r=16, lora_alpha=32, target_modules=["q_proj", "v_proj"])`,
	},
];

// --- Pure Domain Simulators for Interactive Course Labs ---

export interface DiffusionSimResult {
	scheduler: "DDPM" | "DDIM" | "Euler a" | "DPM++ 2M";
	steps: number;
	cfgScale: number;
	estimatedSec: number;
	promptAdherenceScore: number;
	diversityScore: number;
	trajectory: Array<{ step: number; noiseLevel: number; signalQuality: number }>;
}

export function computeDiffusionSchedule(
	scheduler: "DDPM" | "DDIM" | "Euler a" | "DPM++ 2M",
	steps: number,
	cfgScale: number,
): DiffusionSimResult {
	const clampedSteps = Math.max(4, Math.min(50, Math.round(steps)));
	const clampedCfg = Math.max(1, Math.min(15, Number(cfgScale.toFixed(1))));
	const solverSpeedFactor =
		scheduler === "DPM++ 2M"
			? 1.45
			: scheduler === "Euler a"
				? 1.25
				: scheduler === "DDIM"
					? 1.15
					: 0.78;
	const estimatedSec = Number((clampedSteps * 0.14 * (clampedCfg > 1 ? 1.35 : 1)).toFixed(2));

	const points = 12;
	const trajectory = Array.from({ length: points + 1 }, (_, i) => {
		const t = i / points; // 0 -> 1 progress
		const curved = Math.pow(1 - t, solverSpeedFactor * 1.15);
		const noiseLevel = Number(Math.max(0, Math.min(1, curved)).toFixed(3));
		const signalQuality = Number((1 - noiseLevel).toFixed(3));
		return {
			step: Math.round(t * clampedSteps),
			noiseLevel,
			signalQuality,
		};
	});

	const stepBonus = Math.min(1, (clampedSteps * solverSpeedFactor) / 28);
	const cfgSweetSpot = Math.exp(-Math.pow((clampedCfg - 7.5) / 5.2, 2));
	const promptAdherenceScore = Math.round(
		Math.min(99, 45 + stepBonus * 32 + Math.min(1, clampedCfg / 10) * 22),
	);
	const diversityScore = Math.round(
		Math.max(18, 94 - clampedCfg * 4.2 + cfgSweetSpot * 12),
	);

	return {
		scheduler,
		steps: clampedSteps,
		cfgScale: clampedCfg,
		estimatedSec,
		promptAdherenceScore,
		diversityScore,
		trajectory,
	};
}

export interface RlCurveResult {
	algorithm: "Q-Learning" | "DQN" | "Actor-Critic" | "PPO";
	gamma: number;
	epsilon: number;
	finalReward: number;
	solvedThresholdMet: boolean;
	points: Array<{ episode: number; reward: number }>;
}

export function computeRlLearningCurve(
	algorithm: "Q-Learning" | "DQN" | "Actor-Critic" | "PPO",
	gamma: number,
	epsilon: number,
): RlCurveResult {
	const safeGamma = Math.max(0.5, Math.min(0.99, gamma));
	const safeEps = Math.max(0.01, Math.min(0.6, epsilon));
	const baseCeiling =
		algorithm === "PPO"
			? 265
			: algorithm === "Actor-Critic"
				? 225
				: algorithm === "DQN"
					? 210
					: 165;
	const gammaFactor = 0.55 + ((safeGamma - 0.5) / 0.49) * 0.48;
	const epsPenalty = Math.max(0, (safeEps - 0.12) * 140);
	const targetReward = Math.round(baseCeiling * gammaFactor - epsPenalty);

	const points = Array.from({ length: 11 }, (_, idx) => {
		const episode = idx * 100;
		const frac = 1 - Math.exp(-idx * (algorithm === "PPO" ? 0.36 : 0.28));
		const wobble = idx === 0 ? 0 : ((idx % 2 === 0 ? 1 : -1) * Math.round(safeEps * 22));
		const reward = Math.round(-160 + (targetReward + 160) * frac + wobble);
		return { episode, reward };
	});

	const finalReward = points[points.length - 1].reward;
	return {
		algorithm,
		gamma: Number(safeGamma.toFixed(2)),
		epsilon: Number(safeEps.toFixed(2)),
		finalReward,
		solvedThresholdMet: finalReward >= 200,
		points,
	};
}

export interface ContextBudgetResult {
	windowLimitTokens: number;
	usedTokens: number;
	headroomTokens: number;
	utilizationPercent: number;
	slices: Array<{ label: string; tokens: number; color: string }>;
	status: "Optimal" | "Tight" | "Overloaded";
}

export function computeContextWindowBudget(options: {
	skillsLoaded: number;
	mcpServers: number;
	subagentIsolation: boolean;
	hooksEnabled: boolean;
}): ContextBudgetResult {
	const windowLimitTokens = 128_000;
	const systemPrompt = 4_200;
	const skillsTokens = options.skillsLoaded * 2_800;
	const mcpSchemaTokens = options.mcpServers * 5_600;
	const toolHistoryTokens = options.subagentIsolation ? 18_000 : 62_000;
	const hookOverheadTokens = options.hooksEnabled ? 1_400 : 0;

	const slices = [
		{ label: "Base System", tokens: systemPrompt, color: "#0F172A" },
		{ label: "Active Skills", tokens: skillsTokens, color: "#D97706" },
		{ label: "MCP Schemas", tokens: mcpSchemaTokens, color: "#0284C7" },
		{ label: "Tool History", tokens: toolHistoryTokens, color: "#64748B" },
		{ label: "Hooks", tokens: hookOverheadTokens, color: "#C8703F" },
	].filter((s) => s.tokens > 0);

	const usedTokens = slices.reduce((acc, s) => acc + s.tokens, 0);
	const headroomTokens = Math.max(0, windowLimitTokens - usedTokens);
	const utilizationPercent = Math.min(
		100,
		Math.round((usedTokens / windowLimitTokens) * 100),
	);
	const status =
		utilizationPercent <= 50
			? "Optimal"
			: utilizationPercent <= 78
				? "Tight"
				: "Overloaded";

	return {
		windowLimitTokens,
		usedTokens,
		headroomTokens,
		utilizationPercent,
		slices,
		status,
	};
}

export interface VitPatchResult {
	imageSize: number;
	patchSize: number;
	gridDim: number;
	patchTokens: number;
	attentionPairs: number;
	relativeFlops: string;
}

export function computeVitPatchMetrics(
	imageSize: 224 | 384 | 512,
	patchSize: 14 | 16 | 32,
): VitPatchResult {
	const gridDim = Math.floor(imageSize / patchSize);
	const patchTokens = gridDim * gridDim + 1; // +1 CLS token
	const attentionPairs = patchTokens * patchTokens;
	const gflops = Number(((attentionPairs / 38809) * 17.6).toFixed(1));
	return {
		imageSize,
		patchSize,
		gridDim,
		patchTokens,
		attentionPairs,
		relativeFlops: `${gflops} GFLOPs`,
	};
}

export interface GameFrameBudgetResult {
	targetFrameMs: number;
	aiLatencyMs: number;
	fits60FpsInline: boolean;
	recommendedExecution: string;
}

export function computeGameFrameBudget(
	brain: "fsm" | "sentis-embedding" | "cloud-llm",
): GameFrameBudgetResult {
	if (brain === "fsm") {
		return {
			targetFrameMs: 16.6,
			aiLatencyMs: 0.4,
			fits60FpsInline: true,
			recommendedExecution: "Synchronous main game loop (Update())",
		};
	}
	if (brain === "sentis-embedding") {
		return {
			targetFrameMs: 16.6,
			aiLatencyMs: 3.8,
			fits60FpsInline: true,
			recommendedExecution: "Local Unity Sentis GPUCompute worker (on-device)",
		};
	}
	return {
		targetFrameMs: 16.6,
		aiLatencyMs: 340,
		fits60FpsInline: false,
		recommendedExecution: "Async background coroutine with streaming dialogue UI",
	};
}

export function filterCoursesByTrackAndQuery(
	track: HfCourseTrack,
	query: string,
): HfCourseDefinition[] {
	const q = query.trim().toLowerCase();
	return HF_LEARN_COURSES.filter((course) => {
		if (track !== "all" && course.track !== track) return false;
		if (!q) return true;
		return (
			course.title.toLowerCase().includes(q) ||
			course.summary.toLowerCase().includes(q) ||
			course.libraries.some((lib) => lib.toLowerCase().includes(q)) ||
			course.trackLabel.toLowerCase().includes(q)
		);
	});
}

export function computeOverallAcademyProgress(
	completedUnitKeys: string[],
	llmChapter1CompletedCount: number,
): {
	totalCourses: number;
	totalTrackedUnits: number;
	completedTrackedUnits: number;
	percent: number;
} {
	const nonLlmUnits = HF_LEARN_COURSES.filter((c) => c.id !== "llm-course").reduce(
		(acc, c) => acc + c.units.length,
		0,
	);
	const totalTrackedUnits = nonLlmUnits + 11; // 11 official Chapter 1 lessons + all other course units
	const validNonLlmKeys = new Set<string>();
	for (const c of HF_LEARN_COURSES) {
		if (c.id === "llm-course") continue;
		for (const u of c.units) validNonLlmKeys.add(`${c.id}:${u.id}`);
	}
	const nonLlmDone = new Set(
		completedUnitKeys.filter((k) => validNonLlmKeys.has(k)),
	).size;
	const completedTrackedUnits = nonLlmDone + llmChapter1CompletedCount;
	const percent =
		totalTrackedUnits > 0
			? Math.round((completedTrackedUnits / totalTrackedUnits) * 100)
			: 0;

	return {
		totalCourses: HF_LEARN_COURSES.length,
		totalTrackedUnits,
		completedTrackedUnits,
		percent,
	};
}

export const INITIAL_LEARN_CATALOG_STATE: HfLearnCatalogState = {
	completedUnitKeys: [],
	bookmarkedCourseIds: ["llm-course", "agents-course", "context-course"],
};
