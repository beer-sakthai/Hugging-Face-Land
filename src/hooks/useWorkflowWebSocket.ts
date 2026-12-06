import { useEffect, useReducer } from "react";
import { WORKFLOW_STEPS } from "../lib/patchingEngine";
import type {
	StepStatus,
	WorkflowState,
	WorkflowUpdateMessage,
} from "../types";

export type WorkflowAction =
	| { type: "CONNECTED" }
	| { type: "DISCONNECTED" }
	| { type: "UPDATE"; payload: WorkflowUpdateMessage }
	| { type: "RESET" };

function buildInitialStatuses(): Record<string, StepStatus> {
	return Object.fromEntries(
		WORKFLOW_STEPS.map((step) => [step.name, "pending" as StepStatus]),
	);
}

export const initialWorkflowState: WorkflowState = {
	instanceId: null,
	serviceId: null,
	serviceName: null,
	cveId: null,
	currentStep: null,
	stepStatuses: buildInitialStatuses(),
	workflowStatus: "idle",
	logs: [],
	wsConnected: false,
	decisionNote: undefined,
};

export function workflowReducer(
	state: WorkflowState,
	action: WorkflowAction,
): WorkflowState {
	switch (action.type) {
		case "CONNECTED":
			return { ...state, wsConnected: true };

		case "DISCONNECTED":
			return { ...state, wsConnected: false };

		case "UPDATE":
			return {
				...state,
				instanceId: action.payload.instanceId,
				serviceId: action.payload.serviceId,
				serviceName: action.payload.serviceName,
				cveId: action.payload.cveId,
				currentStep: action.payload.currentStep,
				stepStatuses: action.payload.stepStatuses,
				workflowStatus: action.payload.workflowStatus,
				logs: action.payload.logs,
				decisionNote: action.payload.decisionNote,
			};

		case "RESET":
			return {
				...initialWorkflowState,
				stepStatuses: buildInitialStatuses(),
			};

		default:
			return state;
	}
}

export function useWorkflowWebSocket(
	instanceId: string | null,
	onTerminalState?: (snapshot: WorkflowUpdateMessage) => void,
): WorkflowState {
	const [state, dispatch] = useReducer(workflowReducer, initialWorkflowState);

	useEffect(() => {
		if (!instanceId) {
			dispatch({ type: "RESET" });
			return;
		}

		let closed = false;
		let terminalNotified = false;
		const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
		const wsUrl = `${protocol}//${window.location.host}/ws?instanceId=${encodeURIComponent(instanceId)}`;
		const ws = new WebSocket(wsUrl);

		const handleSnapshot = (data: WorkflowUpdateMessage) => {
			if (closed) return;
			dispatch({ type: "UPDATE", payload: data });
			if (
				!terminalNotified &&
				(data.workflowStatus === "completed" ||
					data.workflowStatus === "rolled_back" ||
					data.workflowStatus === "error")
			) {
				terminalNotified = true;
				onTerminalState?.(data);
			}
		};

		ws.onopen = () => {
			if (!closed) dispatch({ type: "CONNECTED" });
		};

		ws.onclose = () => {
			if (!closed) dispatch({ type: "DISCONNECTED" });
		};

		ws.onerror = () => {
			// Handled cleanly via close & initial HTTP status fallback
		};

		ws.onmessage = (event) => {
			try {
				const data = JSON.parse(event.data) as WorkflowUpdateMessage;
				if (data.type === "workflow_update") {
					handleSnapshot(data);
				}
			} catch {
				// Ignore malformed frames
			}
		};

		void fetch(`/api/workflow/status/${encodeURIComponent(instanceId)}`)
			.then((res) => (res.ok ? res.json() : null))
			.then((snapshot: WorkflowUpdateMessage | null) => {
				if (snapshot && snapshot.type === "workflow_update") {
					handleSnapshot(snapshot);
				}
			})
			.catch(() => {});

		return () => {
			closed = true;
			ws.close();
		};
	}, [instanceId, onTerminalState]);

	return state;
}
