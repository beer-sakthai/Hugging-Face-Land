export type BugAuditVerdict =
	| "resolved-commit"
	| "obsolete"
	| "active-bug";

export interface BugAuditTicket {
	id: string;
	service: string;
	title: string;
	ageDays: number;
	verdict: BugAuditVerdict;
	status: "open" | "closed";
	commitSha: string | null;
	commitSummary: string | null;
	manifestRef: string;
	logEvidence: string;
}

export interface FeatureRemovalPhase {
	id: string;
	phaseNumber: number;
	title: string;
	artifactScope: string;
	fileCount: number;
	locCount: number;
	repos: string[];
	dependsOnPhase: number | null;
}

export type CleanupPrStatus = "draft" | "in-review" | "approved" | "merged";

export interface FeatureRemovalPr {
	id: string;
	prNumber: number;
	phaseId: string;
	title: string;
	filesChanged: number;
	locRemoved: number;
	status: CleanupPrStatus;
	touchedAreas: string[];
	diffPreview: string;
}

export interface LegacyCallerRef {
	id: string;
	callerService: string;
	referenceType: "bazel-build" | "shared-library" | "proto-import" | "runtime-shim";
	targetSymbol: string;
	filePath: string;
	decoupled: boolean;
	replacementNote: string;
}

export interface LegacyDecommissionPr {
	id: string;
	prNumber: number;
	title: string;
	locRemoved: number;
	filesDeleted: number;
	requiredRefIds: string[];
	status: CleanupPrStatus;
	summary: string;
}

export interface SchedulerFilterNode {
	id: string;
	name: string;
	stageOrder: number;
	filePath: string;
	reachability: "active" | "unreachable" | "edge-case";
	callers: string[];
	lastTouchedCommit: string;
	lastTouchedDate: string;
	historySummary: string;
	findingTitle: string;
	findingDetail: string;
	linkedPrNumber: number | null;
}

export interface SchedulerPr {
	id: string;
	prNumber: number;
	title: string;
	filterNodeId: string;
	addedLines: number;
	deletedLines: number;
	status: CleanupPrStatus;
	summary: string;
	diffSnippet: string;
}

export interface TtlEdgeCaseInput {
	ttlMode: "zero" | "unset" | "positive";
	ttlSeconds: number;
	gracePeriodSeconds: number;
	syncIntervalSeconds: number;
	applyPatch: boolean;
}

export interface TtlEdgeCaseEvaluation {
	wouldEvictPrematurely: boolean;
	effectiveBehavior: string;
	legacyConditionTriggered: boolean;
	riskLevel: "critical" | "safe";
	explanation: string;
}

export interface CodebaseAuditStatePayload {
	bugTickets: BugAuditTicket[];
	featurePrs: FeatureRemovalPr[];
	legacyRefs: LegacyCallerRef[];
	legacyPrs: LegacyDecommissionPr[];
	schedulerPrs: SchedulerPr[];
}

const AUDIT_SERVICES = [
	"checkout-api",
	"identity-gw",
	"ledger-sync",
	"notify-worker",
	"search-indexer",
	"quota-enforcer",
] as const;

const RESOLVED_COMMIT_TEMPLATES = [
	{
		title: "Stale retry lock after Redis primary failover",
		sha: "8f31c9a",
		summary: "fix(lock): release distributed lease on reconnect timeout",
		manifest: "deploy/prod-us-east/checkout-api.yaml @ rev 418",
		log: "0 matching stack frames in last 30 days (14.2M prod requests)",
	},
	{
		title: "OAuth refresh token race under concurrent tab reload",
		sha: "4b72e1d",
		summary: "fix(auth): coalesce in-flight token refreshes per session key",
		manifest: "deploy/prod-eu-west/identity-gw.yaml @ rev 295",
		log: "0 HTTP 401 token-replay alerts since v2.18.4 rollout",
	},
	{
		title: "Decimal rounding drift in multi-currency invoice ledger",
		sha: "c904a62",
		summary: "fix(ledger): enforce integer minor-unit arithmetic in settlement",
		manifest: "deploy/prod-global/ledger-sync.yaml @ rev 512",
		log: "Reconciliation audit passed 100% across last 42 nightly runs",
	},
	{
		title: "Webhook delivery drops custom retry-after headers",
		sha: "1d58f0e",
		summary: "fix(notify): honor RFC 7231 Retry-After delta seconds",
		manifest: "deploy/prod-us-east/notify-worker.yaml @ rev 339",
		log: "Dead-letter queue drops 0 header-parse exceptions over 60d",
	},
	{
		title: "Shard rebalance skips tombstone compaction on empty bucket",
		sha: "7a29b44",
		summary: "fix(index): flush tombstone markers before shard handoff",
		manifest: "deploy/prod-us-west/search-indexer.yaml @ rev 208",
		log: "Compaction lag remained < 120ms for 45 consecutive days",
	},
	{
		title: "Burst quota counter resets twice across UTC midnight boundary",
		sha: "e613d8c",
		summary: "fix(quota): use monotonic epoch window key instead of local date",
		manifest: "deploy/prod-global/quota-enforcer.yaml @ rev 174",
		log: "0 double-reset anomalies recorded in Prometheus window metrics",
	},
] as const;

const OBSOLETE_TEMPLATES = [
	{
		title: "Legacy XML webhook adapter ignores TLS 1.2 cipher list",
		sha: "a319f02",
		summary: "chore(cleanup): decommission XML v1 webhook transport",
		manifest: "deploy/archive/xml-bridge.yaml (removed 2026-07-19)",
		log: "Endpoint retired; 0 traffic routed in last 90 days",
	},
	{
		title: "Deprecated v1 search facet endpoint returns unsorted counts",
		sha: "5e84c21",
		summary: "feat(search): cut over 100% callers to v2 facet pipeline",
		manifest: "deploy/prod-us-west/search-indexer.yaml (v1 route deleted)",
		log: "Route /v1/facets removed from ingress gateway",
	},
	{
		title: "Old billing CSV export fails on IE11 BOM header",
		sha: "9c02b77",
		summary: "chore(web): drop legacy CSV export shim after v3 exporter",
		manifest: "deploy/prod-us-east/checkout-api.yaml @ rev 401",
		log: "Feature flag legacy_csv_bom disabled globally for 4 months",
	},
	{
		title: "Pre-migration Memcached session warming timeout on cold start",
		sha: "2f47d19",
		summary: "refactor(auth): replace Memcached session pool with Valkey",
		manifest: "deploy/prod-eu-west/identity-gw.yaml (Memcached pool removed)",
		log: "Memcached cluster decommissioned; ticket no longer applicable",
	},
	{
		title: "Batch email digest v1 omits timezone offset for APAC tenants",
		sha: "b881a05",
		summary: "feat(notify): retire digest-v1 cron in favor of streaming digest",
		manifest: "deploy/prod-global/notify-worker.yaml (cronjob deleted)",
		log: "digest-v1 worker image pruned from container registry",
	},
] as const;

const ACTIVE_BUG_TEMPLATES = [
	{
		title: "Idempotency key expires prematurely during 3DS bank challenge",
		manifest: "deploy/prod-us-east/checkout-api.yaml @ rev 422 (active)",
		log: "19 occurrences in last 7 days when challenge > 180s",
	},
	{
		title: "JWKS key rotation caches stale kid for 45s on edge workers",
		manifest: "deploy/prod-eu-west/identity-gw.yaml @ rev 302 (active)",
		log: "7 intermittent 401 bursts observed during Tuesday key rotation",
	},
	{
		title: "Partial refund webhook arrives out-of-order before capture commit",
		manifest: "deploy/prod-global/ledger-sync.yaml @ rev 519 (active)",
		log: "11 out-of-order ledger retries logged in past 14 days",
	},
	{
		title: "High-cardinality tag filter triggers slow scan on cold shard",
		manifest: "deploy/prod-us-west/search-indexer.yaml @ rev 214 (active)",
		log: "p99 latency spikes to 2.4s on >500 facet combinations",
	},
	{
		title: "Rate-limit burst refill drifts under container CPU throttling",
		manifest: "deploy/prod-global/quota-enforcer.yaml @ rev 179 (active)",
		log: "Confirmed live under 85% node CPU saturation tests",
	},
] as const;

function buildInitialBugAuditTickets(): BugAuditTicket[] {
	const tickets: BugAuditTicket[] = [];
	let num = 401;

	// 62 tickets resolved by existing commits
	for (let i = 0; i < 62; i++) {
		const tpl = RESOLVED_COMMIT_TEMPLATES[i % RESOLVED_COMMIT_TEMPLATES.length];
		const service = AUDIT_SERVICES[i % AUDIT_SERVICES.length];
		tickets.push({
			id: `BUG-${num++}`,
			service,
			title: `${tpl.title}${i >= 6 ? ` (case #${Math.floor(i / 6) + 1})` : ""}`,
			ageDays: 42 + ((i * 11) % 140),
			verdict: "resolved-commit",
			status: "open",
			commitSha: `${tpl.sha}${((i % 15) + 1).toString(16)}`,
			commitSummary: tpl.summary,
			manifestRef: tpl.manifest,
			logEvidence: tpl.log,
		});
	}

	// 35 tickets obsolete / superseded (62 + 35 = 97 ready to close)
	for (let i = 0; i < 35; i++) {
		const tpl = OBSOLETE_TEMPLATES[i % OBSOLETE_TEMPLATES.length];
		const service = AUDIT_SERVICES[(i + 2) % AUDIT_SERVICES.length];
		tickets.push({
			id: `BUG-${num++}`,
			service,
			title: `${tpl.title}${i >= 5 ? ` (variant #${Math.floor(i / 5) + 1})` : ""}`,
			ageDays: 68 + ((i * 9) % 115),
			verdict: "obsolete",
			status: "open",
			commitSha: `${tpl.sha}${((i % 15) + 1).toString(16)}`,
			commitSummary: tpl.summary,
			manifestRef: tpl.manifest,
			logEvidence: tpl.log,
		});
	}

	// 37 active bugs still requiring engineering work (97 + 37 = 134 total)
	for (let i = 0; i < 37; i++) {
		const tpl = ACTIVE_BUG_TEMPLATES[i % ACTIVE_BUG_TEMPLATES.length];
		const service = AUDIT_SERVICES[(i + 1) % AUDIT_SERVICES.length];
		tickets.push({
			id: `BUG-${num++}`,
			service,
			title: `${tpl.title}${i >= 5 ? ` (cluster #${Math.floor(i / 5) + 1})` : ""}`,
			ageDays: 14 + ((i * 7) % 120),
			verdict: "active-bug",
			status: "open",
			commitSha: null,
			commitSummary: null,
			manifestRef: tpl.manifest,
			logEvidence: tpl.log,
		});
	}

	return tickets;
}

export const INITIAL_BUG_AUDIT_TICKETS: BugAuditTicket[] =
	buildInitialBugAuditTickets();

export const FEATURE_REMOVAL_PHASES: FeatureRemovalPhase[] = [
	{
		id: "phase-1",
		phaseNumber: 1,
		title: "Disable Flag Guards & Entrypoint Routes",
		artifactScope: "Feature flags, API gateway routes, client navigation guards",
		fileCount: 44,
		locCount: 2150,
		repos: ["web-console", "api-gateway", "flag-config"],
		dependsOnPhase: null,
	},
	{
		id: "phase-2",
		phaseNumber: 2,
		title: "Remove UI Components & Localized String Tables",
		artifactScope: "React views, state hooks, 38 locale string tables (en/de/ja/fr)",
		fileCount: 118,
		locCount: 5850,
		repos: ["web-console", "i18n-catalog"],
		dependsOnPhase: 1,
	},
	{
		id: "phase-3",
		phaseNumber: 3,
		title: "Delete Core Backend Services & Cross-Repo SDKs",
		artifactScope: "gRPC handlers, pricing evaluators, background workers, contract tests",
		fileCount: 124,
		locCount: 6400,
		repos: ["billing-core", "entitlement-svc", "sdk-ts"],
		dependsOnPhase: 2,
	},
	{
		id: "phase-4",
		phaseNumber: 4,
		title: "Drop Unlaunched Database Schemas & Migration Guards",
		artifactScope: "14 SQL tables, indexes, ORM models, and archival drop migrations",
		fileCount: 26,
		locCount: 1600,
		repos: ["billing-core", "db-migrations"],
		dependsOnPhase: 3,
	},
];

export const INITIAL_FEATURE_REMOVAL_PRS: FeatureRemovalPr[] = [
	{
		id: "fpr-1",
		prNumber: 1401,
		phaseId: "phase-1",
		title: "cleanup(flags): remove unlaunched tiered_billing_preview flag & routes",
		filesChanged: 44,
		locRemoved: 2150,
		status: "approved",
		touchedAreas: ["44 source & config files", "api-gateway/routes.yaml", "flag-config/prod.json"],
		diffPreview: `- route("/v2/tiered-preview/*", requireFlag("tiered_billing_preview"), previewHandler)\n- export const FLAG_TIERED_PREVIEW = "tiered_billing_preview";`,
	},
	{
		id: "fpr-2",
		prNumber: 1402,
		phaseId: "phase-2",
		title: "cleanup(ui/i18n): delete TieredPreview views and 38 unused string tables",
		filesChanged: 118,
		locRemoved: 5850,
		status: "in-review",
		touchedAreas: ["80 UI source files", "38 i18n string tables"],
		diffPreview: `- "tieredPreview.banner.title": "Preview flexible workspace tiers"\n- delete apps/web-console/src/features/tiered-preview/**`,
	},
	{
		id: "fpr-3",
		prNumber: 1403,
		phaseId: "phase-3",
		title: "cleanup(backend): remove unused TieredPricingEvaluator & SDK bindings",
		filesChanged: 124,
		locRemoved: 6400,
		status: "draft",
		touchedAreas: ["112 backend files", "12 unit/contract suites"],
		diffPreview: `- service TieredPreviewService { rpc EstimateTier(...) returns (...); }\n- delete services/billing-core/internal/tiered_preview/**`,
	},
	{
		id: "fpr-4",
		prNumber: 1404,
		phaseId: "phase-4",
		title: "cleanup(db): drop unused tiered_preview_* tables & ORM schemas",
		filesChanged: 26,
		locRemoved: 1600,
		status: "draft",
		touchedAreas: ["14 database schemas", "12 migration & model files"],
		diffPreview: `+ DROP TABLE IF EXISTS tiered_preview_allocations;\n+ DROP TABLE IF EXISTS tiered_preview_overrides;`,
	},
];

export const INITIAL_LEGACY_CALLER_REFS: LegacyCallerRef[] = [
	{
		id: "ref-bazel-1",
		callerService: "invoice-pdf-renderer",
		referenceType: "bazel-build",
		targetSymbol: "//legacy/monolith:currency_fmt_lib",
		filePath: "services/invoice-pdf-renderer/BUILD.bazel:28",
		decoupled: false,
		replacementNote: "Switch Bazel dep to //libs/money:currency_fmt_v2",
	},
	{
		id: "ref-proto-2",
		callerService: "reporting-etl-job",
		referenceType: "proto-import",
		targetSymbol: "legacy/monolith/proto/account_v1.proto",
		filePath: "pipelines/reporting-etl/schema.proto:9",
		decoupled: false,
		replacementNote: "Import canonical proto/accounts/v2/account.proto",
	},
	{
		id: "ref-lib-3",
		callerService: "admin-portal-bff",
		referenceType: "shared-library",
		targetSymbol: "@internal/legacy-auth-middleware",
		filePath: "apps/admin-portal-bff/package.json:41",
		decoupled: false,
		replacementNote: "Replace with @internal/edge-jwt-verifier",
	},
	{
		id: "ref-shim-4",
		callerService: "audit-log-shipper",
		referenceType: "runtime-shim",
		targetSymbol: "LegacyAuditEnvelopeAdapter",
		filePath: "services/audit-log-shipper/src/bootstrap.ts:64",
		decoupled: false,
		replacementNote: "Emit v2 CloudEvents envelope directly",
	},
	{
		id: "ref-lib-5",
		callerService: "billing-webhooks",
		referenceType: "shared-library",
		targetSymbol: "legacy/monolith/hmac_signer.go",
		filePath: "services/billing-webhooks/go.mod:17",
		decoupled: true,
		replacementNote: "Already migrated to libs/crypto/hmacsigner v2.4.0",
	},
	{
		id: "ref-bazel-6",
		callerService: "nightly-reconciler",
		referenceType: "bazel-build",
		targetSymbol: "//legacy/monolith:batch_runner_compat",
		filePath: "jobs/nightly-reconciler/BUILD.bazel:14",
		decoupled: true,
		replacementNote: "Migrated to //platform/batch:worker_v3",
	},
];

export const INITIAL_LEGACY_DECOMMISSION_PRS: LegacyDecommissionPr[] = [
	{
		id: "dpr-1",
		prNumber: 1510,
		title: "decommission(wave-1): delete legacy webhook signer & reconciler compat",
		locRemoved: 11400,
		filesDeleted: 86,
		requiredRefIds: ["ref-lib-5", "ref-bazel-6"],
		status: "approved",
		summary: "All build & Go module callers decoupled; removes deprecated signer, compat jobs, and fixtures.",
	},
	{
		id: "dpr-2",
		prNumber: 1511,
		title: "decommission(wave-2): delete legacy currency/proto & auth middleware layers",
		locRemoved: 15840,
		filesDeleted: 134,
		requiredRefIds: ["ref-bazel-1", "ref-proto-2", "ref-lib-3"],
		status: "draft",
		summary: "Blocked until invoice-pdf-renderer, reporting-etl-job, and admin-portal-bff drop legacy targets.",
	},
	{
		id: "dpr-3",
		prNumber: 1512,
		title: "decommission(wave-3): archive legacy-monolith-billing repository root",
		locRemoved: 13000,
		filesDeleted: 112,
		requiredRefIds: ["ref-bazel-1", "ref-proto-2", "ref-lib-3", "ref-shim-4"],
		status: "draft",
		summary: "Removes remaining runtime shims, container manifests, and top-level Bazel targets (~40.2k LOC total).",
	},
];

export const SCHEDULER_FILTER_NODES: SchedulerFilterNode[] = [
	{
		id: "flt-affinity",
		name: "NodeAffinityFilter",
		stageOrder: 1,
		filePath: "scheduler/filters/node_affinity.go",
		reachability: "active",
		callers: ["SchedulerPipeline.RunFilters", "PreemptionSimulator.Eval"],
		lastTouchedCommit: "91ab40f",
		lastTouchedDate: "2026-10-14",
		historySummary: "Evaluates hard/soft node selector rules; invoked on 100% of scheduling cycles.",
		findingTitle: "Active & Healthy",
		findingDetail: "Zero dead branches; keep intact during scheduler filter redesign.",
		linkedPrNumber: null,
	},
	{
		id: "flt-resource",
		name: "ResourceFitFilter",
		stageOrder: 2,
		filePath: "scheduler/filters/resource_fit.go",
		reachability: "active",
		callers: ["SchedulerPipeline.RunFilters", "AutoscalerDryRun.Check"],
		lastTouchedCommit: "6d12c8e",
		lastTouchedDate: "2026-11-03",
		historySummary: "Verifies CPU, memory, and GPU device allocations against allocatable node capacity.",
		findingTitle: "Active & Healthy",
		findingDetail: "High-throughput hot path; covered by 42 unit & benchmark tests.",
		linkedPrNumber: null,
	},
	{
		id: "flt-taint",
		name: "TaintTolerationFilter",
		stageOrder: 3,
		filePath: "scheduler/filters/taint_toleration.go",
		reachability: "active",
		callers: ["SchedulerPipeline.RunFilters"],
		lastTouchedCommit: "3c80f12",
		lastTouchedDate: "2026-09-22",
		historySummary: "Matches pod tolerations against NoSchedule and NoExecute node taints.",
		findingTitle: "Active & Healthy",
		findingDetail: "Single caller in pipeline; clean contract boundary.",
		linkedPrNumber: null,
	},
	{
		id: "flt-rack-pin",
		name: "LegacyRackPinFilter",
		stageOrder: 4,
		filePath: "scheduler/filters/legacy_rack_pin.go",
		reachability: "unreachable",
		callers: [],
		lastTouchedCommit: "d41a88b",
		lastTouchedDate: "2025-09-11",
		historySummary: "Bypassed 14 months ago when rack topology moved to TopologySpreadConstraints in commit d41a88b.",
		findingTitle: "Confirmed Unreachable Code (0 Callers)",
		findingDetail: "Call graph trace proves neither SchedulerPipeline nor any plugin registry references LegacyRackPinFilter; 418 lines can be deleted safely before redesign.",
		linkedPrNumber: 814,
	},
	{
		id: "flt-ttl-evict",
		name: "EphemTtlEvictionFilter",
		stageOrder: 5,
		filePath: "scheduler/filters/ephem_ttl_evict.go",
		reachability: "edge-case",
		callers: ["SchedulerPipeline.RunFilters", "RebalanceLoop.FilterCandidates"],
		lastTouchedCommit: "f07e29a",
		lastTouchedDate: "2026-08-05",
		historySummary: "Filters ephemeral workloads approaching TTL expiry during cluster rebalancing.",
		findingTitle: "Unknown TTL Configuration Edge Case Discovered",
		findingDetail: "Go struct uses plain int `TTLSeconds` instead of `*int`: unset configs default to 0, causing immediate eviction whenever `gracePeriodSeconds < syncIntervalSeconds` during burst rebalance.",
		linkedPrNumber: 815,
	},
];

export const INITIAL_SCHEDULER_PRS: SchedulerPr[] = [
	{
		id: "spr-814",
		prNumber: 814,
		title: "scheduler(cleanup): remove unreachable LegacyRackPinFilter (-418 LOC)",
		filterNodeId: "flt-rack-pin",
		addedLines: 4,
		deletedLines: 418,
		status: "draft",
		summary: "Deletes orphaned legacy_rack_pin.go and obsolete fixture tables confirmed unreachable since commit d41a88b.",
		diffSnippet: `- delete scheduler/filters/legacy_rack_pin.go (-362 LOC)\n- delete scheduler/filters/legacy_rack_pin_test.go (-56 LOC)\n+ // Rack pinning superseded by TopologySpreadFilter (see commit d41a88b)`,
	},
	{
		id: "spr-815",
		prNumber: 815,
		title: "scheduler(ttl): distinguish explicit ttlSeconds=0 from unset nil config",
		filterNodeId: "flt-ttl-evict",
		addedLines: 64,
		deletedLines: 19,
		status: "draft",
		summary: "Changes EphemTTLConfig.TTLSeconds to *int and adds regression tests preventing premature eviction when gracePeriod < syncInterval.",
		diffSnippet: `- if cfg.TTLSeconds <= 0 && grace < syncInterval { return EvictImmediately }\n+ if cfg.TTLSeconds == nil { return KeepWorkload }\n+ if *cfg.TTLSeconds == 0 && grace < syncInterval { return EvictWithDrain }`,
	},
];

export function computeBugAuditSummary(tickets: BugAuditTicket[]): {
	total: number;
	openCount: number;
	closedCount: number;
	readyToCloseTotal: number;
	readyToCloseRemaining: number;
	resolvedByCommit: number;
	obsolete: number;
	activeBugs: number;
} {
	let openCount = 0;
	let closedCount = 0;
	let readyToCloseTotal = 0;
	let readyToCloseRemaining = 0;
	let resolvedByCommit = 0;
	let obsolete = 0;
	let activeBugs = 0;

	for (const t of tickets) {
		if (t.status === "open") openCount++;
		else closedCount++;

		if (t.verdict === "resolved-commit") {
			resolvedByCommit++;
			readyToCloseTotal++;
			if (t.status === "open") readyToCloseRemaining++;
		} else if (t.verdict === "obsolete") {
			obsolete++;
			readyToCloseTotal++;
			if (t.status === "open") readyToCloseRemaining++;
		} else {
			activeBugs++;
		}
	}

	return {
		total: tickets.length,
		openCount,
		closedCount,
		readyToCloseTotal,
		readyToCloseRemaining,
		resolvedByCommit,
		obsolete,
		activeBugs,
	};
}

export function filterBugAuditTickets(
	tickets: BugAuditTicket[],
	verdictFilter: "all" | "closable" | BugAuditVerdict,
	statusFilter: "all" | "open" | "closed",
	searchQuery: string,
): BugAuditTicket[] {
	const q = searchQuery.trim().toLowerCase();
	return tickets.filter((t) => {
		if (verdictFilter === "closable") {
			if (t.verdict === "active-bug") return false;
		} else if (verdictFilter !== "all" && t.verdict !== verdictFilter) {
			return false;
		}
		if (statusFilter !== "all" && t.status !== statusFilter) return false;
		if (q) {
			const hay =
				`${t.id} ${t.service} ${t.title} ${t.commitSha ?? ""} ${t.manifestRef}`.toLowerCase();
			if (!hay.includes(q)) return false;
		}
		return true;
	});
}

export function computeFeatureRemovalSummary(
	phases: FeatureRemovalPhase[],
	prs: FeatureRemovalPr[],
): {
	totalFiles: number;
	totalLoc: number;
	removedFiles: number;
	removedLoc: number;
	mergedPrCount: number;
	percentComplete: number;
} {
	const totalFiles = phases.reduce((acc, p) => acc + p.fileCount, 0);
	const totalLoc = phases.reduce((acc, p) => acc + p.locCount, 0);
	let removedFiles = 0;
	let removedLoc = 0;
	let mergedPrCount = 0;

	for (const pr of prs) {
		if (pr.status === "merged") {
			removedFiles += pr.filesChanged;
			removedLoc += pr.locRemoved;
			mergedPrCount++;
		}
	}

	const percentComplete =
		totalLoc > 0 ? Math.round((removedLoc / totalLoc) * 100) : 0;

	return {
		totalFiles,
		totalLoc,
		removedFiles,
		removedLoc,
		mergedPrCount,
		percentComplete,
	};
}

export function computeDecommissionSummary(
	refs: LegacyCallerRef[],
	prs: LegacyDecommissionPr[],
): {
	totalDeprecatedLoc: number;
	eliminatedLoc: number;
	remainingCallers: number;
	totalCallers: number;
	readyPrCount: number;
	mergedPrCount: number;
} {
	const decoupledSet = new Set(
		refs.filter((r) => r.decoupled).map((r) => r.id),
	);
	const totalDeprecatedLoc = prs.reduce((acc, p) => acc + p.locRemoved, 0);
	let eliminatedLoc = 0;
	let readyPrCount = 0;
	let mergedPrCount = 0;

	for (const pr of prs) {
		const allDecoupled = pr.requiredRefIds.every((id) => decoupledSet.has(id));
		if (pr.status === "merged") {
			eliminatedLoc += pr.locRemoved;
			mergedPrCount++;
		} else if (allDecoupled) {
			readyPrCount++;
		}
	}

	return {
		totalDeprecatedLoc,
		eliminatedLoc,
		remainingCallers: refs.length - decoupledSet.size,
		totalCallers: refs.length,
		readyPrCount,
		mergedPrCount,
	};
}

export function isLegacyPrUnblocked(
	pr: LegacyDecommissionPr,
	refs: LegacyCallerRef[],
): boolean {
	const decoupledSet = new Set(
		refs.filter((r) => r.decoupled).map((r) => r.id),
	);
	return pr.requiredRefIds.every((id) => decoupledSet.has(id));
}

export function evaluateSchedulerTtlEdgeCase(
	input: TtlEdgeCaseInput,
): TtlEdgeCaseEvaluation {
	const shortGrace = input.gracePeriodSeconds < input.syncIntervalSeconds;

	if (!input.applyPatch) {
		// Legacy behavior: unset nil collapses to Go zero-value (0)
		const effectiveTtl = input.ttlMode === "positive" ? input.ttlSeconds : 0;
		const legacyTriggered = effectiveTtl <= 0 && shortGrace;
		if (legacyTriggered) {
			return {
				wouldEvictPrematurely: true,
				effectiveBehavior: "EvictImmediately (Unexpected Drop)",
				legacyConditionTriggered: true,
				riskLevel: "critical",
				explanation:
					input.ttlMode === "unset"
						? "Unset TTL config deserializes to Go zero-value (0). Because gracePeriod < syncInterval, the legacy filter evicts healthy long-lived pods during rebalance."
						: "Explicit ttlSeconds=0 combined with gracePeriod < syncInterval bypasses graceful drain and evicts immediately.",
			};
		}
		return {
			wouldEvictPrematurely: false,
			effectiveBehavior:
				effectiveTtl <= 0
					? "Deferred until next sync tick"
					: `Retain until ${effectiveTtl}s TTL expires`,
			legacyConditionTriggered: false,
			riskLevel: "safe",
			explanation:
				"Current parameters avoid immediate eviction, though unset TTL remains fragile if syncInterval increases above gracePeriod.",
		};
	}

	// Patched behavior (PR #815): *int distinguishes unset nil from explicit 0
	if (input.ttlMode === "unset") {
		return {
			wouldEvictPrematurely: false,
			effectiveBehavior: "KeepWorkload (nil TTL = no auto-eviction)",
			legacyConditionTriggered: false,
			riskLevel: "safe",
			explanation:
				"PR #815 parses TTLSeconds as *int, so unset configs stay nil and never trigger ephemeral eviction.",
		};
	}

	if (input.ttlMode === "zero") {
		return {
			wouldEvictPrematurely: false,
			effectiveBehavior: shortGrace
				? "EvictWithDrain (respects grace window)"
				: "EvictOnNextSync",
			legacyConditionTriggered: false,
			riskLevel: "safe",
			explanation:
				"PR #815 honors explicit ttlSeconds=0 with a bounded graceful drain instead of abrupt eviction.",
		};
	}

	return {
		wouldEvictPrematurely: false,
		effectiveBehavior: `Schedule eviction at ${input.ttlSeconds}s`,
		legacyConditionTriggered: false,
		riskLevel: "safe",
		explanation:
			"Positive TTL executes standard bounded expiry cleanly under PR #815.",
	};
}
