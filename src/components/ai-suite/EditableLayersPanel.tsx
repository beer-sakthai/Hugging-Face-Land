import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DOMPurify from "dompurify";
import {
	ArrowDown,
	ArrowUp,
	Download,
	Eye,
	EyeOff,
	Layers,
	Loader2,
	Palette,
	Sparkles,
	Type as TypeIcon,
} from "lucide-react";
import {
	normalizeHexColor,
	SAMPLE_EDITABLE_LAYERED_SVG,
	type ParsedSvgLayerMeta,
	type ParsedSvgTextMeta,
} from "../../lib/aiSuiteEngine";

interface LayersApiResponse {
	model: string;
	mode: "svg-layers" | "transparent-cutout";
	svgCode: string | null;
	previewDataUrl: string | null;
	notes: string;
	generatedAt: string;
}

const PROMPT_PRESETS = [
	"Minimalist architectural diagram of an AI inference cluster with labeled stages (Ingest, Embed, Rank, Serve) in dark obsidian and warm gold accents",
	"Clean editorial geometric badge for a Machine Learning Security Lab with distinct background, emblem, border, and bold headline text",
	"Layered technical infographic comparing 4-bit QLoRA and BF16 memory footprints with clean typography and modular cards",
];

function sanitizeSvgMarkup(rawSvg: string): string {
	return DOMPurify.sanitize(rawSvg, {
		USE_PROFILES: { svg: true },
	});
}

function parseSvgDocument(sanitizedSvg: string): {
	layers: ParsedSvgLayerMeta[];
	texts: ParsedSvgTextMeta[];
} {
	if (typeof DOMParser === "undefined" || !sanitizedSvg.trim()) {
		return { layers: [], texts: [] };
	}
	const parser = new DOMParser();
	const doc = parser.parseFromString(sanitizedSvg, "image/svg+xml");
	const svgEl = doc.querySelector("svg");
	if (!svgEl) return { layers: [], texts: [] };

	const directGroups = Array.from(svgEl.children).filter(
		(child) => child.tagName.toLowerCase() === "g",
	);
	const groupEls =
		directGroups.length > 0
			? directGroups
			: Array.from(svgEl.querySelectorAll("g")).slice(0, 24);

	const layers: ParsedSvgLayerMeta[] = groupEls.map((g, index) => {
		const id = g.getAttribute("id") || `layer-${index + 1}`;
		const label =
			g.getAttribute("data-layer-name") ||
			g.getAttribute("inkscape:label") ||
			g.getAttribute("id") ||
			`Layer ${index + 1}`;
		const display = g.getAttribute("display");
		const style = g.getAttribute("style") || "";
		const visible = display !== "none" && !style.includes("display:none");

		const firstColored = g.querySelector("[fill], [stroke]");
		const rawFill =
			g.getAttribute("fill") ||
			firstColored?.getAttribute("fill") ||
			firstColored?.getAttribute("stroke") ||
			"#e6c87a";

		return {
			id,
			label,
			index,
			visible,
			primaryFill: normalizeHexColor(rawFill, "#e6c87a"),
		};
	});

	const textEls = Array.from(svgEl.querySelectorAll("text"));
	const texts: ParsedSvgTextMeta[] = textEls.map((el, index) => ({
		index,
		text: el.textContent ?? "",
		fill: normalizeHexColor(el.getAttribute("fill") || "#f5efe0", "#f5efe0"),
	}));

	return { layers, texts };
}

function mutateSvgDocument(
	currentSvg: string,
	mutator: (svgEl: SVGElement) => void,
): string {
	const parser = new DOMParser();
	const doc = parser.parseFromString(currentSvg, "image/svg+xml");
	const svgEl = doc.querySelector("svg");
	if (!svgEl) return currentSvg;
	mutator(svgEl);
	const serialized = new XMLSerializer().serializeToString(svgEl);
	return sanitizeSvgMarkup(serialized);
}

export function EditableLayersPanel({
	onToast,
}: {
	onToast?: (msg: string) => void;
}) {
	const [prompt, setPrompt] = useState(PROMPT_PRESETS[0]);
	const [mode, setMode] = useState<"svg-layers" | "transparent-cutout">(
		"svg-layers",
	);
	const [aspectRatio, setAspectRatio] = useState<
		"16:9" | "4:3" | "1:1" | "3:4" | "9:16"
	>("16:9");
	const [thinkingLevel, setThinkingLevel] = useState<"MEDIUM" | "HIGH">(
		"MEDIUM",
	);
	const [svgMarkup, setSvgMarkup] = useState<string>(() =>
		sanitizeSvgMarkup(SAMPLE_EDITABLE_LAYERED_SVG),
	);
	const [previewImageUrl, setPreviewImageUrl] = useState<string | null>(null);
	const [modelUsed, setModelUsed] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [sourceLabel, setSourceLabel] = useState<string>(
		"Sample editable blueprint (ready to edit or generate live)",
	);
	const svgHostRef = useRef<HTMLDivElement | null>(null);

	const parsed = useMemo(() => parseSvgDocument(svgMarkup), [svgMarkup]);

	useEffect(() => {
		const host = svgHostRef.current;
		if (!host) return;
		if (!svgMarkup) {
			host.replaceChildren();
			return;
		}
		const clean = sanitizeSvgMarkup(svgMarkup);
		const parser = new DOMParser();
		const doc = parser.parseFromString(clean, "image/svg+xml");
		const parsedSvg = doc.querySelector("svg");
		host.replaceChildren();
		if (parsedSvg) {
			parsedSvg.setAttribute("class", "w-full h-auto max-h-[420px] block");
			const imported = document.importNode(parsedSvg, true);
			host.appendChild(imported);
		}
	}, [svgMarkup]);

	const handleGenerate = async () => {
		if (prompt.trim().length < 4) {
			setError("Enter a visual prompt of at least 4 characters.");
			return;
		}
		setLoading(true);
		setError(null);
		try {
			const res = await fetch("/api/ai-suite/layers", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					prompt: prompt.trim(),
					mode,
					aspectRatio,
					thinkingLevel,
				}),
			});
			const data = (await res.json()) as LayersApiResponse & { error?: string };
			if (!res.ok) {
				throw new Error(data.error || `Request failed (${res.status}).`);
			}
			setModelUsed(data.model);
			if (data.svgCode) {
				setSvgMarkup(sanitizeSvgMarkup(data.svgCode));
				setPreviewImageUrl(data.previewDataUrl);
				setSourceLabel(`Generated live by ${data.model} (SVG_LAYERING)`);
				onToast?.("Generated editable layered SVG with Nano Banana 3.");
			} else if (data.previewDataUrl) {
				setSvgMarkup("");
				setPreviewImageUrl(data.previewDataUrl);
				setSourceLabel(`Generated live by ${data.model} (Transparent PNG)`);
				onToast?.("Generated transparent cutout with Nano Banana 3.");
			}
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to generate layers.",
			);
		} finally {
			setLoading(false);
		}
	};

	const getEditableGroups = useCallback((svgEl: SVGElement) => {
		const directGroups = Array.from(svgEl.children).filter(
			(child) => child.tagName.toLowerCase() === "g",
		);
		return directGroups.length > 0
			? directGroups
			: Array.from(svgEl.querySelectorAll("g")).slice(0, 24);
	}, []);

	const handleToggleLayer = (layerIdx: number) => {
		setSvgMarkup((prev) =>
			mutateSvgDocument(prev, (svgEl) => {
				const groups = getEditableGroups(svgEl);
				const target = groups[layerIdx];
				if (!target) return;
				const isHidden = target.getAttribute("display") === "none";
				if (isHidden) {
					target.removeAttribute("display");
				} else {
					target.setAttribute("display", "none");
				}
			}),
		);
	};

	const handleMoveLayer = (layerIdx: number, direction: -1 | 1) => {
		setSvgMarkup((prev) =>
			mutateSvgDocument(prev, (svgEl) => {
				const groups = getEditableGroups(svgEl);
				const targetIdx = layerIdx + direction;
				if (targetIdx < 0 || targetIdx >= groups.length) return;
				const current = groups[layerIdx];
				const sibling = groups[targetIdx];
				if (!current || !sibling || current.parentNode !== sibling.parentNode) {
					return;
				}
				const parent = current.parentNode;
				if (!parent) return;
				if (direction === -1) {
					parent.insertBefore(current, sibling);
				} else {
					parent.insertBefore(sibling, current);
				}
			}),
		);
	};

	const handleRecolorLayer = (layerIdx: number, hexColor: string) => {
		setSvgMarkup((prev) =>
			mutateSvgDocument(prev, (svgEl) => {
				const groups = getEditableGroups(svgEl);
				const target = groups[layerIdx];
				if (!target) return;
				const shapes = target.querySelectorAll(
					"path, rect, circle, ellipse, polygon, line, polyline",
				);
				if (shapes.length === 0) {
					target.setAttribute("fill", hexColor);
					return;
				}
				shapes.forEach((shape, idx) => {
					const hasStroke =
						shape.getAttribute("stroke") &&
						shape.getAttribute("stroke") !== "none";
					const hasFill =
						shape.getAttribute("fill") && shape.getAttribute("fill") !== "none";
					if (hasStroke && (!hasFill || idx % 2 === 1)) {
						shape.setAttribute("stroke", hexColor);
					} else if (hasFill) {
						shape.setAttribute("fill", hexColor);
					}
				});
			}),
		);
	};

	const handleEditText = (textIdx: number, nextValue: string) => {
		setSvgMarkup((prev) =>
			mutateSvgDocument(prev, (svgEl) => {
				const texts = Array.from(svgEl.querySelectorAll("text"));
				const target = texts[textIdx];
				if (target) {
					target.textContent = nextValue;
				}
			}),
		);
	};

	const handleRecolorText = (textIdx: number, hexColor: string) => {
		setSvgMarkup((prev) =>
			mutateSvgDocument(prev, (svgEl) => {
				const texts = Array.from(svgEl.querySelectorAll("text"));
				const target = texts[textIdx];
				if (target) {
					target.setAttribute("fill", hexColor);
				}
			}),
		);
	};

	const handleExportSvg = () => {
		if (!svgMarkup) return;
		const clean = sanitizeSvgMarkup(svgMarkup);
		const blob = new Blob([clean], { type: "image/svg+xml;charset=utf-8" });
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = "editable-layers-export.svg";
		document.body.appendChild(link);
		link.click();
		link.remove();
		URL.revokeObjectURL(url);
		onToast?.("Exported sanitized .svg file.");
	};

	return (
		<div className="space-y-6" data-testid="editable-layers-panel">
			<div className="rounded-xl border border-neutral-800 bg-neutral-950/90 p-5 space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
							<Layers className="w-4 h-4 text-[var(--accent-gold)]" aria-hidden="true" />
							<span>Create Editable Layers</span>
						</h2>
						<p className="text-xs text-neutral-400 mt-1">
							Generate layered vector SVGs or transparent PNG cutouts with{" "}
							<span className="font-mono text-neutral-200">
								gemini-nano-banana-3
							</span>
							, then toggle groups, reorder layers, edit text live, and export clean{" "}
							<span className="font-mono text-neutral-200">.svg</span>.
						</p>
					</div>
					<button
						type="button"
						onClick={() => {
							setSvgMarkup(sanitizeSvgMarkup(SAMPLE_EDITABLE_LAYERED_SVG));
							setPreviewImageUrl(null);
							setSourceLabel("Sample editable blueprint restored");
							setError(null);
						}}
						className="px-3.5 py-2 rounded-md border border-neutral-700 bg-neutral-900 text-xs text-neutral-200 hover:bg-neutral-800 cursor-pointer"
					>
						Load Sample SVG
					</button>
				</div>

				<div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
					<div className="lg:col-span-8 space-y-2">
						<label
							htmlFor="layers-prompt-input"
							className="block text-xs font-medium text-neutral-300"
						>
							Visual prompt
						</label>
						<textarea
							id="layers-prompt-input"
							rows={3}
							value={prompt}
							onChange={(e) => setPrompt(e.target.value)}
							placeholder="Describe the layered illustration, icon, UI badge, or diagram you want to generate..."
							className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
						/>
						<div className="flex flex-wrap gap-2 pt-1">
							{PROMPT_PRESETS.map((preset, idx) => (
								<button
									key={idx}
									type="button"
									onClick={() => setPrompt(preset)}
									className="px-3 py-1.5 rounded border border-neutral-800 bg-neutral-900/70 text-[12px] text-neutral-300 hover:border-neutral-600 hover:text-neutral-100 cursor-pointer text-left"
								>
									Preset {idx + 1}
								</button>
							))}
						</div>
					</div>

					<div className="lg:col-span-4 space-y-3">
						<div className="grid grid-cols-2 gap-2.5">
							<div>
								<label
									htmlFor="layers-mode-select"
									className="block text-xs font-medium text-neutral-300 mb-1"
								>
									Output Mode
								</label>
								<select
									id="layers-mode-select"
									value={mode}
									onChange={(e) =>
										setMode(
											e.target.value as "svg-layers" | "transparent-cutout",
										)
									}
									className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-100"
								>
									<option value="svg-layers">Layered SVG</option>
									<option value="transparent-cutout">Transparent PNG</option>
								</select>
							</div>
							<div>
								<label
									htmlFor="layers-aspect-select"
									className="block text-xs font-medium text-neutral-300 mb-1"
								>
									Aspect Ratio
								</label>
								<select
									id="layers-aspect-select"
									value={aspectRatio}
									onChange={(e) =>
										setAspectRatio(
											e.target.value as "16:9" | "4:3" | "1:1" | "3:4" | "9:16",
										)
									}
									className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-100"
								>
									<option value="16:9">16:9</option>
									<option value="4:3">4:3</option>
									<option value="1:1">1:1</option>
									<option value="3:4">3:4</option>
									<option value="9:16">9:16</option>
								</select>
							</div>
						</div>

						<div>
							<label
								htmlFor="layers-thinking-select"
								className="block text-xs font-medium text-neutral-300 mb-1"
							>
								Layout Reasoning Depth
							</label>
							<select
								id="layers-thinking-select"
								value={thinkingLevel}
								onChange={(e) =>
									setThinkingLevel(e.target.value as "MEDIUM" | "HIGH")
								}
								className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3 py-2 text-xs text-neutral-100"
							>
								<option value="MEDIUM">Medium (balanced)</option>
								<option value="HIGH">High (complex layering)</option>
							</select>
						</div>

						<button
							type="button"
							disabled={loading}
							onClick={() => void handleGenerate()}
							className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent-gold)] text-neutral-950 font-semibold text-sm hover:opacity-90 disabled:opacity-60 cursor-pointer"
						>
							{loading ? (
								<>
									<Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
									<span>Generating Layers...</span>
								</>
							) : (
								<>
									<Sparkles className="w-4 h-4" aria-hidden="true" />
									<span>Generate Editable Layers</span>
								</>
							)}
						</button>
					</div>
				</div>

				{error && (
					<div
						role="alert"
						className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200"
					>
						{error}
					</div>
				)}
			</div>

			<div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
				{/* Interactive Canvas Stage */}
				<div className="xl:col-span-7 rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<span className="text-xs text-neutral-400">
							{sourceLabel}
							{modelUsed ? ` · ${modelUsed}` : ""}
						</span>
						<div className="flex items-center gap-2">
							{svgMarkup && (
								<button
									type="button"
									onClick={handleExportSvg}
									className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-neutral-700 bg-neutral-900 text-xs font-medium text-neutral-100 hover:bg-neutral-800 cursor-pointer"
								>
									<Download className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Export .SVG</span>
								</button>
							)}
							{previewImageUrl && !svgMarkup && (
								<a
									href={previewImageUrl}
									download="nano-banana-cutout.png"
									className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-neutral-700 bg-neutral-900 text-xs font-medium text-neutral-100 hover:bg-neutral-800"
								>
									<Download className="w-3.5 h-3.5" aria-hidden="true" />
									<span>Download .PNG</span>
								</a>
							)}
						</div>
					</div>

					<div className="rounded-lg border border-neutral-800 bg-[#07080b] p-4 min-h-[280px] flex items-center justify-center overflow-hidden">
						{svgMarkup ? (
							<div
								ref={svgHostRef}
								data-testid="sanitized-svg-stage"
								className="w-full flex items-center justify-center"
							/>
						) : previewImageUrl ? (
							<img
								src={previewImageUrl}
								alt="Generated transparent cutout"
								className="max-h-[400px] w-auto object-contain rounded"
							/>
						) : (
							<p className="text-xs text-neutral-500">
								No visual loaded yet. Generate with Nano Banana 3 or load the sample SVG.
							</p>
						)}
					</div>
				</div>

				{/* Layer & Live Text Inspector */}
				<div className="xl:col-span-5 space-y-4">
					<div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-3">
						<div className="flex items-center justify-between">
							<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
								<Palette className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
								<span>SVG Group Layers ({parsed.layers.length})</span>
							</h3>
						</div>
						{parsed.layers.length === 0 ? (
							<p className="text-xs text-neutral-500">
								Load or generate a layered SVG to toggle, reorder, and recolor{" "}
								<code>&lt;g&gt;</code> groups.
							</p>
						) : (
							<div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
								{parsed.layers.map((layer, idx) => (
									<div
										key={`${layer.id}-${idx}`}
										data-testid={`svg-layer-row-${idx}`}
										className="flex items-center justify-between gap-2 rounded-lg border border-neutral-800 bg-neutral-900/90 px-3 py-2"
									>
										<div className="flex items-center gap-2 min-w-0">
											<button
												type="button"
												onClick={() => handleToggleLayer(idx)}
												aria-label={
													layer.visible
														? `Hide layer ${layer.label}`
														: `Show layer ${layer.label}`
												}
												className="p-1.5 rounded border border-neutral-700 bg-neutral-950 text-neutral-200 hover:bg-neutral-800 cursor-pointer shrink-0"
											>
												{layer.visible ? (
													<Eye className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
												) : (
													<EyeOff className="w-3.5 h-3.5 text-neutral-500" />
												)}
											</button>
											<span
												className={`text-xs truncate ${
													layer.visible
														? "text-neutral-100 font-medium"
														: "text-neutral-500 line-through"
												}`}
											>
												{layer.label}
											</span>
										</div>

										<div className="flex items-center gap-1.5 shrink-0">
											<input
												type="color"
												aria-label={`Recolor layer ${layer.label}`}
												value={layer.primaryFill}
												onChange={(e) => handleRecolorLayer(idx, e.target.value)}
												className="w-6 h-6 rounded border border-neutral-700 bg-transparent cursor-pointer"
											/>
											<button
												type="button"
												disabled={idx === 0}
												aria-label={`Move layer ${layer.label} up`}
												onClick={() => handleMoveLayer(idx, -1)}
												className="p-1 rounded border border-neutral-700 bg-neutral-950 text-neutral-300 hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
											>
												<ArrowUp className="w-3.5 h-3.5" />
											</button>
											<button
												type="button"
												disabled={idx === parsed.layers.length - 1}
												aria-label={`Move layer ${layer.label} down`}
												onClick={() => handleMoveLayer(idx, 1)}
												className="p-1 rounded border border-neutral-700 bg-neutral-950 text-neutral-300 hover:bg-neutral-800 disabled:opacity-40 cursor-pointer"
											>
												<ArrowDown className="w-3.5 h-3.5" />
											</button>
										</div>
									</div>
								))}
							</div>
						)}
					</div>

					<div className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-3">
						<h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 flex items-center gap-1.5">
							<TypeIcon className="w-3.5 h-3.5 text-[var(--accent-gold)]" aria-hidden="true" />
							<span>Live Text Elements ({parsed.texts.length})</span>
						</h3>
						{parsed.texts.length === 0 ? (
							<p className="text-xs text-neutral-500">
								No editable <code>&lt;text&gt;</code> elements in current asset.
							</p>
						) : (
							<div className="space-y-2 max-h-[210px] overflow-y-auto pr-1">
								{parsed.texts.map((item) => (
									<div
										key={item.index}
										className="flex items-center gap-2 rounded-lg border border-neutral-800 bg-neutral-900/90 px-2.5 py-2"
									>
										<input
											type="text"
											aria-label={`Edit SVG text ${item.index + 1}`}
											value={item.text}
											onChange={(e) =>
												handleEditText(item.index, e.target.value)
											}
											className="flex-1 min-w-0 rounded border border-neutral-700 bg-neutral-950 px-2.5 py-1.5 text-xs text-neutral-100 focus:outline-none focus:border-[var(--accent-gold)]"
										/>
										<input
											type="color"
											aria-label={`Recolor SVG text ${item.index + 1}`}
											value={item.fill}
											onChange={(e) =>
												handleRecolorText(item.index, e.target.value)
											}
											className="w-6 h-6 rounded border border-neutral-700 bg-transparent cursor-pointer shrink-0"
										/>
									</div>
								))}
							</div>
						)}
					</div>
				</div>
			</div>
		</div>
	);
}
