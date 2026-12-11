import test from "node:test";
import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import {
	HF_ECOSYSTEM_CATEGORIES,
	HF_ECOSYSTEM_PRODUCTS,
} from "./hfEcosystemCatalog";
import { HF_LEARN_COURSES } from "./hfLearnCatalog";
import { mapEcosystemToolToHubQuery } from "./hfLiveHubEngine";
import {
	CHAPTER_1_LESSONS,
	COURSE_CHAPTERS_ROADMAP,
	COURSE_QUIZ_QUESTIONS,
} from "./llmCourseEngine";
import {
	INITIAL_CONNECTIONS,
	INITIAL_PLAN_TASKS,
	SOURCE_CSV_PUBLIC_PATH,
	buildFamilyTreeGraph,
	parsePlanCsv,
} from "./familyTreeEngine";
import {
	DEFAULT_SPATIAL_SPEC,
	SPATIAL_PRESETS,
	detectSpatialOverlaps,
	solveLayoutToSpec,
} from "./spatialLayoutEngine";
import {
	createSeedCiTestRun,
	createSeedResyncHistory,
} from "./quickActionsEngine";
import {
	INITIAL_DASHBOARD_RECORDS,
	INITIAL_MIGRATION_WORK_ITEMS,
	INITIAL_USER_WORKFLOWS,
} from "./dashboardMigrationEngine";
import { createInitialStudioDocs } from "./designDocsEngine";
import {
	INITIAL_COMBINATORIAL_REPORTS,
	INITIAL_FLAKE_TICKETS,
	INITIAL_MOBILE_RUNS,
} from "./qaLabEngine";
import {
	INITIAL_BUG_AUDIT_TICKETS,
	INITIAL_FEATURE_REMOVAL_PRS,
	INITIAL_LEGACY_CALLER_REFS,
	INITIAL_LEGACY_DECOMMISSION_PRS,
	INITIAL_SCHEDULER_PRS,
} from "./codebaseAuditEngine";
import {
	INITIAL_DOC_LINT_ERRORS,
	INITIAL_MCP_BRIEFS,
	INITIAL_TERRITORY_RUNS,
} from "./bizOpsEngine";
import { INITIAL_FLEET_SERVICES, INITIAL_HARDENING_TASKS } from "./seedData";
import { PUBLIC_HF_DESIGN_SHOWCASE } from "../shared/hfDesignContracts";

function assertUniqueIds(
	label: string,
	items: ReadonlyArray<{ id?: string | number; slug?: string }>,
) {
	const seen = new Set<string>();
	assert.ok(items.length > 0, `${label} must not be empty`);
	for (const item of items) {
		const id = String(item.id ?? item.slug ?? "").trim();
		assert.ok(id.length > 0, `${label} contains an item with an empty ID`);
		assert.equal(seen.has(id), false, `${label} has duplicate ID "${id}"`);
		seen.add(id);
	}
}

test("HF Ecosystem catalog has unique IDs, valid categories, HTTPS docs, valid relatedIds, and Hub live query mappings", () => {
	assertUniqueIds("HF_ECOSYSTEM_PRODUCTS", HF_ECOSYSTEM_PRODUCTS);
	const productIds = new Set(HF_ECOSYSTEM_PRODUCTS.map((p) => p.id));
	const categoryIds = new Set(HF_ECOSYSTEM_CATEGORIES.map((c) => c.id));

	for (const product of HF_ECOSYSTEM_PRODUCTS) {
		assert.ok(
			categoryIds.has(product.category),
			`Unknown category "${product.category}" on ${product.id}`,
		);
		assert.ok(
			product.docsUrl.startsWith("https://"),
			`Non-HTTPS docsUrl on ${product.id}: ${product.docsUrl}`,
		);
		assert.ok(product.name.trim().length > 0);
		assert.ok(product.description.trim().length > 0);
		for (const relatedId of product.relatedIds) {
			assert.ok(
				productIds.has(relatedId),
				`Broken relatedId "${relatedId}" on ${product.id}`,
			);
		}
		const hubQuery = mapEcosystemToolToHubQuery(product.id);
		assert.ok(hubQuery.kind && hubQuery.label);
	}
});

test("HF Learn catalog and LLM Course lessons/quizzes have unique IDs, valid HTTPS URLs, and in-bounds answers", () => {
	assertUniqueIds("HF_LEARN_COURSES", HF_LEARN_COURSES);
	for (const course of HF_LEARN_COURSES) {
		assert.ok(
			course.officialUrl.startsWith("https://"),
			`Non-HTTPS officialUrl on ${course.id}`,
		);
		assertUniqueIds(`HF_LEARN:${course.id}:units`, course.units);
	}

	assertUniqueIds("CHAPTER_1_LESSONS", CHAPTER_1_LESSONS);
	assertUniqueIds("COURSE_QUIZ_QUESTIONS", COURSE_QUIZ_QUESTIONS);
	assert.ok(COURSE_CHAPTERS_ROADMAP.length >= 10);

	for (const q of COURSE_QUIZ_QUESTIONS) {
		assert.ok(
			q.correctIndex >= 0 && q.correctIndex < q.options.length,
			`Out-of-bounds correctIndex on quiz question ${q.id}`,
		);
		assert.ok(q.explanation.trim().length > 0);
	}
});

test("Family Tree graph edges resolve to valid task nodes and match the CSV dataset on disk", () => {
	assertUniqueIds("INITIAL_PLAN_TASKS", INITIAL_PLAN_TASKS);
	assertUniqueIds("INITIAL_CONNECTIONS", INITIAL_CONNECTIONS);
	const graph = buildFamilyTreeGraph(INITIAL_PLAN_TASKS);
	const nodeIds = new Set(graph.nodes.map((n) => n.id));

	for (const edge of graph.edges) {
		assert.ok(nodeIds.has(edge.from), `Broken edge source ${edge.from}`);
		assert.ok(nodeIds.has(edge.to), `Broken edge target ${edge.to}`);
	}

	const diskCsvPath = path.join(
		process.cwd(),
		"public",
		SOURCE_CSV_PUBLIC_PATH.replace(/^\/+/, ""),
	);
	assert.equal(
		fs.existsSync(diskCsvPath),
		true,
		`Missing public CSV asset at ${diskCsvPath}`,
	);
	const parsedDiskTasks = parsePlanCsv(fs.readFileSync(diskCsvPath, "utf8"));
	assert.equal(parsedDiskTasks.length, INITIAL_PLAN_TASKS.length);
});

test("3D Spatial layout presets have valid finite geometry and solve cleanly to zero overlaps", () => {
	assert.ok(DEFAULT_SPATIAL_SPEC.roomWidthM > 0);
	assert.ok(DEFAULT_SPATIAL_SPEC.roomDepthM > 0);

	for (const [presetKey, preset] of Object.entries(SPATIAL_PRESETS)) {
		assertUniqueIds(`SPATIAL_PRESET:${presetKey}`, preset.objects);
		for (const obj of preset.objects) {
			assert.ok(
				Number.isFinite(obj.x) &&
					Number.isFinite(obj.z) &&
					Number.isFinite(obj.width) &&
					Number.isFinite(obj.depth),
				`Non-finite geometry on ${presetKey}:${obj.id}`,
			);
		}
		const solved = solveLayoutToSpec(preset.objects, DEFAULT_SPATIAL_SPEC);
		const audit = detectSpatialOverlaps(solved.finalObjects, DEFAULT_SPATIAL_SPEC);
		assert.equal(
			audit.overlapCount,
			0,
			`Solved spatial preset "${presetKey}" still has ${audit.overlapCount} overlaps`,
		);
	}
});

test("QuickActions seed telemetry stage sums and CI suite totals are arithmetically consistent", () => {
	const history = createSeedResyncHistory();
	assert.ok(history.length > 0);
	for (const sample of history) {
		const stageSum = Object.values(sample.stageDurationsMs ?? {}).reduce(
			(acc, n) => acc + n,
			0,
		);
		assert.equal(
			stageSum,
			sample.durationMs,
			`Stage durations sum (${stageSum}) != durationMs (${sample.durationMs}) on ${sample.id}`,
		);
	}

	const ciRun = createSeedCiTestRun();
	const suitePassed = ciRun.suites.reduce((acc, s) => acc + s.passed, 0);
	const suiteFailed = ciRun.suites.reduce((acc, s) => acc + s.failed, 0);
	const suiteSkipped = ciRun.suites.reduce((acc, s) => acc + s.skipped, 0);
	assert.equal(suitePassed, ciRun.passed);
	assert.equal(suiteFailed, ciRun.failed);
	assert.equal(suiteSkipped, ciRun.skipped);
	assert.equal(ciRun.passed + ciRun.failed + ciRun.skipped, ciRun.total);
});

test("Operational workspace datasets (migration, design docs, QA, audit, bizops, fleet, showcase) have unique IDs", () => {
	assertUniqueIds("INITIAL_DASHBOARD_RECORDS", INITIAL_DASHBOARD_RECORDS);
	assertUniqueIds("INITIAL_MIGRATION_WORK_ITEMS", INITIAL_MIGRATION_WORK_ITEMS);
	assertUniqueIds("INITIAL_USER_WORKFLOWS", INITIAL_USER_WORKFLOWS);
	assertUniqueIds("STUDIO_DOCS", createInitialStudioDocs());
	assertUniqueIds("INITIAL_COMBINATORIAL_REPORTS", INITIAL_COMBINATORIAL_REPORTS);
	assertUniqueIds("INITIAL_FLAKE_TICKETS", INITIAL_FLAKE_TICKETS);
	assertUniqueIds("INITIAL_MOBILE_RUNS", INITIAL_MOBILE_RUNS);
	assertUniqueIds("INITIAL_BUG_AUDIT_TICKETS", INITIAL_BUG_AUDIT_TICKETS);
	assertUniqueIds("INITIAL_FEATURE_REMOVAL_PRS", INITIAL_FEATURE_REMOVAL_PRS);
	assertUniqueIds("INITIAL_LEGACY_CALLER_REFS", INITIAL_LEGACY_CALLER_REFS);
	assertUniqueIds("INITIAL_LEGACY_DECOMMISSION_PRS", INITIAL_LEGACY_DECOMMISSION_PRS);
	assertUniqueIds("INITIAL_SCHEDULER_PRS", INITIAL_SCHEDULER_PRS);
	assertUniqueIds("INITIAL_DOC_LINT_ERRORS", INITIAL_DOC_LINT_ERRORS);
	assertUniqueIds("INITIAL_MCP_BRIEFS", INITIAL_MCP_BRIEFS);
	assertUniqueIds("INITIAL_TERRITORY_RUNS", INITIAL_TERRITORY_RUNS);
	assertUniqueIds("INITIAL_FLEET_SERVICES", INITIAL_FLEET_SERVICES);
	assertUniqueIds("INITIAL_HARDENING_TASKS", INITIAL_HARDENING_TASKS);
	assertUniqueIds("PUBLIC_HF_DESIGN_SHOWCASE", PUBLIC_HF_DESIGN_SHOWCASE);
});
