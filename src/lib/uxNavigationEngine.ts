import { HF_ECOSYSTEM_PRODUCTS } from "./hfEcosystemCatalog";
import type { HfLandSection } from "./hfLandEngine";

export interface HfStackPreset {
	id: string;
	label: string;
	summary: string;
	toolIds: string[];
}

export const HF_STACK_PRESETS: HfStackPreset[] = [
	{
		id: "llm-finetune",
		label: "LLM Fine-Tuning",
		summary: "Transformers, PEFT, TRL, Bitsandbytes, Datasets, Accelerate & Trackio",
		toolIds: [
			"hub",
			"transformers",
			"datasets",
			"peft",
			"trl",
			"bitsandbytes",
			"accelerate",
			"trackio",
			"lighteval",
		],
	},
	{
		id: "prod-inference",
		label: "Production Inference",
		summary: "Inference Providers, Dedicated Endpoints, TEI, Optimum, Kernels & Xet",
		toolIds: [
			"hub",
			"inference-providers",
			"inference-endpoints",
			"tei",
			"optimum",
			"kernels",
			"safetensors",
			"xet",
		],
	},
	{
		id: "browser-js",
		label: "Browser & TypeScript AI",
		summary: "Huggingface.js, Transformers.js, Chat UI, Inference Providers & Dataset Viewer",
		toolIds: [
			"huggingface-js",
			"transformers-js",
			"chat-ui",
			"inference-providers",
			"dataset-viewer",
		],
	},
	{
		id: "robotics-agents",
		label: "Robotics & Agents",
		summary: "smolagents, OpenEnv, LeRobot, Reachy Mini, Gradio & Hub CLI",
		toolIds: [
			"smolagents",
			"openenv",
			"lerobot",
			"reachy-mini",
			"gradio",
			"cli",
			"hub",
		],
	},
];

export type CommandItemKind = "tool" | "workspace" | "action";

export interface CommandPaletteItem {
	id: string;
	kind: CommandItemKind;
	title: string;
	subtitle: string;
	keywords: string;
	section?: HfLandSection;
	toolId?: string;
	actionId?:
		| "toggle-maintenance"
		| "resync-pipelines"
		| "status-synced"
		| "status-reconnecting"
		| "status-offline"
		| "open-quick-actions"
		| "jump-live-hub";
}

export const WORKSPACE_COMMAND_ITEMS: CommandPaletteItem[] = [
	{
		id: "ws-ai-studio",
		kind: "workspace",
		title: "AI Studio Lab",
		subtitle: "Editable SVG layers, calibrated decisions, document analysis & multimodal semantic search",
		keywords: "ai studio layers svg nano banana decisions score rubric document pdf docx xlsx pptx embeddings semantic search",
		section: "ai-studio",
	},
	{
		id: "ws-design-docs",
		kind: "workspace",
		title: "Design Docs Studio",
		subtitle: "Repository-grounded RFC authoring, protobuf schema alignment & team review",
		keywords: "design docs rfc protobuf proto schema service definitions alignment review",
		section: "design-docs",
	},
	{
		id: "ws-ecosystem-hub",
		kind: "workspace",
		title: "HF Ecosystem (38)",
		subtitle: "Complete 5-pillar Hugging Face libraries & stack composer",
		keywords: "ecosystem directory hub libraries stack tools",
		section: "ecosystem-hub",
	},
	{
		id: "ws-dashboard-migration",
		kind: "workspace",
		title: "Dashboard Migration",
		subtitle: "Backend data source deprecation cutover & live parity bridge",
		keywords: "migration refactor legacy v1 dual write stream v2 pipeline",
		section: "dashboard-migration",
	},
	{
		id: "ws-hf-design",
		kind: "workspace",
		title: "HF Design Studio",
		subtitle: "Model Cards YAML, Spaces UI specs & metallic design tokens",
		keywords: "design studio model card yaml spaces tokens",
		section: "hf-design",
	},
	{
		id: "ws-spatial-studio",
		kind: "workspace",
		title: "3D Spatial Studio",
		subtitle: "Interactive 3D scene layout & Blender overlap solver",
		keywords: "3d spatial blender layout viewport",
		section: "spatial-studio",
	},
	{
		id: "ws-family-tree",
		kind: "workspace",
		title: "Family & Link Tree",
		subtitle: "Interactive planning lineage and Excel/Doc export map",
		keywords: "family tree link tree excel doc plan",
		section: "family-tree",
	},
	{
		id: "ws-llm-course",
		kind: "workspace",
		title: "Learn Hub (12 Courses)",
		subtitle: "Official Hugging Face Learn catalog and Chapter 1 simulators",
		keywords: "learn academy courses llm chapter quiz",
		section: "llm-course",
	},
	{
		id: "ws-inference-lab",
		kind: "workspace",
		title: "Inference Lab",
		subtitle: "Latency trends, Recharts histogram & serving mode filter",
		keywords: "inference lab latency histogram serving mode local hosted",
		section: "inference-lab",
	},
	{
		id: "ws-data-train",
		kind: "workspace",
		title: "Dataset & Train",
		subtitle: "QLoRA VRAM estimator, SFT/DPO/GRPO trainer configuration",
		keywords: "dataset train qlora lora vram sft dpo grpo",
		section: "data-train",
	},
	{
		id: "ws-blueprint",
		kind: "workspace",
		title: "Six-Phase Blueprint",
		subtitle: "End-to-end Hugging Face project architecture checklist",
		keywords: "blueprint architecture checklist phases",
		section: "blueprint",
	},
	{
		id: "ws-ship-scale",
		kind: "workspace",
		title: "Ops & QA",
		subtitle: "Audit cleanup, flake triage, and deployment readiness",
		keywords: "ops qa audit flakes ship scale",
		section: "ship-scale",
	},
];

export const ACTION_COMMAND_ITEMS: CommandPaletteItem[] = [
	{
		id: "act-maintenance",
		kind: "action",
		title: "Toggle Maintenance Mode",
		subtitle: "Pause or resume non-essential writes without switching views",
		keywords: "maintenance mode pause writes quick action footer",
		actionId: "toggle-maintenance",
	},
	{
		id: "act-resync",
		kind: "action",
		title: "Resync Backend Pipelines Now",
		subtitle: "Force an immediate pipeline sync and refresh workspace caches",
		keywords: "resync sync pipeline refresh reconnect quick action",
		actionId: "resync-pipelines",
	},
	{
		id: "act-status-reconnecting",
		kind: "action",
		title: "Set Pipeline Status: Reconnecting",
		subtitle: "Simulate backend cursor stream reconnection state",
		keywords: "reconnecting status pipeline offline synced",
		actionId: "status-reconnecting",
	},
	{
		id: "act-status-offline",
		kind: "action",
		title: "Set Pipeline Status: Offline",
		subtitle: "Switch pipeline indicator to offline cached snapshot mode",
		keywords: "offline status pipeline pause",
		actionId: "status-offline",
	},
	{
		id: "act-open-quick",
		kind: "action",
		title: "Open Footer Quick Actions Menu",
		subtitle: "Scroll to footer and expand Quick Actions controls",
		keywords: "quick actions menu footer controls",
		actionId: "open-quick-actions",
	},
	{
		id: "act-live-hub",
		kind: "action",
		title: "Open Live Hugging Face Hub Explorer",
		subtitle: "Stream live Models, Datasets, Spaces & Daily Papers with real dates",
		keywords: "live hub models datasets spaces daily papers real data dates trending",
		actionId: "jump-live-hub",
	},
];

const TOOL_COMMAND_ITEMS: CommandPaletteItem[] = HF_ECOSYSTEM_PRODUCTS.map(
	(tool) => ({
		id: `tool-${tool.id}`,
		kind: "tool",
		title: tool.name,
		subtitle: tool.description,
		keywords: `${tool.name} ${tool.description} ${tool.runtime} ${tool.installCmd}`.toLowerCase(),
		toolId: tool.id,
	}),
);

export function searchCommandPaletteItems(
	query: string,
	limit = 14,
	kindFilter: "all" | CommandItemKind = "all",
): CommandPaletteItem[] {
	const q = query.trim().toLowerCase();
	const allItems: CommandPaletteItem[] = [
		...WORKSPACE_COMMAND_ITEMS,
		...ACTION_COMMAND_ITEMS,
		...TOOL_COMMAND_ITEMS,
	];
	const filteredPool =
		kindFilter === "all"
			? allItems
			: allItems.filter((item) => item.kind === kindFilter);

	if (!q) {
		if (kindFilter !== "all") {
			return filteredPool.slice(0, limit);
		}
		return [
			...WORKSPACE_COMMAND_ITEMS.slice(0, 4),
			...ACTION_COMMAND_ITEMS.slice(0, 3),
			...TOOL_COMMAND_ITEMS.slice(0, 5),
		].slice(0, limit);
	}

	const scored: Array<{ item: CommandPaletteItem; score: number }> = [];
	for (const item of filteredPool) {
		const titleLower = item.title.toLowerCase();
		const subtitleLower = item.subtitle.toLowerCase();
		let score = 0;

		if (titleLower === q) score += 120;
		else if (titleLower.startsWith(q)) score += 80;
		else if (titleLower.includes(q)) score += 50;

		if (subtitleLower.includes(q)) score += 25;
		if (item.keywords.includes(q)) score += 15;

		if (score > 0) {
			scored.push({ item, score });
		}
	}

	scored.sort(
		(a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title),
	);
	return scored.slice(0, limit).map((entry) => entry.item);
}
