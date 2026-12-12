import test from "node:test";
import assert from "node:assert/strict";
import {
	buildHyperRotationPlanes,
	generateHypercube,
	normalizeDimensionMode,
	projectHypercubeFrame,
	rotateHyperPoint,
} from "./hyperDimensionEngine";

test("generateHypercube produces exact vertex and edge counts for 4D, 5D, and 6D", () => {
	const d4 = generateHypercube(4);
	assert.equal(d4.vertices.length, 16);
	assert.equal(d4.edges.length, 32);

	const d5 = generateHypercube(5);
	assert.equal(d5.vertices.length, 32);
	assert.equal(d5.edges.length, 80);

	const d6 = generateHypercube(6);
	assert.equal(d6.vertices.length, 64);
	assert.equal(d6.edges.length, 192);
});

test("rotateHyperPoint preserves Euclidean norm in 6D space", () => {
	const point = [1, -1, 1, -1, 1, -1];
	const planes = buildHyperRotationPlanes(6, 1.75, 0.4, -0.3);
	const rotated = rotateHyperPoint(point, planes);

	const origNormSq = point.reduce((sum, v) => sum + v * v, 0);
	const rotNormSq = rotated.reduce((sum, v) => sum + v * v, 0);
	assert.ok(
		Math.abs(origNormSq - rotNormSq) < 1e-9,
		`Expected norm² ${origNormSq}, got ${rotNormSq}`,
	);
});

test("projectHypercubeFrame returns finite depth-sorted edges and normalized depth", () => {
	const frame = projectHypercubeFrame(6, 2.2, 420, 260, 0.2, -0.1);
	assert.equal(frame.vertices.length, 64);
	assert.equal(frame.edges.length, 192);

	for (const v of frame.vertices) {
		assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y));
		assert.ok(v.depth >= 0 && v.depth <= 1);
		assert.ok(v.hyperPhase >= -1 && v.hyperPhase <= 1);
	}

	for (let i = 1; i < frame.edges.length; i += 1) {
		assert.ok(frame.edges[i - 1].avgDepth <= frame.edges[i].avgDepth);
	}
});

test("normalizeDimensionMode defaults to 6d and accepts standard, 5d, and 6d", () => {
	assert.equal(normalizeDimensionMode(null), "6d");
	assert.equal(normalizeDimensionMode("unknown"), "6d");
	assert.equal(normalizeDimensionMode("standard"), "standard");
	assert.equal(normalizeDimensionMode("5d"), "5d");
	assert.equal(normalizeDimensionMode("6d"), "6d");
});
