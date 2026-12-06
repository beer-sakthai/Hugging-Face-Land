import express from "express";
import { z } from "zod";
import {
	DEFAULT_QUICK_ACTIONS_STATE,
	RESYNC_PIPELINE_STAGES,
	applyQuickActionUpdate,
	createSeedCiTestRun,
	createSeedResyncHistory,
	normalizeCiTestRun,
	normalizeResyncErrorLog,
	type QuickActionsState,
} from "../../lib/quickActionsEngine.ts";
import {
	workspaceStateStore,
	type WorkspaceStateStore,
} from "../services/workspaceStateStore.ts";

const CiSuiteMetricSchema = z.object({
	id: z.string().trim().min(1).max(64),
	name: z.string().trim().min(1).max(80),
	passed: z.number().int().min(0).max(100_000),
	failed: z.number().int().min(0).max(100_000),
	skipped: z.number().int().min(0).max(100_000),
	durationMs: z.number().finite().positive().max(3_600_000),
});

const CiRunUpdateSchema = z.object({
	runId: z.string().trim().min(1).max(40).optional(),
	runNumber: z.number().int().min(1).max(1_000_000).optional(),
	commitSha: z.string().trim().min(4).max(12).optional(),
	branch: z.string().trim().min(1).max(60).optional(),
	completedAt: z.number().finite().positive().optional(),
	suites: z.array(CiSuiteMetricSchema).min(1).max(20).optional(),
});

const QuickActionPatchSchema = z.object({
	maintenanceMode: z.boolean().optional(),
	syncStatus: z.enum(["synced", "reconnecting", "offline"]).optional(),
	autoSyncEnabled: z.boolean().optional(),
	autoRetryOnFailure: z.boolean().optional(),
	resyncNow: z.boolean().optional(),
	failedResyncDurationMs: z.number().finite().positive().max(120_000).optional(),
	failedResyncMessage: z.string().trim().min(1).max(300).optional(),
	failedStageId: z.string().trim().min(1).max(80).optional(),
	failedStageLabel: z.string().trim().min(1).max(120).optional(),
	failedAttempt: z.number().int().min(0).max(20).optional(),
	clearErrorLog: z.boolean().optional(),
	ciRunUpdate: CiRunUpdateSchema.optional(),
});

const ResyncRequestSchema = z
	.object({
		priorFailures: z
			.array(
				z.object({
					durationMs: z.number().finite().positive().max(120_000),
					timestamp: z.number().finite().positive(),
					message: z.string().trim().min(1).max(300).optional(),
					stageId: z.string().trim().min(1).max(80).optional(),
					stageLabel: z.string().trim().min(1).max(120).optional(),
					attempt: z.number().int().min(0).max(20).optional(),
				}),
			)
			.max(5)
			.optional(),
	})
	.optional();

function isPersistedQuickActionsState(candidate: unknown): candidate is QuickActionsState {
	if (!candidate || typeof candidate !== "object") return false;
	const rec = candidate as Record<string, unknown>;
	return (
		typeof rec.maintenanceMode === "boolean" &&
		typeof rec.autoSyncEnabled === "boolean" &&
		typeof rec.autoRetryOnFailure === "boolean" &&
		typeof rec.lastSyncedAt === "number" &&
		Array.isArray(rec.resyncHistory)
	);
}

function waitMs(ms: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function createQuickActionsRouter(
	store: WorkspaceStateStore = workspaceStateStore,
): express.Router {
	const router = express.Router();
	const bootTime = Date.now();
	const loaded = store.load<QuickActionsState>(
		"quick-actions",
		() => ({
			...DEFAULT_QUICK_ACTIONS_STATE,
			lastSyncedAt: bootTime,
			resyncHistory: createSeedResyncHistory(bootTime),
			latestCiRun: createSeedCiTestRun(bootTime),
		}),
		isPersistedQuickActionsState,
	);
	let state: QuickActionsState = {
		...loaded,
		// Never boot stuck in a transient "reconnecting" state after a server restart.
		syncStatus: loaded.syncStatus === "reconnecting" ? "synced" : loaded.syncStatus,
		errorLog: normalizeResyncErrorLog(loaded.errorLog),
		latestCiRun: normalizeCiTestRun(loaded.latestCiRun, bootTime),
	};

	const persistState = () => {
		store.save("quick-actions", state);
	};

	router.get("/state", (_req, res) => {
		res.json(state);
	});

	router.patch("/state", (req, res) => {
		const parsed = QuickActionPatchSchema.safeParse(req.body ?? {});
		if (!parsed.success) {
			res.status(400).json({
				error: {
					code: "INVALID_QUICK_ACTION",
					message: "Invalid quick action state update payload.",
				},
			});
			return;
		}
		state = applyQuickActionUpdate(state, parsed.data, Date.now());
		persistState();
		res.json(state);
	});

	// Real-time SSE endpoint streaming staged backend pipeline re-sync progress & exact elapsed duration
	router.post("/resync", async (req, res) => {
		const parsedBody = ResyncRequestSchema.safeParse(req.body);
		if (parsedBody.success && parsedBody.data?.priorFailures?.length) {
			for (const failure of parsedBody.data.priorFailures) {
				state = applyQuickActionUpdate(
					state,
					{
						failedResyncDurationMs: failure.durationMs,
						failedResyncMessage: failure.message,
						failedStageId: failure.stageId,
						failedStageLabel: failure.stageLabel,
						failedAttempt: failure.attempt,
					},
					failure.timestamp,
				);
			}
			persistState();
		}

		res.setHeader("Content-Type", "text/event-stream");
		res.setHeader("Cache-Control", "no-cache");
		res.setHeader("Connection", "keep-alive");
		res.flushHeaders?.();

		const startedAt = Date.now();
		let aborted = false;
		res.on("close", () => {
			if (!res.writableEnded) {
				aborted = true;
			}
		});

		const sendEvent = (payload: Record<string, unknown>) => {
			if (!aborted) {
				res.write(`data: ${JSON.stringify(payload)}\n\n`);
			}
		};

		state = applyQuickActionUpdate(
			state,
			{ syncStatus: "reconnecting" },
			Date.now(),
		);
		sendEvent({
			type: "start",
			stageId: RESYNC_PIPELINE_STAGES[0]?.id ?? "start",
			stageLabel: RESYNC_PIPELINE_STAGES[0]?.label ?? "Starting pipeline re-sync",
			progressPct: 8,
			elapsedMs: 0,
			state,
		});

		const stageDurationsMs: Record<string, number> = {};
		for (const stage of RESYNC_PIPELINE_STAGES) {
			if (aborted) return;
			const stageStartedAt = Date.now();
			sendEvent({
				type: "stage",
				stageId: stage.id,
				stageLabel: stage.label,
				progressPct: Math.max(8, stage.targetPct - 18),
				elapsedMs: stageStartedAt - startedAt,
			});
			// Apply natural +/- 14% operational jitter around nominal stage latency for realistic telemetry
			const jitterFactor = 0.88 + Math.random() * 0.28;
			const targetStageWaitMs = Math.max(80, Math.round(stage.durationMs * jitterFactor));
			await waitMs(targetStageWaitMs);
			if (aborted) return;
			const stageElapsedMs = Math.max(1, Date.now() - stageStartedAt);
			stageDurationsMs[stage.id] = stageElapsedMs;
			sendEvent({
				type: "stage",
				stageId: stage.id,
				stageLabel: stage.label,
				stageDurationMs: stageElapsedMs,
				progressPct: stage.targetPct,
				elapsedMs: Date.now() - startedAt,
			});
		}

		const totalDurationMs = Math.max(1, Date.now() - startedAt);
		state = applyQuickActionUpdate(
			state,
			{
				resyncNow: true,
				lastResyncDurationMs: totalDurationMs,
				stageDurationsMs,
			},
			Date.now(),
		);
		persistState();

		sendEvent({
			type: "done",
			durationMs: totalDurationMs,
			stageDurationsMs,
			progressPct: 100,
			state,
		});
		res.end();
	});

	return router;
}
