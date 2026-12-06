import { useMemo, useState } from "react";
import {
	AlertTriangle,
	Check,
	CheckCircle2,
	Code2,
	Copy,
	Download,
	Layers,
	Lock,
	Play,
	RefreshCw,
	Sliders,
	Sparkles,
} from "lucide-react";
import {
	detectSpatialOverlaps,
	generateBlenderPythonScript,
	parseBlenderScriptCoordinates,
	SPATIAL_PRESETS,
	type SpatialLayoutStatePayload,
	type SpatialPresetId,
	type SpatialSceneObject,
} from "../../lib/spatialLayoutEngine";
import { SpatialViewportCanvas } from "./SpatialViewportCanvas";

interface SpatialBlenderStudioViewProps {
	state: SpatialLayoutStatePayload;
	busy: boolean;
	onIterateStep: () => Promise<void>;
	onAutoConverge: () => Promise<void>;
	onLoadPreset: (presetId: SpatialPresetId) => Promise<void>;
	onSaveObjects: (
		objects: SpatialSceneObject[],
		summary?: string,
	) => Promise<void>;
}

export function SpatialBlenderStudioView({
	state,
	busy,
	onIterateStep,
	onAutoConverge,
	onLoadPreset,
	onSaveObjects,
}: SpatialBlenderStudioViewProps) {
	const [selectedObjectId, setSelectedObjectId] = useState<string | null>(
		state.objects[1]?.id ?? state.objects[0]?.id ?? null,
	);
	const [editedScript, setEditedScript] = useState<string | null>(null);
	const [scriptFeedback, setScriptFeedback] = useState<{
		type: "ok" | "error";
		text: string;
	} | null>(null);
	const [copiedScript, setCopiedScript] = useState(false);

	const audit = useMemo(
		() => detectSpatialOverlaps(state.objects, state.spec),
		[state.objects, state.spec],
	);

	const generatedScript = useMemo(
		() =>
			generateBlenderPythonScript(state.objects, state.spec, state.iteration),
		[state.objects, state.spec, state.iteration],
	);

	const scriptDraft = editedScript ?? generatedScript;
	const scriptDirty = editedScript !== null && editedScript !== generatedScript;

	const selectedObject = useMemo(
		() =>
			state.objects.find((o) => o.id === selectedObjectId) ??
			state.objects[0] ??
			null,
		[state.objects, selectedObjectId],
	);

	const handleNudgeObject = (
		objectId: string,
		patch: Partial<Pick<SpatialSceneObject, "x" | "y" | "rotZDeg">>,
	) => {
		setEditedScript(null);
		const nextObjects = state.objects.map((obj) =>
			obj.id === objectId ? { ...obj, ...patch } : obj,
		);
		void onSaveObjects(nextObjects, `Manual coordinate update on ${objectId}`);
	};

	const handleRunScriptPreview = async () => {
		const parsed = parseBlenderScriptCoordinates(scriptDraft, state.objects);
		if (parsed.parseError) {
			setScriptFeedback({ type: "error", text: parsed.parseError });
			return;
		}
		await onSaveObjects(
			parsed.updatedObjects,
			`Executed edited Blender bpy script (${parsed.matchedCount} objects updated)`,
		);
		setScriptFeedback({
			type: "ok",
			text: `Applied coordinates for ${parsed.matchedCount} Blender objects and refreshed 3D viewport preview.`,
		});
		setEditedScript(null);
	};

	const handleCopyScript = async () => {
		try {
			await navigator.clipboard.writeText(scriptDraft);
			setCopiedScript(true);
			window.setTimeout(() => setCopiedScript(false), 1800);
		} catch {
			setScriptFeedback({
				type: "error",
				text: "Clipboard access blocked — use Download .py instead.",
			});
		}
	};

	const handleDownloadScript = () => {
		const blob = new Blob([scriptDraft], { type: "text/x-python" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `blender_scene_layout_iter_${state.iteration}.py`;
		document.body.appendChild(a);
		a.click();
		a.remove();
		URL.revokeObjectURL(url);
	};

	return (
		<section
			aria-label="3D Spatial Design Prototyping & Blender Layout Studio"
			className="space-y-6"
		>
			{/* Editorial Studio Header */}
			<div className="rounded-2xl border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] p-5 sm:p-6">
				<div className="flex flex-col xl:flex-row xl:items-end justify-between gap-5">
					<div className="space-y-2.5 max-w-3xl">
						<div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tracking-wider uppercase">
							<span className="px-2.5 py-0.5 rounded-md bg-[var(--surface-active)] border border-[var(--accent-gold-rich)]/55 text-[var(--accent-gold)] font-semibold">
								BLENDER 4.X BPY
							</span>
							<span className="px-2.5 py-0.5 rounded-md bg-[var(--surface-clover-elevated)] border border-[var(--border-clover)] text-[var(--accent-silver)]">
								ITERATION {state.iteration}
							</span>
							<span
								className={`px-2.5 py-0.5 rounded-md border font-semibold ${
									audit.totalIssues === 0
										? "bg-[var(--surface-active)] border-[var(--accent-gold)]/60 text-[var(--accent-gold)]"
										: "bg-[var(--surface-critical)] border-[var(--accent-copper)]/60 text-[var(--accent-copper)]"
								}`}
							>
								{audit.specMatchPct}% SPEC MATCH
							</span>
						</div>
						<h1 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--accent-gold)]">
							3D Spatial Scene Layout &amp; Iterative Overlap Resolver
						</h1>
						<p className="text-sm text-[var(--accent-silver-muted)] leading-relaxed">
							Script architectural 3D layouts in Blender Python, render live viewport
							previews, detect bounding-box overlaps and {state.spec.minClearanceM}m
							walkway clearance violations, and iterate coordinates automatically
							until the scene converges to spec.
						</p>
					</div>

					{/* Primary Action Controls */}
					<div className="flex flex-wrap items-center gap-2.5 shrink-0">
						<button
							type="button"
							data-testid="spatial-iterate-step-btn"
							disabled={busy || audit.totalIssues === 0}
							onClick={() => {
								setEditedScript(null);
								void onIterateStep();
							}}
							className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold border border-[var(--accent-copper)]/65 bg-[var(--surface-active)] text-[var(--accent-copper)] hover:bg-[var(--surface-critical)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer"
						>
							<RefreshCw
								className={`w-3.5 h-3.5 ${busy ? "animate-spin" : ""}`}
							/>
							Iterate &amp; Resolve Step
						</button>

						<button
							type="button"
							data-testid="spatial-auto-converge-btn"
							disabled={busy || audit.totalIssues === 0}
							onClick={() => {
								setEditedScript(null);
								void onAutoConverge();
							}}
							className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer shadow-[0_0_24px_-8px_rgba(245,216,135,0.55)]"
						>
							<Sparkles className="w-3.5 h-3.5" />
							Auto-Converge to Spec
						</button>

						<button
							type="button"
							onClick={handleDownloadScript}
							className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-medium border border-[var(--border-clover-strong)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:border-[var(--accent-gold-rich)]/60 hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
						>
							<Download className="w-3.5 h-3.5" />
							Download .py
						</button>
					</div>
				</div>

				{/* Preset Scenario Rail */}
				<div className="mt-5 pt-4 border-t border-[var(--border-clover)] flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-2">
						<span className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)] mr-1">
							Scene Presets:
						</span>
						{(Object.keys(SPATIAL_PRESETS) as SpatialPresetId[]).map(
							(presetId) => {
								const preset = SPATIAL_PRESETS[presetId];
								const active = state.presetId === presetId;
								return (
									<button
										key={presetId}
										type="button"
										disabled={busy}
										onClick={() => {
											setEditedScript(null);
											setScriptFeedback(null);
											void onLoadPreset(presetId);
										}}
										className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
											active
												? "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/60"
												: "bg-[var(--surface-clover-secondary)] text-[var(--accent-silver-muted)] border-[var(--border-clover)] hover:text-[var(--accent-silver)] hover:border-[var(--border-clover-strong)]"
										}`}
									>
										{preset.label}
									</button>
								);
							},
						)}
					</div>
					<span className="text-xs text-[var(--accent-silver-muted)]">
						Click any 3D object in the viewport to inspect or adjust its Blender
						coordinates.
					</span>
				</div>
			</div>

			{/* 4 Metallic Summary KPI Cards */}
			<div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Active Iteration
					</div>
					<div
						data-testid="kpi-spatial-iteration"
						className="mt-1.5 text-2xl font-semibold text-[var(--accent-gold)] tabular-nums"
					>
						Iter #{state.iteration}
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)]">
						{state.objects.length} scripted Blender props
					</div>
				</div>

				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Object Overlaps
					</div>
					<div
						data-testid="kpi-spatial-overlaps"
						className={`mt-1.5 text-2xl font-semibold tabular-nums ${
							audit.overlapCount > 0
								? "text-[var(--accent-copper)]"
								: "text-[var(--accent-gold)]"
						}`}
					>
						{audit.overlapCount}
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)]">
						{audit.overlapCount > 0
							? "Highlighted in copper wireframe"
							: "Zero mesh intersections"}
					</div>
				</div>

				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Clearance Violations
					</div>
					<div
						data-testid="kpi-spatial-clearance"
						className={`mt-1.5 text-2xl font-semibold tabular-nums ${
							audit.clearanceViolationCount + audit.outOfBoundsCount > 0
								? "text-[var(--accent-copper)]"
								: "text-[var(--accent-silver)]"
						}`}
					>
						{audit.clearanceViolationCount + audit.outOfBoundsCount}
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)]">
						Min {state.spec.minClearanceM}m aisle · {state.spec.wallMarginM}m wall
						margin
					</div>
				</div>

				<div className="card-clover-interactive rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-4">
					<div className="text-[11px] font-mono uppercase tracking-wider text-[var(--accent-silver-muted)]">
						Spec Match Score
					</div>
					<div
						data-testid="kpi-spatial-spec-match"
						className={`mt-1.5 text-2xl font-semibold tabular-nums ${
							audit.specMatchPct === 100
								? "text-[var(--accent-gold)]"
								: "text-[var(--accent-silver)]"
						}`}
					>
						{audit.specMatchPct}%
					</div>
					<div className="mt-1 text-xs text-[var(--accent-silver-muted)]">
						{audit.specMatchPct === 100
							? "Ready for Cycles / Eevee render"
							: "Requires coordinate adjustment"}
					</div>
				</div>
			</div>

			{/* Full-Width Interactive 3D Three.js Viewport */}
			<SpatialViewportCanvas
				objects={state.objects}
				spec={state.spec}
				selectedObjectId={selectedObjectId}
				overlapObjectIds={audit.overlapObjectIds}
				conflictingObjectIds={audit.conflictingObjectIds}
				iteration={state.iteration}
				onSelectObject={setSelectedObjectId}
			/>

			{/* 12-Column Workbench: Audit + Inspector + History (Left) | Blender bpy Script (Right) */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
				{/* Left 6 Columns: Overlap Audit, Coordinate Inspector, Iteration Log */}
				<div className="lg:col-span-6 space-y-6">
					{/* Overlap & Clearance Audit Card */}
					<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-5">
						<div className="flex items-center justify-between gap-3 mb-4">
							<div className="flex items-center gap-2">
								{audit.totalIssues === 0 ? (
									<CheckCircle2 className="w-4 h-4 text-[var(--accent-gold)]" />
								) : (
									<AlertTriangle className="w-4 h-4 text-[var(--accent-copper)]" />
								)}
								<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
									Viewport Overlap &amp; Clearance Audit
								</h2>
							</div>
							<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
								{audit.conflicts.length} active findings
							</span>
						</div>

						{audit.conflicts.length === 0 ? (
							<div className="rounded-xl border border-[var(--accent-gold-rich)]/45 bg-[var(--surface-active)] px-4 py-3.5 text-xs text-[var(--accent-gold)] flex items-center gap-2.5">
								<CheckCircle2 className="w-4 h-4 shrink-0" />
								<span>
									All {state.objects.length} architectural objects satisfy the{" "}
									{state.spec.roomWidthM}m × {state.spec.roomDepthM}m room bay,{" "}
									{state.spec.minClearanceM}m walkway clearance, and zero-overlap
									spec.
								</span>
							</div>
						) : (
							<ul className="space-y-2">
								{audit.conflicts.map((conflict) => (
									<li key={conflict.id}>
										<button
											type="button"
											onClick={() => setSelectedObjectId(conflict.objectAId)}
											className="w-full text-left rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] hover:border-[var(--accent-copper)]/60 px-3.5 py-2.5 transition-colors cursor-pointer flex items-start justify-between gap-3"
										>
											<div className="space-y-0.5">
												<div className="text-xs font-medium text-[var(--accent-silver)]">
													{conflict.message}
												</div>
												<div className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
													Click to focus {conflict.objectAName} in viewport
												</div>
											</div>
											<span
												className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-mono uppercase font-semibold border ${
													conflict.type === "overlap"
														? "bg-[var(--surface-critical)] text-[var(--accent-copper)] border-[var(--accent-copper)]/50"
														: "bg-[var(--surface-active)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/45"
												}`}
											>
												{conflict.type}
											</span>
										</button>
									</li>
								))}
							</ul>
						)}
					</div>

					{/* Object Coordinate Inspector */}
					<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-5 space-y-4">
						<div className="flex items-center justify-between gap-3">
							<div className="flex items-center gap-2">
								<Sliders className="w-4 h-4 text-[var(--accent-gold)]" />
								<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
									Scene Outliner &amp; Coordinate Tweaker
								</h2>
							</div>
							<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
								Blender Z-up (meters)
							</span>
						</div>

						<div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
							{state.objects.map((obj) => {
								const isSelected = selectedObject?.id === obj.id;
								const hasOverlap = audit.overlapObjectIds.includes(obj.id);
								const hasConflict = audit.conflictingObjectIds.includes(obj.id);
								return (
									<button
										key={obj.id}
										type="button"
										onClick={() => setSelectedObjectId(obj.id)}
										className={`text-left rounded-xl px-3 py-2 border transition-colors cursor-pointer ${
											isSelected
												? "bg-[var(--surface-active)] border-[var(--accent-gold)]/70"
												: "bg-[var(--surface-clover-secondary)] border-[var(--border-clover)] hover:border-[var(--border-clover-strong)]"
										}`}
									>
										<div className="flex items-center justify-between gap-2">
											<span className="text-xs font-medium text-[var(--accent-silver)] truncate">
												{obj.label}
											</span>
											{obj.anchored ? (
												<Lock className="w-3 h-3 text-[var(--accent-gold)] shrink-0" />
											) : hasOverlap ? (
												<span className="text-[10px] font-mono font-semibold text-[var(--accent-copper)] shrink-0">
													OVERLAP
												</span>
											) : hasConflict ? (
												<span className="text-[10px] font-mono font-semibold text-[var(--accent-gold)] shrink-0">
													TIGHT
												</span>
											) : (
												<span className="text-[10px] font-mono text-[var(--accent-silver-muted)] shrink-0">
													OK
												</span>
											)}
										</div>
										<div className="mt-1 text-[11px] font-mono text-[var(--accent-silver-muted)] tabular-nums">
											X:{obj.x.toFixed(2)} · Y:{obj.y.toFixed(2)} · RZ:
											{obj.rotZDeg}°
										</div>
									</button>
								);
							})}
						</div>

						{selectedObject && (
							<div className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-4 space-y-3.5">
								<div className="flex items-center justify-between gap-2">
									<div>
										<div className="text-xs font-semibold text-[var(--accent-gold)] font-mono">
											{selectedObject.blenderName}
										</div>
										<div className="text-[11px] text-[var(--accent-silver-muted)]">
											Footprint {selectedObject.width}m × {selectedObject.depth}m
											× {selectedObject.height}m
											{selectedObject.anchored
												? " · Anchored hero centerpiece"
												: ""}
										</div>
									</div>
								</div>

								<div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
									<label className="block space-y-1">
										<span className="flex justify-between text-[11px] font-mono text-[var(--accent-silver-muted)]">
											<span>X (m)</span>
											<span className="text-[var(--accent-silver)] tabular-nums">
												{selectedObject.x.toFixed(2)}
											</span>
										</span>
										<input
											type="range"
											min={-4.2}
											max={4.2}
											step={0.1}
											value={selectedObject.x}
											onChange={(e) =>
												handleNudgeObject(selectedObject.id, {
													x: Number.parseFloat(e.target.value),
												})
											}
											className="w-full accent-[#f5d887] cursor-pointer"
										/>
									</label>

									<label className="block space-y-1">
										<span className="flex justify-between text-[11px] font-mono text-[var(--accent-silver-muted)]">
											<span>Y (m)</span>
											<span className="text-[var(--accent-silver)] tabular-nums">
												{selectedObject.y.toFixed(2)}
											</span>
										</span>
										<input
											type="range"
											min={-3.2}
											max={3.2}
											step={0.1}
											value={selectedObject.y}
											onChange={(e) =>
												handleNudgeObject(selectedObject.id, {
													y: Number.parseFloat(e.target.value),
												})
											}
											className="w-full accent-[#e59363] cursor-pointer"
										/>
									</label>

									<label className="block space-y-1">
										<span className="flex justify-between text-[11px] font-mono text-[var(--accent-silver-muted)]">
											<span>Rot Z (°)</span>
											<span className="text-[var(--accent-silver)] tabular-nums">
												{selectedObject.rotZDeg}°
											</span>
										</span>
										<input
											type="range"
											min={-180}
											max={180}
											step={5}
											value={selectedObject.rotZDeg}
											onChange={(e) =>
												handleNudgeObject(selectedObject.id, {
													rotZDeg: Number.parseInt(e.target.value, 10),
												})
											}
											className="w-full accent-[#e8ecf2] cursor-pointer"
										/>
									</label>
								</div>
							</div>
						)}
					</div>

					{/* Iterative Coordinate Adjustment Log */}
					<div className="rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-5">
						<div className="flex items-center justify-between gap-2 mb-3.5">
							<div className="flex items-center gap-2">
								<Layers className="w-4 h-4 text-[var(--accent-copper)]" />
								<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
									Iteration &amp; Coordinate Delta History
								</h2>
							</div>
							<span className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
								{state.history.length} pass
								{state.history.length === 1 ? "" : "es"}
							</span>
						</div>

						<div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
							{state.history.map((entry, idx) => (
								<div
									key={`${entry.iteration}-${idx}`}
									className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-3 space-y-1.5"
								>
									<div className="flex items-center justify-between gap-2 text-xs">
										<span className="font-mono font-semibold text-[var(--accent-gold)]">
											Iter #{entry.iteration}
										</span>
										<span
											className={`font-mono text-[11px] ${
												entry.specMatchPct === 100
													? "text-[var(--accent-gold)]"
													: "text-[var(--accent-copper)]"
											}`}
										>
											{entry.specMatchPct}% match · {entry.overlapCount} overlaps
										</span>
									</div>
									<p className="text-xs text-[var(--accent-silver-muted)]">
										{entry.summary}
									</p>
									{entry.adjustments.length > 0 && (
										<div className="pt-1 flex flex-wrap gap-1.5">
											{entry.adjustments.slice(0, 4).map((adj) => (
												<span
													key={`${entry.iteration}-${adj.objectId}`}
													className="px-2 py-0.5 rounded bg-[var(--surface-active)] border border-[var(--border-clover)] text-[10px] font-mono text-[var(--accent-silver)] tabular-nums"
												>
													{adj.blenderName}: ({adj.fromX.toFixed(1)},
													{adj.fromY.toFixed(1)}) → ({adj.toX.toFixed(1)},
													{adj.toY.toFixed(1)})
												</span>
											))}
											{entry.adjustments.length > 4 && (
												<span className="text-[10px] font-mono text-[var(--accent-silver-muted)] self-center">
													+{entry.adjustments.length - 4} more
												</span>
											)}
										</div>
									)}
								</div>
							))}
						</div>
					</div>
				</div>

				{/* Right 6 Columns: Editable Blender 4.x Python (bpy) Layout Script */}
				<div className="lg:col-span-6 rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] p-5 flex flex-col">
					<div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
						<div className="flex items-center gap-2">
							<Code2 className="w-4 h-4 text-[var(--accent-gold)]" />
							<div>
								<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
									Blender Python (bpy) Scene Script
								</h2>
								<p className="text-[11px] text-[var(--accent-silver-muted)]">
									Edit coordinates directly and run preview to verify overlaps
									live.
								</p>
							</div>
						</div>

						<div className="flex items-center gap-2">
							<button
								type="button"
								onClick={() => void handleCopyScript()}
								className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] text-[var(--accent-silver)] hover:border-[var(--accent-gold-rich)]/55 hover:text-[var(--accent-gold)] transition-colors cursor-pointer"
							>
								{copiedScript ? (
									<Check className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
								) : (
									<Copy className="w-3.5 h-3.5" />
								)}
								{copiedScript ? "Copied" : "Copy"}
							</button>

							<button
								type="button"
								data-testid="spatial-run-script-btn"
								disabled={busy}
								onClick={() => void handleRunScriptPreview()}
								className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold border border-[var(--accent-gold-rich)]/65 bg-[var(--surface-warning)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] disabled:opacity-45 transition-colors cursor-pointer"
							>
								<Play className="w-3.5 h-3.5" />
								Run Script &amp; Preview
							</button>
						</div>
					</div>

					{scriptFeedback && (
						<div
							role={scriptFeedback.type === "error" ? "alert" : "status"}
							className={`mb-3 px-3.5 py-2 rounded-xl text-xs border ${
								scriptFeedback.type === "error"
									? "bg-[var(--surface-critical)] border-[var(--accent-copper)]/60 text-[var(--accent-copper)]"
									: "bg-[var(--surface-active)] border-[var(--accent-gold-rich)]/55 text-[var(--accent-gold)]"
							}`}
						>
							{scriptFeedback.text}
						</div>
					)}

					<textarea
						aria-label="Blender Python bpy layout script editor"
						data-testid="spatial-bpy-editor"
						value={scriptDraft}
						onChange={(e) => {
							setEditedScript(e.target.value);
							if (scriptFeedback) setScriptFeedback(null);
						}}
						spellCheck={false}
						className="w-full min-h-[540px] flex-1 rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] p-4 font-mono text-xs leading-relaxed text-[var(--accent-silver)] focus:outline-none focus:border-[var(--accent-gold-rich)] resize-y"
					/>

					<div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--accent-silver-muted)]">
						<span>
							{scriptDirty
								? "Unsaved script edits — click Run Script & Preview to apply"
								: `Synced with Iteration #${state.iteration} viewport state`}
						</span>
						<span>blender --background --python scene_layout.py</span>
					</div>
				</div>
			</div>
		</section>
	);
}
