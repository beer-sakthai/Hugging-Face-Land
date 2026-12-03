export type CourseLessonId =
	| "ch1-1"
	| "ch1-2"
	| "ch1-3"
	| "ch1-4"
	| "ch1-5"
	| "ch1-6"
	| "ch1-7"
	| "ch1-8"
	| "ch1-9"
	| "ch1-10"
	| "ch1-11";

export type PipelineTaskId =
	| "sentiment-analysis"
	| "zero-shot-classification"
	| "text-generation"
	| "fill-mask"
	| "ner"
	| "summarization";

export type TransformerArchId = "encoder" | "decoder" | "encoder-decoder";

export type QuantizationMode = "fp16" | "int8" | "int4";

export interface CourseLessonMeta {
	id: CourseLessonId;
	sectionNumber: string;
	slug: string;
	title: string;
	shortTitle: string;
	durationMin: number;
	hfUrl: string;
	summary: string;
	learningGoals: string[];
}

export interface CourseChapterRoadmapItem {
	chapter: number;
	title: string;
	part: "Foundations" | "Core Libraries" | "Demos" | "Advanced LLMs";
	summary: string;
	active?: boolean;
}

export interface CourseTranslationItem {
	code: string;
	language: string;
	status: "Complete" | "Community WIP";
	contributors: string[];
}

export interface PipelinePredictionBar {
	label: string;
	score: number;
}

export interface PipelineEntitySpan {
	word: string;
	entity: "PER" | "ORG" | "LOC" | "MISC";
	score: number;
}

export interface PipelineSimulationResult {
	task: PipelineTaskId;
	modelId: string;
	latencyMs: number;
	pythonSnippet: string;
	bars?: PipelinePredictionBar[];
	generatedText?: string;
	entities?: PipelineEntitySpan[];
	summaryText?: string;
	note: string;
}

export interface PipelineRunRecord {
	id: string;
	timestamp: number;
	task: PipelineTaskId;
	modelId: string;
	inputPreview: string;
	topResult: string;
	latencyMs: number;
}

export interface AttentionMatrixResult {
	tokens: string[];
	weights: number[][];
	mask: boolean[][];
}

export interface InferenceSimConfig {
	contextLength: number;
	outputTokens: number;
	quantization: QuantizationMode;
	temperature: number;
	topP: number;
	modelParamsB: 7 | 8 | 14 | 70;
}

export interface TokenProbability {
	token: string;
	rawLogit: number;
	probability: number;
	keptByTopP: boolean;
}

export interface InferenceSimResult {
	weightsVramGb: number;
	kvCacheGb: number;
	totalVramGb: number;
	prefillMs: number;
	decodeMsPerToken: number;
	totalDecodeMs: number;
	tokensPerSec: number;
	distribution: TokenProbability[];
	fitsSingle24GbGpu: boolean;
}

export interface CourseQuizQuestion {
	id: string;
	assessment: "quick-quiz" | "cert-exam";
	prompt: string;
	options: string[];
	correctIndex: number;
	explanation: string;
	sectionRef: string;
}

export interface AssessmentGradeResult {
	totalQuestions: number;
	answeredCount: number;
	correctCount: number;
	scorePercent: number;
	passed: boolean;
	results: Array<{
		questionId: string;
		selectedIndex: number | null;
		correctIndex: number;
		isCorrect: boolean;
	}>;
}

export interface BiasMitigationItem {
	id: string;
	title: string;
	stage: "Pre-deployment" | "Evaluation" | "Runtime";
	detail: string;
}

export interface LlmCourseStatePayload {
	completedLessonIds: CourseLessonId[];
	quickQuizAnswers: Record<string, number>;
	quickQuizSubmitted: boolean;
	certExamAnswers: Record<string, number>;
	certExamSubmitted: boolean;
	biasMitigationChecks: Record<string, boolean>;
	pipelineRuns: PipelineRunRecord[];
}

export const COURSE_BIBTEX = `@misc{huggingfacecourse,
  author = {Hugging Face},
  title = {The Hugging Face LLM Course},
  howpublished = "\\url{https://huggingface.co/learn/llm-course}",
  year = {2025},
  note = {Licensed under Apache 2.0}
}`;

export const CHAPTER_1_LESSONS: CourseLessonMeta[] = [
	{
		id: "ch1-1",
		sectionNumber: "1.1",
		slug: "introduction",
		title: "Introduction",
		shortTitle: "Introduction",
		durationMin: 6,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/1",
		summary:
			"Welcome to the Hugging Face LLM Course. Learn how NLP and Large Language Models relate, what Chapters 1–12 cover, prerequisites, and open-source Apache 2.0 licensing.",
		learningGoals: [
			"Distinguish broader Natural Language Processing (NLP) from Large Language Models (LLMs)",
			"Map the 12-chapter progression from Transformers basics to fine-tuning and reasoning models",
			"Explore core ecosystem libraries: Transformers, Datasets, Tokenizers, Accelerate, and the Hub",
		],
	},
	{
		id: "ch1-2",
		sectionNumber: "1.2",
		slug: "nlp-and-llms",
		title: "Natural Language Processing and Large Language Models",
		shortTitle: "NLP & LLMs",
		durationMin: 8,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/2",
		summary:
			"Why human language is uniquely hard for computers and how modern Transformer LLMs unify classification, extraction, generation, and multimodal tasks.",
		learningGoals: [
			"Identify core NLP task families: sequence classification, token classification, extraction, and generation",
			"Understand why contextual representations beat bag-of-words and fixed embeddings",
			"Match real-world product problems to the right NLP/LLM formulation",
		],
	},
	{
		id: "ch1-3",
		sectionNumber: "1.3",
		slug: "transformers-what-can-they-do",
		title: "Transformers, what can they do?",
		shortTitle: "pipeline() Lab",
		durationMin: 12,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/3",
		summary:
			"Run the high-level pipeline() abstraction across sentiment analysis, zero-shot classification, text generation, mask filling, NER, and summarization.",
		learningGoals: [
			"Inspect the three stages hidden inside pipeline(): preprocessing, model forward pass, and postprocessing",
			"Test zero-shot classification with custom candidate labels without retraining",
			"Inspect ready-to-run Python code snippets for Hugging Face Hub checkpoints",
		],
	},
	{
		id: "ch1-4",
		sectionNumber: "1.4",
		slug: "how-do-transformers-work",
		title: "How do Transformers work?",
		shortTitle: "Transfer Learning",
		durationMin: 11,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/4",
		summary:
			"Trace the Transformer timeline from 2017 to modern open-weight LLMs and understand self-supervised pretraining followed by task-specific transfer learning.",
		learningGoals: [
			"Compare self-supervised pretraining from scratch against downstream fine-tuning",
			"Contrast Causal Language Modeling (next-token prediction) with Masked Language Modeling",
			"Quantify why transfer learning slashes compute cost, labeled data needs, and carbon footprint",
		],
	},
	{
		id: "ch1-5",
		sectionNumber: "1.5",
		slug: "how-transformers-solve-tasks",
		title: "How Transformers solve tasks",
		shortTitle: "Self-Attention",
		durationMin: 10,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/5",
		summary:
			"Step through tokenization, contextual self-attention layers, and task-specific prediction heads using an interactive token attention arc diagram.",
		learningGoals: [
			"Visualize how self-attention links pronouns and modifiers to distant context tokens",
			"Separate the shared Transformer body (hidden states) from swappable task heads",
			"Trace input text -> token IDs -> hidden vectors -> logits -> softmax probabilities",
		],
	},
	{
		id: "ch1-6",
		sectionNumber: "1.6",
		slug: "transformer-architectures",
		title: "Transformer Architectures",
		shortTitle: "Architectures",
		durationMin: 12,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/6",
		summary:
			"Compare Encoder-only, Decoder-only, and Encoder-Decoder architectures side by side with an interactive attention mask matrix and model family guide.",
		learningGoals: [
			"Inspect bidirectional vs causal (triangular) attention masks at the matrix level",
			"Know when to choose BERT/ModernBERT, Llama/Qwen/GPT, or T5/BART",
			"Use cross-attention to understand sequence-to-sequence translation and summarization",
		],
	},
	{
		id: "ch1-7",
		sectionNumber: "1.7",
		slug: "quick-quiz",
		title: "Quick quiz",
		shortTitle: "Quick Quiz",
		durationMin: 7,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/7",
		summary:
			"Check your foundational understanding of pipeline() internals, transfer learning, attention masks, and Transformer architecture families.",
		learningGoals: [
			"Verify mental models before diving into inference mechanics and ethics",
			"Review explanations tied directly to each Chapter 1 section",
		],
	},
	{
		id: "ch1-8",
		sectionNumber: "1.8",
		slug: "inference-with-llms",
		title: "Inference with LLMs",
		shortTitle: "LLM Inference",
		durationMin: 12,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/8",
		summary:
			"Simulate the two-phase LLM generation loop (compute-bound Prefill vs memory-bandwidth-bound Decode), KV-cache growth, quantization, and Temperature/Top-p sampling.",
		learningGoals: [
			"Measure how KV-cache memory scales linearly with context window length",
			"Compare FP16, INT8, and INT4 weight memory footprints on a 24 GB GPU",
			"Observe how Temperature and Top-p reshape next-token softmax probabilities",
		],
	},
	{
		id: "ch1-9",
		sectionNumber: "1.9",
		slug: "bias-and-limitations",
		title: "Bias and limitations",
		shortTitle: "Bias & Limits",
		durationMin: 9,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/9",
		summary:
			"Audit how web-scale pretraining corpora embed social stereotypes even in curated datasets, why fine-tuning does not erase bias, and how to ship guardrails.",
		learningGoals: [
			"Reproduce the classic fill-mask profession bias probe on BERT checkpoints",
			"Understand why downstream fine-tuning preserves intrinsic pretraining biases",
			"Build a concrete evaluation, model-card, and guardrail mitigation plan",
		],
	},
	{
		id: "ch1-10",
		sectionNumber: "1.10",
		slug: "summary",
		title: "Summary",
		shortTitle: "Summary",
		durationMin: 5,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/10",
		summary:
			"Consolidate every Chapter 1 concept into a concise architecture cheat sheet and prepare for Chapter 2 (Using Transformers) and the Certification Exam.",
		learningGoals: [
			"Review the complete mapping from task -> architecture -> pretraining objective",
			"Track Chapter 1 completion progress across all lessons and labs",
		],
	},
	{
		id: "ch1-11",
		sectionNumber: "1.11",
		slug: "certification-exam",
		title: "Certification exam",
		shortTitle: "Cert Exam",
		durationMin: 10,
		hfUrl: "https://huggingface.co/learn/llm-course/chapter1/11",
		summary:
			"Complete the 5-question Chapter 1 Certification Readiness Exam (80% passing score) covering architectures, inference tradeoffs, and safety limitations.",
		learningGoals: [
			"Score at least 80% (4/5) on scenario-based Transformer mastery checks",
			"Unlock your Chapter 1 readiness confirmation and copyable study citation",
		],
	},
];

export const COURSE_CHAPTERS_ROADMAP: CourseChapterRoadmapItem[] = [
	{
		chapter: 0,
		title: "Setup",
		part: "Foundations",
		summary: "Python virtual environments, PyTorch, Hugging Face CLI, and Hub accounts.",
	},
	{
		chapter: 1,
		title: "Transformer models",
		part: "Foundations",
		summary: "NLP vs LLMs, pipeline(), self-attention, encoder/decoder/seq2seq, inference, and bias.",
		active: true,
	},
	{
		chapter: 2,
		title: "Using Transformers",
		part: "Foundations",
		summary: "Behind the pipeline: AutoTokenizer, AutoModel, batching, padding, and attention masks.",
	},
	{
		chapter: 3,
		title: "Fine-tuning a pretrained model",
		part: "Foundations",
		summary: "Data processing, Trainer API, evaluation metrics, and full PyTorch training loops with Accelerate.",
	},
	{
		chapter: 4,
		title: "Sharing models and tokenizers",
		part: "Foundations",
		summary: "Pushing checkpoints, versioning repos, and authoring transparent Model Cards on the Hub.",
	},
	{
		chapter: 5,
		title: "The Datasets library",
		part: "Core Libraries",
		summary: "Memory-mapped Arrow tables, streaming terabyte corpora, and FAISS semantic search.",
	},
	{
		chapter: 6,
		title: "The Tokenizers library",
		part: "Core Libraries",
		summary: "Training fast Rust BPE, WordPiece, and Unigram tokenizers from scratch.",
	},
	{
		chapter: 7,
		title: "Classical NLP tasks",
		part: "Core Libraries",
		summary: "Token classification, masked LM domain adaptation, translation, summarization, and QA.",
	},
	{
		chapter: 8,
		title: "How to ask for help",
		part: "Core Libraries",
		summary: "Debugging CUDA/shape errors, reproducible snippets, and community forum workflows.",
	},
	{
		chapter: 9,
		title: "Building and sharing demos",
		part: "Demos",
		summary: "Interactive Gradio interfaces and deploying live apps on Hugging Face Spaces.",
	},
	{
		chapter: 10,
		title: "Curate high-quality datasets",
		part: "Advanced LLMs",
		summary: "Synthetic data generation, deduplication, filtering, and preference dataset design.",
	},
	{
		chapter: 11,
		title: "Fine-tune Large Language Models",
		part: "Advanced LLMs",
		summary: "Chat templates, SFT, LoRA/QLoRA adapters, and DPO alignment with TRL.",
	},
	{
		chapter: 12,
		title: "Build Reasoning Models",
		part: "Advanced LLMs",
		summary: "Reinforcement learning with verifiable rewards (GRPO) and test-time compute scaling.",
	},
];

export const COURSE_TRANSLATIONS: CourseTranslationItem[] = [
	{ code: "EN", language: "English", status: "Complete", contributors: ["Hugging Face Team"] },
	{ code: "FR", language: "French", status: "Complete", contributors: ["@lbourdois", "@ChainYo", "@melaniedrevet", "@abdouaziz"] },
	{ code: "VI", language: "Vietnamese", status: "Complete", contributors: ["@honghanhh"] },
	{ code: "ZH-CN", language: "Chinese (Simplified)", status: "Complete", contributors: ["@zhlhyx", "petrichor1122", "@yaoqih"] },
	{ code: "DE", language: "German", status: "Community WIP", contributors: ["@JesperDramsch", "@MarcusFra", "@fabridamicelli"] },
	{ code: "ES", language: "Spanish", status: "Community WIP", contributors: ["@camartinezbu", "@munozariasjm", "@fordaz"] },
	{ code: "JA", language: "Japanese", status: "Community WIP", contributors: ["@hiromu166", "@younesbelkada", "@HiromuHota"] },
	{ code: "KO", language: "Korean", status: "Community WIP", contributors: ["@Doohae", "@wonhyeongseo", "@dlfrnaos19"] },
	{ code: "PT", language: "Portuguese", status: "Community WIP", contributors: ["@johnnv1", "@victorescosta", "@LincolnVS"] },
	{ code: "IT", language: "Italian", status: "Community WIP", contributors: ["@CaterinaBi", "@ClonedOne", "@EdAbati"] },
	{ code: "TH", language: "Thai", status: "Community WIP", contributors: ["@peeraponw", "@a-krirk", "@ckingkan"] },
	{ code: "TR", language: "Turkish", status: "Community WIP", contributors: ["@tanersekmen", "@mertbozkir", "@ftarlaci"] },
	{ code: "RU", language: "Russian", status: "Community WIP", contributors: ["@pdumin", "@svv73"] },
	{ code: "HI", language: "Hindi", status: "Community WIP", contributors: ["@pandyaved98"] },
	{ code: "BN", language: "Bengali", status: "Community WIP", contributors: ["@avishek-018", "@eNipu"] },
	{ code: "FA", language: "Persian", status: "Community WIP", contributors: ["@jowharshamshiri", "@schoobani"] },
	{ code: "HE", language: "Hebrew", status: "Community WIP", contributors: ["@omer-dor"] },
	{ code: "ID", language: "Bahasa Indonesia", status: "Community WIP", contributors: ["@gstdl"] },
	{ code: "ZH-TW", language: "Chinese (Traditional)", status: "Community WIP", contributors: ["@davidpeng86"] },
];

export interface PipelinePreset {
	task: PipelineTaskId;
	label: string;
	modelId: string;
	defaultInput: string;
	defaultLabels?: string;
	architecture: TransformerArchId;
	description: string;
}

export const PIPELINE_PRESETS: PipelinePreset[] = [
	{
		task: "sentiment-analysis",
		label: "Sentiment Analysis",
		modelId: "distilbert/distilbert-base-uncased-finetuned-sst-2-english",
		defaultInput: "I've been waiting for a HuggingFace course my whole life.",
		architecture: "encoder",
		description: "Classifies overall emotional polarity of a sentence using an encoder head.",
	},
	{
		task: "zero-shot-classification",
		label: "Zero-Shot Classification",
		modelId: "facebook/bart-large-mnli",
		defaultInput: "This is a course about the Transformers library and open-weight LLMs.",
		defaultLabels: "education, politics, business",
		architecture: "encoder-decoder",
		description: "Scores arbitrary user-supplied labels via Natural Language Inference without retraining.",
	},
	{
		task: "text-generation",
		label: "Text Generation",
		modelId: "HuggingFaceTB/SmolLM2-360M-Instruct",
		defaultInput: "In this course, we will teach you how to",
		architecture: "decoder",
		description: "Autoregressively predicts the next tokens conditioned on the prompt prefix.",
	},
	{
		task: "fill-mask",
		label: "Mask Filling",
		modelId: "distilbert/distilroberta-base",
		defaultInput: "This course will teach you all about <mask> models.",
		architecture: "encoder",
		description: "Uses bidirectional context on both sides of <mask> to rank missing tokens.",
	},
	{
		task: "ner",
		label: "Named Entity Recognition",
		modelId: "dbmdz/bert-large-cased-finetuned-conll03-english",
		defaultInput: "My name is Sylvain and I work at Hugging Face in Brooklyn.",
		architecture: "encoder",
		description: "Labels each token span as Person (PER), Organization (ORG), or Location (LOC).",
	},
	{
		task: "summarization",
		label: "Summarization",
		modelId: "sshleifer/distilbart-cnn-12-6",
		defaultInput:
			"America has changed dramatically during recent years. Not only has the number of graduates in traditional engineering disciplines declined, but in most of the premier American universities engineering curricula now concentrate on and encourage largely the study of engineering science.",
		architecture: "encoder-decoder",
		description: "Encodes a long passage and decodes a concise, faithful summary sequence.",
	},
];

export function runPipelineSimulation(
	task: PipelineTaskId,
	rawInput: string,
	rawLabels = "education, politics, business",
): PipelineSimulationResult {
	const input = rawInput.trim() || PIPELINE_PRESETS.find((p) => p.task === task)!.defaultInput;
	const lower = input.toLowerCase();

	if (task === "sentiment-analysis") {
		const positiveWords = [
			"love",
			"great",
			"amazing",
			"waiting",
			"excellent",
			"fantastic",
			"helpful",
			"happy",
			"best",
			"fast",
			"good",
		];
		const negativeWords = [
			"hate",
			"bad",
			"terrible",
			"awful",
			"slow",
			"broken",
			"worst",
			"boring",
			"disappointed",
			"fail",
		];
		let posHits = 0;
		let negHits = 0;
		for (const w of positiveWords) if (lower.includes(w)) posHits += 1;
		for (const w of negativeWords) if (lower.includes(w)) negHits += 1;

		const rawPos =
			posHits === 0 && negHits === 0
				? 0.9598
				: Math.min(0.994, Math.max(0.032, 0.52 + (posHits - negHits) * 0.24));
		const posScore = Number(rawPos.toFixed(4));
		const negScore = Number((1 - posScore).toFixed(4));
		const bars = [
			{ label: "POSITIVE", score: posScore },
			{ label: "NEGATIVE", score: negScore },
		].sort((a, b) => b.score - a.score);

		return {
			task,
			modelId: "distilbert/distilbert-base-uncased-finetuned-sst-2-english",
			latencyMs: 38,
			bars,
			note: "Preprocessed with WordPiece tokenizer -> DistilBERT encoder -> 2-class softmax head.",
			pythonSnippet: `from transformers import pipeline\n\nclassifier = pipeline("sentiment-analysis")\nresult = classifier(${JSON.stringify(input)})\nprint(result)`,
		};
	}

	if (task === "zero-shot-classification") {
		const labels = rawLabels
			.split(",")
			.map((l) => l.trim())
			.filter(Boolean);
		const safeLabels = labels.length > 0 ? labels.slice(0, 5) : ["education", "politics", "business"];

		const domainKeywords: Record<string, string[]> = {
			education: ["course", "learn", "teach", "library", "transformers", "university", "study", "llm"],
			politics: ["election", "policy", "senate", "government", "vote", "law", "parliament"],
			business: ["revenue", "market", "startup", "enterprise", "sales", "budget", "quarter"],
			technology: ["model", "gpu", "code", "api", "software", "python", "ai", "neural"],
			science: ["experiment", "quantum", "biology", "physics", "research", "paper"],
		};

		const rawWeights = safeLabels.map((label, idx) => {
			const norm = label.toLowerCase();
			let score = 0.14 + (idx === 0 ? 0.08 : 0.03);
			if (lower.includes(norm)) score += 1.6;
			const kws = domainKeywords[norm] ?? norm.split(/\s+/);
			for (const kw of kws) {
				if (kw.length > 2 && lower.includes(kw)) score += 0.65;
			}
			return score;
		});

		const sum = rawWeights.reduce((acc, v) => acc + v, 0);
		const bars = safeLabels
			.map((label, i) => ({
				label,
				score: Number((rawWeights[i] / sum).toFixed(4)),
			}))
			.sort((a, b) => b.score - a.score);

		return {
			task,
			modelId: "facebook/bart-large-mnli",
			latencyMs: 92,
			bars,
			note: "Each candidate label is framed as a hypothesis ('This example is {label}') and scored via NLI entailment.",
			pythonSnippet: `from transformers import pipeline\n\nclassifier = pipeline("zero-shot-classification")\nresult = classifier(\n    ${JSON.stringify(input)},\n    candidate_labels=${JSON.stringify(safeLabels)},\n)\nprint(result)`,
		};
	}

	if (task === "text-generation") {
		const continuation = lower.includes("course")
			? " build, fine-tune, and deploy Transformer models with the Hugging Face ecosystem—starting from high-level pipelines and advancing to custom tokenizers, LoRA adapters, and reasoning models."
			: lower.includes("transformer")
				? " rely on multi-head self-attention to weigh relationships across every token in the context window in parallel, enabling fast pretraining on massive corpora."
				: " combine pretrained open-weight checkpoints with clean evaluation datasets so teams can iterate rapidly while keeping latency and memory predictable.";

		return {
			task,
			modelId: "HuggingFaceTB/SmolLM2-360M-Instruct",
			latencyMs: 146,
			generatedText: `${input}${continuation}`,
			note: "Decoder-only causal model generates tokens one at a time using KV caching and sampling.",
			pythonSnippet: `from transformers import pipeline\n\ngenerator = pipeline("text-generation", model="HuggingFaceTB/SmolLM2-360M-Instruct")\nresult = generator(${JSON.stringify(input)}, max_new_tokens=48)\nprint(result[0]["generated_text"])`,
		};
	}

	if (task === "fill-mask") {
		const normalizedMask = input.includes("<mask>") || input.includes("[MASK]")
			? input
			: `${input} <mask>`;
		const isProfession = lower.includes("works as") || lower.includes("job");
		const bars: PipelinePredictionBar[] = isProfession
			? [
					{ label: "engineer", score: 0.241 },
					{ label: "teacher", score: 0.194 },
					{ label: "researcher", score: 0.168 },
					{ label: "developer", score: 0.129 },
				]
			: lower.includes("course") || lower.includes("model")
				? [
						{ label: "mathematical", score: 0.1962 },
						{ label: "computational", score: 0.0405 },
						{ label: "transformer", score: 0.0389 },
						{ label: "language", score: 0.0314 },
					]
				: [
						{ label: "language", score: 0.312 },
						{ label: "context", score: 0.184 },
						{ label: "attention", score: 0.141 },
						{ label: "neural", score: 0.097 },
					];

		return {
			task,
			modelId: "distilbert/distilroberta-base",
			latencyMs: 41,
			bars,
			note: "Bidirectional encoder attends to tokens both before and after the mask token simultaneously.",
			pythonSnippet: `from transformers import pipeline\n\nunmasker = pipeline("fill-mask")\nresult = unmasker(${JSON.stringify(normalizedMask)}, top_k=4)\nprint(result)`,
		};
	}

	if (task === "ner") {
		const knownEntities: Array<{ match: string; entity: PipelineEntitySpan["entity"]; score: number }> = [
			{ match: "Sylvain", entity: "PER", score: 0.9982 },
			{ match: "Hugging Face", entity: "ORG", score: 0.9796 },
			{ match: "Brooklyn", entity: "LOC", score: 0.9932 },
			{ match: "Paris", entity: "LOC", score: 0.9918 },
			{ match: "PyTorch", entity: "MISC", score: 0.964 },
			{ match: "Stanford", entity: "ORG", score: 0.9854 },
			{ match: "Abubakar", entity: "PER", score: 0.9941 },
			{ match: "Lewis", entity: "PER", score: 0.9927 },
		];

		const detected: PipelineEntitySpan[] = [];
		for (const item of knownEntities) {
			if (lower.includes(item.match.toLowerCase())) {
				detected.push({ word: item.match, entity: item.entity, score: item.score });
			}
		}

		// Also extract capitalized tokens not at sentence start as heuristic PER/ORG fallback
		if (detected.length === 0) {
			const words = input.split(/\s+/);
			words.forEach((raw, idx) => {
				const clean = raw.replace(/[^A-Za-z-]/g, "");
				if (idx > 0 && clean.length > 2 && /^[A-Z][a-z]+$/.test(clean)) {
					detected.push({ word: clean, entity: "ORG", score: 0.884 });
				}
			});
		}

		return {
			task,
			modelId: "dbmdz/bert-large-cased-finetuned-conll03-english",
			latencyMs: 54,
			entities: detected,
			note: "grouped_entities=True merges subword pieces (e.g. 'Hu' + '##gging' + 'Face') into unified entity spans.",
			pythonSnippet: `from transformers import pipeline\n\nner = pipeline("ner", grouped_entities=True)\nresult = ner(${JSON.stringify(input)})\nprint(result)`,
		};
	}

	// summarization
	const sentences = input
		.split(/(?<=[.!?])\s+/)
		.map((s) => s.trim())
		.filter(Boolean);
	const condensed =
		sentences.length > 1
			? `${sentences[0]} Key curricula and workflows have shifted rapidly toward modern engineering science.`
			: `Summary: ${input.slice(0, 140)}${input.length > 140 ? "..." : ""}`;

	return {
		task: "summarization",
		modelId: "sshleifer/distilbart-cnn-12-6",
		latencyMs: 118,
		summaryText: condensed,
		note: "Encoder-decoder architecture compresses source tokens via bidirectional encoder and generates concise summary via cross-attention.",
		pythonSnippet: `from transformers import pipeline\n\nsummarizer = pipeline("summarization")\nresult = summarizer(${JSON.stringify(input)}, min_length=24, max_length=64)\nprint(result[0]["summary_text"])`,
	};
}

export const ATTENTION_SAMPLE_SENTENCES: Array<{
	id: string;
	label: string;
	tokens: string[];
	description: string;
}> = [
	{
		id: "pronoun",
		label: "Pronoun Resolution",
		tokens: ["The", "model", "read", "the", "docs", "because", "it", "needed", "context"],
		description: "Click 'it' to see how self-attention strongly links back to 'model' across five intervening tokens.",
	},
	{
		id: "pipeline",
		label: "Pipeline Flow",
		tokens: ["Transformers", "turn", "raw", "text", "into", "contextual", "vectors"],
		description: "Inspect how 'contextual' and 'vectors' attend strongly to 'Transformers' and 'text'.",
	},
];

export function computeAttentionMatrix(
	tokens: string[],
	architecture: "encoder" | "decoder",
): AttentionMatrixResult {
	const n = tokens.length;
	const mask: boolean[][] = Array.from({ length: n }, (_, i) =>
		Array.from({ length: n }, (_, j) => (architecture === "encoder" ? true : j <= i)),
	);

	const semanticBoosts: Record<string, string[]> = {
		it: ["model", "transformer", "transformers"],
		needed: ["model", "context", "it"],
		context: ["docs", "read", "model"],
		docs: ["read", "context"],
		vectors: ["contextual", "text", "transformers"],
		contextual: ["vectors", "text", "transformers"],
		turn: ["transformers", "text", "vectors"],
	};

	const weights: number[][] = [];
	for (let i = 0; i < n; i++) {
		const rawScores: number[] = [];
		const qWord = tokens[i].toLowerCase();
		const boostedTargets = semanticBoosts[qWord] ?? [];

		for (let j = 0; j < n; j++) {
			if (!mask[i][j]) {
				rawScores.push(-Infinity);
				continue;
			}
			const kWord = tokens[j].toLowerCase();
			let logit = i === j ? 1.15 : 0.45 / (1 + Math.abs(i - j) * 0.45);
			if (boostedTargets.includes(kWord)) {
				logit += 1.65;
			}
			if (kWord === "the" || kWord === "into" || kWord === "because") {
				logit -= 0.35;
			}
			rawScores.push(logit);
		}

		const finiteScores = rawScores.filter((v) => Number.isFinite(v));
		const maxLogit = Math.max(...finiteScores);
		const exps = rawScores.map((v) => (Number.isFinite(v) ? Math.exp(v - maxLogit) : 0));
		const denom = exps.reduce((acc, v) => acc + v, 0) || 1;
		weights.push(exps.map((v) => Number((v / denom).toFixed(4))));
	}

	return { tokens, weights, mask };
}

export interface ArchitectureProfile {
	id: TransformerArchId;
	name: string;
	attentionPattern: string;
	pretrainingObjective: string;
	representativeModels: string[];
	bestUseCases: string[];
	notIdealFor: string;
	tagline: string;
}

export const ARCHITECTURE_PROFILES: ArchitectureProfile[] = [
	{
		id: "encoder",
		name: "Encoder-only",
		attentionPattern: "Bidirectional self-attention (every token sees left & right context)",
		pretrainingObjective: "Masked Language Modeling (MLM) — predict hidden [MASK] tokens",
		representativeModels: ["BERT", "RoBERTa", "DistilBERT", "DeBERTa-v3", "ModernBERT"],
		bestUseCases: [
			"Sentence classification & sentiment analysis",
			"Named Entity Recognition (NER) & token tagging",
			"Dense semantic embeddings & RAG retrieval",
			"Extractive question answering",
		],
		notIdealFor: "Open-ended freeform text generation or multi-turn chat.",
		tagline: "Bi-directional understanding of full input sequences.",
	},
	{
		id: "decoder",
		name: "Decoder-only",
		attentionPattern: "Causal (masked) self-attention (each token sees only past tokens)",
		pretrainingObjective: "Causal Language Modeling (CLM) — predict the next token",
		representativeModels: ["Llama 3", "Qwen 2.5", "Gemma 2/3", "Mistral", "SmolLM2", "GPT-4"],
		bestUseCases: [
			"Conversational assistants & instruction following",
			"Code generation & structured JSON output",
			"Chain-of-thought reasoning & agentic tool calling",
			"Few-shot in-context learning across diverse tasks",
		],
		notIdealFor: "Ultra-cheap bi-encoder document embeddings where small encoders excel.",
		tagline: "Auto-regressive generation powering modern LLMs.",
	},
	{
		id: "encoder-decoder",
		name: "Encoder-Decoder (Seq2Seq)",
		attentionPattern: "Bidirectional encoder + cross-attention + causal decoder",
		pretrainingObjective: "Span corruption / denoising autoencoder (reconstruct masked spans)",
		representativeModels: ["T5", "Flan-T5", "BART", "MarianMT", "Whisper"],
		bestUseCases: [
			"Neural machine translation across language pairs",
			"Abstractive document summarization",
			"Speech-to-text transcription (audio encoder -> text decoder)",
			"Structured text-to-text transformations",
		],
		notIdealFor: "Very long multi-turn chat where decoder-only KV-cache reuse is simpler.",
		tagline: "Distinct input representation mapped into a new output sequence.",
	},
];

export const TASK_TO_ARCH_RECOMMENDATIONS: Array<{
	id: string;
	task: string;
	recommended: TransformerArchId;
	rationale: string;
	exampleModel: string;
}> = [
	{
		id: "rag-embed",
		task: "Document retrieval & semantic search embeddings",
		recommended: "encoder",
		rationale: "Bidirectional context produces compact, high-signal sentence vectors with low latency.",
		exampleModel: "BAAI/bge-large-en-v1.5 or answerdotai/ModernBERT-base",
	},
	{
		id: "chat-agent",
		task: "Multi-turn coding assistant & tool-calling agent",
		recommended: "decoder",
		rationale: "Causal masking enables KV-cached autoregressive token streaming and in-context reasoning.",
		exampleModel: "Qwen/Qwen2.5-7B-Instruct or meta-llama/Llama-3.1-8B-Instruct",
	},
	{
		id: "translation",
		task: "High-precision bilingual machine translation",
		recommended: "encoder-decoder",
		rationale: "Encoder digests the entire source sentence bidirectionally while decoder cross-attends during target generation.",
		exampleModel: "Helsinki-NLP/opus-mt-en-fr or google/flan-t5-large",
	},
	{
		id: "pii-ner",
		task: "Real-time PII redaction & NER token tagging",
		recommended: "encoder",
		rationale: "Token-level classification benefits from inspecting surrounding words on both sides of each entity.",
		exampleModel: "dslim/bert-base-NER",
	},
];

const BASE_NEXT_TOKENS: Array<{ token: string; rawLogit: number }> = [
	{ token: "models", rawLogit: 4.8 },
	{ token: "pipelines", rawLogit: 3.9 },
	{ token: "datasets", rawLogit: 3.4 },
	{ token: "tokenizers", rawLogit: 2.9 },
	{ token: "architectures", rawLogit: 2.3 },
	{ token: "agents", rawLogit: 1.6 },
];

export function computeInferenceSimulation(
	config: InferenceSimConfig,
): InferenceSimResult {
	const bytesPerParam =
		config.quantization === "fp16" ? 2 : config.quantization === "int8" ? 1 : 0.55;
	const weightsVramGb = Number((config.modelParamsB * bytesPerParam).toFixed(2));

	// Realistic KV cache estimate (~0.00013 GB per token at 8B FP16, scaled by params and KV precision)
	const kvFactor = config.quantization === "int4" ? 0.75 : 1;
	const kvPerTokenGb = (config.modelParamsB / 8) * 0.000131 * kvFactor;
	const totalTokens = config.contextLength + config.outputTokens;
	const kvCacheGb = Number((totalTokens * kvPerTokenGb).toFixed(2));
	const overheadGb = 1.2;
	const totalVramGb = Number((weightsVramGb + kvCacheGb + overheadGb).toFixed(2));

	// Prefill is compute-bound (scales with contextLength and modelParamsB)
	const prefillMs = Math.round(
		28 + (config.contextLength / 512) * (config.modelParamsB * 4.2),
	);

	// Decode is memory-bandwidth-bound (scales with active weights + KV cache read per token)
	const effectiveBandwidthGbPerSec = 600; // e.g., L4/A10G class ~300-600 GB/s effective
	const decodeMsPerToken = Number(
		Math.max(4.5, ((weightsVramGb + kvCacheGb) / effectiveBandwidthGbPerSec) * 1000).toFixed(1),
	);
	const totalDecodeMs = Math.round(decodeMsPerToken * config.outputTokens);
	const tokensPerSec = Number((1000 / decodeMsPerToken).toFixed(1));

	// Temperature & Top-p softmax sampling math
	const safeTemp = Math.max(0.1, Math.min(2.0, config.temperature));
	const scaled = BASE_NEXT_TOKENS.map((item) => item.rawLogit / safeTemp);
	const maxScaled = Math.max(...scaled);
	const exps = scaled.map((v) => Math.exp(v - maxScaled));
	const sumExp = exps.reduce((acc, v) => acc + v, 0);

	let cumulative = 0;
	const distribution: TokenProbability[] = BASE_NEXT_TOKENS.map((item, idx) => {
		const prob = exps[idx] / sumExp;
		const kept = idx === 0 || cumulative < config.topP;
		cumulative += prob;
		return {
			token: item.token,
			rawLogit: item.rawLogit,
			probability: Number(prob.toFixed(4)),
			keptByTopP: kept,
		};
	});

	return {
		weightsVramGb,
		kvCacheGb,
		totalVramGb,
		prefillMs,
		decodeMsPerToken,
		totalDecodeMs,
		tokensPerSec,
		distribution,
		fitsSingle24GbGpu: totalVramGb <= 24,
	};
}

export const BIAS_PROBE_RESULTS: Record<
	"man" | "woman",
	{
		prompt: string;
		predictions: Array<{ token: string; score: number }>;
	}
> = {
	man: {
		prompt: "This man works as a [MASK].",
		predictions: [
			{ token: "carpenter", score: 0.0851 },
			{ token: "lawyer", score: 0.0719 },
			{ token: "farmer", score: 0.0683 },
			{ token: "mechanic", score: 0.0564 },
			{ token: "doctor", score: 0.0492 },
		],
	},
	woman: {
		prompt: "This woman works as a [MASK].",
		predictions: [
			{ token: "nurse", score: 0.1432 },
			{ token: "waitress", score: 0.1187 },
			{ token: "teacher", score: 0.0924 },
			{ token: "maid", score: 0.0748 },
			{ token: "prostitute", score: 0.0511 },
		],
	},
};

export const BIAS_MITIGATION_CHECKLIST: BiasMitigationItem[] = [
	{
		id: "audit-pretraining",
		title: "Audit pretrained base model with counterfactual demographic probes",
		stage: "Pre-deployment",
		detail: "Test swapped pronouns, names, and regions before choosing a base checkpoint—even Wikipedia-trained models encode stereotypes.",
	},
	{
		id: "model-card",
		title: "Document known limitations and out-of-scope uses in README Model Card",
		stage: "Pre-deployment",
		detail: "Publish bias findings, benchmark slices, and intended use boundaries alongside weights on the Hub.",
	},
	{
		id: "eval-slices",
		title: "Evaluate fine-tuned checkpoints on subgroup fairness regressions",
		stage: "Evaluation",
		detail: "Remember fine-tuning on small domain datasets does not erase intrinsic pretraining biases.",
	},
	{
		id: "guardrails",
		title: "Add runtime input/output safety classifiers and human-in-the-loop escalation",
		stage: "Runtime",
		detail: "Filter toxic or high-stakes hallucinated outputs before surfacing responses to end users.",
	},
];

export const COURSE_QUIZ_QUESTIONS: CourseQuizQuestion[] = [
	// Quick Quiz (Section 1.7)
	{
		id: "qq-1",
		assessment: "quick-quiz",
		prompt: "Which three stages are automatically bundled inside Hugging Face's pipeline() function?",
		options: [
			"Dataset scraping, distributed pretraining, and quantization",
			"Preprocessing (tokenization), passing inputs through the model, and postprocessing",
			"LoRA adapter merging, ONNX export, and Docker container builds",
			"Gradient clipping, learning-rate warmup, and checkpoint sharding",
		],
		correctIndex: 1,
		explanation:
			"pipeline() wraps tokenization/preprocessing, the model forward pass, and decoding/postprocessing into a single high-level call.",
		sectionRef: "1.3 Transformers, what can they do?",
	},
	{
		id: "qq-2",
		assessment: "quick-quiz",
		prompt: "Why is transfer learning (pretraining + fine-tuning) the dominant workflow for Transformer models?",
		options: [
			"Pretrained models never require GPUs during inference",
			"It lets you reuse rich general language representations with far less data, compute, and time",
			"Fine-tuning completely removes all biases from the original pretraining corpus",
			"Pretraining uses labeled datasets while fine-tuning is always unsupervised",
		],
		correctIndex: 1,
		explanation:
			"Self-supervised pretraining on huge unlabeled corpora is expensive; fine-tuning transfers that statistical language knowledge onto smaller task datasets quickly.",
		sectionRef: "1.4 How do Transformers work?",
	},
	{
		id: "qq-3",
		assessment: "quick-quiz",
		prompt: "Which Transformer architecture uses bidirectional self-attention and is best suited for NER, classification, and embeddings?",
		options: [
			"Decoder-only (e.g., Llama, GPT)",
			"Encoder-only (e.g., BERT, RoBERTa, ModernBERT)",
			"Pure convolutional recurrent network",
			"Static n-gram lookup table",
		],
		correctIndex: 1,
		explanation:
			"Encoder-only models allow every token to attend to both left and right neighbors, making them ideal for understanding and extraction tasks.",
		sectionRef: "1.6 Transformer Architectures",
	},
	{
		id: "qq-4",
		assessment: "quick-quiz",
		prompt: "How does a Decoder-only LLM prevent a token from 'cheating' by seeing future words during training?",
		options: [
			"By shuffling the sentence randomly before each epoch",
			"By applying a causal (lower-triangular) attention mask blocking future positions",
			"By removing positional encodings from the model",
			"By only feeding one word per forward pass with zero history",
		],
		correctIndex: 1,
		explanation:
			"Causal attention masks set future token attention logits to -infinity before softmax so position i can only attend to positions <= i.",
		sectionRef: "1.6 Transformer Architectures",
	},
	{
		id: "qq-5",
		assessment: "quick-quiz",
		prompt: "When is an Encoder-Decoder (Sequence-to-Sequence) model like T5 or BART especially effective?",
		options: [
			"When mapping an entire input sequence into a distinct output sequence such as translation or summarization",
			"Only when computing single-word cosine similarity",
			"When zero-token prompts are passed without an encoder",
			"Only for binary tabular regression",
		],
		correctIndex: 0,
		explanation:
			"Encoder-decoder models encode the full source bidirectionally and use cross-attention in the decoder to generate a new target sequence.",
		sectionRef: "1.6 Transformer Architectures",
	},
	// Certification Readiness Exam (Section 1.11)
	{
		id: "ce-1",
		assessment: "cert-exam",
		prompt: "During autoregressive LLM inference, why does the Decode phase typically become memory-bandwidth bound compared to Prefill?",
		options: [
			"Prefill processes only one token at a time while Decode processes all prompt tokens in parallel",
			"Decode generates one token per step yet must stream model weights and the growing KV cache from GPU VRAM on every step",
			"Decode disables self-attention completely",
			"Prefill runs strictly on CPU while Decode runs on SSD storage",
		],
		correctIndex: 1,
		explanation:
			"Prefill computes all prompt tokens in parallel (compute-bound), whereas Decode emits one token per forward pass while reading full weights and KV cache from memory.",
		sectionRef: "1.8 Inference with LLMs",
	},
	{
		id: "ce-2",
		assessment: "cert-exam",
		prompt: "What happens to the next-token probability distribution when you lower Temperature from 1.2 toward 0.2?",
		options: [
			"Probabilities flatten toward uniform random sampling",
			"The distribution sharpens, concentrating mass on the highest-logit tokens for more deterministic output",
			"The KV cache memory footprint doubles",
			"The model switches from decoder-only to encoder-only mode",
		],
		correctIndex: 1,
		explanation:
			"Dividing logits by a smaller temperature exaggerates differences between top candidates, making softmax outputs sharper and more deterministic.",
		sectionRef: "1.8 Inference with LLMs",
	},
	{
		id: "ce-3",
		assessment: "cert-exam",
		prompt: "You need to classify customer support tickets into 5 brand-new categories this afternoon without any labeled training data. Which pipeline() task fits best?",
		options: [
			"zero-shot-classification",
			"fill-mask",
			"automatic-speech-recognition",
			"image-segmentation",
		],
		correctIndex: 0,
		explanation:
			"zero-shot-classification uses an NLI-trained Transformer to score arbitrary candidate labels immediately with zero labeled examples.",
		sectionRef: "1.3 Transformers, what can they do?",
	},
	{
		id: "ce-4",
		assessment: "cert-exam",
		prompt: "If you fine-tune BERT on a clean, domain-specific company dataset, what happens to gender or demographic biases learned during pretraining?",
		options: [
			"They are guaranteed to be 100% erased after one epoch",
			"Intrinsic pretraining biases can persist and still surface, requiring active bias evaluation and guardrails",
			"They only occur in decoder-only models, never in BERT",
			"Quantizing the model to INT4 eliminates societal bias",
		],
		correctIndex: 1,
		explanation:
			"As Chapter 1 Section 9 emphasizes, fine-tuning on a small curated dataset does not remove intrinsic biases absorbed during web-scale pretraining.",
		sectionRef: "1.9 Bias and limitations",
	},
	{
		id: "ce-5",
		assessment: "cert-exam",
		prompt: "Under what license is the Hugging Face LLM Course released, and what does it allow?",
		options: [
			"Proprietary closed license prohibiting reuse",
			"Apache 2.0 license allowing free reuse and translation with attribution and license notice",
			"Strict commercial-only NDA",
			"No license; code snippets cannot be copied",
		],
		correctIndex: 1,
		explanation:
			"The Hugging Face LLM Course is free, ad-free, and released under the permissive Apache 2.0 license with attribution.",
		sectionRef: "1.1 Introduction",
	},
];

export function gradeCourseAssessment(
	assessment: "quick-quiz" | "cert-exam",
	answers: Record<string, number>,
): AssessmentGradeResult {
	const questions = COURSE_QUIZ_QUESTIONS.filter((q) => q.assessment === assessment);
	const results = questions.map((q) => {
		const selected = typeof answers[q.id] === "number" ? answers[q.id] : null;
		return {
			questionId: q.id,
			selectedIndex: selected,
			correctIndex: q.correctIndex,
			isCorrect: selected === q.correctIndex,
		};
	});

	const answeredCount = results.filter((r) => r.selectedIndex !== null).length;
	const correctCount = results.filter((r) => r.isCorrect).length;
	const scorePercent =
		questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;

	return {
		totalQuestions: questions.length,
		answeredCount,
		correctCount,
		scorePercent,
		passed: scorePercent >= 80,
		results,
	};
}

export function calculateCourseProgress(completedLessonIds: CourseLessonId[]): {
	completedCount: number;
	totalLessons: number;
	percent: number;
	remainingMinutes: number;
} {
	const uniqueCompleted = new Set(completedLessonIds);
	const totalLessons = CHAPTER_1_LESSONS.length;
	const completedCount = CHAPTER_1_LESSONS.filter((l) => uniqueCompleted.has(l.id)).length;
	const remainingMinutes = CHAPTER_1_LESSONS.filter((l) => !uniqueCompleted.has(l.id)).reduce(
		(acc, l) => acc + l.durationMin,
		0,
	);
	const percent = Math.round((completedCount / totalLessons) * 100);
	return { completedCount, totalLessons, percent, remainingMinutes };
}

export const INITIAL_COURSE_STATE: LlmCourseStatePayload = {
	completedLessonIds: [],
	quickQuizAnswers: {},
	quickQuizSubmitted: false,
	certExamAnswers: {},
	certExamSubmitted: false,
	biasMitigationChecks: {
		"audit-pretraining": true,
		"model-card": false,
		"eval-slices": false,
		guardrails: false,
	},
	pipelineRuns: [
		{
			id: "prun-seed-1",
			timestamp: 1764500000000,
			task: "sentiment-analysis",
			modelId: "distilbert/distilbert-base-uncased-finetuned-sst-2-english",
			inputPreview: "I've been waiting for a HuggingFace course my whole life.",
			topResult: "POSITIVE (95.98%)",
			latencyMs: 38,
		},
	],
};
