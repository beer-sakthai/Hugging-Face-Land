import test from "node:test";
import assert from "node:assert/strict";
import {
	DEFAULT_SPATIAL_SPEC,
	SPATIAL_PRESETS,
	detectSpatialOverlaps,
	generateBlenderPythonScript,
	parseBlenderScriptCoordinates,
	runIterativeLayoutStep,
	solveLayoutToSpec,
} from "./spatialLayoutEngine";

test("detectSpatialOverlaps identifies initial overlapping objects and clean verified gallery", () => {
	const initialReport = detectSpatialOverlaps(
		SPATIAL_PRESETS["initial-overlaps"].objects,
		DEFAULT_SPATIAL_SPEC,
	);
	assert.ok(initialReport.overlapCount >= 3);
	assert.ok(initialReport.totalIssues >= 3);
	assert.ok(initialReport.specMatchPct < 100);
	assert.ok(initialReport.overlapObjectIds.includes("obj-plinth"));
	assert.ok(initialReport.overlapObjectIds.includes("obj-table"));

	const cleanReport = detectSpatialOverlaps(
		SPATIAL_PRESETS["spec-verified"].objects,
		DEFAULT_SPATIAL_SPEC,
	);
	assert.equal(cleanReport.overlapCount, 0);
	assert.equal(cleanReport.clearanceViolationCount, 0);
	assert.equal(cleanReport.outOfBoundsCount, 0);
	assert.equal(cleanReport.totalIssues, 0);
	assert.equal(cleanReport.specMatchPct, 100);
});

test("solveLayoutToSpec iteratively resolves both initial and crowded presets to 100% spec match", () => {
	const initialSolved = solveLayoutToSpec(
		SPATIAL_PRESETS["initial-overlaps"].objects,
		DEFAULT_SPATIAL_SPEC,
		0,
		10,
	);
	assert.equal(initialSolved.converged, true);
	assert.equal(initialSolved.finalReport.overlapCount, 0);
	assert.equal(initialSolved.finalReport.clearanceViolationCount, 0);
	assert.equal(initialSolved.finalReport.outOfBoundsCount, 0);
	assert.equal(initialSolved.finalReport.specMatchPct, 100);
	assert.ok(initialSolved.iterationsRun >= 1);

	const crowdedSolved = solveLayoutToSpec(
		SPATIAL_PRESETS["crowded-showroom"].objects,
		DEFAULT_SPATIAL_SPEC,
		0,
		14,
	);
	assert.equal(crowdedSolved.converged, true);
	assert.equal(crowdedSolved.finalReport.totalIssues, 0);
	assert.equal(crowdedSolved.finalReport.specMatchPct, 100);
});

test("runIterativeLayoutStep keeps anchored Hero_Display_Plinth fixed while nudging overlapping objects", () => {
	const step = runIterativeLayoutStep(
		SPATIAL_PRESETS["initial-overlaps"].objects,
		DEFAULT_SPATIAL_SPEC,
		0,
	);
	assert.equal(step.iteration, 1);
	assert.ok(step.adjustments.length >= 2);
	const plinth = step.nextObjects.find((o) => o.id === "obj-plinth");
	assert.ok(plinth);
	assert.equal(plinth.x, 0);
	assert.equal(plinth.y, 0);
});

test("generateBlenderPythonScript and parseBlenderScriptCoordinates round-trip edited coordinates", () => {
	const objects = SPATIAL_PRESETS["initial-overlaps"].objects;
	const script = generateBlenderPythonScript(objects, DEFAULT_SPATIAL_SPEC, 2);
	assert.ok(script.includes("import bpy"));
	assert.ok(script.includes("Hero_Display_Plinth"));
	assert.ok(script.includes("bpy.ops.render.render(write_still=True)"));

	const editedScript = script.replace(
		'"location": (1.10, 0.25, 0.00)',
		'"location": (3.20, 1.80, 0.00)',
	);
	const parsed = parseBlenderScriptCoordinates(editedScript, objects);
	assert.equal(parsed.parseError, null);
	assert.equal(parsed.matchedCount, objects.length);
	const table = parsed.updatedObjects.find(
		(o) => o.blenderName === "Architectural_Table",
	);
	assert.ok(table);
	assert.equal(table.x, 3.2);
	assert.equal(table.y, 1.8);
});
