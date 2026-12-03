import type { GeminiWorkerModelId } from "./gemini.ts";

export type WorkerStepStatus =
	| "pending"
	| "running"
	| "waiting"
	| "completed"
	| "failed";

export type WorkerWorkflowStatus = "running" | "waiting" | "completed" | "error";

export interface WorkflowApprovalPayload {
	approved: boolean;
	comment?: string;
}

export interface WorkflowStateSnapshot {
	type: "workflow_update";
	instanceId: string;
	runtime: "gemini";
	model: GeminiWorkerModelId;
	currentStep: string | null;
	stepStatuses: Record<string, WorkerStepStatus>;
	stepOutputs: Record<string, unknown>;
	workflowStatus: WorkerWorkflowStatus;
	error?: string;
	createdAt: number;
	updatedAt: number;
}

export type WorkflowStateListener = (snapshot: WorkflowStateSnapshot) => void;

interface PendingEventWaiter {
	eventType: string;
	resolve: (payload: WorkflowApprovalPayload) => void;
	reject: (error: Error) => void;
	timer: ReturnType<typeof setTimeout>;
}

interface WorkflowRecord {
	snapshot: WorkflowStateSnapshot;
	listeners: Set<WorkflowStateListener>;
	waiter: PendingEventWaiter | null;
}

/**
 * GeminiWorkflowStore
 *
 * Replaces the legacy Cloudflare Durable Object state/WebSocket coordinator with
 * a standard Node/TypeScript state store and pub/sub hub for Gemini workflows.
 */
export class GeminiWorkflowStore {
	private readonly records = new Map<string, WorkflowRecord>();

	createInstance(params: {
		instanceId: string;
		model: GeminiWorkerModelId;
		steps: readonly string[];
	}): WorkflowStateSnapshot {
		const now = Date.now();
		const stepStatuses: Record<string, WorkerStepStatus> = {};
		for (const stepName of params.steps) {
			stepStatuses[stepName] = "pending";
		}

		const snapshot: WorkflowStateSnapshot = {
			type: "workflow_update",
			instanceId: params.instanceId,
			runtime: "gemini",
			model: params.model,
			currentStep: null,
			stepStatuses,
			stepOutputs: {},
			workflowStatus: "running",
			createdAt: now,
			updatedAt: now,
		};

		this.records.set(params.instanceId, {
			snapshot,
			listeners: new Set(),
			waiter: null,
		});

		return this.cloneSnapshot(snapshot);
	}

	getSnapshot(instanceId: string): WorkflowStateSnapshot | null {
		const record = this.records.get(instanceId);
		return record ? this.cloneSnapshot(record.snapshot) : null;
	}

	listSnapshots(): WorkflowStateSnapshot[] {
		return Array.from(this.records.values()).map((record) =>
			this.cloneSnapshot(record.snapshot),
		);
	}

	updateStep(
		instanceId: string,
		stepName: string,
		status: WorkerStepStatus,
		output?: unknown,
		errorMessage?: string,
	): WorkflowStateSnapshot {
		const record = this.requireRecord(instanceId);
		const snap = record.snapshot;
		snap.stepStatuses[stepName] = status;

		if (output !== undefined) {
			snap.stepOutputs[stepName] = output;
		}

		if (status === "running") {
			snap.currentStep = stepName;
			snap.workflowStatus = "running";
		} else if (status === "waiting") {
			snap.currentStep = stepName;
			snap.workflowStatus = "waiting";
		} else if (status === "failed") {
			snap.currentStep = stepName;
			snap.workflowStatus = "error";
			if (errorMessage) {
				snap.error = errorMessage;
			}
		} else if (status === "completed") {
			const allCompleted = Object.values(snap.stepStatuses).every(
				(stepState) => stepState === "completed",
			);
			if (allCompleted) {
				snap.workflowStatus = "completed";
				snap.currentStep = null;
			}
		}

		snap.updatedAt = Date.now();
		this.broadcast(record);
		return this.cloneSnapshot(snap);
	}

	markError(instanceId: string, errorMessage: string): WorkflowStateSnapshot {
		const record = this.requireRecord(instanceId);
		record.snapshot.workflowStatus = "error";
		record.snapshot.error = errorMessage;
		record.snapshot.updatedAt = Date.now();
		this.broadcast(record);
		return this.cloneSnapshot(record.snapshot);
	}

	waitForEvent(
		instanceId: string,
		eventType: string,
		timeoutMs: number,
	): Promise<WorkflowApprovalPayload> {
		const record = this.requireRecord(instanceId);
		if (record.waiter) {
			clearTimeout(record.waiter.timer);
			record.waiter.reject(new Error("Superseded by a newer event waiter."));
			record.waiter = null;
		}

		return new Promise<WorkflowApprovalPayload>((resolve, reject) => {
			const timer = setTimeout(() => {
				if (record.waiter?.eventType === eventType) {
					record.waiter = null;
				}
				reject(
					new Error(
						`Timed out waiting for workflow event "${eventType}" after ${timeoutMs}ms.`,
					),
				);
			}, timeoutMs);

			record.waiter = {
				eventType,
				resolve,
				reject,
				timer,
			};
		});
	}

	sendEvent(
		instanceId: string,
		eventType: string,
		payload: WorkflowApprovalPayload,
	): boolean {
		const record = this.records.get(instanceId);
		if (!record || !record.waiter || record.waiter.eventType !== eventType) {
			return false;
		}
		const waiter = record.waiter;
		record.waiter = null;
		clearTimeout(waiter.timer);
		waiter.resolve(payload);
		return true;
	}

	subscribe(
		instanceId: string,
		listener: WorkflowStateListener,
	): (() => void) | null {
		const record = this.records.get(instanceId);
		if (!record) {
			return null;
		}
		record.listeners.add(listener);
		listener(this.cloneSnapshot(record.snapshot));

		return () => {
			record.listeners.delete(listener);
		};
	}

	private requireRecord(instanceId: string): WorkflowRecord {
		const record = this.records.get(instanceId);
		if (!record) {
			throw new Error(`Workflow instance "${instanceId}" not found.`);
		}
		return record;
	}

	private broadcast(record: WorkflowRecord): void {
		const message = this.cloneSnapshot(record.snapshot);
		for (const listener of record.listeners) {
			try {
				listener(message);
			} catch {
				// Isolate subscriber errors so workflow execution is unaffected
			}
		}
	}

	private cloneSnapshot(snapshot: WorkflowStateSnapshot): WorkflowStateSnapshot {
		return {
			...snapshot,
			stepStatuses: { ...snapshot.stepStatuses },
			stepOutputs: { ...snapshot.stepOutputs },
		};
	}
}
