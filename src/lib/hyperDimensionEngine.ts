export type HyperDimensionCount = 4 | 5 | 6;

export type UiDimensionMode = "standard" | "4d" | "5d" | "6d";

export interface HyperGeometry {
	dimension: HyperDimensionCount;
	name: string;
	vertices: number[][];
	edges: Array<[number, number]>;
}

export interface RotationPlane {
	axisA: number;
	axisB: number;
	angle: number;
}

export interface ProjectedVertex {
	index: number;
	x: number;
	y: number;
	/** Normalized depth in [0, 1] where 1 is closest to viewer */
	depth: number;
	/** Higher-dimensional coordinate intensity (W/V/U) in [-1, 1] */
	hyperPhase: number;
}

export interface ProjectedEdge {
	from: ProjectedVertex;
	to: ProjectedVertex;
	avgDepth: number;
	avgHyperPhase: number;
}

export const DIMENSION_MODE_STORAGE_KEY = "hfl:ui-dimension-mode";

const POLYTOPE_NAMES: Record<HyperDimensionCount, string> = {
	4: "4D Tesseract",
	5: "5D Penteract",
	6: "6D Hexeract",
};

const GEOMETRY_CACHE = new Map<HyperDimensionCount, HyperGeometry>();

/**
 * Generates an N-dimensional hypercube (4D Tesseract, 5D Penteract, or 6D Hexeract)
 * with exact 2^N vertices in {-1, +1}^N and N * 2^(N-1) unit-Hamming edges.
 */
export function generateHypercube(
	dimension: HyperDimensionCount,
): HyperGeometry {
	const cached = GEOMETRY_CACHE.get(dimension);
	if (cached) return cached;

	const vertexCount = 1 << dimension;
	const vertices: number[][] = [];
	for (let mask = 0; mask < vertexCount; mask += 1) {
		const coords: number[] = [];
		for (let axis = 0; axis < dimension; axis += 1) {
			coords.push((mask & (1 << axis)) !== 0 ? 1 : -1);
		}
		vertices.push(coords);
	}

	const edges: Array<[number, number]> = [];
	for (let mask = 0; mask < vertexCount; mask += 1) {
		for (let axis = 0; axis < dimension; axis += 1) {
			const neighbor = mask ^ (1 << axis);
			if (neighbor > mask) {
				edges.push([mask, neighbor]);
			}
		}
	}

	const geometry: HyperGeometry = {
		dimension,
		name: POLYTOPE_NAMES[dimension],
		vertices,
		edges,
	};
	GEOMETRY_CACHE.set(dimension, geometry);
	return geometry;
}

/**
 * Applies a sequence of exact orthogonal Givens rotations across N-dimensional
 * planes (preserves Euclidean norm).
 */
export function rotateHyperPoint(
	point: readonly number[],
	planes: readonly RotationPlane[],
): number[] {
	const out = point.slice();
	const dim = out.length;

	for (let i = 0; i < planes.length; i += 1) {
		const { axisA, axisB, angle } = planes[i];
		if (
			axisA === axisB ||
			axisA < 0 ||
			axisB < 0 ||
			axisA >= dim ||
			axisB >= dim ||
			angle === 0
		) {
			continue;
		}
		const cos = Math.cos(angle);
		const sin = Math.sin(angle);
		const a = out[axisA];
		const b = out[axisB];
		out[axisA] = a * cos - b * sin;
		out[axisB] = a * sin + b * cos;
	}

	return out;
}

/**
 * Recursively projects an N-dimensional point down through (N-1)D -> ... -> 3D -> 2D
 * using perspective division at every higher-dimensional slice.
 */
export function projectHyperPointTo2D(
	point: readonly number[],
	scale: number,
	centerX: number,
	centerY: number,
	cameraDistance = 3.35,
): { x: number; y: number; depth: number; hyperPhase: number } {
	let current = point.slice();
	let higherSum = 0;
	let higherCount = 0;

	// Track average higher-dimension coordinates (axes >= 3: W, V, U) for 5D/6D chromatic layering
	for (let axis = 3; axis < current.length; axis += 1) {
		higherSum += current[axis];
		higherCount += 1;
	}

	// Recursively collapse from dim N down to 3D via perspective projection
	while (current.length > 3) {
		const lastAxis = current[current.length - 1];
		const denom = Math.max(0.85, cameraDistance - lastAxis * 0.65);
		const factor = cameraDistance / denom;
		const next: number[] = [];
		for (let i = 0; i < current.length - 1; i += 1) {
			next.push(current[i] * factor * 0.86);
		}
		current = next;
	}

	const z = current[2] ?? 0;
	const perspective = cameraDistance / Math.max(0.95, cameraDistance - z * 0.52);
	const x = centerX + current[0] * perspective * scale;
	const y = centerY + current[1] * perspective * scale;

	const rawDepth = (z + 2.4) / 4.8;
	const depth = Math.max(0, Math.min(1, rawDepth));
	const hyperPhase =
		higherCount > 0 ? Math.max(-1, Math.min(1, higherSum / higherCount)) : 0;

	return { x, y, depth, hyperPhase };
}

/**
 * Builds rotation planes for smooth, hypnotic 4D/5D/6D motion plus pointer tilt.
 */
export function buildHyperRotationPlanes(
	dimension: HyperDimensionCount,
	timeSec: number,
	pointerX = 0,
	pointerY = 0,
): RotationPlane[] {
	const planes: RotationPlane[] = [
		{ axisA: 0, axisB: 2, angle: timeSec * 0.34 + pointerX * 0.65 }, // XZ
		{ axisA: 1, axisB: 2, angle: timeSec * 0.22 + pointerY * 0.55 }, // YZ
		{ axisA: 0, axisB: 3, angle: timeSec * 0.42 }, // XW (4th dim)
		{ axisA: 2, axisB: 3, angle: timeSec * 0.27 }, // ZW (4th dim)
	];

	if (dimension >= 5) {
		planes.push(
			{ axisA: 1, axisB: 4, angle: timeSec * 0.31 + pointerX * 0.25 }, // YV (5th dim)
			{ axisA: 3, axisB: 4, angle: timeSec * 0.24 }, // WV (4D-5D coupling)
		);
	}

	if (dimension >= 6) {
		planes.push(
			{ axisA: 0, axisB: 5, angle: timeSec * 0.26 - pointerY * 0.25 }, // XU (6th dim)
			{ axisA: 4, axisB: 5, angle: timeSec * 0.35 }, // VU (5D-6D coupling)
		);
	}

	return planes;
}

/**
 * Projects an entire hypercube into depth-sorted 2D vertices and edges ready for rendering.
 */
export function projectHypercubeFrame(
	dimension: HyperDimensionCount,
	timeSec: number,
	width: number,
	height: number,
	pointerX = 0,
	pointerY = 0,
): { vertices: ProjectedVertex[]; edges: ProjectedEdge[] } {
	const geometry = generateHypercube(dimension);
	const planes = buildHyperRotationPlanes(dimension, timeSec, pointerX, pointerY);
	const scale = Math.min(width, height) * (dimension === 6 ? 0.205 : dimension === 5 ? 0.23 : 0.255);
	const cx = width * 0.5;
	const cy = height * 0.5;

	const vertices: ProjectedVertex[] = geometry.vertices.map((pt, index) => {
		const rotated = rotateHyperPoint(pt, planes);
		const projected = projectHyperPointTo2D(rotated, scale, cx, cy);
		return {
			index,
			...projected,
		};
	});

	const edges: ProjectedEdge[] = geometry.edges.map(([a, b]) => {
		const from = vertices[a];
		const to = vertices[b];
		return {
			from,
			to,
			avgDepth: (from.depth + to.depth) * 0.5,
			avgHyperPhase: (from.hyperPhase + to.hyperPhase) * 0.5,
		};
	});

	edges.sort((left, right) => left.avgDepth - right.avgDepth);
	return { vertices, edges };
}

export function normalizeDimensionMode(raw: string | null | undefined): UiDimensionMode {
	if (raw === "standard" || raw === "4d" || raw === "5d" || raw === "6d") {
		return raw;
	}
	return "6d";
}

export function readPersistedDimensionMode(): UiDimensionMode {
	if (typeof window === "undefined") return "6d";
	try {
		return normalizeDimensionMode(
			window.localStorage.getItem(DIMENSION_MODE_STORAGE_KEY),
		);
	} catch {
		return "6d";
	}
}

export function persistDimensionMode(mode: UiDimensionMode): void {
	if (typeof window === "undefined") return;
	try {
		window.localStorage.setItem(DIMENSION_MODE_STORAGE_KEY, mode);
	} catch {
		// Ignore storage quota / private mode restrictions
	}
}

export function applyDimensionModeToRoot(
	mode: UiDimensionMode,
	rootElement?: HTMLElement | null,
): void {
	const target =
		rootElement !== undefined
			? rootElement
			: typeof document !== "undefined"
				? document.documentElement
				: null;
	if (!target) return;
	target.dataset.dimensionMode = mode;
}
