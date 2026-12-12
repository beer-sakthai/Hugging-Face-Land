import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import {
	generateHypercube,
	projectHypercubeFrame,
	type HyperDimensionCount,
	type UiDimensionMode,
} from "../../lib/hyperDimensionEngine";

interface HyperDimensionStageProps {
	dimensionMode: UiDimensionMode;
	onChangeDimensionMode: (mode: UiDimensionMode) => void;
}

interface RgbColor {
	r: number;
	g: number;
	b: number;
}

interface StagePalette {
	gold: RgbColor;
	goldRich: RgbColor;
	copper: RgbColor;
	silver: RgbColor;
}

const POLYTOPE_MODES: Array<{ dim: HyperDimensionCount; label: string }> = [
	{ dim: 4, label: "4D" },
	{ dim: 5, label: "5D" },
	{ dim: 6, label: "6D" },
];

const WORKSPACE_DEPTH_MODES: Array<{ id: UiDimensionMode; label: string }> = [
	{ id: "standard", label: "Standard" },
	{ id: "5d", label: "5D" },
	{ id: "6d", label: "6D" },
];

function parseCssColor(raw: string, fallback: RgbColor): RgbColor {
	const value = raw.trim();
	if (value.startsWith("#")) {
		const hex = value.slice(1);
		if (hex.length === 3) {
			return {
				r: Number.parseInt(hex[0] + hex[0], 16),
				g: Number.parseInt(hex[1] + hex[1], 16),
				b: Number.parseInt(hex[2] + hex[2], 16),
			};
		}
		if (hex.length >= 6) {
			return {
				r: Number.parseInt(hex.slice(0, 2), 16),
				g: Number.parseInt(hex.slice(2, 4), 16),
				b: Number.parseInt(hex.slice(4, 6), 16),
			};
		}
	}
	const rgbMatch = value.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
	if (rgbMatch) {
		return {
			r: Number.parseInt(rgbMatch[1], 10),
			g: Number.parseInt(rgbMatch[2], 10),
			b: Number.parseInt(rgbMatch[3], 10),
		};
	}
	return fallback;
}

function mixRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
	const clamped = Math.max(0, Math.min(1, t));
	return {
		r: Math.round(a.r + (b.r - a.r) * clamped),
		g: Math.round(a.g + (b.g - a.g) * clamped),
		b: Math.round(a.b + (b.b - a.b) * clamped),
	};
}

function rgba(c: RgbColor, alpha: number): string {
	return `rgba(${c.r}, ${c.g}, ${c.b}, ${Math.max(0, Math.min(1, alpha)).toFixed(3)})`;
}

function readStagePalette(): StagePalette {
	if (typeof window === "undefined" || typeof document === "undefined") {
		return {
			gold: { r: 230, g: 200, b: 122 },
			goldRich: { r: 201, g: 162, b: 75 },
			copper: { r: 227, g: 155, b: 116 },
			silver: { r: 236, g: 238, b: 242 },
		};
	}

	const root = document.documentElement;
	const styles = window.getComputedStyle(root);

	return {
		gold: parseCssColor(styles.getPropertyValue("--accent-gold"), {
			r: 230,
			g: 200,
			b: 122,
		}),
		goldRich: parseCssColor(styles.getPropertyValue("--accent-gold-rich"), {
			r: 201,
			g: 162,
			b: 75,
		}),
		copper: parseCssColor(styles.getPropertyValue("--accent-copper"), {
			r: 227,
			g: 155,
			b: 116,
		}),
		silver: parseCssColor(styles.getPropertyValue("--accent-silver"), {
			r: 236,
			g: 238,
			b: 242,
		}),
	};
}

export function HyperDimensionStage({
	dimensionMode,
	onChangeDimensionMode,
}: HyperDimensionStageProps) {
	const [polytopeDim, setPolytopeDim] = useState<HyperDimensionCount>(() =>
		dimensionMode === "5d" ? 5 : 6,
	);
	const [paused, setPaused] = useState(false);

	const containerRef = useRef<HTMLDivElement | null>(null);
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const paletteRef = useRef<StagePalette>(readStagePalette());

	// Smoothly damped pointer & drag state in radians
	const targetPointerRef = useRef({ x: 0.18, y: -0.14 });
	const smoothPointerRef = useRef({ x: 0.18, y: -0.14 });
	const dragStateRef = useRef<{
		active: boolean;
		lastX: number;
		lastY: number;
		offsetX: number;
		offsetY: number;
	}>({
		active: false,
		lastX: 0,
		lastY: 0,
		offsetX: 0,
		offsetY: 0,
	});
	const timeRef = useRef(1.15);

	// Track live CSS variable and section theme changes on <html>
	useEffect(() => {
		paletteRef.current = readStagePalette();
		const observer = new MutationObserver(() => {
			paletteRef.current = readStagePalette();
		});
		observer.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class", "style", "data-section-theme"],
		});
		return () => observer.disconnect();
	}, []);

	// HiDPI Canvas animation loop with ResizeObserver & reduced-motion support
	useEffect(() => {
		const canvas = canvasRef.current;
		const container = containerRef.current;
		if (!canvas || !container) return;

		const ctx = canvas.getContext("2d");
		if (!ctx) return;

		const reducedMotionQuery = window.matchMedia(
			"(prefers-reduced-motion: reduce)",
		);

		let width = Math.max(240, container.clientWidth);
		let height = Math.max(200, container.clientHeight);
		let dpr = Math.min(2, window.devicePixelRatio || 1);

		const syncCanvasSize = () => {
			width = Math.max(240, container.clientWidth);
			height = Math.max(200, container.clientHeight);
			dpr = Math.min(2, window.devicePixelRatio || 1);
			canvas.width = Math.round(width * dpr);
			canvas.height = Math.round(height * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		};

		syncCanvasSize();
		const resizeObserver = new ResizeObserver(syncCanvasSize);
		resizeObserver.observe(container);

		let rafId = 0;
		let lastTs = performance.now();
		let lastDrawTs = 0;

		const renderFrame = (now: number) => {
			rafId = window.requestAnimationFrame(renderFrame);

			if (document.hidden) {
				lastTs = now;
				return;
			}

			// Keep ~30fps cadence for crisp motion without starving low-power GPUs or main thread
			if (lastDrawTs !== 0 && now - lastDrawTs < 32) {
				return;
			}
			lastDrawTs = now;

			const dt = Math.min(0.06, Math.max(0, (now - lastTs) / 1000));
			lastTs = now;

			const reduceMotion = reducedMotionQuery.matches;
			if (!paused && !reduceMotion) {
				timeRef.current += dt;
			}

			// Exponentially ease pointer orientation toward target + drag offset
			const tx = targetPointerRef.current.x + dragStateRef.current.offsetX;
			const ty = targetPointerRef.current.y + dragStateRef.current.offsetY;
			const lerp = reduceMotion ? 1 : 1 - Math.exp(-dt * 8);
			smoothPointerRef.current.x += (tx - smoothPointerRef.current.x) * lerp;
			smoothPointerRef.current.y += (ty - smoothPointerRef.current.y) * lerp;

			const palette = paletteRef.current;
			const cx = width * 0.5;
			const cy = height * 0.48;
			const minSide = Math.min(width, height);

			ctx.clearRect(0, 0, width, height);

			// 1. Subtle volumetric ambient core glow behind the polytope
			const haloRadius = minSide * 0.5;
			const halo = ctx.createRadialGradient(cx, cy, 4, cx, cy, haloRadius);
			halo.addColorStop(0, rgba(palette.goldRich, 0.24));
			halo.addColorStop(0.52, rgba(palette.copper, 0.1));
			halo.addColorStop(1, rgba(palette.goldRich, 0));
			ctx.fillStyle = halo;
			ctx.fillRect(0, 0, width, height);

			// 1b. Floating Z-plane optical floor reflection beneath the polytope
			const floorY = height * 0.87;
			const floorRx = minSide * 0.34;
			const floorRy = Math.max(6, minSide * 0.055);
			ctx.save();
			ctx.translate(cx, floorY);
			ctx.scale(1, floorRy / floorRx);
			const floorGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, floorRx);
			floorGlow.addColorStop(0, rgba(palette.goldRich, 0.24));
			floorGlow.addColorStop(1, rgba(palette.goldRich, 0));
			ctx.fillStyle = floorGlow;
			ctx.beginPath();
			ctx.arc(0, 0, floorRx, 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();

			// 2. Spatial depth orbital rings & subtle coordinate axes
			const ringAlpha = 0.15;
			ctx.save();
			ctx.strokeStyle = rgba(palette.silver, ringAlpha);
			ctx.lineWidth = 0.75;

			for (let i = 1; i <= 3; i += 1) {
				const rx = minSide * (0.145 * i + 0.05);
				const ry = rx * (0.44 + 0.08 * Math.cos(smoothPointerRef.current.y));
				ctx.beginPath();
				ctx.ellipse(
					cx,
					cy,
					rx,
					Math.max(10, Math.abs(ry)),
					smoothPointerRef.current.x * 0.18,
					0,
					Math.PI * 2,
				);
				ctx.stroke();
			}

			// Faint horizon baseline
			ctx.beginPath();
			ctx.moveTo(cx - minSide * 0.44, cy);
			ctx.lineTo(cx + minSide * 0.44, cy);
			ctx.moveTo(cx, cy - minSide * 0.4);
			ctx.lineTo(cx, cy + minSide * 0.4);
			ctx.strokeStyle = rgba(palette.silver, 0.08);
			ctx.stroke();
			ctx.restore();

			// 3. Project N-D hypercube into depth-sorted 2D geometry
			const frame = projectHypercubeFrame(
				polytopeDim,
				timeRef.current,
				width,
				height,
				smoothPointerRef.current.x,
				smoothPointerRef.current.y,
			);

			// 4. Draw depth-sorted edges with 5D/6D higher-axis chromatic blending
			ctx.lineCap = "round";
			const baseEdgeOpacity = polytopeDim === 6 ? 0.62 : polytopeDim === 5 ? 0.74 : 0.86;
			for (let i = 0; i < frame.edges.length; i += 1) {
				const edge = frame.edges[i];
				// Map hyperPhase [-1, 1] -> [0, 1] for copper <-> gold chromatic separation
				const phaseT = (edge.avgHyperPhase + 1) * 0.5;
				const edgeColor = mixRgb(palette.copper, palette.gold, phaseT);
				const depthCurve = 0.18 + edge.avgDepth * 0.82;
				const alpha = depthCurve * baseEdgeOpacity * 0.88;
				const lineWidth =
					(polytopeDim === 6 ? 0.55 : 0.7) + edge.avgDepth * (polytopeDim === 6 ? 0.95 : 1.15);

				ctx.strokeStyle = rgba(edgeColor, alpha);
				ctx.lineWidth = lineWidth;
				ctx.beginPath();
				ctx.moveTo(edge.from.x, edge.from.y);
				ctx.lineTo(edge.to.x, edge.to.y);
				ctx.stroke();
			}

			// 5. Draw luminous depth-scaled vertices
			for (let i = 0; i < frame.vertices.length; i += 1) {
				const v = frame.vertices[i];
				const phaseT = (v.hyperPhase + 1) * 0.5;
				const nodeColor = mixRgb(palette.copper, palette.gold, phaseT);
				const radius =
					(polytopeDim === 6 ? 1.15 : 1.45) + v.depth * (polytopeDim === 6 ? 1.75 : 2.15);
				const alpha = 0.28 + v.depth * 0.72;

				// Specular outer glow for foreground vertices
				if (v.depth > 0.6) {
					ctx.beginPath();
					ctx.arc(v.x, v.y, radius * 2.35, 0, Math.PI * 2);
					ctx.fillStyle = rgba(nodeColor, (v.depth - 0.55) * 0.32);
					ctx.fill();
				}

				ctx.beginPath();
				ctx.arc(v.x, v.y, radius, 0, Math.PI * 2);
				ctx.fillStyle = rgba(
					v.depth > 0.78 ? palette.silver : nodeColor,
					alpha,
				);
				ctx.fill();
			}
		};

		rafId = window.requestAnimationFrame(renderFrame);

		return () => {
			window.cancelAnimationFrame(rafId);
			resizeObserver.disconnect();
		};
	}, [polytopeDim, paused]);

	const geometry = generateHypercube(polytopeDim);

	const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
		const rect = event.currentTarget.getBoundingClientRect();
		if (rect.width <= 0 || rect.height <= 0) return;

		if (dragStateRef.current.active) {
			const dx = (event.clientX - dragStateRef.current.lastX) / rect.width;
			const dy = (event.clientY - dragStateRef.current.lastY) / rect.height;
			dragStateRef.current.offsetX += dx * 2.8;
			dragStateRef.current.offsetY += dy * 2.4;
			dragStateRef.current.lastX = event.clientX;
			dragStateRef.current.lastY = event.clientY;
			return;
		}

		const nx = ((event.clientX - rect.left) / rect.width - 0.5) * 1.1;
		const ny = ((event.clientY - rect.top) / rect.height - 0.5) * 0.9;
		targetPointerRef.current = { x: nx, y: ny };
	};

	const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
		event.currentTarget.setPointerCapture(event.pointerId);
		dragStateRef.current.active = true;
		dragStateRef.current.lastX = event.clientX;
		dragStateRef.current.lastY = event.clientY;
	};

	const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
		if (event.currentTarget.hasPointerCapture(event.pointerId)) {
			event.currentTarget.releasePointerCapture(event.pointerId);
		}
		dragStateRef.current.active = false;
	};

	const handlePointerLeave = () => {
		if (!dragStateRef.current.active) {
			targetPointerRef.current = { x: 0.18, y: -0.14 };
		}
	};

	return (
		<div
			data-testid="hyper-dimension-stage"
			className="dimension-stage-shell rounded-xl border border-[var(--border-clover)] bg-[var(--surface-clover-dark)]/85 flex flex-col justify-between overflow-hidden"
		>
			{/* Stage Header */}
			<div className="px-3.5 py-2.5 border-b border-[var(--border-silver)]/70 flex flex-wrap items-center justify-between gap-2">
				<div className="flex items-center gap-1.5 text-xs min-w-0">
					<span
						data-testid="hyper-polytope-name"
						className="font-medium text-[var(--accent-gold)] whitespace-nowrap"
					>
						{geometry.name}
					</span>
					<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
						·
					</span>
					<span className="font-mono text-[11px] tabular-nums text-[var(--accent-silver-muted)] whitespace-nowrap">
						{geometry.vertices.length}v · {geometry.edges.length}e
					</span>
				</div>

				<div className="flex items-center gap-1.5 shrink-0">
					<div
						role="group"
						aria-label="Polytope projection dimension"
						className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-[var(--surface-clover-secondary)] border border-[var(--border-silver)]"
					>
						{POLYTOPE_MODES.map((item) => {
							const active = polytopeDim === item.dim;
							return (
								<button
									key={item.dim}
									type="button"
									aria-pressed={active}
									onClick={() => setPolytopeDim(item.dim)}
									className={`px-2 py-0.5 text-[11px] font-mono font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
									}`}
								>
									{item.label}
								</button>
							);
						})}
					</div>

					<button
						type="button"
						onClick={() => setPaused((prev) => !prev)}
						aria-label={paused ? "Resume 6D rotation" : "Pause 6D rotation"}
						aria-pressed={paused}
						className="inline-flex items-center justify-center w-6 h-6 rounded-md border border-[var(--border-silver)] bg-[var(--surface-control)] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--accent-gold)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
					>
						{paused ? (
							<Play className="w-3 h-3" aria-hidden="true" />
						) : (
							<Pause className="w-3 h-3" aria-hidden="true" />
						)}
					</button>
				</div>
			</div>

			{/* Interactive 5D/6D Spatial Projection Well */}
			<div
				ref={containerRef}
				onPointerMove={handlePointerMove}
				onPointerDown={handlePointerDown}
				onPointerUp={handlePointerUp}
				onPointerCancel={handlePointerUp}
				onPointerLeave={handlePointerLeave}
				className="dimension-stage-well relative h-52 sm:h-56 xl:h-full xl:min-h-[230px] w-full cursor-grab active:cursor-grabbing select-none touch-none"
			>
				<canvas
					ref={canvasRef}
					aria-label={`Interactive ${geometry.name} spatial projection with ${geometry.vertices.length} vertices and ${geometry.edges.length} edges`}
					className="block w-full h-full"
				/>
				<span
					aria-hidden="true"
					className="pointer-events-none absolute bottom-2 right-3 text-[11px] text-[var(--accent-silver-muted)]/85"
				>
					Drag to rotate planes
				</span>
			</div>

			{/* Workspace Depth Mode Switcher */}
			<div className="px-3.5 py-2 border-t border-[var(--border-silver)]/70 flex flex-wrap items-center justify-between gap-2 text-xs">
				<span className="text-[11px] font-medium text-[var(--accent-silver-muted)]">
					Workspace Depth
				</span>
				<div
					role="group"
					aria-label="Workspace dimensional depth"
					data-testid="workspace-depth-switcher"
					className="inline-flex items-center gap-0.5 p-0.5 rounded-md bg-[var(--surface-clover-secondary)] border border-[var(--border-silver)]"
				>
					{WORKSPACE_DEPTH_MODES.map((opt) => {
						const active = dimensionMode === opt.id;
						return (
							<button
								key={opt.id}
								type="button"
								aria-pressed={active}
								onClick={() => {
									if (opt.id === "5d") {
										setPolytopeDim(5);
									} else if (opt.id === "6d") {
										setPolytopeDim(6);
									}
									onChangeDimensionMode(opt.id);
								}}
								className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
									active
										? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] border border-transparent"
								}`}
							>
								{opt.label}
							</button>
						);
					})}
				</div>
			</div>
		</div>
	);
}
