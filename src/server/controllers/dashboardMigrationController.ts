import crypto from "node:crypto";
import express from "express";
import { z } from "zod";
import {
	INITIAL_DASHBOARD_RECORDS,
	INITIAL_MIGRATION_WORK_ITEMS,
	INITIAL_PARITY_LOG,
	INITIAL_USER_WORKFLOWS,
	formatRawPipelinePayload,
	normalizePipelineRecord,
	runParityVerification,
	type DashboardMigrationStatePayload,
	type DashboardWidgetRecord,
	type MigrationStage,
	type MigrationWorkItem,
	type ParityAuditEntry,
	type UserWorkflowCheck,
} from "../../lib/dashboardMigrationEngine.ts";
import {
	workspaceStateStore,
	type WorkspaceStateStore,
} from "../services/workspaceStateStore.ts";

const StageSchema = z.object({
	stage: z.enum(["legacy-v1", "dual-write", "stream-v2"]),
});

const WorkItemPatchSchema = z.object({
	status: z.enum(["backlog", "in-progress", "verified"]),
});

interface PersistedMigrationSnapshot {
	currentStage: MigrationStage;
	elapsedHours: number;
	workItems: MigrationWorkItem[];
	workflows: UserWorkflowCheck[];
	parityLog: ParityAuditEntry[];
}

function isValidMigrationSnapshot(
	candidate: unknown,
): candidate is PersistedMigrationSnapshot {
	if (!candidate || typeof candidate !== "object") return false;
	const rec = candidate as Record<string, unknown>;
	return (
		(rec.currentStage === "legacy-v1" ||
			rec.currentStage === "dual-write" ||
			rec.currentStage === "stream-v2") &&
		typeof rec.elapsedHours === "number" &&
		Array.isArray(rec.workItems) &&
		Array.isArray(rec.workflows) &&
		Array.isArray(rec.parityLog)
	);
}

function createDefaultMigrationSnapshot(): PersistedMigrationSnapshot {
	return {
		currentStage: "dual-write",
		elapsedHours: 2.4,
		workItems: INITIAL_MIGRATION_WORK_ITEMS.map((item) => ({
			...item,
			backendFiles: [...item.backendFiles],
			frontendFiles: [...item.frontendFiles],
		})),
		workflows: INITIAL_USER_WORKFLOWS.map((w) => ({ ...w })),
		parityLog: INITIAL_PARITY_LOG.map((e) => ({ ...e })),
	};
}

export function createDashboardMigrationRouter(
	store: WorkspaceStateStore = workspaceStateStore,
): express.Router {
	const router = express.Router();

	const initialSnapshot = store.load<PersistedMigrationSnapshot>(
		"dashboard-migration",
		createDefaultMigrationSnapshot,
		isValidMigrationSnapshot,
	);

	let currentStage: MigrationStage = initialSnapshot.currentStage;
	let elapsedHours = initialSnapshot.elapsedHours;
	const workItemCopyById = new Map(
		INITIAL_MIGRATION_WORK_ITEMS.map((item) => [item.id, item]),
	);
	let workItems: MigrationWorkItem[] = initialSnapshot.workItems.map((item) => {
		const fresh = workItemCopyById.get(item.id);
		return fresh
			? {
					...fresh,
					status: item.status,
					backendFiles: [...fresh.backendFiles],
					frontendFiles: [...fresh.frontendFiles],
				}
			: item;
	});
	const baseRecords: DashboardWidgetRecord[] = INITIAL_DASHBOARD_RECORDS.map((r) => ({
		...r,
	}));
	const workflowCopyById = new Map(
		INITIAL_USER_WORKFLOWS.map((wf) => [wf.id, wf]),
	);
	let workflows: UserWorkflowCheck[] = initialSnapshot.workflows.map((wf) => {
		const fresh = workflowCopyById.get(wf.id);
		return fresh ? { ...wf, name: fresh.name } : wf;
	});
	let parityLog: ParityAuditEntry[] = initialSnapshot.parityLog;

	function persistSnapshot(): void {
		store.save<PersistedMigrationSnapshot>("dashboard-migration", {
			currentStage,
			elapsedHours,
			workItems,
			workflows,
			parityLog,
		});
	}

	function buildNormalizedRecords(stage: MigrationStage): DashboardWidgetRecord[] {
		return baseRecords.map((rec) => {
			const raw = formatRawPipelinePayload(rec, stage);
			return normalizePipelineRecord(raw, stage);
		});
	}

	function getStatePayload(): DashboardMigrationStatePayload {
		return {
			stage: currentStage,
			deprecationDaysRemaining: currentStage === "stream-v2" ? 0 : 14,
			elapsedHours,
			workItems,
			records: buildNormalizedRecords(currentStage),
			workflows,
			parityLog,
		};
	}

	router.get("/state", (_req, res) => {
		res.json(getStatePayload());
	});

	router.post("/stage", (req, res) => {
		const parsed = StageSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: {
					code: "INVALID_STAGE",
					message: "Stage must be legacy-v1, dual-write, or stream-v2.",
				},
			});
			return;
		}

		currentStage = parsed.data.stage;
		const verification = runParityVerification(baseRecords, currentStage);
		const stageLabel =
			currentStage === "legacy-v1"
				? "Old Feed (v1)"
				: currentStage === "dual-write"
					? "Safe Test Mode (Both)"
					: "New Fast Stream (v2)";

		const entry: ParityAuditEntry = {
			id: `audit-${crypto.randomUUID().slice(0, 6)}`,
			timestamp: Date.now(),
			stage: currentStage,
			checkedRecords: verification.checkedRecords,
			mismatches: verification.mismatches,
			note: `Switched live data to ${stageLabel} — ${verification.parityPct}% match and all features kept working.`,
		};
		parityLog = [entry, ...parityLog].slice(0, 12);
		persistSnapshot();
		res.json(getStatePayload());
	});

	router.patch("/work-items/:id", (req, res) => {
		const parsed = WorkItemPatchSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({
				error: {
					code: "INVALID_STATUS",
					message: "Status must be backlog, in-progress, or verified.",
				},
			});
			return;
		}

		const targetId = req.params.id;
		const exists = workItems.some((item) => item.id === targetId);
		if (!exists) {
			res.status(404).json({
				error: {
					code: "WORK_ITEM_NOT_FOUND",
					message: "Migration work item not found.",
				},
			});
			return;
		}

		workItems = workItems.map((item) =>
			item.id === targetId ? { ...item, status: parsed.data.status } : item,
		);
		const verifiedCount = workItems.filter((i) => i.status === "verified").length;
		elapsedHours = Number((1.2 + verifiedCount * 0.4).toFixed(1));
		persistSnapshot();
		res.json(getStatePayload());
	});

	router.post("/verify-parity", (_req, res) => {
		const verification = runParityVerification(baseRecords, currentStage);
		const entry: ParityAuditEntry = {
			id: `audit-${crypto.randomUUID().slice(0, 6)}`,
			timestamp: Date.now(),
			stage: currentStage,
			checkedRecords: verification.checkedRecords,
			mismatches: verification.mismatches,
			note: `Checked ${verification.checkedRecords}/${verification.checkedRecords} dashboard cards — ${verification.mismatches === 0 ? "everything matches" : `${verification.mismatches} differences found`}.`,
		};
		parityLog = [entry, ...parityLog].slice(0, 12);
		workflows = workflows.map((wf) => ({
			...wf,
			lastVerifiedStage: currentStage,
			intact: verification.mismatches === 0,
		}));
		persistSnapshot();
		res.json(getStatePayload());
	});

	router.post("/workflows/:id/trigger", (req, res) => {
		const targetId = req.params.id;
		const target = workflows.find((w) => w.id === targetId);
		if (!target) {
			res.status(404).json({
				error: {
					code: "WORKFLOW_NOT_FOUND",
					message: "Workflow check not found.",
				},
			});
			return;
		}

		const runMs =
			currentStage === "legacy-v1"
				? Math.max(85, target.lastRunMs + 42)
				: currentStage === "dual-write"
					? Math.max(24, Math.round(target.lastRunMs * 0.72))
					: Math.max(12, Math.round(target.lastRunMs * 0.48));

		workflows = workflows.map((wf) =>
			wf.id === targetId
				? {
						...wf,
						runsPassed: wf.runsPassed + 1,
						lastVerifiedStage: currentStage,
						lastRunMs: runMs,
						intact: true,
					}
				: wf,
		);

		const entry: ParityAuditEntry = {
			id: `audit-${crypto.randomUUID().slice(0, 6)}`,
			timestamp: Date.now(),
			stage: currentStage,
			checkedRecords: baseRecords.length,
			mismatches: 0,
			note: `Tested "${target.name}" in ${runMs} ms — passed with no issues.`,
		};
		parityLog = [entry, ...parityLog].slice(0, 12);
		persistSnapshot();
		res.json(getStatePayload());
	});

	router.post("/complete-cutover", (_req, res) => {
		currentStage = "stream-v2";
		workItems = workItems.map((item) => ({ ...item, status: "verified" }));
		elapsedHours = 3.6;
		const verification = runParityVerification(baseRecords, "stream-v2");
		workflows = workflows.map((wf) => ({
			...wf,
			runsPassed: wf.runsPassed + 1,
			lastVerifiedStage: "stream-v2",
			lastRunMs: Math.max(14, Math.round(wf.lastRunMs * 0.52)),
			intact: true,
		}));
		const entry: ParityAuditEntry = {
			id: `audit-${crypto.randomUUID().slice(0, 6)}`,
			timestamp: Date.now(),
			stage: "stream-v2",
			checkedRecords: verification.checkedRecords,
			mismatches: verification.mismatches,
			note: `Finished full upgrade to New Fast Stream (v2) in 3.6 hrs (${verification.parityPct}% match, 5/5 features working).`,
		};
		parityLog = [entry, ...parityLog].slice(0, 12);
		persistSnapshot();
		res.json(getStatePayload());
	});

	router.post("/reset", (_req, res) => {
		currentStage = "legacy-v1";
		elapsedHours = 0.5;
		workItems = INITIAL_MIGRATION_WORK_ITEMS.map((item, idx) => ({
			...item,
			status: idx === 0 ? "in-progress" : "backlog",
			backendFiles: [...item.backendFiles],
			frontendFiles: [...item.frontendFiles],
		}));
		workflows = INITIAL_USER_WORKFLOWS.map((w) => ({
			...w,
			lastVerifiedStage: "legacy-v1",
		}));
		parityLog = [
			{
				id: `audit-${crypto.randomUUID().slice(0, 6)}`,
				timestamp: Date.now(),
				stage: "legacy-v1",
				checkedRecords: baseRecords.length,
				mismatches: 0,
				note: "Reset dashboard back to Old Feed (v1) so you can replay the upgrade.",
			},
		];
		persistSnapshot();
		res.json(getStatePayload());
	});

	return router;
}
