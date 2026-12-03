import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
	buildExcelWorkbookSheets,
	buildFamilyTreeGraph,
	buildLinkTreeByRelation,
	buildMicrosoftExcelXlsxBytes,
	buildMicrosoftPlannerCsv,
	buildMicrosoftTeamsMarkdown,
	buildMicrosoftWordHtml,
	computePlanMetrics,
	INITIAL_CONNECTIONS,
	INITIAL_PLAN_TASKS,
	parsePlanCsv,
	sanitizeSpreadsheetText,
} from "./familyTreeEngine";

test("parsePlanCsv parses the attached CSV on disk into all 11 tasks and 16 effort hours", () => {
	const csvPath = path.resolve(
		process.cwd(),
		"public/assets/aistudio/d6fc11cbd882487eb3836760ba14b96d_f0692ebb.csv",
	);
	const raw = fs.readFileSync(csvPath, "utf8");
	const tasks = parsePlanCsv(raw);

	assert.equal(tasks.length, 11);
	assert.equal(tasks[0].id, "P01");
	assert.equal(tasks[0].predecessorId, null);
	assert.equal(tasks[10].id, "P11");
	assert.equal(tasks[10].predecessorId, "P10");

	// Quoted fields with commas stay intact
	assert.equal(
		tasks[1].title,
		"Check data permissions, model license and budget",
	);
	assert.equal(
		tasks[8].title,
		"Choose local, API or dedicated deployment",
	);

	const totalHours = tasks.reduce((sum, t) => sum + t.effortHours, 0);
	assert.equal(totalHours, 16);
});

test("buildFamilyTreeGraph accurately captures trunk and P06 dual fork to P07 and P09", () => {
	const graph = buildFamilyTreeGraph(INITIAL_PLAN_TASKS);

	assert.equal(graph.forkNodeId, "P06");
	assert.equal(graph.trunkNodes.map((n) => n.id).join(","), "P01,P02,P03,P04,P05,P06");
	assert.equal(graph.optionalTrainNodes.map((n) => n.id).join(","), "P07,P08");
	assert.equal(graph.deployHandoverNodes.map((n) => n.id).join(","), "P09,P10,P11");

	const p06Children = graph.edges
		.filter((e) => e.from === "P06")
		.map((e) => e.to)
		.sort();
	assert.deepEqual(p06Children, ["P07", "P09"]);
	assert.equal(graph.edges.length, 10);
});

test("buildLinkTreeByRelation groups tasks and connections across use, run, train, involve, review", () => {
	const groups = buildLinkTreeByRelation(INITIAL_PLAN_TASKS, INITIAL_CONNECTIONS);
	assert.deepEqual(
		groups.map((g) => g.relation),
		["use", "run", "train", "involve", "review"],
	);

	const byRelation = Object.fromEntries(groups.map((g) => [g.relation, g]));
	assert.deepEqual(
		byRelation.use.tasks.map((t) => t.id),
		["P01", "P02", "P03", "P06"],
	);
	assert.deepEqual(
		byRelation.run.tasks.map((t) => t.id),
		["P04", "P05"],
	);
	assert.deepEqual(
		byRelation.train.tasks.map((t) => t.id),
		["P07", "P08"],
	);
	assert.deepEqual(
		byRelation.involve.tasks.map((t) => t.id),
		["P09", "P10"],
	);
	assert.deepEqual(
		byRelation.review.tasks.map((t) => t.id),
		["P11"],
	);

	// Every group has at least one connected tool/link
	for (const group of groups) {
		assert.ok(group.connections.length >= 1);
	}
});

test("computePlanMetrics separates core path hours, optional train hours, and tested vs listed connections", () => {
	const updatedTasks = INITIAL_PLAN_TASKS.map((t) =>
		t.id === "P01" || t.id === "P04" ? { ...t, status: "Done" as const } : t,
	);
	const metrics = computePlanMetrics(updatedTasks, INITIAL_CONNECTIONS);

	assert.equal(metrics.totalTasks, 11);
	assert.equal(metrics.doneTasks, 2);
	assert.equal(metrics.completedEffortHours, 3);
	assert.equal(metrics.totalEffortHours, 16);
	assert.equal(metrics.corePathHours, 12);
	assert.equal(metrics.optionalTrainHours, 4);
	assert.equal(
		metrics.testedConnections +
			metrics.listedConnections +
			metrics.unreachableConnections,
		metrics.totalConnections,
	);
});

test("Microsoft export builders produce valid OpenXML .xlsx archive, Word HTML, Planner CSV, and Teams Markdown", () => {
	const sheets = buildExcelWorkbookSheets(
		INITIAL_PLAN_TASKS,
		INITIAL_CONNECTIONS,
	);
	assert.equal(sheets.tasksSheet.length, 11);
	assert.equal(sheets.lineageSheet.length, 10);
	assert.equal(sheets.plannerSheet.length, 11);
	assert.equal(sheets.connectionsSheet.length, INITIAL_CONNECTIONS.length);

	const xlsxBytes = buildMicrosoftExcelXlsxBytes(
		INITIAL_PLAN_TASKS,
		INITIAL_CONNECTIONS,
	);
	assert.ok(xlsxBytes.length > 1000);
	// ZIP local file header signature PK\x03\x04
	assert.equal(xlsxBytes[0], 0x50);
	assert.equal(xlsxBytes[1], 0x4b);
	assert.equal(xlsxBytes[2], 0x03);
	assert.equal(xlsxBytes[3], 0x04);
	const archiveText = new TextDecoder().decode(xlsxBytes);
	assert.ok(archiveText.includes("xl/workbook.xml"));
	assert.ok(archiveText.includes("Tasks P01-P11"));
	assert.ok(archiveText.includes("Family Tree Lineage"));
	assert.ok(archiveText.includes("Microsoft Planner"));
	assert.ok(archiveText.includes("Connections Audit"));

	assert.equal(sanitizeSpreadsheetText("=CMD|' /C calc'!A0"), "'=CMD|' /C calc'!A0");
	assert.equal(sanitizeSpreadsheetText("Normal task title"), "Normal task title");

	const plannerCsv = buildMicrosoftPlannerCsv(INITIAL_PLAN_TASKS);
	assert.ok(plannerCsv.startsWith("\uFEFFBucket Name,Task ID,Task Name"));
	assert.ok(plannerCsv.includes("P10"));
	assert.ok(plannerCsv.includes("Word/Excel; OneDrive; optional OneNote/Teams"));

	const wordHtml = buildMicrosoftWordHtml(
		INITIAL_PLAN_TASKS,
		INITIAL_CONNECTIONS,
		"2026-12-01T10:00:00.000Z",
	);
	assert.ok(wordHtml.includes("urn:schemas-microsoft-com:office:word"));
	assert.ok(wordHtml.includes("P06"));
	assert.ok(wordHtml.includes("DECISION FORK"));
	assert.ok(wordHtml.includes("2026-12-01T10:00:00.000Z"));

	const teamsMd = buildMicrosoftTeamsMarkdown(
		INITIAL_PLAN_TASKS,
		INITIAL_CONNECTIONS,
		"2026-12-01T10:00:00.000Z",
	);
	assert.ok(teamsMd.includes("## Family Tree Lineage"));
	assert.ok(teamsMd.includes("| P11 | 07 Review | Review |"));
});
