import type {
	ArtifactRevision,
	DataSourceMode,
	HardeningTask,
	PatchWorkflowConfig,
	PrChecklistItem,
	PrSlicingStrategy,
	PrStatus,
	SchemaFieldMapping,
	ServiceFleetItem,
	ServicePatchStatus,
	SeverityLevel,
	SlicedPullRequest,
	StepDefinition,
	WorkflowRunSummary,
} from "../types";

export const WORKFLOW_STEPS: StepDefinition[] = [
	{
		id: "step-advisory-ingest",
		name: "advisory ingest",
		label: "Advisory Ingest",
		description: "Resolve CVE metadata and lock immutable target package version.",
	},
	{
		id: "step-build-verify",
		name: "build and verify",
		label: "Build & Verify Patch",
		description: "Compile patched container digest and run security regression suite.",
	},
	{
		id: "step-canary-rollout",
		name: "canary rollout",
		label: "Canary Rollout",
		description: "Shift scoped canary traffic and monitor error delta and p95 latency.",
	},
	{
		id: "step-security-approval",
		name: "security approval",
		label: "Security Approval Gate",
		description: "Pause for SecOps sign-off or evaluate automated promotion policy.",
	},
	{
		id: "step-production-rollout",
		name: "production rollout",
		label: "Production Rollout",
		description: "Promote verified digest across all remaining production hosts.",
	},
	{
		id: "step-automated-rollback",
		name: "automated rollback",
		label: "Automated Rollback",
		description: "Drain canary cohort and restore previous immutable image digest.",
		isRollbackBranch: true,
	},
];

export function getRevisionLabel(revision: ArtifactRevision): string {
	switch (revision) {
		case "v1-prototype":
			return "v1 Prototype";
		case "v2-canary-guard":
			return "v2 Canary Guard";
		case "v3-dual-source":
			return "v3 Dual-Source";
	}
}

export interface GeneratedWorkflowArtifact {
	filename: string;
	code: string;
	lineRanges: Record<string, [number, number]>;
}

export function generateWorkflowArtifact(
	config: PatchWorkflowConfig,
	serviceName: string,
	cveId: string,
	sourceMode: DataSourceMode,
): GeneratedWorkflowArtifact {
	const adapterCall =
		sourceMode === "legacy-v1"
			? "legacyRestAdapter.fetchAdvisory"
			: sourceMode === "dual-write"
				? "dualWriteShadowAdapter.fetchParityVerified"
				: "eventStreamV2Adapter.consumeAdvisory";

	const filename =
		config.revision === "v1-prototype"
			? "patch-state-machine.v1.ts"
			: config.revision === "v2-canary-guard"
				? "patch-state-machine.v2.ts"
				: "patch-state-machine.v3.ts";

	const lines: string[] = [];
	const lineRanges: Record<string, [number, number]> = {};

	const pushBlock = (stepName: string | null, blockLines: string[]) => {
		const start = lines.length + 1;
		lines.push(...blockLines);
		const end = lines.length;
		if (stepName) {
			lineRanges[stepName] = [start, end];
		}
	};

	pushBlock(null, [
		`// Artifact Revision: ${getRevisionLabel(config.revision)} | Data Source: ${sourceMode}`,
		`export class AutomatedPatchWorkflow {`,
		`  async run(step: DurableStepRunner) {`,
	]);

	pushBlock("advisory ingest", [
		`    const advisory = await step.do('advisory ingest', async () => {`,
		`      return ${adapterCall}('${serviceName}', '${cveId}');`,
		`    });`,
	]);

	lines.push("");

	pushBlock("build and verify", [
		`    const artifact = await step.do('build and verify', async () => {`,
		`      return builder.buildAndVerify(advisory.packageTarget, { regressionChecks: 48 });`,
		`    });`,
	]);

	lines.push("");

	pushBlock("canary rollout", [
		`    const canary = await step.do('canary rollout', async () => {`,
		`      return deployer.shiftCanary(artifact.digest, { trafficPct: ${config.canaryPercent}, soakSec: ${config.soakSeconds} });`,
		`    });`,
	]);

	lines.push("");

	if (config.requireApproval) {
		pushBlock("security approval", [
			`    const gate = await step.waitForEvent('security approval', {`,
			`      type: 'secops-promotion-gate', timeout: '15m', canaryHealth: canary.ok`,
			`    });`,
		]);
	} else {
		pushBlock("security approval", [
			`    const gate = await step.do('security approval', async () => {`,
			`      return policyEngine.autoApproveLowRisk(advisory.cvss, canary.errorDelta);`,
			`    });`,
		]);
	}

	lines.push("");

	pushBlock("production rollout", [
		`    if (gate.approved) {`,
		`      return await step.do('production rollout', async () => {`,
		`        return deployer.promoteFleet(artifact.digest, advisory.hostCount);`,
		`      });`,
		`    }`,
	]);

	lines.push("");

	pushBlock("automated rollback", [
		`    return await step.do('automated rollback', async () => {`,
		`      return deployer.drainCanaryAndRestore(canary.previousDigest);`,
		`    });`,
	]);

	pushBlock(null, [`  }`, `}`]);

	return {
		filename,
		code: lines.join("\n"),
		lineRanges,
	};
}

export function getSchemaMappings(
	sourceMode: DataSourceMode,
): SchemaFieldMapping[] {
	const modeSuffix =
		sourceMode === "legacy-v1"
			? "Read directly from REST v1 adapter"
			: sourceMode === "dual-write"
				? "Dual-write parity verified across v1 + v2"
				: "Consumed natively from Event Stream v2";

	return [
		{
			legacyField: "svc_name",
			streamField: "service.identifier",
			uiContractField: "name",
			transformRule: `Trim & map canonical service name (${modeSuffix})`,
			compatibility: "compatible",
		},
		{
			legacyField: "vuln_cve_id",
			streamField: "advisory.cveId",
			uiContractField: "cveId",
			transformRule: "Validate CVE-YYYY-NNNN pattern and uppercase",
			compatibility: "compatible",
		},
		{
			legacyField: "patch_state_code",
			streamField: "rollout.lifecycleState",
			uiContractField: "status",
			transformRule:
				sourceMode === "legacy-v1"
					? "Map numeric codes (0..3) to lifecycle enum"
					: "Normalize enum directly to UI status contract",
			compatibility: "normalized",
		},
		{
			legacyField: "cvss_v3_score",
			streamField: "advisory.risk.cvss",
			uiContractField: "cvssScore",
			transformRule: "Coerce string/float to 1-decimal tabular score",
			compatibility: "normalized",
		},
		{
			legacyField: "target_pkg_ver",
			streamField: "remediation.targetVersion",
			uiContractField: "targetVersion",
			transformRule: "Pin exact immutable semver release tag",
			compatibility: "compatible",
		},
	];
}

const LEGACY_STATUS_TO_CODE: Record<ServicePatchStatus, number> = {
	"needs-patch": 0,
	patching: 1,
	patched: 2,
	"rolled-back": 3,
};

const LEGACY_CODE_TO_STATUS: Record<number, ServicePatchStatus> = {
	0: "needs-patch",
	1: "patching",
	2: "patched",
	3: "rolled-back",
};

export function formatRawBackendRecord(
	service: ServiceFleetItem,
	sourceMode: DataSourceMode,
): Record<string, unknown> {
	if (sourceMode === "legacy-v1") {
		return {
			record_schema: "rest_advisory_v1",
			svc_id: service.id,
			svc_name: service.name,
			cluster_region: service.cluster,
			owner_group: service.ownerTeam,
			vuln_cve_id: service.cveId,
			pkg_name: service.packageName,
			installed_pkg_ver: service.currentVersion,
			target_pkg_ver: service.targetVersion,
			sev_tier: service.severity.toUpperCase(),
			cvss_v3_score: service.cvssScore.toFixed(1),
			host_total: service.hostCount,
			patch_state_code: LEGACY_STATUS_TO_CODE[service.status],
			verified_epoch_ms: Date.parse(service.lastVerifiedAt),
			p95_ms: service.p95LatencyMs,
		};
	}

	const streamV2Record = {
		record_schema: "event_stream_v2",
		service: {
			id: service.id,
			identifier: service.name,
			cluster: service.cluster,
			ownerTeam: service.ownerTeam,
			hostCount: service.hostCount,
			p95LatencyMs: service.p95LatencyMs,
		},
		advisory: {
			cveId: service.cveId,
			risk: {
				severity: service.severity,
				cvss: service.cvssScore,
			},
		},
		remediation: {
			packageName: service.packageName,
			currentVersion: service.currentVersion,
			targetVersion: service.targetVersion,
		},
		rollout: {
			lifecycleState: service.status,
			lastVerifiedAt: service.lastVerifiedAt,
		},
	};

	if (sourceMode === "dual-write") {
		return {
			record_schema: "dual_write_shadow_envelope",
			parity_verified: true,
			primary_v2: streamV2Record,
			shadow_v1: {
				svc_name: service.name,
				vuln_cve_id: service.cveId,
				patch_state_code: LEGACY_STATUS_TO_CODE[service.status],
				cvss_v3_score: service.cvssScore.toFixed(1),
			},
		};
	}

	return streamV2Record;
}

export function normalizeBackendRecord(
	raw: Record<string, unknown>,
	sourceMode: DataSourceMode,
): ServiceFleetItem {
	if (sourceMode === "legacy-v1") {
		const code = Number(raw.patch_state_code ?? 0);
		return {
			id: String(raw.svc_id ?? ""),
			name: String(raw.svc_name ?? ""),
			cluster: String(raw.cluster_region ?? ""),
			ownerTeam: String(raw.owner_group ?? ""),
			cveId: String(raw.vuln_cve_id ?? ""),
			packageName: String(raw.pkg_name ?? ""),
			currentVersion: String(raw.installed_pkg_ver ?? ""),
			targetVersion: String(raw.target_pkg_ver ?? ""),
			severity: String(raw.sev_tier ?? "medium").toLowerCase() as SeverityLevel,
			cvssScore: Number(raw.cvss_v3_score ?? 0),
			hostCount: Number(raw.host_total ?? 0),
			status: LEGACY_CODE_TO_STATUS[code] ?? "needs-patch",
			lastVerifiedAt: new Date(Number(raw.verified_epoch_ms ?? Date.now())).toISOString(),
			p95LatencyMs: Number(raw.p95_ms ?? 0),
		};
	}

	const sourceObj =
		sourceMode === "dual-write" && raw.primary_v2 && typeof raw.primary_v2 === "object"
			? (raw.primary_v2 as Record<string, unknown>)
			: raw;

	const serviceObj = (sourceObj.service ?? {}) as Record<string, unknown>;
	const advisoryObj = (sourceObj.advisory ?? {}) as Record<string, unknown>;
	const riskObj = (advisoryObj.risk ?? {}) as Record<string, unknown>;
	const remediationObj = (sourceObj.remediation ?? {}) as Record<string, unknown>;
	const rolloutObj = (sourceObj.rollout ?? {}) as Record<string, unknown>;

	return {
		id: String(serviceObj.id ?? ""),
		name: String(serviceObj.identifier ?? ""),
		cluster: String(serviceObj.cluster ?? ""),
		ownerTeam: String(serviceObj.ownerTeam ?? ""),
		cveId: String(advisoryObj.cveId ?? ""),
		packageName: String(remediationObj.packageName ?? ""),
		currentVersion: String(remediationObj.currentVersion ?? ""),
		targetVersion: String(remediationObj.targetVersion ?? ""),
		severity: String(riskObj.severity ?? "medium") as SeverityLevel,
		cvssScore: Number(riskObj.cvss ?? 0),
		hostCount: Number(serviceObj.hostCount ?? 0),
		status: String(rolloutObj.lifecycleState ?? "needs-patch") as ServicePatchStatus,
		lastVerifiedAt: String(rolloutObj.lastVerifiedAt ?? new Date().toISOString()),
		p95LatencyMs: Number(serviceObj.p95LatencyMs ?? 0),
	};
}

export interface FleetMetrics {
	patchCoveragePct: number;
	patchedCount: number;
	totalServices: number;
	openCriticalCount: number;
	activeOrCompletedRuns: number;
	contractParityPct: number;
}

export function computeFleetMetrics(
	services: ServiceFleetItem[],
	runHistory: WorkflowRunSummary[],
): FleetMetrics {
	const totalServices = services.length;
	const patchedCount = services.filter((svc) => svc.status === "patched").length;
	const patchCoveragePct =
		totalServices === 0 ? 0 : Math.round((patchedCount / totalServices) * 100);
	const openCriticalCount = services.filter(
		(svc) => svc.severity === "critical" && svc.status !== "patched",
	).length;
	const activeOrCompletedRuns = runHistory.length;

	return {
		patchCoveragePct,
		patchedCount,
		totalServices,
		openCriticalCount,
		activeOrCompletedRuns,
		contractParityPct: 100,
	};
}

export function filterFleetServices(
	services: ServiceFleetItem[],
	query: string,
	statusFilter: "all" | ServicePatchStatus,
	severityFilter: "all" | SeverityLevel,
): ServiceFleetItem[] {
	const normalizedQuery = query.trim().toLowerCase();

	return services.filter((svc) => {
		if (statusFilter !== "all" && svc.status !== statusFilter) {
			return false;
		}
		if (severityFilter !== "all" && svc.severity !== severityFilter) {
			return false;
		}
		if (!normalizedQuery) {
			return true;
		}
		return (
			svc.name.toLowerCase().includes(normalizedQuery) ||
			svc.cveId.toLowerCase().includes(normalizedQuery) ||
			svc.cluster.toLowerCase().includes(normalizedQuery) ||
			svc.packageName.toLowerCase().includes(normalizedQuery) ||
			svc.ownerTeam.toLowerCase().includes(normalizedQuery)
		);
	});
}

const SERVICE_REVIEWERS: Record<string, string> = {
	"patch-orchestrator": "@sec-runtime-core",
	"advisory-ingestor": "@data-platform-eng",
	"canary-verifier": "@sre-reliability",
	"fleet-dashboard": "@frontend-platform",
	"auth-gateway": "@identity-sec",
};

const RISK_ORDER: Record<"high" | "medium" | "low", number> = {
	high: 0,
	medium: 1,
	low: 2,
};

export function sliceWorkItemsIntoPRs(
	tasks: HardeningTask[],
	strategy: PrSlicingStrategy,
	maxLoc: number,
	statusOverrides: Record<string, PrStatus> = {},
	checklistOverrides: Record<string, boolean> = {},
): SlicedPullRequest[] {
	const safeMaxLoc = Math.max(120, Math.min(500, Math.round(maxLoc)));

	const grouped = new Map<string, HardeningTask[]>();
	for (const task of tasks) {
		const bucketKey =
			strategy === "service-boundary"
				? task.service
				: strategy === "risk-scope"
					? `${task.riskTier}:${task.service}`
					: "review-budget";
		const list = grouped.get(bucketKey) ?? [];
		list.push(task);
		grouped.set(bucketKey, list);
	}

	const rawSlices: Array<{
		id: string;
		service: string;
		riskTier: "low" | "medium" | "high";
		tasks: HardeningTask[];
	}> = [];

	for (const [bucketKey, bucketTasks] of grouped.entries()) {
		const ordered = [...bucketTasks].sort(
			(a, b) => RISK_ORDER[a.riskTier] - RISK_ORDER[b.riskTier],
		);

		let currentChunk: HardeningTask[] = [];
		let currentLoc = 0;
		let partIndex = 1;

		const flush = () => {
			if (currentChunk.length === 0) return;
			const primaryService = currentChunk[0].service;
			const highestRisk = currentChunk.reduce<"low" | "medium" | "high">(
				(acc, item) =>
					RISK_ORDER[item.riskTier] < RISK_ORDER[acc] ? item.riskTier : acc,
				"low",
			);
			const sliceId = `pr-${strategy}-${bucketKey.replace(/[^a-z0-9]+/gi, "-")}-${partIndex}`;
			rawSlices.push({
				id: sliceId,
				service: primaryService,
				riskTier: highestRisk,
				tasks: currentChunk,
			});
			currentChunk = [];
			currentLoc = 0;
			partIndex += 1;
		};

		for (const task of ordered) {
			const taskLoc = task.estimatedAdded + task.estimatedDeleted;
			if (currentChunk.length > 0 && currentLoc + taskLoc > safeMaxLoc) {
				flush();
			}
			currentChunk.push(task);
			currentLoc += taskLoc;
		}
		flush();
	}

	// Assign PR numbers and resolve cross-service dependencies
	const serviceToPrNumbers = new Map<string, number[]>();
	rawSlices.forEach((slice, index) => {
		const prNumber = 401 + index;
		for (const task of slice.tasks) {
			const nums = serviceToPrNumbers.get(task.service) ?? [];
			if (!nums.includes(prNumber)) nums.push(prNumber);
			serviceToPrNumbers.set(task.service, nums);
		}
	});

	return rawSlices.map((slice, index) => {
		const prNumber = 401 + index;
		const addedLines = slice.tasks.reduce((sum, t) => sum + t.estimatedAdded, 0);
		const deletedLines = slice.tasks.reduce(
			(sum, t) => sum + t.estimatedDeleted,
			0,
		);
		const files = Array.from(new Set(slice.tasks.flatMap((t) => t.files)));
		const depNumbers = new Set<number>();

		for (const task of slice.tasks) {
			if (task.dependsOnService) {
				const upstream = serviceToPrNumbers.get(task.dependsOnService) ?? [];
				for (const num of upstream) {
					if (num !== prNumber) depNumbers.add(num);
				}
			}
		}

		const checklist: PrChecklistItem[] = slice.tasks.flatMap((task) =>
			task.checklist.map((label, checkIdx) => {
				const checkId = `${slice.id}:${task.id}:${checkIdx}`;
				return {
					id: checkId,
					label,
					done: checklistOverrides[checkId] ?? false,
				};
			}),
		);

		const title =
			slice.tasks.length === 1
				? `[${slice.service}] ${slice.tasks[0].title}`
				: `[${slice.service}] ${slice.tasks[0].title} (+${slice.tasks.length - 1} more)`;

		const defaultStatus: PrStatus =
			index === 0 ? "approved" : index === 1 ? "in-review" : "draft";

		return {
			id: slice.id,
			prNumber,
			title,
			service: slice.service,
			riskTier: slice.riskTier,
			addedLines,
			deletedLines,
			totalDiffLines: addedLines + deletedLines,
			taskIds: slice.tasks.map((t) => t.id),
			files,
			dependsOnPrNumbers: Array.from(depNumbers).sort((a, b) => a - b),
			reviewerGroup: SERVICE_REVIEWERS[slice.service] ?? "@platform-sec",
			status: statusOverrides[slice.id] ?? defaultStatus,
			checklist,
		};
	});
}
