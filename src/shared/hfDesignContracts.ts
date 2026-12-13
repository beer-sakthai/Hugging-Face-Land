import { z } from "zod";

export const UserRoleSchema = z.enum(["admin", "architect", "viewer"]);
export type UserRole = z.infer<typeof UserRoleSchema>;

export const HfDesignModalitySchema = z.enum([
	"llm-chat",
	"vision-timm",
	"diffusers-media",
	"embeddings-rag",
	"audio-speech",
]);
export type HfDesignModality = z.infer<typeof HfDesignModalitySchema>;

export const HfHardwareTierSchema = z.enum([
	"cpu-basic",
	"l4-24gb",
	"a100-40gb",
	"h100-80gb",
	"tpu-v5e",
]);
export type HfHardwareTier = z.infer<typeof HfHardwareTierSchema>;

export const HfDesignServingModeSchema = z.enum([
	"inference-providers",
	"inference-endpoints",
	"tei-embeddings",
]);
export type HfDesignServingMode = z.infer<typeof HfDesignServingModeSchema>;

export const HfDesignThemeSchema = z.enum([
	"obsidian-gold",
	"silver-editorial",
	"copper-foundry",
]);
export type HfDesignTheme = z.infer<typeof HfDesignThemeSchema>;

export const HfProjectStatusSchema = z.enum(["draft", "in-review", "published"]);
export type HfProjectStatus = z.infer<typeof HfProjectStatusSchema>;

export const HfFeatureCategorySchema = z.enum([
	"model-card",
	"spaces-ui",
	"inference-widget",
	"dataset-viewer",
	"token-branding",
	"evaluation-badge",
]);
export type HfFeatureCategory = z.infer<typeof HfFeatureCategorySchema>;

export const HfFeaturePrioritySchema = z.enum(["p0", "p1", "p2"]);
export type HfFeaturePriority = z.infer<typeof HfFeaturePrioritySchema>;

export const HfFeatureStatusSchema = z.enum([
	"planned",
	"in-progress",
	"verified",
]);
export type HfFeatureStatus = z.infer<typeof HfFeatureStatusSchema>;

export const HfReviewVerdictSchema = z.enum([
	"comment",
	"approved",
	"changes-requested",
]);
export type HfReviewVerdict = z.infer<typeof HfReviewVerdictSchema>;

const hfRepoIdRegex = /^[a-zA-Z0-9][a-zA-Z0-9._-]{1,63}\/[a-zA-Z0-9][a-zA-Z0-9._-]{1,80}$/;

export const CreateHfProjectSchema = z.object({
	title: z.string().trim().min(3, "Title must be at least 3 characters").max(90),
	hfRepoId: z
		.string()
		.trim()
		.regex(
			hfRepoIdRegex,
			"Use a valid Hugging Face repo ID (e.g. meta-llama/Llama-3.1-8B-Instruct)",
		),
	modality: HfDesignModalitySchema.default("llm-chat"),
	hardwareTier: HfHardwareTierSchema.default("l4-24gb"),
	servingMode: HfDesignServingModeSchema.default("inference-providers"),
	designSystemTheme: HfDesignThemeSchema.default("obsidian-gold"),
	license: z.string().trim().min(2).max(40).default("apache-2.0"),
	summary: z.string().trim().min(8, "Summary must be at least 8 characters").max(420),
	tags: z.array(z.string().trim().min(1).max(32)).max(8).default(["transformers", "safetensors"]),
});
export type CreateHfProjectInput = z.infer<typeof CreateHfProjectSchema>;

export const UpdateHfProjectSchema = z
	.object({
		title: z.string().trim().min(3).max(90).optional(),
		hfRepoId: z.string().trim().regex(hfRepoIdRegex).optional(),
		modality: HfDesignModalitySchema.optional(),
		hardwareTier: HfHardwareTierSchema.optional(),
		servingMode: HfDesignServingModeSchema.optional(),
		designSystemTheme: HfDesignThemeSchema.optional(),
		license: z.string().trim().min(2).max(40).optional(),
		status: HfProjectStatusSchema.optional(),
		summary: z.string().trim().min(8).max(420).optional(),
		tags: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
	})
	.refine((obj) => Object.keys(obj).length > 0, {
		message: "Provide at least one field to update",
	});
export type UpdateHfProjectInput = z.infer<typeof UpdateHfProjectSchema>;

export const CreateHfFeatureSchema = z.object({
	category: HfFeatureCategorySchema,
	title: z.string().trim().min(3, "Feature title must be at least 3 characters").max(100),
	specification: z
		.string()
		.trim()
		.min(8, "Specification must be at least 8 characters")
		.max(480),
	priority: HfFeaturePrioritySchema.default("p1"),
	status: HfFeatureStatusSchema.default("planned"),
	designTokens: z.record(z.string().max(40), z.string().max(80)).default({}),
});
export type CreateHfFeatureInput = z.infer<typeof CreateHfFeatureSchema>;

export const UpdateHfFeatureSchema = z
	.object({
		category: HfFeatureCategorySchema.optional(),
		title: z.string().trim().min(3).max(100).optional(),
		specification: z.string().trim().min(8).max(480).optional(),
		priority: HfFeaturePrioritySchema.optional(),
		status: HfFeatureStatusSchema.optional(),
		designTokens: z.record(z.string().max(40), z.string().max(80)).optional(),
	})
	.refine((obj) => Object.keys(obj).length > 0, {
		message: "Provide at least one field to update",
	});
export type UpdateHfFeatureInput = z.infer<typeof UpdateHfFeatureSchema>;

export const CreateHfReviewSchema = z.object({
	body: z.string().trim().min(4, "Review note must be at least 4 characters").max(500),
	verdict: HfReviewVerdictSchema.default("comment"),
});
export type CreateHfReviewInput = z.infer<typeof CreateHfReviewSchema>;

export interface HfDesignFeatureDto {
	id: number;
	orgId: string;
	projectId: number;
	category: HfFeatureCategory;
	title: string;
	specification: string;
	priority: HfFeaturePriority;
	status: HfFeatureStatus;
	designTokens: Record<string, string>;
	updatedByUid: string | null;
	createdAt: string;
	updatedAt: string;
}

export interface HfReviewNoteDto {
	id: number;
	orgId: string;
	projectId: number;
	authorUid: string;
	authorEmail: string;
	body: string;
	verdict: HfReviewVerdict;
	createdAt: string;
}

export interface HfDesignProjectDto {
	id: number;
	orgId: string;
	ownerUid: string;
	slug: string;
	title: string;
	hfRepoId: string;
	modality: HfDesignModality;
	hardwareTier: HfHardwareTier;
	servingMode: HfDesignServingMode;
	designSystemTheme: HfDesignTheme;
	license: string;
	status: HfProjectStatus;
	summary: string;
	tags: string[];
	createdAt: string;
	updatedAt: string;
	features: HfDesignFeatureDto[];
	reviewNotes: HfReviewNoteDto[];
	readinessPct: number;
}

export interface AuthUserProfile {
	id: number;
	uid: string;
	email: string;
	displayName: string;
	role: UserRole;
	orgId: string;
}

export interface HfDesignStudioPayload {
	authenticated: boolean;
	user: AuthUserProfile | null;
	projects: HfDesignProjectDto[];
}

export interface ApiErrorEnvelope {
	error: {
		code: string;
		message: string;
		details?: Record<string, string[]>;
	};
}

export const HF_DESIGN_THEME_PRESETS: Record<
	HfDesignTheme,
	{
		id: HfDesignTheme;
		label: string;
		primaryHex: string;
		secondaryHex: string;
		surfaceHex: string;
		description: string;
	}
> = {
	"obsidian-gold": {
		id: "obsidian-gold",
		label: "Noir & Pure White",
		primaryHex: "#ffffff",
		secondaryHex: "#d4d4d4",
		surfaceHex: "#050505",
		description: "Editorial luxury monochrome Hub styling with crisp white hairlines on pure obsidian black.",
	},
	"silver-editorial": {
		id: "silver-editorial",
		label: "Graphite & Sterling",
		primaryHex: "#e5e5e5",
		secondaryHex: "#a3a3a3",
		surfaceHex: "#0a0a0a",
		description: "High-precision monochrome typography tailored for dense model cards & benchmarks.",
	},
	"copper-foundry": {
		id: "copper-foundry",
		label: "Carbon & Alabaster",
		primaryHex: "#f2f2f2",
		secondaryHex: "#b5b5b5",
		surfaceHex: "#0d0d0d",
		description: "Architectural monochrome accents engineered for Spaces GPU consoles & latency widgets.",
	},
};

export const HF_FEATURE_CATEGORY_META: Record<
	HfFeatureCategory,
	{ label: string; shortCode: string }
> = {
	"model-card": { label: "Model Card & YAML", shortCode: "CARD" },
	"spaces-ui": { label: "Spaces Interface", shortCode: "SPACES" },
	"inference-widget": { label: "Inference Widget", shortCode: "INFER" },
	"dataset-viewer": { label: "Dataset Viewer", shortCode: "DATA" },
	"token-branding": { label: "Design Tokens", shortCode: "TOKENS" },
	"evaluation-badge": { label: "Eval Benchmarks", shortCode: "EVAL" },
};

export const HF_HARDWARE_META: Record<
	HfHardwareTier,
	{ label: string; vram: string; hourlyHint: string }
> = {
	"cpu-basic": { label: "CPU Basic (2 vCPU)", vram: "16 GB RAM", hourlyHint: "Free Tier" },
	"l4-24gb": { label: "NVIDIA L4 · 1x GPU", vram: "24 GB VRAM", hourlyHint: "$0.80/hr" },
	"a100-40gb": { label: "NVIDIA A100 · 1x GPU", vram: "40 GB VRAM", hourlyHint: "$2.50/hr" },
	"h100-80gb": { label: "NVIDIA H100 · 1x GPU", vram: "80 GB VRAM", hourlyHint: "$4.95/hr" },
	"tpu-v5e": { label: "Cloud TPU v5e-1x1", vram: "16 GB HBM", hourlyHint: "$1.20/hr" },
};

export function slugifyHfTitle(title: string): string {
	const base = title
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/(^-|-$)/g, "")
		.slice(0, 48);
	return base || "hf-design-project";
}

export function computeDesignReadiness(
	features: Array<Pick<HfDesignFeatureDto, "status" | "priority">>,
): number {
	if (features.length === 0) return 0;
	let earned = 0;
	let possible = 0;
	for (const f of features) {
		const weight = f.priority === "p0" ? 3 : f.priority === "p1" ? 2 : 1;
		possible += weight;
		if (f.status === "verified") {
			earned += weight;
		} else if (f.status === "in-progress") {
			earned += weight * 0.45;
		}
	}
	return possible === 0 ? 0 : Math.round((earned / possible) * 100);
}

export function canRoleMutate(role: UserRole): boolean {
	return role === "admin" || role === "architect";
}

export function generateHfModelCardMarkdown(
	project: Pick<
		HfDesignProjectDto,
		| "title"
		| "hfRepoId"
		| "modality"
		| "hardwareTier"
		| "servingMode"
		| "designSystemTheme"
		| "license"
		| "summary"
		| "tags"
		| "features"
	>,
): string {
	const theme = HF_DESIGN_THEME_PRESETS[project.designSystemTheme];
	const hw = HF_HARDWARE_META[project.hardwareTier];
	const pipelineTag =
		project.modality === "llm-chat"
			? "text-generation"
			: project.modality === "vision-timm"
				? "image-classification"
				: project.modality === "diffusers-media"
					? "text-to-image"
					: project.modality === "embeddings-rag"
						? "feature-extraction"
						: "automatic-speech-recognition";

	const yamlTags = [
		...new Set([
			...project.tags,
			project.modality,
			project.designSystemTheme,
			"safetensors",
		]),
	]
		.map((t) => `  - ${t}`)
		.join("\n");

	const featureChecklist =
		project.features.length > 0
			? project.features
					.map(
						(f) =>
							`- [${f.status === "verified" ? "x" : " "}] **${f.title}** (${HF_FEATURE_CATEGORY_META[f.category].label} · ${f.priority.toUpperCase()}): ${f.specification}`,
					)
					.join("\n")
			: "- [ ] Add design feature specifications to finalize release readiness.";

	return `---
license: ${project.license}
pipeline_tag: ${pipelineTag}
library_name: transformers
tags:
${yamlTags}
widget:
  - text: "Summarize the quantization & serving design profile for ${project.hfRepoId}"
---

# ${project.title}

> **Repository**: \`${project.hfRepoId}\`  
> **Hardware Target**: ${hw.label} (${hw.vram})  
> **Serving Mode**: \`${project.servingMode}\`  
> **Design System**: ${theme.label} (\`${theme.primaryHex}\` / \`${theme.surfaceHex}\`)

## Architecture Summary

${project.summary}

## Design Feature Specifications

${featureChecklist}

## Quick Inference (Transformers)

\`\`\`python
from transformers import pipeline

pipe = pipeline("${pipelineTag}", model="${project.hfRepoId}")
print(pipe("Verify metallic design system & latency budget."))
\`\`\`
`;
}

/**
 * Curated read-only Hugging Face Design Studio showcase for unauthenticated preview.
 * Signing in with Google unlocks full multi-tenant persistence and RBAC editing.
 */
export const PUBLIC_HF_DESIGN_SHOWCASE: HfDesignProjectDto[] = [
	{
		id: 1001,
		orgId: "public-showcase",
		ownerUid: "showcase-architect",
		slug: "llama-3-1-obsidian-spaces-hub",
		title: "Llama 3.1 Instruct · Spaces & Model Card Design",
		hfRepoId: "meta-llama/Llama-3.1-8B-Instruct",
		modality: "llm-chat",
		hardwareTier: "l4-24gb",
		servingMode: "inference-endpoints",
		designSystemTheme: "obsidian-gold",
		license: "llama3.1",
		status: "in-review",
		summary:
			"Production Hugging Face Model Card and Spaces chat UI architecture featuring streaming SSE token telemetry, Safetensors weight badges, and metallic dark-mode contrast.",
		tags: ["transformers", "safetensors", "text-generation", "spaces-gradio"],
		createdAt: "2026-11-28T10:00:00.000Z",
		updatedAt: "2026-12-01T07:45:00.000Z",
		readinessPct: 76,
		features: [
			{
				id: 5001,
				orgId: "public-showcase",
				projectId: 1001,
				category: "model-card",
				title: "Structured YAML Frontmatter & License Gate",
				specification:
					"Expose pipeline_tag, safetensors metadata, and Apache/Llama license compliance banners above the fold.",
				priority: "p0",
				status: "verified",
				designTokens: { surface: "#0a0908", accent: "#f5d887" },
				updatedByUid: null,
				createdAt: "2026-11-28T10:15:00.000Z",
				updatedAt: "2026-11-30T14:20:00.000Z",
			},
			{
				id: 5002,
				orgId: "public-showcase",
				projectId: 1001,
				category: "inference-widget",
				title: "Streaming TTFT & Tokens/Sec Telemetry Strip",
				specification:
					"Render real-time first-token latency, decode rate, and temperature/max-tokens drawer inside the Space playground.",
				priority: "p0",
				status: "verified",
				designTokens: { accent: "#e59363", border: "#2e271e" },
				updatedByUid: null,
				createdAt: "2026-11-29T09:00:00.000Z",
				updatedAt: "2026-12-01T06:10:00.000Z",
			},
			{
				id: 5003,
				orgId: "public-showcase",
				projectId: 1001,
				category: "spaces-ui",
				title: "Zero-Flicker Hardware Auto-Scale Badge",
				specification:
					"Indicate active L4-24GB GPU allocation vs scale-to-zero sleep state with clear cold-start ETA.",
				priority: "p1",
				status: "in-progress",
				designTokens: { silver: "#e8ecf2", copper: "#e59363" },
				updatedByUid: null,
				createdAt: "2026-11-30T11:30:00.000Z",
				updatedAt: "2026-12-01T07:15:00.000Z",
			},
			{
				id: 5004,
				orgId: "public-showcase",
				projectId: 1001,
				category: "evaluation-badge",
				title: "Open LLM Leaderboard Score Comparison Table",
				specification:
					"Display MMLU-Pro, GSM8K, and IFEval benchmark bars normalized against 7B/8B peers in tabular numerals.",
				priority: "p2",
				status: "planned",
				designTokens: { gold: "#d9a73e" },
				updatedByUid: null,
				createdAt: "2026-12-01T07:20:00.000Z",
				updatedAt: "2026-12-01T07:20:00.000Z",
			},
		],
		reviewNotes: [
			{
				id: 9001,
				orgId: "public-showcase",
				projectId: 1001,
				authorUid: "showcase-architect",
				authorEmail: "design-review@hf-land.org",
				body: "YAML frontmatter and streaming widget contrast meet WCAG AA across obsidian surfaces. Ready for final Spaces cold-start banner polish.",
				verdict: "approved",
				createdAt: "2026-12-01T07:40:00.000Z",
			},
		],
	},
	{
		id: 1002,
		orgId: "public-showcase",
		ownerUid: "showcase-architect",
		slug: "flux-1-diffusers-copper-studio",
		title: "FLUX.1-dev · Diffusers Visual Workbench",
		hfRepoId: "black-forest-labs/FLUX.1-dev",
		modality: "diffusers-media",
		hardwareTier: "a100-40gb",
		servingMode: "inference-providers",
		designSystemTheme: "copper-foundry",
		license: "other",
		status: "draft",
		summary:
			"Interactive Diffusers Space layout featuring side-by-side CFG guidance sliders, step-schedule previews, and A100 VRAM budget meters.",
		tags: ["diffusers", "text-to-image", "flux", "safetensors"],
		createdAt: "2026-11-29T12:00:00.000Z",
		updatedAt: "2026-12-01T07:10:00.000Z",
		readinessPct: 58,
		features: [
			{
				id: 5005,
				orgId: "public-showcase",
				projectId: 1002,
				category: "spaces-ui",
				title: "Split Before/After Denoising Step Scrubber",
				specification:
					"Compare intermediate latent previews across 4, 12, and 28 flow-matching steps without page reflow.",
				priority: "p0",
				status: "verified",
				designTokens: { accent: "#e59363" },
				updatedByUid: null,
				createdAt: "2026-11-29T12:30:00.000Z",
				updatedAt: "2026-11-30T15:00:00.000Z",
			},
			{
				id: 5006,
				orgId: "public-showcase",
				projectId: 1002,
				category: "dataset-viewer",
				title: "Prompt-Image Conditioning Parquet Browser",
				specification:
					"Inspect curated evaluation prompts, aspect ratios, and seed reproducibility hashes directly in-card.",
				priority: "p1",
				status: "planned",
				designTokens: { surface: "#0c0908" },
				updatedByUid: null,
				createdAt: "2026-11-30T16:00:00.000Z",
				updatedAt: "2026-11-30T16:00:00.000Z",
			},
		],
		reviewNotes: [],
	},
	{
		id: 1003,
		orgId: "public-showcase",
		ownerUid: "showcase-architect",
		slug: "bge-large-tei-silver-retriever",
		title: "BGE-Large v1.5 · TEI Embeddings & Dataset Viewer",
		hfRepoId: "BAAI/bge-large-en-v1.5",
		modality: "embeddings-rag",
		hardwareTier: "l4-24gb",
		servingMode: "tei-embeddings",
		designSystemTheme: "silver-editorial",
		license: "mit",
		status: "published",
		summary:
			"Dense retrieval & semantic reranking design system highlighting Parquet split schemas, cosine similarity heatbars, and sub-25ms TEI batch throughput.",
		tags: ["tei", "feature-extraction", "embeddings", "parquet"],
		createdAt: "2026-11-25T08:00:00.000Z",
		updatedAt: "2026-11-30T19:00:00.000Z",
		readinessPct: 100,
		features: [
			{
				id: 5007,
				orgId: "public-showcase",
				projectId: 1003,
				category: "dataset-viewer",
				title: "Zero-Copy Parquet Split & Token Distribution Bar",
				specification:
					"Visualize train/validation row counts, max sequence lengths, and missing-column guardrails.",
				priority: "p0",
				status: "verified",
				designTokens: { primary: "#e8ecf2", muted: "#a9b1bc" },
				updatedByUid: null,
				createdAt: "2026-11-25T09:00:00.000Z",
				updatedAt: "2026-11-28T11:00:00.000Z",
			},
			{
				id: 5008,
				orgId: "public-showcase",
				projectId: 1003,
				category: "token-branding",
				title: "High-Contrast Silver Typography & Mono Metrics",
				specification:
					"Apply tabular numeric alignment across MTEB retrieval scores and batch latency histograms.",
				priority: "p1",
				status: "verified",
				designTokens: { primary: "#e8ecf2", surface: "#08090b" },
				updatedByUid: null,
				createdAt: "2026-11-26T10:00:00.000Z",
				updatedAt: "2026-11-29T18:00:00.000Z",
			},
		],
		reviewNotes: [
			{
				id: 9002,
				orgId: "public-showcase",
				projectId: 1003,
				authorUid: "showcase-architect",
				authorEmail: "ml-ops@hf-land.org",
				body: "Approved and published. All Parquet viewer and TEI latency specifications verified.",
				verdict: "approved",
				createdAt: "2026-11-30T18:55:00.000Z",
			},
		],
	},
];
