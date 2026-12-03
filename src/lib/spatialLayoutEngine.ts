export type SpatialObjectKind =
	| "plinth"
	| "table"
	| "sofa"
	| "lamp"
	| "kiosk"
	| "partition"
	| "console";

export type SpatialFinish = "gold" | "silver" | "copper" | "obsidian";

export interface SpatialSceneObject {
	id: string;
	blenderName: string;
	label: string;
	kind: SpatialObjectKind;
	finish: SpatialFinish;
	/** Blender Z-up coordinates (meters): X = right, Y = depth, Z = elevation */
	x: number;
	y: number;
	z: number;
	/** Footprints in meters */
	width: number;
	depth: number;
	height: number;
	/** Rotation around Blender Z axis (degrees) */
	rotZDeg: number;
	/** Anchored hero pieces stay fixed while surrounding props adjust */
	anchored: boolean;
}

export interface SpatialLayoutSpec {
	roomWidthM: number;
	roomDepthM: number;
	minClearanceM: number;
	wallMarginM: number;
}

export interface SpatialConflict {
	id: string;
	type: "overlap" | "clearance" | "out-of-bounds";
	objectAId: string;
	objectAName: string;
	objectBId: string | null;
	objectBName: string | null;
	penetrationM: number;
	message: string;
}

export interface SpatialAuditReport {
	overlapCount: number;
	clearanceViolationCount: number;
	outOfBoundsCount: number;
	totalIssues: number;
	specMatchPct: number;
	conflicts: SpatialConflict[];
	conflictingObjectIds: string[];
	overlapObjectIds: string[];
}

export interface CoordinateAdjustment {
	objectId: string;
	blenderName: string;
	fromX: number;
	fromY: number;
	toX: number;
	toY: number;
	reason: string;
}

export interface SpatialIterationEntry {
	iteration: number;
	timestamp: string;
	summary: string;
	overlapCount: number;
	clearanceViolationCount: number;
	outOfBoundsCount: number;
	specMatchPct: number;
	adjustments: CoordinateAdjustment[];
}

export interface SpatialLayoutStatePayload {
	presetId: SpatialPresetId;
	spec: SpatialLayoutSpec;
	objects: SpatialSceneObject[];
	iteration: number;
	history: SpatialIterationEntry[];
}

export type SpatialPresetId =
	| "initial-overlaps"
	| "crowded-showroom"
	| "spec-verified";

export const DEFAULT_SPATIAL_SPEC: SpatialLayoutSpec = {
	roomWidthM: 10,
	roomDepthM: 8,
	minClearanceM: 0.45,
	wallMarginM: 0.4,
};

export const SPATIAL_PRESETS: Record<
	SpatialPresetId,
	{
		id: SpatialPresetId;
		label: string;
		description: string;
		objects: SpatialSceneObject[];
	}
> = {
	"initial-overlaps": {
		id: "initial-overlaps",
		label: "Initial Draft (Overlaps)",
		description:
			"First Blender script pass with colliding plinth/table, lamp/sofa, and tight kiosk clearance.",
		objects: [
			{
				id: "obj-plinth",
				blenderName: "Hero_Display_Plinth",
				label: "Hero Display Plinth",
				kind: "plinth",
				finish: "gold",
				x: 0.0,
				y: 0.0,
				z: 0.0,
				width: 1.5,
				depth: 1.5,
				height: 1.85,
				rotZDeg: 0,
				anchored: true,
			},
			{
				id: "obj-table",
				blenderName: "Architectural_Table",
				label: "Architectural Drafting Table",
				kind: "table",
				finish: "copper",
				x: 1.1,
				y: 0.25,
				z: 0.0,
				width: 2.1,
				depth: 1.15,
				height: 0.84,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-sofa",
				blenderName: "Modular_Lounge_Sofa",
				label: "Modular Lounge Sofa",
				kind: "sofa",
				finish: "silver",
				x: -2.4,
				y: -1.15,
				z: 0.0,
				width: 2.3,
				depth: 1.05,
				height: 0.86,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-lamp",
				blenderName: "Sculptural_Floor_Lamp",
				label: "Sculptural Arc Floor Lamp",
				kind: "lamp",
				finish: "gold",
				x: -1.65,
				y: -0.95,
				z: 0.0,
				width: 0.72,
				depth: 0.72,
				height: 2.15,
				rotZDeg: 25,
				anchored: false,
			},
			{
				id: "obj-kiosk",
				blenderName: "Media_Totem_Kiosk",
				label: "Media Totem Kiosk",
				kind: "kiosk",
				finish: "silver",
				x: 2.55,
				y: -1.65,
				z: 0.0,
				width: 0.9,
				depth: 0.65,
				height: 2.05,
				rotZDeg: -15,
				anchored: false,
			},
			{
				id: "obj-console",
				blenderName: "Gallery_Display_Console",
				label: "Gallery Display Console",
				kind: "console",
				finish: "copper",
				x: 2.95,
				y: -1.25,
				z: 0.0,
				width: 1.65,
				depth: 0.72,
				height: 1.08,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-partition",
				blenderName: "Acoustic_Partition_Wall",
				label: "Acoustic Slat Partition",
				kind: "partition",
				finish: "obsidian",
				x: -2.75,
				y: 2.1,
				z: 0.0,
				width: 2.4,
				depth: 0.36,
				height: 2.25,
				rotZDeg: 0,
				anchored: false,
			},
		],
	},
	"crowded-showroom": {
		id: "crowded-showroom",
		label: "Crowded Showroom (Heavy)",
		description:
			"Dense uncalibrated script run with 5+ overlapping furniture pieces clustered around origin.",
		objects: [
			{
				id: "obj-plinth",
				blenderName: "Hero_Display_Plinth",
				label: "Hero Display Plinth",
				kind: "plinth",
				finish: "gold",
				x: 0.0,
				y: 0.0,
				z: 0.0,
				width: 1.5,
				depth: 1.5,
				height: 1.85,
				rotZDeg: 0,
				anchored: true,
			},
			{
				id: "obj-table",
				blenderName: "Architectural_Table",
				label: "Architectural Drafting Table",
				kind: "table",
				finish: "copper",
				x: 0.85,
				y: 0.55,
				z: 0.0,
				width: 2.1,
				depth: 1.15,
				height: 0.84,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-sofa",
				blenderName: "Modular_Lounge_Sofa",
				label: "Modular Lounge Sofa",
				kind: "sofa",
				finish: "silver",
				x: -0.95,
				y: -0.45,
				z: 0.0,
				width: 2.3,
				depth: 1.05,
				height: 0.86,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-lamp",
				blenderName: "Sculptural_Floor_Lamp",
				label: "Sculptural Arc Floor Lamp",
				kind: "lamp",
				finish: "gold",
				x: -0.4,
				y: -0.8,
				z: 0.0,
				width: 0.72,
				depth: 0.72,
				height: 2.15,
				rotZDeg: 25,
				anchored: false,
			},
			{
				id: "obj-kiosk",
				blenderName: "Media_Totem_Kiosk",
				label: "Media Totem Kiosk",
				kind: "kiosk",
				finish: "silver",
				x: 1.25,
				y: -0.5,
				z: 0.0,
				width: 0.9,
				depth: 0.65,
				height: 2.05,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-console",
				blenderName: "Gallery_Display_Console",
				label: "Gallery Display Console",
				kind: "console",
				finish: "copper",
				x: 1.9,
				y: 0.1,
				z: 0.0,
				width: 1.65,
				depth: 0.72,
				height: 1.08,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-partition",
				blenderName: "Acoustic_Partition_Wall",
				label: "Acoustic Slat Partition",
				kind: "partition",
				finish: "obsidian",
				x: -0.5,
				y: 1.2,
				z: 0.0,
				width: 2.4,
				depth: 0.36,
				height: 2.25,
				rotZDeg: 0,
				anchored: false,
			},
		],
	},
	"spec-verified": {
		id: "spec-verified",
		label: "Spec-Verified Gallery",
		description:
			"Clean architectural layout verified with zero overlaps and full 0.45m walkway clearance.",
		objects: [
			{
				id: "obj-plinth",
				blenderName: "Hero_Display_Plinth",
				label: "Hero Display Plinth",
				kind: "plinth",
				finish: "gold",
				x: 0.0,
				y: 0.0,
				z: 0.0,
				width: 1.5,
				depth: 1.5,
				height: 1.85,
				rotZDeg: 0,
				anchored: true,
			},
			{
				id: "obj-table",
				blenderName: "Architectural_Table",
				label: "Architectural Drafting Table",
				kind: "table",
				finish: "copper",
				x: 2.75,
				y: 1.45,
				z: 0.0,
				width: 2.1,
				depth: 1.15,
				height: 0.84,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-sofa",
				blenderName: "Modular_Lounge_Sofa",
				label: "Modular Lounge Sofa",
				kind: "sofa",
				finish: "silver",
				x: -2.8,
				y: -1.45,
				z: 0.0,
				width: 2.3,
				depth: 1.05,
				height: 0.86,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-lamp",
				blenderName: "Sculptural_Floor_Lamp",
				label: "Sculptural Arc Floor Lamp",
				kind: "lamp",
				finish: "gold",
				x: -0.55,
				y: -2.65,
				z: 0.0,
				width: 0.72,
				depth: 0.72,
				height: 2.15,
				rotZDeg: 25,
				anchored: false,
			},
			{
				id: "obj-kiosk",
				blenderName: "Media_Totem_Kiosk",
				label: "Media Totem Kiosk",
				kind: "kiosk",
				finish: "silver",
				x: 1.65,
				y: -2.25,
				z: 0.0,
				width: 0.9,
				depth: 0.65,
				height: 2.05,
				rotZDeg: -15,
				anchored: false,
			},
			{
				id: "obj-console",
				blenderName: "Gallery_Display_Console",
				label: "Gallery Display Console",
				kind: "console",
				finish: "copper",
				x: 3.45,
				y: -1.95,
				z: 0.0,
				width: 1.65,
				depth: 0.72,
				height: 1.08,
				rotZDeg: 0,
				anchored: false,
			},
			{
				id: "obj-partition",
				blenderName: "Acoustic_Partition_Wall",
				label: "Acoustic Slat Partition",
				kind: "partition",
				finish: "obsidian",
				x: -2.75,
				y: 2.3,
				z: 0.0,
				width: 2.4,
				depth: 0.36,
				height: 2.25,
				rotZDeg: 0,
				anchored: false,
			},
		],
	},
};

function roundCoord(value: number): number {
	return Math.round(value * 100) / 100;
}

/**
 * Computes axis-aligned X/Y half-extents accounting for Blender Z rotation.
 */
export function getEffectiveHalfExtents(obj: SpatialSceneObject): {
	halfX: number;
	halfY: number;
} {
	const rad = (obj.rotZDeg * Math.PI) / 180;
	const c = Math.abs(Math.cos(rad));
	const s = Math.abs(Math.sin(rad));
	const effW = obj.width * c + obj.depth * s;
	const effD = obj.width * s + obj.depth * c;
	return {
		halfX: effW / 2,
		halfY: effD / 2,
	};
}

export function clampObjectToRoom(
	obj: SpatialSceneObject,
	spec: SpatialLayoutSpec,
): { x: number; y: number } {
	const { halfX, halfY } = getEffectiveHalfExtents(obj);
	const maxX = Math.max(0, spec.roomWidthM / 2 - spec.wallMarginM - halfX);
	const maxY = Math.max(0, spec.roomDepthM / 2 - spec.wallMarginM - halfY);
	return {
		x: roundCoord(Math.max(-maxX, Math.min(maxX, obj.x))),
		y: roundCoord(Math.max(-maxY, Math.min(maxY, obj.y))),
	};
}

/**
 * Checks all object pairs for 3D bounding-box overlaps, walkway clearance violations,
 * and room boundary excursions.
 */
export function detectSpatialOverlaps(
	objects: SpatialSceneObject[],
	spec: SpatialLayoutSpec = DEFAULT_SPATIAL_SPEC,
): SpatialAuditReport {
	const conflicts: SpatialConflict[] = [];
	const conflictingSet = new Set<string>();
	const overlapSet = new Set<string>();
	let overlapCount = 0;
	let clearanceViolationCount = 0;
	let outOfBoundsCount = 0;

	const extents = objects.map((obj) => getEffectiveHalfExtents(obj));
	const halfRoomX = spec.roomWidthM / 2 - spec.wallMarginM;
	const halfRoomY = spec.roomDepthM / 2 - spec.wallMarginM;

	// Boundary checks
	for (let i = 0; i < objects.length; i += 1) {
		const obj = objects[i];
		const ext = extents[i];
		const overX = Math.max(0, Math.abs(obj.x) + ext.halfX - halfRoomX);
		const overY = Math.max(0, Math.abs(obj.y) + ext.halfY - halfRoomY);
		const excursion = Math.max(overX, overY);
		if (excursion > 0.01) {
			outOfBoundsCount += 1;
			conflictingSet.add(obj.id);
			conflicts.push({
				id: `bounds-${obj.id}`,
				type: "out-of-bounds",
				objectAId: obj.id,
				objectAName: obj.blenderName,
				objectBId: null,
				objectBName: null,
				penetrationM: roundCoord(excursion),
				message: `${obj.blenderName} exceeds room perimeter margin by ${roundCoord(excursion)}m`,
			});
		}
	}

	// Pairwise overlap & clearance checks
	for (let i = 0; i < objects.length; i += 1) {
		for (let j = i + 1; j < objects.length; j += 1) {
			const a = objects[i];
			const b = objects[j];
			const extA = extents[i];
			const extB = extents[j];

			const dx = Math.abs(a.x - b.x);
			const dy = Math.abs(a.y - b.y);
			const minSumX = extA.halfX + extB.halfX;
			const minSumY = extA.halfY + extB.halfY;

			// Vertical Z overlap check
			const zOverlap =
				a.z < b.z + b.height && b.z < a.z + a.height;
			if (!zOverlap) continue;

			const overlapX = minSumX - dx;
			const overlapY = minSumY - dy;

			if (overlapX > 0.005 && overlapY > 0.005) {
				const penetrationM = roundCoord(Math.min(overlapX, overlapY));
				overlapCount += 1;
				conflictingSet.add(a.id);
				conflictingSet.add(b.id);
				overlapSet.add(a.id);
				overlapSet.add(b.id);
				conflicts.push({
					id: `overlap-${a.id}-${b.id}`,
					type: "overlap",
					objectAId: a.id,
					objectAName: a.blenderName,
					objectBId: b.id,
					objectBName: b.blenderName,
					penetrationM,
					message: `${a.blenderName} intersects ${b.blenderName} (${penetrationM}m overlap)`,
				});
				continue;
			}

			// Walkway clearance check (minimum gap between footprints)
			const gapX = Math.max(0, dx - minSumX);
			const gapY = Math.max(0, dy - minSumY);
			const edgeDistance = Math.hypot(gapX, gapY);
			if (edgeDistance < spec.minClearanceM - 0.01) {
				const deficit = roundCoord(spec.minClearanceM - edgeDistance);
				clearanceViolationCount += 1;
				conflictingSet.add(a.id);
				conflictingSet.add(b.id);
				conflicts.push({
					id: `clearance-${a.id}-${b.id}`,
					type: "clearance",
					objectAId: a.id,
					objectAName: a.blenderName,
					objectBId: b.id,
					objectBName: b.blenderName,
					penetrationM: deficit,
					message: `${a.blenderName} & ${b.blenderName} violate ${spec.minClearanceM}m clearance (gap ${roundCoord(edgeDistance)}m)`,
				});
			}
		}
	}

	const totalIssues =
		overlapCount + clearanceViolationCount + outOfBoundsCount;
	const penalty =
		overlapCount * 22 + clearanceViolationCount * 10 + outOfBoundsCount * 15;
	const specMatchPct =
		totalIssues === 0 ? 100 : Math.max(12, Math.min(96, 100 - penalty));

	return {
		overlapCount,
		clearanceViolationCount,
		outOfBoundsCount,
		totalIssues,
		specMatchPct,
		conflicts,
		conflictingObjectIds: [...conflictingSet],
		overlapObjectIds: [...overlapSet],
	};
}

/**
 * Executes ONE deterministic coordinate-adjustment pass resolving bounding-box overlaps,
 * clearance violations, and wall-margin excursions.
 */
export function runIterativeLayoutStep(
	objects: SpatialSceneObject[],
	spec: SpatialLayoutSpec = DEFAULT_SPATIAL_SPEC,
	currentIteration = 0,
): {
	nextObjects: SpatialSceneObject[];
	previousReport: SpatialAuditReport;
	nextReport: SpatialAuditReport;
	adjustments: CoordinateAdjustment[];
	iteration: number;
	converged: boolean;
} {
	const previousReport = detectSpatialOverlaps(objects, spec);
	const working = objects.map((obj) => ({ ...obj }));

	if (previousReport.totalIssues === 0) {
		return {
			nextObjects: working,
			previousReport,
			nextReport: previousReport,
			adjustments: [],
			iteration: currentIteration,
			converged: true,
		};
	}

	const deltaX = new Map<string, number>();
	const deltaY = new Map<string, number>();
	const reasons = new Map<string, string>();
	const addDelta = (id: string, dx: number, dy: number, reason: string) => {
		deltaX.set(id, (deltaX.get(id) ?? 0) + dx);
		deltaY.set(id, (deltaY.get(id) ?? 0) + dy);
		if (!reasons.has(id)) reasons.set(id, reason);
	};

	const targetGap = spec.minClearanceM + 0.08;
	const extents = working.map((obj) => getEffectiveHalfExtents(obj));

	for (let i = 0; i < working.length; i += 1) {
		for (let j = i + 1; j < working.length; j += 1) {
			const a = working[i];
			const b = working[j];
			const extA = extents[i];
			const extB = extents[j];

			const reqX = extA.halfX + extB.halfX + targetGap;
			const reqY = extA.halfY + extB.halfY + targetGap;
			const rawDx = b.x - a.x;
			const rawDy = b.y - a.y;
			const absDx = Math.abs(rawDx);
			const absDy = Math.abs(rawDy);

			const penX = reqX - absDx;
			const penY = reqY - absDy;

			if (penX > 0 && penY > 0) {
				// Push along the minimum separation axis, routing orthogonally when wall-blocked
				let pushX = 0;
				let pushY = 0;
				const dirX = rawDx >= 0 ? 1 : -1;
				const dirY = rawDy >= 0 ? 1 : -1;

				const maxXA = Math.max(
					0,
					spec.roomWidthM / 2 - spec.wallMarginM - extA.halfX,
				);
				const maxXB = Math.max(
					0,
					spec.roomWidthM / 2 - spec.wallMarginM - extB.halfX,
				);
				const maxYA = Math.max(
					0,
					spec.roomDepthM / 2 - spec.wallMarginM - extA.halfY,
				);
				const maxYB = Math.max(
					0,
					spec.roomDepthM / 2 - spec.wallMarginM - extB.halfY,
				);

				const xBlocked =
					(!a.anchored && Math.abs(a.x - dirX * 0.25) > maxXA) ||
					(!b.anchored && Math.abs(b.x + dirX * 0.25) > maxXB);
				const yBlocked =
					(!a.anchored && Math.abs(a.y - dirY * 0.25) > maxYA) ||
					(!b.anchored && Math.abs(b.y + dirY * 0.25) > maxYB);

				if (absDx < 0.02 && absDy < 0.02) {
					pushX = ((i + j) % 2 === 0 ? 1 : -1) * (reqX * 0.8);
					pushY = ((i + j) % 3 === 0 ? 1 : -1) * (reqY * 0.45);
				} else if (xBlocked && !yBlocked) {
					const slideDirY =
						Math.abs(rawDy) > 0.05 ? dirY : (a.y + b.y) >= 0 ? -1 : 1;
					pushY = slideDirY * (penY * 0.8 + 0.12);
				} else if (yBlocked && !xBlocked) {
					const slideDirX =
						Math.abs(rawDx) > 0.05 ? dirX : (a.x + b.x) >= 0 ? -1 : 1;
					pushX = slideDirX * (penX * 0.8 + 0.12);
				} else if (penX <= penY) {
					pushX = dirX * (penX * 0.78 + 0.06);
					// Add tiny orthogonal bias so stacked clusters fan out cleanly
					pushY = (rawDy >= 0 ? 1 : -1) * 0.08;
				} else {
					pushY = dirY * (penY * 0.78 + 0.06);
					pushX = (rawDx >= 0 ? 1 : -1) * 0.08;
				}

				if (a.anchored && !b.anchored) {
					addDelta(
						b.id,
						pushX,
						pushY,
						`Cleared overlap with anchored ${a.blenderName}`,
					);
				} else if (b.anchored && !a.anchored) {
					addDelta(
						a.id,
						-pushX,
						-pushY,
						`Cleared overlap with anchored ${b.blenderName}`,
					);
				} else {
					addDelta(
						a.id,
						-pushX * 0.56,
						-pushY * 0.56,
						`Separated from ${b.blenderName}`,
					);
					addDelta(
						b.id,
						pushX * 0.56,
						pushY * 0.56,
						`Separated from ${a.blenderName}`,
					);
				}
			}
		}
	}

	const adjustments: CoordinateAdjustment[] = [];
	for (let i = 0; i < working.length; i += 1) {
		const obj = working[i];
		const origX = obj.x;
		const origY = obj.y;

		if (!obj.anchored) {
			const dx = deltaX.get(obj.id) ?? 0;
			const dy = deltaY.get(obj.id) ?? 0;

			// If pushing against a room boundary along one axis, add a clean orthogonal slide
			const ext = extents[i];
			const maxX = Math.max(0, spec.roomWidthM / 2 - spec.wallMarginM - ext.halfX);
			const maxY = Math.max(0, spec.roomDepthM / 2 - spec.wallMarginM - ext.halfY);
			let nextX = obj.x + dx;
			let nextY = obj.y + dy;

			if (Math.abs(nextX) > maxX && Math.abs(dy) < 0.05) {
				nextY += (obj.y >= 0 ? -1 : 1) * (0.45 + (i % 3) * 0.15);
			}
			if (Math.abs(nextY) > maxY && Math.abs(dx) < 0.05) {
				nextX += (obj.x >= 0 ? -1 : 1) * (0.45 + (i % 3) * 0.15);
			}

			obj.x = nextX;
			obj.y = nextY;
		}

		const clamped = clampObjectToRoom(obj, spec);
		obj.x = clamped.x;
		obj.y = clamped.y;

		if (Math.abs(obj.x - origX) >= 0.01 || Math.abs(obj.y - origY) >= 0.01) {
			adjustments.push({
				objectId: obj.id,
				blenderName: obj.blenderName,
				fromX: origX,
				fromY: origY,
				toX: obj.x,
				toY: obj.y,
				reason:
					reasons.get(obj.id) ?? "Clamped inside studio room perimeter margin",
			});
		}
	}

	const nextReport = detectSpatialOverlaps(working, spec);
	return {
		nextObjects: working,
		previousReport,
		nextReport,
		adjustments,
		iteration: currentIteration + 1,
		converged: nextReport.totalIssues === 0,
	};
}

/**
 * Iteratively runs viewport overlap checks and coordinate adjustments until
 * zero overlaps remain or maxIterations is reached.
 */
export function solveLayoutToSpec(
	objects: SpatialSceneObject[],
	spec: SpatialLayoutSpec = DEFAULT_SPATIAL_SPEC,
	startIteration = 0,
	maxSteps = 10,
): {
	finalObjects: SpatialSceneObject[];
	finalReport: SpatialAuditReport;
	iterationsRun: number;
	historyEntries: SpatialIterationEntry[];
	converged: boolean;
} {
	let current = objects.map((o) => ({ ...o }));
	let iter = startIteration;
	const entries: SpatialIterationEntry[] = [];

	for (let step = 0; step < maxSteps; step += 1) {
		const res = runIterativeLayoutStep(current, spec, iter);
		current = res.nextObjects;
		iter = res.iteration;

		entries.push({
			iteration: iter,
			timestamp: new Date().toISOString(),
			summary: res.converged
				? `Spec matched (100%): 0 overlaps, 0 clearance violations`
				: `Adjusted ${res.adjustments.length} object(s) -> ${res.nextReport.overlapCount} overlaps, ${res.nextReport.clearanceViolationCount} clearance issues`,
			overlapCount: res.nextReport.overlapCount,
			clearanceViolationCount: res.nextReport.clearanceViolationCount,
			outOfBoundsCount: res.nextReport.outOfBoundsCount,
			specMatchPct: res.nextReport.specMatchPct,
			adjustments: res.adjustments,
		});

		if (res.converged) {
			return {
				finalObjects: current,
				finalReport: res.nextReport,
				iterationsRun: step + 1,
				historyEntries: entries,
				converged: true,
			};
		}
	}

	const finalReport = detectSpatialOverlaps(current, spec);
	return {
		finalObjects: current,
		finalReport,
		iterationsRun: maxSteps,
		historyEntries: entries,
		converged: finalReport.totalIssues === 0,
	};
}

/**
 * Generates an executable Blender 4.x Python (bpy) scene layout script
 * reflecting the current coordinates, bounding specs, and preview render pass.
 */
export function generateBlenderPythonScript(
	objects: SpatialSceneObject[],
	spec: SpatialLayoutSpec = DEFAULT_SPATIAL_SPEC,
	iteration = 0,
): string {
	const report = detectSpatialOverlaps(objects, spec);
	const objectBlocks = objects
		.map(
			(obj) => `    {
        "name": "${obj.blenderName}",
        "kind": "${obj.kind}",
        "location": (${obj.x.toFixed(2)}, ${obj.y.toFixed(2)}, ${obj.z.toFixed(2)}),
        "dimensions": (${obj.width.toFixed(2)}, ${obj.depth.toFixed(2)}, ${obj.height.toFixed(2)}),
        "rot_z_deg": ${obj.rotZDeg.toFixed(1)},
    },`,
		)
		.join("\n");

	return `# Blender 4.x Spatial Layout Script — Iteration ${iteration}
# Spec: ${spec.roomWidthM.toFixed(1)}m x ${spec.roomDepthM.toFixed(1)}m bay | Min clearance: ${spec.minClearanceM.toFixed(2)}m
# Audit: ${report.overlapCount} overlaps, ${report.clearanceViolationCount} clearance issues (${report.specMatchPct}% spec match)

import math
import bpy

SCENE_LAYOUT = [
${objectBlocks}
]

def apply_layout_and_render_preview():
    for item in SCENE_LAYOUT:
        obj = bpy.data.objects.get(item["name"])
        if obj is None:
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=item["location"])
            obj = bpy.context.active_object
            obj.name = item["name"]
        obj.location = item["location"]
        obj.dimensions = item["dimensions"]
        obj.rotation_euler = (0.0, 0.0, math.radians(item["rot_z_deg"]))

    bpy.context.view_layer.update()
    bpy.context.scene.render.filepath = f"//previews/layout_iter_${iteration}.png"
    bpy.ops.render.render(write_still=True)

if __name__ == "__main__":
    apply_layout_and_render_preview()
`;
}

/**
 * Parses updated "name" + "location": (x, y, z) and optional "rot_z_deg" entries
 * from an edited Blender Python script and applies them safely to the scene objects.
 */
export function parseBlenderScriptCoordinates(
	scriptText: string,
	currentObjects: SpatialSceneObject[],
): {
	updatedObjects: SpatialSceneObject[];
	matchedCount: number;
	parseError: string | null;
} {
	const entryRegex =
		/"name"\s*:\s*"([^"]+)"[\s\S]*?"location"\s*:\s*\(\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)(?:[\s\S]*?"rot_z_deg"\s*:\s*(-?\d+(?:\.\d+)?))?/g;

	const parsedMap = new Map<
		string,
		{ x: number; y: number; z: number; rotZDeg?: number }
	>();

	let match = entryRegex.exec(scriptText);
	while (match !== null) {
		const name = match[1];
		const x = Number.parseFloat(match[2]);
		const y = Number.parseFloat(match[3]);
		const z = Number.parseFloat(match[4]);
		const rotZDeg =
			match[5] !== undefined ? Number.parseFloat(match[5]) : undefined;

		if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
			parsedMap.set(name, {
				x: roundCoord(x),
				y: roundCoord(y),
				z: roundCoord(Math.max(0, z)),
				rotZDeg:
					rotZDeg !== undefined && Number.isFinite(rotZDeg)
						? Math.round(rotZDeg)
						: undefined,
			});
		}
		match = entryRegex.exec(scriptText);
	}

	if (parsedMap.size === 0) {
		return {
			updatedObjects: currentObjects,
			matchedCount: 0,
			parseError:
				'No valid object entries found. Keep "name": "..." and "location": (x, y, z) tuples intact.',
		};
	}

	let matchedCount = 0;
	const updatedObjects = currentObjects.map((obj) => {
		const next = parsedMap.get(obj.blenderName);
		if (!next) return { ...obj };
		matchedCount += 1;
		return {
			...obj,
			x: next.x,
			y: next.y,
			z: next.z,
			rotZDeg: next.rotZDeg ?? obj.rotZDeg,
		};
	});

	return {
		updatedObjects,
		matchedCount,
		parseError:
			matchedCount === 0
				? "Script parsed, but none of the object names matched the active scene."
				: null,
	};
}
