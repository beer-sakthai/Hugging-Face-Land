import { useState } from "react";
import { FileSpreadsheet, Layers, Scale, Search } from "lucide-react";
import { EditableLayersPanel } from "./EditableLayersPanel";
import { DecisionRouterPanel } from "./DecisionRouterPanel";
import { DocAnalyzerPanel } from "./DocAnalyzerPanel";
import { SemanticSearchPanel } from "./SemanticSearchPanel";

type AiSuiteTabId = "layers" | "decide" | "docs" | "search";

const SUITE_TABS: Array<{
	id: AiSuiteTabId;
	label: string;
	subtitle: string;
	icon: typeof Layers;
}> = [
	{
		id: "layers",
		label: "Editable Layers",
		subtitle: "Nano Banana 3 SVG",
		icon: Layers,
	},
	{
		id: "decide",
		label: "Sort, Score & Decide",
		subtitle: "Decisions API",
		icon: Scale,
	},
	{
		id: "docs",
		label: "Analyze Docs & Files",
		subtitle: "PDF · DOCX · XLSX · PPTX",
		icon: FileSpreadsheet,
	},
	{
		id: "search",
		label: "Smart Search & Match",
		subtitle: "Multimodal Embeddings",
		icon: Search,
	},
];

export function AiStudioSuiteView({
	onToast,
}: {
	onToast?: (msg: string) => void;
}) {
	const [activeTab, setActiveTab] = useState<AiSuiteTabId>("layers");

	return (
		<section
			aria-label="AI Studio Lab"
			data-testid="ai-studio-suite-view"
			className="space-y-6"
		>
			<div className="rounded-xl border border-neutral-800 bg-neutral-950/90 p-5 space-y-4">
				<div>
					<h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-50">
						AI Studio Lab
					</h1>
					<p className="text-xs sm:text-sm text-neutral-400 mt-1">
						Server-side Gemini workbench for editable layered SVGs, calibrated
						decision routing, structured document analysis, and multimodal
						semantic search.
					</p>
				</div>

				<div
					role="tablist"
					aria-label="AI Studio capabilities"
					className="flex flex-wrap items-center gap-2.5"
				>
					{SUITE_TABS.map((tab) => {
						const Icon = tab.icon;
						const active = activeTab === tab.id;
						return (
							<button
								key={tab.id}
								type="button"
								role="tab"
								aria-selected={active}
								data-testid={`ai-suite-tab-${tab.id}`}
								onClick={() => setActiveTab(tab.id)}
								className={`inline-flex items-center gap-2 px-4 py-2.5 m-0.5 rounded-lg border text-left transition-colors cursor-pointer max-w-full ${
									active
										? "border-[var(--accent-gold)] bg-neutral-800 text-neutral-50"
										: "border-neutral-700 bg-neutral-900 text-neutral-300 hover:bg-neutral-800 hover:text-neutral-100"
								}`}
							>
								<Icon
									className={`w-4 h-4 shrink-0 ${
										active ? "text-[var(--accent-gold)]" : "text-neutral-400"
									}`}
									aria-hidden="true"
								/>
								<span className="min-w-0">
									<span className="block text-[13px] font-semibold leading-snug truncate">
										{tab.label}
									</span>
									<span className="block text-[11px] text-neutral-400 leading-tight truncate">
										{tab.subtitle}
									</span>
								</span>
							</button>
						);
					})}
				</div>
			</div>

			<div role="tabpanel">
				{activeTab === "layers" ? (
					<EditableLayersPanel onToast={onToast} />
				) : activeTab === "decide" ? (
					<DecisionRouterPanel onToast={onToast} />
				) : activeTab === "docs" ? (
					<DocAnalyzerPanel onToast={onToast} />
				) : (
					<SemanticSearchPanel onToast={onToast} />
				)}
			</div>
		</section>
	);
}
