import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
	Box,
	ChevronDown,
	ChevronUp,
	Compass,
	Eye,
	EyeOff,
	RotateCcw,
} from "lucide-react";
import type {
	SpatialLayoutSpec,
	SpatialSceneObject,
} from "../../lib/spatialLayoutEngine";

export type CameraPresetId = "perspective" | "top" | "front" | "isometric";

interface SpatialViewportCanvasProps {
	objects: SpatialSceneObject[];
	spec: SpatialLayoutSpec;
	selectedObjectId: string | null;
	overlapObjectIds: string[];
	conflictingObjectIds: string[];
	iteration: number;
	onSelectObject: (id: string | null) => void;
}

interface ObjectHandle {
	root: THREE.Group;
	overlapBox: THREE.LineSegments;
	overlapRing: THREE.Mesh;
	clearanceRing: THREE.Mesh;
	selectionBracket: THREE.LineSegments;
	proxy: THREE.Mesh;
	baseW: number;
	baseD: number;
	baseH: number;
}

interface ViewportMaterials {
	obsidianMatte: THREE.MeshStandardMaterial;
	obsidianSatin: THREE.MeshStandardMaterial;
	charcoalFabric: THREE.MeshStandardMaterial;
	goldBrushed: THREE.MeshStandardMaterial;
	goldSatin: THREE.MeshStandardMaterial;
	silverBrushed: THREE.MeshStandardMaterial;
	silverGlass: THREE.MeshStandardMaterial;
	copperForged: THREE.MeshStandardMaterial;
	copperDark: THREE.MeshStandardMaterial;
	warmGlow: THREE.MeshStandardMaterial;
	screenDark: THREE.MeshStandardMaterial;
	contactShadow: THREE.MeshBasicMaterial;
	overlapLineMat: THREE.LineBasicMaterial;
	overlapRingMat: THREE.MeshBasicMaterial;
	clearanceRingMat: THREE.MeshBasicMaterial;
	selectionLineMat: THREE.LineBasicMaterial;
}

function detectSoftwareGl(): boolean {
	try {
		const probeCanvas = document.createElement("canvas");
		const gl = (probeCanvas.getContext("webgl2") ||
			probeCanvas.getContext("webgl")) as WebGLRenderingContext | null;
		if (!gl) return true;
		const dbg = gl.getExtension("WEBGL_debug_renderer_info");
		const rendererStr = dbg
			? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "")
			: String(gl.getParameter(gl.RENDERER) || "");
		const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
			rendererStr,
		);
		gl.getExtension("WEBGL_lose_context")?.loseContext();
		return isSoft;
	} catch {
		return true;
	}
}

function createContactShadowTexture(): THREE.CanvasTexture {
	const size = 128;
	const canvas = document.createElement("canvas");
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext("2d");
	if (ctx) {
		const grad = ctx.createRadialGradient(
			size / 2,
			size / 2,
			size * 0.08,
			size / 2,
			size / 2,
			size * 0.5,
		);
		grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
		grad.addColorStop(0.55, "rgba(0, 0, 0, 0.34)");
		grad.addColorStop(1, "rgba(0, 0, 0, 0)");
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, size, size);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

function createArchitecturalFloorTexture(
	roomW: number,
	roomD: number,
	wallMargin: number,
	maxAnisotropy: number,
): THREE.CanvasTexture {
	const widthPx = 1024;
	const heightPx = Math.round((roomD / roomW) * widthPx);
	const canvas = document.createElement("canvas");
	canvas.width = widthPx;
	canvas.height = heightPx;
	const ctx = canvas.getContext("2d");

	if (ctx) {
		// Deep obsidian architectural slate floor
		const bg = ctx.createRadialGradient(
			widthPx / 2,
			heightPx / 2,
			40,
			widthPx / 2,
			heightPx / 2,
			widthPx * 0.65,
		);
		bg.addColorStop(0, "#14120f");
		bg.addColorStop(1, "#090807");
		ctx.fillStyle = bg;
		ctx.fillRect(0, 0, widthPx, heightPx);

		const pxPerM = widthPx / roomW;

		// 0.5m minor hairlines
		ctx.strokeStyle = "rgba(169, 177, 188, 0.07)";
		ctx.lineWidth = 1;
		for (let x = 0; x <= roomW; x += 0.5) {
			const px = x * pxPerM;
			ctx.beginPath();
			ctx.moveTo(px, 0);
			ctx.lineTo(px, heightPx);
			ctx.stroke();
		}
		for (let y = 0; y <= roomD; y += 0.5) {
			const py = y * pxPerM;
			ctx.beginPath();
			ctx.moveTo(0, py);
			ctx.lineTo(widthPx, py);
			ctx.stroke();
		}

		// 1.0m major gridlines in subtle warm silver-gold
		ctx.strokeStyle = "rgba(217, 167, 62, 0.17)";
		ctx.lineWidth = 1.5;
		for (let x = 0; x <= roomW; x += 1) {
			const px = x * pxPerM;
			ctx.beginPath();
			ctx.moveTo(px, 0);
			ctx.lineTo(px, heightPx);
			ctx.stroke();
		}
		for (let y = 0; y <= roomD; y += 1) {
			const py = y * pxPerM;
			ctx.beginPath();
			ctx.moveTo(0, py);
			ctx.lineTo(widthPx, py);
			ctx.stroke();
		}

		// Center crosshairs (Blender origin X=0, Y=0)
		ctx.strokeStyle = "rgba(245, 216, 135, 0.42)";
		ctx.lineWidth = 2;
		ctx.beginPath();
		ctx.moveTo(widthPx / 2, 0);
		ctx.lineTo(widthPx / 2, heightPx);
		ctx.moveTo(0, heightPx / 2);
		ctx.lineTo(widthPx, heightPx / 2);
		ctx.stroke();

		// Wall margin clearance inset (dashed copper)
		const inset = wallMargin * pxPerM;
		ctx.save();
		ctx.strokeStyle = "rgba(229, 147, 99, 0.48)";
		ctx.lineWidth = 2;
		ctx.setLineDash([12, 8]);
		ctx.strokeRect(inset, inset, widthPx - inset * 2, heightPx - inset * 2);
		ctx.restore();

		// Outer studio bay border (24K gold hairline)
		ctx.strokeStyle = "rgba(245, 216, 135, 0.65)";
		ctx.lineWidth = 4;
		ctx.strokeRect(2, 2, widthPx - 4, heightPx - 4);

		// Subtle corner architectural meter labels
		ctx.fillStyle = "rgba(232, 236, 242, 0.55)";
		ctx.font = "600 18px ui-monospace, SFMono-Regular, Menlo, monospace";
		ctx.fillText(`BAY ${roomW.toFixed(0)}m × ${roomD.toFixed(0)}m`, 22, 34);
		ctx.fillStyle = "rgba(229, 147, 99, 0.72)";
		ctx.fillText(
			`WALL MARGIN ${wallMargin.toFixed(2)}m`,
			22,
			heightPx - 20,
		);
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = Math.min(maxAnisotropy, 8);
	return tex;
}

function createMaterials(shadowTex: THREE.CanvasTexture): ViewportMaterials {
	return {
		obsidianMatte: new THREE.MeshStandardMaterial({
			color: 0x171614,
			roughness: 0.78,
			metalness: 0.14,
		}),
		obsidianSatin: new THREE.MeshStandardMaterial({
			color: 0x22201d,
			roughness: 0.42,
			metalness: 0.32,
		}),
		charcoalFabric: new THREE.MeshStandardMaterial({
			color: 0x2b2926,
			roughness: 0.9,
			metalness: 0.04,
		}),
		goldBrushed: new THREE.MeshStandardMaterial({
			color: 0xf5d887,
			roughness: 0.24,
			metalness: 0.9,
		}),
		goldSatin: new THREE.MeshStandardMaterial({
			color: 0xd9a73e,
			roughness: 0.36,
			metalness: 0.84,
		}),
		silverBrushed: new THREE.MeshStandardMaterial({
			color: 0xdce2ec,
			roughness: 0.26,
			metalness: 0.86,
		}),
		silverGlass: new THREE.MeshStandardMaterial({
			color: 0x9aa4b2,
			roughness: 0.14,
			metalness: 0.35,
			transparent: true,
			opacity: 0.36,
		}),
		copperForged: new THREE.MeshStandardMaterial({
			color: 0xe59363,
			roughness: 0.28,
			metalness: 0.88,
		}),
		copperDark: new THREE.MeshStandardMaterial({
			color: 0xb66236,
			roughness: 0.46,
			metalness: 0.76,
		}),
		warmGlow: new THREE.MeshStandardMaterial({
			color: 0xffefc2,
			emissive: 0xf5c869,
			emissiveIntensity: 1.5,
			roughness: 0.2,
			metalness: 0.1,
		}),
		screenDark: new THREE.MeshStandardMaterial({
			color: 0x101216,
			emissive: 0x3b2f1c,
			emissiveIntensity: 0.45,
			roughness: 0.18,
			metalness: 0.4,
		}),
		contactShadow: new THREE.MeshBasicMaterial({
			map: shadowTex,
			transparent: true,
			depthWrite: false,
			opacity: 0.85,
		}),
		overlapLineMat: new THREE.LineBasicMaterial({
			color: 0xe59363,
			transparent: true,
			opacity: 0.95,
		}),
		overlapRingMat: new THREE.MeshBasicMaterial({
			color: 0xe59363,
			transparent: true,
			opacity: 0.55,
			side: THREE.DoubleSide,
			depthWrite: false,
		}),
		clearanceRingMat: new THREE.MeshBasicMaterial({
			color: 0xd9a73e,
			transparent: true,
			opacity: 0.38,
			side: THREE.DoubleSide,
			depthWrite: false,
		}),
		selectionLineMat: new THREE.LineBasicMaterial({
			color: 0xf5d887,
			transparent: true,
			opacity: 1,
		}),
	};
}

/**
 * Builds composite multi-part procedural 3D architectural props (5–9 parts per object)
 * pivoted cleanly at bottom-center (y = 0 sits flush on the studio floor).
 */
function buildCompositePropMesh(
	obj: SpatialSceneObject,
	mats: ViewportMaterials,
	castShadows: boolean,
): THREE.Group {
	const group = new THREE.Group();
	const w = obj.width;
	const d = obj.depth;
	const h = obj.height;

	const addPart = (
		geo: THREE.BufferGeometry,
		mat: THREE.Material,
		x: number,
		y: number,
		z: number,
		rotX = 0,
		rotY = 0,
		rotZ = 0,
	) => {
		const mesh = new THREE.Mesh(geo, mat);
		mesh.position.set(x, y, z);
		mesh.rotation.set(rotX, rotY, rotZ);
		mesh.castShadow = castShadows;
		mesh.receiveShadow = castShadows;
		group.add(mesh);
		return mesh;
	};

	switch (obj.kind) {
		case "plinth": {
			// 7-part Hero Display Plinth: obsidian tiered base, gold collar, pedestal shaft,
			// top brass bezel, museum vitrine frame, and floating sculpted metallic toroid centerpiece
			addPart(new THREE.BoxGeometry(w, 0.14, d), mats.obsidianMatte, 0, 0.07, 0);
			addPart(
				new THREE.BoxGeometry(w * 0.88, 0.08, d * 0.88),
				mats.goldBrushed,
				0,
				0.18,
				0,
			);
			addPart(
				new THREE.BoxGeometry(w * 0.76, 0.86, d * 0.76),
				mats.obsidianSatin,
				0,
				0.65,
				0,
			);
			addPart(
				new THREE.BoxGeometry(w * 0.82, 0.06, d * 0.82),
				mats.copperForged,
				0,
				1.11,
				0,
			);
			// Sculptural hero centerpiece: interlocking gold torus knot & silver ring
			addPart(
				new THREE.TorusKnotGeometry(0.24, 0.065, 64, 12),
				mats.goldBrushed,
				0,
				1.46,
				0,
				0.2,
				0.4,
				0,
			);
			addPart(
				new THREE.TorusGeometry(0.36, 0.022, 12, 36),
				mats.silverBrushed,
				0,
				1.46,
				0,
				Math.PI / 3,
				0.3,
				0,
			);
			// Subtle glass vitrine cap
			addPart(
				new THREE.BoxGeometry(w * 0.7, 0.68, d * 0.7),
				mats.silverGlass,
				0,
				1.48,
				0,
			);
			break;
		}
		case "table": {
			// 8-part Architectural Drafting Table: 4 copper legs, stretcher bar, obsidian bevel top,
			// gold edge inlay, silver architectural scale blueprint roll + draft model
			const legH = h - 0.1;
			const lx = w * 0.42;
			const lz = d * 0.38;
			const legGeo = new THREE.CylinderGeometry(0.032, 0.026, legH, 12);
			addPart(legGeo, mats.copperForged, -lx, legH / 2, -lz);
			addPart(legGeo, mats.copperForged, lx, legH / 2, -lz);
			addPart(legGeo, mats.copperForged, -lx, legH / 2, lz);
			addPart(legGeo, mats.copperForged, lx, legH / 2, lz);
			// Horizontal stretcher beam
			addPart(
				new THREE.BoxGeometry(w * 0.84, 0.04, 0.04),
				mats.copperDark,
				0,
				0.24,
				0,
			);
			// Tabletop & gold chamfer rim
			addPart(
				new THREE.BoxGeometry(w, 0.07, d),
				mats.obsidianSatin,
				0,
				h - 0.045,
				0,
			);
			addPart(
				new THREE.BoxGeometry(w * 0.96, 0.015, d * 0.92),
				mats.goldSatin,
				0,
				h - 0.004,
				0,
			);
			// Architectural miniature scale massing block + silver blueprint cylinder
			addPart(
				new THREE.CylinderGeometry(0.045, 0.045, 0.56, 14),
				mats.silverBrushed,
				-w * 0.24,
				h + 0.045,
				0.12,
				0,
				0.3,
				Math.PI / 2,
			);
			addPart(
				new THREE.BoxGeometry(0.28, 0.14, 0.22),
				mats.copperForged,
				w * 0.2,
				h + 0.07,
				-0.06,
			);
			break;
		}
		case "sofa": {
			// 8-part Modular Lounge Sofa: silver sled plinth, 4 metal feet, charcoal seat cushion,
			// backrest bolster, left/right padded armrests, and gold accent pillow
			addPart(
				new THREE.BoxGeometry(w * 0.96, 0.1, d * 0.92),
				mats.silverBrushed,
				0,
				0.14,
				0,
			);
			const footGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.1, 10);
			addPart(footGeo, mats.goldSatin, -w * 0.42, 0.05, -d * 0.36);
			addPart(footGeo, mats.goldSatin, w * 0.42, 0.05, -d * 0.36);
			addPart(footGeo, mats.goldSatin, -w * 0.42, 0.05, d * 0.36);
			addPart(footGeo, mats.goldSatin, w * 0.42, 0.05, d * 0.36);
			// Seat cushion
			addPart(
				new THREE.BoxGeometry(w * 0.82, 0.22, d * 0.78),
				mats.charcoalFabric,
				0,
				0.3,
				0.06,
			);
			// Backrest
			addPart(
				new THREE.BoxGeometry(w * 0.94, 0.44, 0.22),
				mats.obsidianMatte,
				0,
				0.56,
				-d * 0.36,
			);
			// Left & Right armrests
			addPart(
				new THREE.BoxGeometry(0.18, 0.36, d * 0.88),
				mats.obsidianSatin,
				-w * 0.42,
				0.38,
				0,
			);
			addPart(
				new THREE.BoxGeometry(0.18, 0.36, d * 0.88),
				mats.obsidianSatin,
				w * 0.42,
				0.38,
				0,
			);
			// Accent metallic cushion
			addPart(
				new THREE.BoxGeometry(0.32, 0.24, 0.12),
				mats.copperDark,
				-w * 0.24,
				0.52,
				-0.16,
				-0.25,
				0.2,
				0.1,
			);
			break;
		}
		case "lamp": {
			// 5-part Sculptural Arc Floor Lamp: heavy obsidian marble cylinder base, gold collar,
			// curved TubeGeometry brushed gold arc stem, spun copper shade, warm glowing bulb diffuser
			addPart(
				new THREE.CylinderGeometry(0.24, 0.27, 0.12, 24),
				mats.obsidianMatte,
				0,
				0.06,
				0,
			);
			addPart(
				new THREE.CylinderGeometry(0.12, 0.15, 0.08, 20),
				mats.goldBrushed,
				0,
				0.16,
				0,
			);
			const arcCurve = new THREE.CatmullRomCurve3([
				new THREE.Vector3(0, 0.18, 0),
				new THREE.Vector3(0, h * 0.62, -0.05),
				new THREE.Vector3(0, h * 0.94, 0.08),
				new THREE.Vector3(0, h * 0.96, 0.28),
				new THREE.Vector3(0, h * 0.86, 0.34),
			]);
			addPart(
				new THREE.TubeGeometry(arcCurve, 28, 0.022, 10, false),
				mats.goldBrushed,
				0,
				0,
				0,
			);
			// Copper dome shade
			addPart(
				new THREE.SphereGeometry(
					0.19,
					24,
					14,
					0,
					Math.PI * 2,
					0,
					Math.PI * 0.58,
				),
				mats.copperForged,
				0,
				h * 0.82,
				0.34,
			);
			// Warm emissive filament diffuser
			addPart(
				new THREE.SphereGeometry(0.085, 16, 12),
				mats.warmGlow,
				0,
				h * 0.77,
				0.34,
			);
			break;
		}
		case "kiosk": {
			// 6-part Media Totem Kiosk: weighted brushed-silver baseplate, anodized obsidian housing,
			// vertical gold side bezels, dark specular display panel, copper sensor bar
			addPart(
				new THREE.BoxGeometry(w, 0.08, d),
				mats.silverBrushed,
				0,
				0.04,
				0,
			);
			addPart(
				new THREE.BoxGeometry(w * 0.78, h - 0.14, 0.18),
				mats.obsidianMatte,
				0,
				0.08 + (h - 0.14) / 2,
				0,
			);
			// Recessed glowing display glass
			addPart(
				new THREE.BoxGeometry(w * 0.64, h * 0.56, 0.03),
				mats.screenDark,
				0,
				h * 0.56,
				0.095,
			);
			// Left and right brushed gold side trim rails
			addPart(
				new THREE.BoxGeometry(0.035, h - 0.18, 0.21),
				mats.goldBrushed,
				-w * 0.4,
				h * 0.52,
				0,
			);
			addPart(
				new THREE.BoxGeometry(0.035, h - 0.18, 0.21),
				mats.goldBrushed,
				w * 0.4,
				h * 0.52,
				0,
			);
			// Top copper telemetry header bar
			addPart(
				new THREE.BoxGeometry(w * 0.64, 0.055, 0.04),
				mats.copperForged,
				0,
				h * 0.89,
				0.095,
			);
			break;
		}
		case "console": {
			// 7-part Gallery Display Console: twin brushed-copper sled legs, obsidian credenza cabinet,
			// gold drawer reveal line, silver top slab, and 2 LatheGeometry sculptural vessels on top
			addPart(
				new THREE.BoxGeometry(0.06, 0.34, d * 0.82),
				mats.copperForged,
				-w * 0.42,
				0.17,
				0,
			);
			addPart(
				new THREE.BoxGeometry(0.06, 0.34, d * 0.82),
				mats.copperForged,
				w * 0.42,
				0.17,
				0,
			);
			addPart(
				new THREE.BoxGeometry(w, 0.44, d * 0.9),
				mats.obsidianSatin,
				0,
				0.54,
				0,
			);
			addPart(
				new THREE.BoxGeometry(w * 0.94, 0.025, d * 0.92),
				mats.goldBrushed,
				0,
				0.54,
				0.01,
			);
			addPart(
				new THREE.BoxGeometry(w * 1.02, 0.05, d * 0.96),
				mats.silverBrushed,
				0,
				0.785,
				0,
			);
			// Sculptural LatheGeometry vessel #1 (copper)
			const lathePts = [
				new THREE.Vector2(0.01, 0),
				new THREE.Vector2(0.09, 0.02),
				new THREE.Vector2(0.11, 0.14),
				new THREE.Vector2(0.06, 0.24),
				new THREE.Vector2(0.08, 0.28),
			];
			addPart(
				new THREE.LatheGeometry(lathePts, 18),
				mats.copperForged,
				-w * 0.22,
				0.81,
				0,
			);
			// Sculptural geometric monolith #2 (gold)
			addPart(
				new THREE.OctahedronGeometry(0.12, 0),
				mats.goldBrushed,
				w * 0.2,
				0.93,
				0.02,
				0.2,
				0.6,
				0,
			);
			break;
		}
		case "partition": {
			// 9-part Acoustic Slat Partition: heavy floor sill, top lintel beam, 7 vertical architectural slats
			// alternating obsidian & brushed copper/gold trims
			addPart(
				new THREE.BoxGeometry(w, 0.1, d),
				mats.obsidianMatte,
				0,
				0.05,
				0,
			);
			addPart(
				new THREE.BoxGeometry(w, 0.09, d * 0.85),
				mats.goldSatin,
				0,
				h - 0.045,
				0,
			);
			const slatCount = 7;
			const slatH = h - 0.18;
			for (let i = 0; i < slatCount; i += 1) {
				const t = i / (slatCount - 1) - 0.5;
				const sx = t * (w - 0.26);
				const mat =
					i % 3 === 1
						? mats.copperDark
						: i === 0 || i === slatCount - 1
							? mats.silverBrushed
							: mats.obsidianSatin;
				addPart(
					new THREE.BoxGeometry(0.13, slatH, d * 0.56),
					mat,
					sx,
					0.1 + slatH / 2,
					0,
				);
			}
			break;
		}
	}

	return group;
}

function getCameraPresetVectors(preset: CameraPresetId): {
	pos: THREE.Vector3;
	target: THREE.Vector3;
} {
	switch (preset) {
		case "top":
			return {
				pos: new THREE.Vector3(0, 14.2, 0.55),
				target: new THREE.Vector3(0, 0, 0.35),
			};
		case "front":
			return {
				pos: new THREE.Vector3(0, 2.35, 9.8),
				target: new THREE.Vector3(0, 0.9, 0),
			};
		case "isometric":
			return {
				pos: new THREE.Vector3(8.4, 7.6, 8.4),
				target: new THREE.Vector3(0, 0.5, 0),
			};
		case "perspective":
		default:
			return {
				pos: new THREE.Vector3(6.8, 5.9, 8.2),
				target: new THREE.Vector3(0, 0.55, 0),
			};
	}
}

export function SpatialViewportCanvas({
	objects,
	spec,
	selectedObjectId,
	overlapObjectIds,
	conflictingObjectIds,
	iteration,
	onSelectObject,
}: SpatialViewportCanvasProps) {
	const canvasMountRef = useRef<HTMLDivElement | null>(null);
	const onSelectRef = useRef(onSelectObject);
	onSelectRef.current = onSelectObject;

	const [hudOpen, setHudOpen] = useState(true);
	const [showBounds, setShowBounds] = useState(true);
	const [cameraPreset, setCameraPreset] =
		useState<CameraPresetId>("perspective");

	// Imperative bridge into the single mounted WebGL scene
	const sceneBridgeRef = useRef<{
		syncScene: (
			nextObjects: SpatialSceneObject[],
			selectedId: string | null,
			overlaps: string[],
			conflicts: string[],
			boundsVisible: boolean,
		) => void;
		setPreset: (preset: CameraPresetId) => void;
		resetCamera: () => void;
	} | null>(null);

	useEffect(() => {
		const container = canvasMountRef.current;
		if (!container) return;

		const isSoftwareGl = detectSoftwareGl();

		const renderer = new THREE.WebGLRenderer({
			antialias: !isSoftwareGl,
			powerPreference: "high-performance",
			alpha: false,
		});
		renderer.setPixelRatio(
			isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
		);
		renderer.outputColorSpace = THREE.SRGBColorSpace;
		renderer.toneMapping = THREE.ACESFilmicToneMapping;
		renderer.toneMappingExposure = 1.12;
		renderer.shadowMap.enabled = !isSoftwareGl;
		if (!isSoftwareGl) {
			renderer.shadowMap.type = THREE.PCFSoftShadowMap;
		}
		renderer.domElement.style.display = "block";
		renderer.domElement.style.width = "100%";
		renderer.domElement.style.height = "100%";
		container.appendChild(renderer.domElement);

		const scene = new THREE.Scene();
		scene.background = new THREE.Color(0x070706);
		scene.fog = new THREE.FogExp2(0x070706, 0.022);

		// Studio reflections via PMREM RoomEnvironment (essential for metallic PBR)
		const pmrem = new THREE.PMREMGenerator(renderer);
		const roomEnv = new RoomEnvironment();
		const envRT = pmrem.fromScene(roomEnv, 0.04);
		scene.environment = envRT.texture;
		roomEnv.dispose();
		pmrem.dispose();

		const initialW = Math.max(container.clientWidth, 320);
		const initialH = Math.max(container.clientHeight, 320);
		renderer.setSize(initialW, initialH, false);

		const camera = new THREE.PerspectiveCamera(44, initialW / initialH, 0.1, 80);
		const defaultCam = getCameraPresetVectors("perspective");
		camera.position.copy(defaultCam.pos);

		const controls = new OrbitControls(camera, renderer.domElement);
		controls.target.copy(defaultCam.target);
		controls.enableDamping = !isSoftwareGl;
		controls.dampingFactor = 0.08;
		controls.maxPolarAngle = Math.PI * 0.485;
		controls.minDistance = 3.2;
		controls.maxDistance = 24;
		controls.update();

		// Three-point warm architectural gallery lighting
		const hemi = new THREE.HemisphereLight(0xfff4dc, 0x161412, 0.72);
		scene.add(hemi);

		const keyLight = new THREE.DirectionalLight(0xfff0d2, 2.25);
		keyLight.position.set(7.5, 12.5, 6.5);
		if (!isSoftwareGl) {
			keyLight.castShadow = true;
			keyLight.shadow.mapSize.set(1024, 1024);
			keyLight.shadow.camera.near = 1;
			keyLight.shadow.camera.far = 32;
			keyLight.shadow.camera.left = -8;
			keyLight.shadow.camera.right = 8;
			keyLight.shadow.camera.top = 8;
			keyLight.shadow.camera.bottom = -8;
			keyLight.shadow.bias = -0.0005;
		}
		scene.add(keyLight);

		const rimLight = new THREE.DirectionalLight(0xe59363, 0.95);
		rimLight.position.set(-8, 6.5, -7);
		scene.add(rimLight);

		const fillLight = new THREE.DirectionalLight(0xdce2ec, 0.55);
		fillLight.position.set(-5, 4, 8);
		scene.add(fillLight);

		// Architectural floor plane with procedural grid texture
		const shadowTex = createContactShadowTexture();
		const mats = createMaterials(shadowTex);
		const floorTex = createArchitecturalFloorTexture(
			spec.roomWidthM,
			spec.roomDepthM,
			spec.wallMarginM,
			renderer.capabilities.getMaxAnisotropy(),
		);
		const floorMat = new THREE.MeshStandardMaterial({
			map: floorTex,
			roughness: 0.78,
			metalness: 0.22,
		});
		const floorMesh = new THREE.Mesh(
			new THREE.PlaneGeometry(spec.roomWidthM, spec.roomDepthM),
			floorMat,
		);
		floorMesh.rotation.x = -Math.PI / 2;
		floorMesh.position.y = 0.002;
		floorMesh.receiveShadow = !isSoftwareGl;
		scene.add(floorMesh);

		// Outer studio obsidian plinth apron (safely recessed below floor plane)
		const plinthSlab = new THREE.Mesh(
			new THREE.BoxGeometry(spec.roomWidthM + 0.44, 0.14, spec.roomDepthM + 0.44),
			mats.obsidianMatte,
		);
		plinthSlab.position.set(0, -0.095, 0);
		scene.add(plinthSlab);

		// Architectural low corner bollards (4 brushed brass perimeter posts)
		const cornerGeo = new THREE.BoxGeometry(0.12, 0.32, 0.12);
		const halfW = spec.roomWidthM / 2 + 0.08;
		const halfD = spec.roomDepthM / 2 + 0.08;
		const corners: Array<[number, number]> = [
			[-halfW, -halfD],
			[halfW, -halfD],
			[-halfW, halfD],
			[halfW, halfD],
		];
		for (const [cx, cz] of corners) {
			const post = new THREE.Mesh(cornerGeo, mats.goldSatin);
			post.position.set(cx, 0.16, cz);
			scene.add(post);
		}

		// Subtle Blender Z-up origin triad in front-left corner
		const originGroup = new THREE.Group();
		originGroup.position.set(-spec.roomWidthM / 2 + 0.35, 0.03, spec.roomDepthM / 2 - 0.35);
		const xBar = new THREE.Mesh(
			new THREE.BoxGeometry(0.55, 0.02, 0.02),
			mats.copperForged,
		);
		xBar.position.set(0.275, 0, 0);
		const yBar = new THREE.Mesh(
			new THREE.BoxGeometry(0.02, 0.02, 0.55),
			mats.silverBrushed,
		);
		yBar.position.set(0, 0, -0.275);
		const zBar = new THREE.Mesh(
			new THREE.BoxGeometry(0.02, 0.55, 0.02),
			mats.goldBrushed,
		);
		zBar.position.set(0, 0.275, 0);
		originGroup.add(xBar, yBar, zBar);
		scene.add(originGroup);

		// Build scene props map
		const handles = new Map<string, ObjectHandle>();
		const proxyMeshes: THREE.Mesh[] = [];

		const ensureObjectHandle = (obj: SpatialSceneObject): ObjectHandle => {
			const existing = handles.get(obj.id);
			if (existing) return existing;

			const root = new THREE.Group();
			root.name = obj.blenderName;

			const propModel = buildCompositePropMesh(obj, mats, !isSoftwareGl);
			root.add(propModel);

			// Contact shadow disc grounded just above floor
			const shadowDisc = new THREE.Mesh(
				new THREE.PlaneGeometry(obj.width * 1.28, obj.depth * 1.28),
				mats.contactShadow,
			);
			shadowDisc.rotation.x = -Math.PI / 2;
			shadowDisc.position.y = 0.014;
			root.add(shadowDisc);

			// Copper overlap wireframe box
			const boxGeo = new THREE.BoxGeometry(
				obj.width + 0.08,
				obj.height + 0.08,
				obj.depth + 0.08,
			);
			const overlapBox = new THREE.LineSegments(
				new THREE.EdgesGeometry(boxGeo),
				mats.overlapLineMat,
			);
			overlapBox.position.y = obj.height / 2 + 0.04;
			overlapBox.visible = false;
			root.add(overlapBox);
			boxGeo.dispose();

			// Floor copper warning ring (for direct overlaps)
			const maxRadius = Math.hypot(obj.width, obj.depth) * 0.54;
			const overlapRing = new THREE.Mesh(
				new THREE.RingGeometry(maxRadius, maxRadius + 0.09, 40),
				mats.overlapRingMat,
			);
			overlapRing.rotation.x = -Math.PI / 2;
			overlapRing.position.y = 0.022;
			overlapRing.visible = false;
			root.add(overlapRing);

			// Floor muted gold clearance ring (for walkway clearance / margin alerts)
			const clearanceRing = new THREE.Mesh(
				new THREE.RingGeometry(maxRadius + 0.06, maxRadius + 0.12, 40),
				mats.clearanceRingMat,
			);
			clearanceRing.rotation.x = -Math.PI / 2;
			clearanceRing.position.y = 0.02;
			clearanceRing.visible = false;
			root.add(clearanceRing);

			// Gold selection wireframe bracket
			const selGeo = new THREE.BoxGeometry(
				obj.width + 0.16,
				obj.height + 0.16,
				obj.depth + 0.16,
			);
			const selectionBracket = new THREE.LineSegments(
				new THREE.EdgesGeometry(selGeo),
				mats.selectionLineMat,
			);
			selectionBracket.position.y = obj.height / 2 + 0.08;
			selectionBracket.visible = false;
			root.add(selectionBracket);
			selGeo.dispose();

			// Invisible proxy box for reliable raycasting
			const proxy = new THREE.Mesh(
				new THREE.BoxGeometry(obj.width, obj.height, obj.depth),
				new THREE.MeshBasicMaterial({ visible: false }),
			);
			proxy.position.y = obj.height / 2;
			proxy.userData.objectId = obj.id;
			root.add(proxy);
			proxyMeshes.push(proxy);

			scene.add(root);

			const handle: ObjectHandle = {
				root,
				overlapBox,
				overlapRing,
				clearanceRing,
				selectionBracket,
				proxy,
				baseW: obj.width,
				baseD: obj.depth,
				baseH: obj.height,
			};
			handles.set(obj.id, handle);
			return handle;
		};

		// On-demand software-GL safe rendering with GPU fence pacing
		let disposed = false;
		let renderQueued = false;
		let renderRafId = 0;
		let animGoalPos: THREE.Vector3 | null = null;
		let animGoalTarget: THREE.Vector3 | null = null;

		const afterDraw = (next: () => void) => {
			if (!isSoftwareGl) {
				renderRafId = requestAnimationFrame(next);
				return;
			}
			const gl = renderer.getContext();
			if (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext) {
				const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
				if (sync) {
					gl.flush();
					const poll = () => {
						if (disposed) {
							gl.deleteSync(sync);
							return;
						}
						const status = gl.clientWaitSync(sync, 0, 0);
						if (status === gl.WAIT_FAILED || status === gl.ALREADY_SIGNALED || status === gl.CONDITION_SATISFIED) {
							gl.deleteSync(sync);
							next();
						} else {
							renderRafId = requestAnimationFrame(poll);
						}
					};
					renderRafId = requestAnimationFrame(poll);
					return;
				}
			}
			renderRafId = requestAnimationFrame(next);
		};

		const drawFrame = () => {
			renderQueued = false;
			if (disposed) return;

			let keepAnimating = false;
			if (animGoalPos && animGoalTarget) {
				const lerpAlpha = isSoftwareGl ? 1 : 0.16;
				camera.position.lerp(animGoalPos, lerpAlpha);
				controls.target.lerp(animGoalTarget, lerpAlpha);
				if (
					camera.position.distanceTo(animGoalPos) < 0.03 &&
					controls.target.distanceTo(animGoalTarget) < 0.03
				) {
					camera.position.copy(animGoalPos);
					controls.target.copy(animGoalTarget);
					animGoalPos = null;
					animGoalTarget = null;
				} else {
					keepAnimating = true;
				}
			}

			controls.update();
			renderer.render(scene, camera);

			if (keepAnimating) {
				afterDraw(() => {
					if (!disposed) requestRender();
				});
			}
		};

		const requestRender = () => {
			if (disposed || renderQueued) return;
			renderQueued = true;
			renderRafId = requestAnimationFrame(drawFrame);
		};

		controls.addEventListener("change", requestRender);
		controls.addEventListener("start", () => {
			animGoalPos = null;
			animGoalTarget = null;
		});

		// Click raycasting (distinguish click vs orbit drag)
		const raycaster = new THREE.Raycaster();
		const pointerNdc = new THREE.Vector2();
		let pointerDownX = 0;
		let pointerDownY = 0;

		const onPointerDown = (e: PointerEvent) => {
			pointerDownX = e.clientX;
			pointerDownY = e.clientY;
		};

		const onPointerUp = (e: PointerEvent) => {
			const moved = Math.hypot(
				e.clientX - pointerDownX,
				e.clientY - pointerDownY,
			);
			if (moved > 5) return;

			const rect = renderer.domElement.getBoundingClientRect();
			pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
			pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

			raycaster.setFromCamera(pointerNdc, camera);
			const hits = raycaster.intersectObjects(proxyMeshes, false);
			if (hits.length > 0) {
				const hitId = hits[0].object.userData.objectId as string | undefined;
				if (hitId) {
					onSelectRef.current(hitId);
					return;
				}
			}
		};

		renderer.domElement.addEventListener("pointerdown", onPointerDown);
		renderer.domElement.addEventListener("pointerup", onPointerUp);

		const resizeObserver = new ResizeObserver((entries) => {
			if (disposed) return;
			const entry = entries[0];
			if (!entry) return;
			const w = Math.max(Math.round(entry.contentRect.width), 300);
			const h = Math.max(Math.round(entry.contentRect.height), 280);
			camera.aspect = w / h;
			camera.updateProjectionMatrix();
			renderer.setSize(w, h, false);
			requestRender();
		});
		resizeObserver.observe(container);

		const syncScene = (
			nextObjects: SpatialSceneObject[],
			selectedId: string | null,
			overlaps: string[],
			conflicts: string[],
			boundsVisible: boolean,
		) => {
			const overlapSet = new Set(overlaps);
			const conflictSet = new Set(conflicts);

			for (const obj of nextObjects) {
				const handle = ensureObjectHandle(obj);
				// Blender Z-up (x, y, z) -> Three.js Y-up (x, z, -y)
				handle.root.position.set(obj.x, obj.z, -obj.y);
				handle.root.rotation.y = THREE.MathUtils.degToRad(obj.rotZDeg);

				const isOverlapping = overlapSet.has(obj.id);
				const isClearanceOnly = !isOverlapping && conflictSet.has(obj.id);
				const isSelected = selectedId === obj.id;

				handle.overlapBox.visible = boundsVisible && isOverlapping;
				handle.overlapRing.visible = boundsVisible && isOverlapping;
				handle.clearanceRing.visible = boundsVisible && isClearanceOnly;
				handle.selectionBracket.visible = isSelected;
			}
			requestRender();
		};

		const setPreset = (preset: CameraPresetId) => {
			const { pos, target } = getCameraPresetVectors(preset);
			if (isSoftwareGl) {
				camera.position.copy(pos);
				controls.target.copy(target);
				animGoalPos = null;
				animGoalTarget = null;
			} else {
				animGoalPos = pos;
				animGoalTarget = target;
			}
			requestRender();
		};

		sceneBridgeRef.current = {
			syncScene,
			setPreset,
			resetCamera: () => setPreset("perspective"),
		};

		// Perform initial sync immediately so first frame has all props rendered
		syncScene(
			objects,
			selectedObjectId,
			overlapObjectIds,
			conflictingObjectIds,
			showBounds,
		);

		return () => {
			disposed = true;
			sceneBridgeRef.current = null;
			cancelAnimationFrame(renderRafId);
			resizeObserver.disconnect();
			controls.dispose();
			renderer.domElement.removeEventListener("pointerdown", onPointerDown);
			renderer.domElement.removeEventListener("pointerup", onPointerUp);

			scene.traverse((node) => {
				if (node instanceof THREE.Mesh || node instanceof THREE.LineSegments) {
					node.geometry?.dispose();
					if (Array.isArray(node.material)) {
						for (const m of node.material) m.dispose();
					} else {
						node.material?.dispose();
					}
				}
			});
			floorTex.dispose();
			shadowTex.dispose();
			envRT.dispose();
			renderer.dispose();
			if (renderer.domElement.parentNode === container) {
				container.removeChild(renderer.domElement);
			}
		};
		// Initialize Three.js once per mount; reactive updates flow through sceneBridgeRef
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// Sync reactive props into mounted 3D scene
	useEffect(() => {
		sceneBridgeRef.current?.syncScene(
			objects,
			selectedObjectId,
			overlapObjectIds,
			conflictingObjectIds,
			showBounds,
		);
	}, [objects, selectedObjectId, overlapObjectIds, conflictingObjectIds, showBounds]);

	const handleSelectPreset = (preset: CameraPresetId) => {
		setCameraPreset(preset);
		sceneBridgeRef.current?.setPreset(preset);
	};

	const handleResetCamera = () => {
		setCameraPreset("perspective");
		sceneBridgeRef.current?.resetCamera();
	};

	return (
		<div
			data-testid="spatial-3d-viewport"
			data-overlaps={overlapObjectIds.length}
			data-iteration={iteration}
			className="relative w-full h-[460px] sm:h-[520px] rounded-2xl overflow-hidden border border-[var(--border-clover-strong)] bg-[#070706]"
		>
			{/* Dedicated empty WebGL mount container */}
			<div ref={canvasMountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

			{/* Minimal corner viewport badge (solid obsidian, zero backdrop-blur) */}
			<div className="pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2 rounded-lg border border-[var(--border-clover-strong)] bg-[#0b0a08] px-3 py-1.5 text-[11px] font-mono text-[var(--accent-silver)]">
				<Box className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
				<span className="text-[var(--accent-gold)] font-semibold">
					VIEWPORT PREVIEW
				</span>
				<span className="text-[#686259]">·</span>
				<span>
					{spec.roomWidthM}m × {spec.roomDepthM}m BAY
				</span>
				<span className="text-[#686259]">·</span>
				<span
					className={
						overlapObjectIds.length > 0
							? "text-[var(--accent-copper)] font-semibold"
							: "text-[var(--accent-gold)] font-semibold"
					}
				>
					{overlapObjectIds.length > 0
						? `${overlapObjectIds.length} OBJECTS COLLIDING`
						: "ZERO OVERLAPS"}
				</span>
			</div>

			{/* Single collapsible bottom dock (no side panels, no backdrop-filter) */}
			<div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 max-w-[94%]">
				{hudOpen ? (
					<div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[var(--border-clover-strong)] bg-[#0b0a08] px-2.5 py-2 shadow-[0_8px_28px_rgba(0,0,0,0.75)]">
						<div className="flex items-center gap-1 pr-1.5 border-r border-[#26221c]">
							<Compass className="w-3.5 h-3.5 text-[var(--accent-gold)] mr-0.5" />
							{(
								[
									["perspective", "Perspective"],
									["top", "Top Plan"],
									["front", "Front Elev"],
									["isometric", "Isometric"],
								] as Array<[CameraPresetId, string]>
							).map(([presetId, label]) => (
								<button
									key={presetId}
									type="button"
									onClick={() => handleSelectPreset(presetId)}
									className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
										cameraPreset === presetId
											? "bg-[#1e180f] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/60"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] hover:bg-[#161411] border border-transparent"
									}`}
								>
									{label}
								</button>
							))}
						</div>

						<button
							type="button"
							onClick={() => setShowBounds((v) => !v)}
							className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer border ${
								showBounds
									? "bg-[#22150f] text-[var(--accent-copper)] border-[var(--accent-copper)]/50"
									: "bg-[#12110e] text-[var(--accent-silver-muted)] border-[#2a2620] hover:text-[var(--accent-silver)]"
							}`}
						>
							{showBounds ? (
								<Eye className="w-3.5 h-3.5" />
							) : (
								<EyeOff className="w-3.5 h-3.5" />
							)}
							Overlap Bounds
						</button>

						<button
							type="button"
							onClick={handleResetCamera}
							title="Reset viewport camera"
							className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:bg-[#161411] border border-transparent transition-colors cursor-pointer"
						>
							<RotateCcw className="w-3.5 h-3.5" />
							Reset View
						</button>

						<button
							type="button"
							onClick={() => setHudOpen(false)}
							aria-label="Hide viewport controls"
							className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver)] hover:bg-[#161411] border border-[#2a2620] transition-colors cursor-pointer"
						>
							<ChevronDown className="w-3.5 h-3.5" />
							Hide HUD
						</button>
					</div>
				) : (
					<button
						type="button"
						onClick={() => setHudOpen(true)}
						className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-clover-strong)] bg-[#0b0a08] px-3 py-1.5 text-[11px] font-medium text-[var(--accent-gold)] hover:bg-[#18140e] transition-colors cursor-pointer shadow-[0_6px_20px_rgba(0,0,0,0.7)]"
					>
						<ChevronUp className="w-3.5 h-3.5" />
						Show Viewport Controls
					</button>
				)}
			</div>
		</div>
	);
}
