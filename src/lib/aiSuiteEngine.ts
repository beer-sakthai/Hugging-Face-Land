export const AI_SUITE_MODELS = {
	editableLayers: "gemini-nano-banana-3",
	decisions: "gemini-decision-1",
	documentAnalysis: "gemini-4-hydrogen",
	embeddings: "gemini-embedding-2",
} as const;

export const SUPPORTED_DOC_MIME_MAP: Record<string, string> = {
	".pdf": "application/pdf",
	".docx":
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	".xlsx":
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	".pptx":
		"application/vnd.openxmlformats-officedocument.presentationml.presentation",
};

export const ALLOWED_DOC_MIME_TYPES = new Set<string>(
	Object.values(SUPPORTED_DOC_MIME_MAP),
);

export const ALLOWED_SEARCH_MEDIA_MIME_TYPES = new Set<string>([
	"image/png",
	"image/jpeg",
	"image/webp",
	"audio/mpeg",
	"audio/mp3",
	"audio/wav",
	"audio/ogg",
	"audio/webm",
	"audio/mp4",
]);

export const MAX_DOC_FILE_BYTES = 15 * 1024 * 1024; // 15 MB raw
export const MAX_SEARCH_MEDIA_BYTES = 8 * 1024 * 1024; // 8 MB raw

export const DECISION_KEY_REGEX = /^[A-Za-z0-9_-]{1,64}$/;

export function isValidDecisionQuestionKey(key: string): boolean {
	return DECISION_KEY_REGEX.test(key);
}

export function resolveSupportedDocMimeType(
	fileName: string,
	providedMimeType?: string,
): string | null {
	const normalizedMime = (providedMimeType ?? "").trim().toLowerCase();
	if (ALLOWED_DOC_MIME_TYPES.has(normalizedMime)) {
		return normalizedMime;
	}
	const lowerName = fileName.trim().toLowerCase();
	for (const [ext, mime] of Object.entries(SUPPORTED_DOC_MIME_MAP)) {
		if (lowerName.endsWith(ext)) {
			return mime;
		}
	}
	return null;
}

export function estimateBase64ByteLength(base64: string): number {
	const cleaned = base64.trim().replace(/\s+/g, "");
	if (!cleaned) return 0;
	let padding = 0;
	if (cleaned.endsWith("==")) padding = 2;
	else if (cleaned.endsWith("=")) padding = 1;
	return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

export function isValidBase64Payload(base64: string): boolean {
	const cleaned = base64.trim().replace(/\s+/g, "");
	if (!cleaned || cleaned.length % 4 !== 0) return false;
	return /^[A-Za-z0-9+/]+={0,2}$/.test(cleaned);
}

export function computeCosineSimilarity(
	a: readonly number[],
	b: readonly number[],
): number {
	if (a.length === 0 || a.length !== b.length) {
		return 0;
	}
	let dot = 0;
	let normA = 0;
	let normB = 0;
	for (let i = 0; i < a.length; i++) {
		const va = a[i];
		const vb = b[i];
		dot += va * vb;
		normA += va * va;
		normB += vb * vb;
	}
	const denom = Math.sqrt(normA) * Math.sqrt(normB);
	if (denom === 0 || !Number.isFinite(denom)) {
		return 0;
	}
	const raw = dot / denom;
	return Math.max(-1, Math.min(1, raw));
}

export interface SemanticCorpusItem {
	id: string;
	title: string;
	category: string;
	text: string;
}

export interface RankedSemanticMatch extends SemanticCorpusItem {
	similarity: number;
	scorePercent: number;
	rank: number;
}

export function rankByCosineSimilarity(
	queryVector: readonly number[],
	items: ReadonlyArray<SemanticCorpusItem & { vector: readonly number[] }>,
	topK = items.length,
): RankedSemanticMatch[] {
	const scored = items.map((item) => {
		const similarity = computeCosineSimilarity(queryVector, item.vector);
		const scorePercent = Math.round(Math.max(0, similarity) * 1000) / 10;
		return {
			id: item.id,
			title: item.title,
			category: item.category,
			text: item.text,
			similarity: Math.round(similarity * 10000) / 10000,
			scorePercent,
			rank: 0,
		};
	});

	scored.sort((x, y) => {
		if (y.similarity !== x.similarity) return y.similarity - x.similarity;
		return x.id.localeCompare(y.id);
	});

	return scored.slice(0, Math.max(1, topK)).map((item, idx) => ({
		...item,
		rank: idx + 1,
	}));
}

export interface DecisionNoulQuestion {
	type: "noul";
	instructions: string;
	criteria?: {
		true_description?: string;
		false_description?: string;
	};
}

export interface DecisionChoiceQuestion {
	type: "choice";
	instructions: string;
	criteria: Record<string, string>;
}

export interface DecisionScoreQuestion {
	type: "score";
	instructions: string;
	criteria: string[];
}

export type DecisionQuestionSpec =
	| DecisionNoulQuestion
	| DecisionChoiceQuestion
	| DecisionScoreQuestion;

export interface DecisionPreset {
	id: string;
	label: string;
	description: string;
	sampleInput: string;
	questions: Record<string, DecisionQuestionSpec>;
}

export const DECISION_PRESETS: DecisionPreset[] = [
	{
		id: "release-triage",
		label: "Release & Incident Triage",
		description:
			"Run a yes/no blocker check, route ownership, and score severity in a single calibrated pass.",
		sampleInput:
			"Canary rollout for auth-token-signer hit 3.4% 502 responses in us-east-1 after rotating the JWKS cache key. Workaround exists by pinning clients to v2.14, but checkout latency spiked by 480ms.",
		questions: {
			blocks_release: {
				type: "noul",
				instructions:
					"Does this incident require halting the production release immediately?",
				criteria: {
					true_description:
						"Active user-facing errors, security exposure, or major latency degradation.",
					false_description:
						"Cosmetic issue, isolated log noise, or non-production warning.",
				},
			},
			owner_team: {
				type: "choice",
				instructions: "Which engineering team should own the immediate mitigation?",
				criteria: {
					security_auth: "Token signing, JWKS rotation, auth gateways, and IAM.",
					data_pipeline: "ETL jobs, schemas, warehouse parity, and queues.",
					frontend_web: "UI rendering, browser state, and client bundles.",
					infrastructure: "Cluster networking, nodes, and compute capacity.",
					other: "Any incident outside these four domains.",
				},
			},
			severity_rubric: {
				type: "score",
				instructions: "Rate the operational severity of this incident.",
				criteria: [
					"SEV-4: Cosmetic or internal warning with zero user impact.",
					"SEV-3: Minor degradation with an easy self-service workaround.",
					"SEV-2: Material error rate or latency spike affecting live traffic.",
					"SEV-1: Full outage or critical security breach with no workaround.",
				],
			},
		},
	},
	{
		id: "support-routing",
		label: "Customer Support Routing",
		description:
			"Detect hardware defects, select the resolution workflow, and estimate churn risk.",
		sampleInput:
			"Order #8821 (Gold tier): Audio cuts out on the left earcup after two days of use. Fix it today or I am cancelling my subscription.",
		questions: {
			is_defect: {
				type: "noul",
				instructions: "Does the customer message describe a product defect?",
				criteria: {
					true_description: "Hardware or software malfunction in the delivered product.",
					false_description: "Preference, sizing, shipping delay, or billing question.",
				},
			},
			next_action: {
				type: "choice",
				instructions: "What is the best resolution workflow for this ticket?",
				criteria: {
					instant_refund: "Immediate refund without return for clear low-cost fault.",
					replacement_shipment: "Ship replacement unit and collect faulty hardware.",
					troubleshooting_flow: "Guide customer through self-service reset steps.",
					human_escalation: "Escalate immediately to senior retention specialist.",
				},
			},
			churn_risk: {
				type: "score",
				instructions: "How likely is the customer to churn if unresolved today?",
				criteria: [
					"No churn signal",
					"Mild frustration",
					"Mentions switching to alternatives",
					"Explicitly threatens to cancel",
				],
			},
		},
	},
	{
		id: "model-governance",
		label: "Model Card Compliance Gate",
		description:
			"Evaluate whether a model release note is safe to publish, assign license track, and score documentation completeness.",
		sampleInput:
			"Fine-tuned Qwen2.5-7B-Instruct on internal support transcripts with QLoRA r=16. Exported to safetensors. Benchmark scores included, but PII redaction audit and Apache-2.0 attribution notice are still pending review.",
		questions: {
			ready_to_publish: {
				type: "noul",
				instructions:
					"Is this model checkpoint ready to be published publicly right now?",
				criteria: {
					true_description:
						"All safety, privacy, licensing, and evaluation checks are complete.",
					false_description:
						"Missing PII audits, pending license verification, or incomplete safety checks.",
				},
			},
			release_track: {
				type: "choice",
				instructions: "Which publication track fits this checkpoint?",
				criteria: {
					public_hub: "Cleared for public Hugging Face Hub release.",
					private_org: "Restricted to internal organization endpoints only.",
					hold_compliance: "Hold in staging until privacy and license audits finish.",
					other: "Does not fit standard release tracks.",
				},
			},
			doc_readiness: {
				type: "score",
				instructions: "How complete is the model card documentation?",
				criteria: [
					"Stub only: missing dataset, training, and safety details.",
					"Partial: training and metrics present, missing privacy or license sign-off.",
					"Production-ready: metrics, limitations, license, and safety audits verified.",
				],
			},
		},
	},
];

export const DEFAULT_SEMANTIC_CORPUS: SemanticCorpusItem[] = [
	{
		id: "hf-transformers",
		title: "Transformers & Safetensors Inference",
		category: "Core Runtime",
		text: "Load pretrained LLMs, vision transformers, and multimodal checkpoints safely using zero-copy safetensors weights with KV-cache optimization.",
	},
	{
		id: "hf-trl-qlora",
		title: "TRL SFT / DPO / GRPO + QLoRA",
		category: "Fine-Tuning",
		text: "Memory-efficient 4-bit NF4 QLoRA adapter training on L4 or A100 GPUs using SFTTrainer, DPOTrainer, and preference alignment pipelines.",
	},
	{
		id: "hf-tei-embeddings",
		title: "Text Embeddings Inference (TEI) & Rerankers",
		category: "Retrieval & Search",
		text: "High-throughput dense vector indexing, flash-attention batching, and semantic cosine-similarity retrieval for RAG search applications.",
	},
	{
		id: "hf-diffusers",
		title: "Diffusers Visual & Layered Asset Generation",
		category: "Creative Media",
		text: "Generate studio product visuals, illustrations, transparent cutouts, and design system assets with controllable conditioning.",
	},
	{
		id: "hf-datasets-parquet",
		title: "Datasets Streaming & Parquet Curation",
		category: "Data Engineering",
		text: "Zero-copy Arrow and Parquet streaming splits for deduplication, PII scrubbing, tokenization, and deterministic evaluation benchmarks.",
	},
	{
		id: "patchline-canary-secops",
		title: "Automated CVE Canary & SecOps Gate",
		category: "Security & Ops",
		text: "Orchestrate immutable container patches across production clusters with canary soak metrics, approval gates, and instant rollback.",
	},
];

export const SAMPLE_EDITABLE_LAYERED_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 500" width="800" height="500">
  <g id="layer-backdrop" data-layer-name="Obsidian Backdrop">
    <rect x="0" y="0" width="800" height="500" rx="24" fill="#0b0c10" />
    <circle cx="640" cy="110" r="170" fill="#2c2416" opacity="0.55" />
    <circle cx="150" cy="410" r="140" fill="#192130" opacity="0.5" />
  </g>
  <g id="layer-grid-card" data-layer-name="Architecture Card">
    <rect x="72" y="76" width="656" height="348" rx="18" fill="#12141c" stroke="#d4af5f" stroke-width="2" />
    <line x1="108" y1="186" x2="692" y2="186" stroke="#2c3140" stroke-width="1.5" />
  </g>
  <g id="layer-visual-nodes" data-layer-name="Pipeline Nodes">
    <rect x="116" y="226" width="160" height="96" rx="12" fill="#1b2030" stroke="#7f93b8" stroke-width="1.5" />
    <rect x="320" y="226" width="160" height="96" rx="12" fill="#261f14" stroke="#e6c87a" stroke-width="2" />
    <rect x="524" y="226" width="160" height="96" rx="12" fill="#241918" stroke="#e29b75" stroke-width="1.5" />
    <line x1="276" y1="274" x2="320" y2="274" stroke="#e6c87a" stroke-width="2" />
    <line x1="480" y1="274" x2="524" y2="274" stroke="#e29b75" stroke-width="2" />
  </g>
  <g id="layer-typography" data-layer-name="Headline & Labels">
    <text x="112" y="136" fill="#f5efe0" font-size="30" font-weight="700" font-family="system-ui, sans-serif">Editable Vector Blueprint</text>
    <text x="112" y="166" fill="#a8b0c2" font-size="15" font-family="system-ui, sans-serif">Toggle layers, reorder groups, edit copy live, and export clean SVG</text>
    <text x="156" y="280" fill="#dbe3f0" font-size="16" font-weight="600" font-family="system-ui, sans-serif">Ingest</text>
    <text x="352" y="280" fill="#f3d98d" font-size="16" font-weight="600" font-family="system-ui, sans-serif">Evaluate</text>
    <text x="564" y="280" fill="#f2b594" font-size="16" font-weight="600" font-family="system-ui, sans-serif">Deploy</text>
  </g>
</svg>`;

export interface ParsedSvgLayerMeta {
	id: string;
	label: string;
	index: number;
	visible: boolean;
	primaryFill: string;
}

export interface ParsedSvgTextMeta {
	index: number;
	text: string;
	fill: string;
}

export function normalizeHexColor(value: string, fallback = "#e6c87a"): string {
	const trimmed = value.trim();
	if (/^#[0-9a-fA-F]{6}$/.test(trimmed)) return trimmed.toLowerCase();
	if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
		const r = trimmed[1];
		const g = trimmed[2];
		const b = trimmed[3];
		return `#${r}${r}${g}${g}${b}${b}`.toLowerCase();
	}
	return fallback;
}
