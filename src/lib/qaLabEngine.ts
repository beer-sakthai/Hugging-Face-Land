export type BenchmarkProfile = "pr-smoke" | "staging-e2e" | "full-nightly";

export interface CliBenchmarkRow {
	id: string;
	operation: string;
	baselineSec: number;
	wrapperSec: number;
	notes: string;
}

export interface CliBenchmarkSummary {
	profile: BenchmarkProfile;
	rows: CliBenchmarkRow[];
	totalBaselineSec: number;
	totalWrapperSec: number;
	speedupFactor: number;
	timeSavedPct: number;
	weeklyQaHoursSaved: number;
}

export type FlakeRootCauseId = "grpc-teardown" | "runner-config" | "shared-state";

export interface FlakeRootCauseMeta {
	id: FlakeRootCauseId;
	title: string;
	shortLabel: string;
	ciSignature: string;
	dependencyImpact: string;
	remediationSummary: string;
}

export interface FlakeTicket {
	id: string;
	title: string;
	rootCauseId: FlakeRootCauseId;
	suite: string;
	flakeRatePct: number;
	orderDependent: boolean;
	ciSignature: string;
	proposedFix: string;
	status: "open" | "resolved";
}

export interface CombinatorialCell {
	viewport: "1440px Desktop" | "390px Mobile";
	theme: "Light" | "Dark";
	datasetMode: "Live Stream" | "Cached Snapshot";
	status: "pass" | "fail";
	durationMs: number;
}

export interface CombinatorialReport {
	id: string;
	runDate: string;
	platformArea: string;
	totalCombinations: number;
	passedCombinations: number;
	failedCombinations: number;
	failureSummary: string;
	failingSelector: string;
	proposedRemediation: string;
	diffSnippet: string;
	reviewStatus: "pending-review" | "approved" | "revision-requested";
	reviewerNote?: string;
	matrix: CombinatorialCell[];
}

export type MobileStepStatus =
	| "pending"
	| "running"
	| "fault"
	| "recovering"
	| "completed";

export interface MobileSuiteStep {
	id: string;
	label: string;
	command: string;
	detail: string;
	isRecoveryStep?: boolean;
	isFaultStep?: boolean;
}

export interface MobileRunRecord {
	id: string;
	startedAt: number;
	deviceSerial: string;
	leaseExpired: boolean;
	recoveredAutomatically: boolean;
	passedTests: number;
	totalTests: number;
	durationSec: number;
}

export interface QaLabStatePayload {
	flakeTickets: FlakeTicket[];
	combinatorialReports: CombinatorialReport[];
	mobileRuns: MobileRunRecord[];
}

export const CLI_BENCHMARK_PROFILES: Record<
	BenchmarkProfile,
	{ label: string; weeklyQaHoursSaved: number; rows: CliBenchmarkRow[] }
> = {
	"pr-smoke": {
		label: "PR Smoke Suite",
		weeklyQaHoursSaved: 1.8,
		rows: [
			{
				id: "bm-1",
				operation: "Cold Runner Bootstrap & Config Load",
				baselineSec: 18.4,
				wrapperSec: 4.2,
				notes: "Pre-warmed manifest cache and single-pass env check",
			},
			{
				id: "bm-2",
				operation: "Affected Unit & Contract Specs (140 tests)",
				baselineSec: 46.0,
				wrapperSec: 15.8,
				notes: "Dependency-graph sharding across worker processes",
			},
			{
				id: "bm-3",
				operation: "Headless Chrome Smoke Validation",
				baselineSec: 39.5,
				wrapperSec: 14.6,
				notes: "Reused persistent browser context with clean storage",
			},
			{
				id: "bm-4",
				operation: "Failure Trace & Screenshot Packaging",
				baselineSec: 12.1,
				wrapperSec: 3.1,
				notes: "Streams trace artifacts only on non-zero exit",
			},
		],
	},
	"staging-e2e": {
		label: "Staging E2E & Video",
		weeklyQaHoursSaved: 3.0,
		rows: [
			{
				id: "bm-e1",
				operation: "Staging Harness & Seed Sync",
				baselineSec: 42.0,
				wrapperSec: 11.4,
				notes: "Parallel fixture health check replaces serial sleep waits",
			},
			{
				id: "bm-e2",
				operation: "Browser Checkout & Auth Flows (28 flows)",
				baselineSec: 214.0,
				wrapperSec: 74.5,
				notes: "4-worker isolated browser contexts with deterministic teardown",
			},
			{
				id: "bm-e3",
				operation: "Failed Flow Video Recording & Upload",
				baselineSec: 54.0,
				wrapperSec: 16.2,
				notes: "On-demand WebM capture attached directly to PR summary",
			},
			{
				id: "bm-e4",
				operation: "Flake Isolation & Retry Verification",
				baselineSec: 78.0,
				wrapperSec: 19.4,
				notes: "Re-runs only quarantined leaf specs instead of full suite",
			},
		],
	},
	"full-nightly": {
		label: "Nightly Combinatorial",
		weeklyQaHoursSaved: 4.5,
		rows: [
			{
				id: "bm-n1",
				operation: "Analytics Matrix Provisioning (48 combos)",
				baselineSec: 96.0,
				wrapperSec: 28.0,
				notes: "Shared Vite preview container across matrix partitions",
			},
			{
				id: "bm-n2",
				operation: "Cross-Viewport Visual Regression Sweep",
				baselineSec: 382.0,
				wrapperSec: 118.5,
				notes: "Concurrent desktop & mobile Playwright workers",
			},
			{
				id: "bm-n3",
				operation: "Daily Triage Summary & Diff Synthesis",
				baselineSec: 65.0,
				wrapperSec: 14.0,
				notes: "Automated clustering of console errors and layout diffs",
			},
		],
	},
};

export function computeBenchmarkSummary(
	profile: BenchmarkProfile,
): CliBenchmarkSummary {
	const cfg = CLI_BENCHMARK_PROFILES[profile];
	const totalBaselineSec = Number(
		cfg.rows.reduce((sum, r) => sum + r.baselineSec, 0).toFixed(1),
	);
	const totalWrapperSec = Number(
		cfg.rows.reduce((sum, r) => sum + r.wrapperSec, 0).toFixed(1),
	);
	const speedupFactor = Number((totalBaselineSec / totalWrapperSec).toFixed(2));
	const timeSavedPct = Math.round(
		((totalBaselineSec - totalWrapperSec) / totalBaselineSec) * 100,
	);

	return {
		profile,
		rows: cfg.rows,
		totalBaselineSec,
		totalWrapperSec,
		speedupFactor,
		timeSavedPct,
		weeklyQaHoursSaved: cfg.weeklyQaHoursSaved,
	};
}

export const FLAKE_ROOT_CAUSES: FlakeRootCauseMeta[] = [
	{
		id: "grpc-teardown",
		title: "gRPC Load-Balancer Teardown Races",
		shortLabel: "gRPC Teardown Races",
		ciSignature: "UNAVAILABLE: Channel shutdown in progress before draining subchannels",
		dependencyImpact:
			"Downstream RPC clients receive RST_STREAM when previous test closes pool prematurely",
		remediationSummary:
			"Await graceful subchannel drain barrier and isolate per-worker gRPC channel pools",
	},
	{
		id: "runner-config",
		title: "Test Runner Configuration Discrepancies",
		shortLabel: "Runner Config Mismatch",
		ciSignature: "ERR_TEST_TIMEOUT: Worker retry/timeout flags diverge between local & CI sharding",
		dependencyImpact:
			"CI shards inherit 5s default hook timeout and mismatched timezone/locale env flags",
		remediationSummary:
			"Consolidate CLI wrapper config schema with locked UTC timezone and deterministic hook timeouts",
	},
	{
		id: "shared-state",
		title: "Shared State Leaks",
		shortLabel: "Shared State Leaks",
		ciSignature: "AssertionError: Expected 1 active record, received stale row from prior suite",
		dependencyImpact:
			"Order-dependent tests mutate singleton caches and Redis key prefixes without namespace isolation",
		remediationSummary:
			"Scope test fixtures by ephemeral run UUID and reset in-memory singletons in afterEach",
	},
];

function build43FlakeTickets(): FlakeTicket[] {
	const grpcSuites = [
		"billing-grpc-e2e",
		"auth-channel-pool",
		"telemetry-stream-lb",
		"patch-rpc-gateway",
	];
	const configSuites = [
		"staging-playwright-shard",
		"ci-cli-wrapper-hooks",
		"tz-date-formatter-spec",
		"retry-quarantine-runner",
	];
	const stateSuites = [
		"analytics-cache-spec",
		"session-store-order",
		"webhook-idempotency-e2e",
		"feature-flag-registry",
	];

	const tickets: FlakeTicket[] = [];
	let num = 101;

	// 19 gRPC load-balancer teardown race tickets
	for (let i = 0; i < 19; i++) {
		const suite = grpcSuites[i % grpcSuites.length];
		tickets.push({
			id: `QA-${num++}`,
			title: `${suite}: subchannel close race during worker teardown #${i + 1}`,
			rootCauseId: "grpc-teardown",
			suite,
			flakeRatePct: 14 + ((i * 7) % 24),
			orderDependent: i % 2 === 0,
			ciSignature:
				"UNAVAILABLE (14): Subchannel connection closed while RPC call still in-flight",
			proposedFix:
				"Await channel.drain() in afterAll and bind ephemeral loopback port per shard",
			status: "open",
		});
	}

	// 14 Test runner configuration discrepancy tickets
	for (let i = 0; i < 14; i++) {
		const suite = configSuites[i % configSuites.length];
		tickets.push({
			id: `QA-${num++}`,
			title: `${suite}: CI shard timeout and env flag drift vs. local runner #${i + 1}`,
			rootCauseId: "runner-config",
			suite,
			flakeRatePct: 11 + ((i * 5) % 19),
			orderDependent: i % 3 === 0,
			ciSignature:
				"TimeoutError: Hook exceeded 5000ms under CI shard concurrency (local uses 15000ms)",
			proposedFix:
				"Enforce single versioned runner.config.json through CLI wrapper in CI and local",
			status: "open",
		});
	}

	// 10 Shared state leak tickets
	for (let i = 0; i < 10; i++) {
		const suite = stateSuites[i % stateSuites.length];
		tickets.push({
			id: `QA-${num++}`,
			title: `${suite}: order-dependent fixture collision on shared cache key #${i + 1}`,
			rootCauseId: "shared-state",
			suite,
			flakeRatePct: 18 + ((i * 9) % 28),
			orderDependent: true,
			ciSignature:
				"AssertionError: Stale fixture state leaked from preceding test file in same worker",
			proposedFix:
				"Namespace fixture keys by test worker UUID and flush singleton stores afterEach",
			status: "open",
		});
	}

	return tickets;
}

export const INITIAL_FLAKE_TICKETS: FlakeTicket[] = build43FlakeTickets();

export function computeFlakeTriageStats(tickets: FlakeTicket[]): {
	total: number;
	openCount: number;
	resolvedCount: number;
	orderDependentCount: number;
	byCause: Record<
		FlakeRootCauseId,
		{ total: number; open: number; resolved: number }
	>;
} {
	const byCause: Record<
		FlakeRootCauseId,
		{ total: number; open: number; resolved: number }
	> = {
		"grpc-teardown": { total: 0, open: 0, resolved: 0 },
		"runner-config": { total: 0, open: 0, resolved: 0 },
		"shared-state": { total: 0, open: 0, resolved: 0 },
	};

	let openCount = 0;
	let resolvedCount = 0;
	let orderDependentCount = 0;

	for (const t of tickets) {
		byCause[t.rootCauseId].total += 1;
		if (t.status === "resolved") {
			resolvedCount += 1;
			byCause[t.rootCauseId].resolved += 1;
		} else {
			openCount += 1;
			byCause[t.rootCauseId].open += 1;
		}
		if (t.orderDependent) orderDependentCount += 1;
	}

	return {
		total: tickets.length,
		openCount,
		resolvedCount,
		orderDependentCount,
		byCause,
	};
}

export function filterFlakeTickets(
	tickets: FlakeTicket[],
	causeFilter: "all" | FlakeRootCauseId,
	statusFilter: "all" | "open" | "resolved",
	query: string,
): FlakeTicket[] {
	const q = query.trim().toLowerCase();
	return tickets.filter((t) => {
		if (causeFilter !== "all" && t.rootCauseId !== causeFilter) return false;
		if (statusFilter !== "all" && t.status !== statusFilter) return false;
		if (!q) return true;
		return (
			t.id.toLowerCase().includes(q) ||
			t.title.toLowerCase().includes(q) ||
			t.suite.toLowerCase().includes(q)
		);
	});
}

export const INITIAL_COMBINATORIAL_REPORTS: CombinatorialReport[] = [
	{
		id: "rep-2026-11-30-a",
		runDate: "2026-11-30 · 06:00 UTC",
		platformArea: "Analytics Funnel & Cohort Grid",
		totalCombinations: 8,
		passedCombinations: 7,
		failedCombinations: 1,
		failureSummary:
			"Sticky metric comparison column overlaps secondary filter bar on 390px Mobile + Dark + Live Stream state.",
		failingSelector: "table[data-analytics-grid] th.sticky-metric-col",
		proposedRemediation:
			"Scope sticky column offset to md:sticky so narrow 390px viewports scroll cleanly without header overlap.",
		diffSnippet: `- <th className="sticky left-0 z-20 bg-slate-900">Cohort</th>
+ <th className="md:sticky md:left-0 z-20 bg-white dark:bg-slate-900">Cohort</th>`,
		reviewStatus: "pending-review",
		matrix: [
			{ viewport: "1440px Desktop", theme: "Light", datasetMode: "Live Stream", status: "pass", durationMs: 640 },
			{ viewport: "1440px Desktop", theme: "Light", datasetMode: "Cached Snapshot", status: "pass", durationMs: 410 },
			{ viewport: "1440px Desktop", theme: "Dark", datasetMode: "Live Stream", status: "pass", durationMs: 660 },
			{ viewport: "1440px Desktop", theme: "Dark", datasetMode: "Cached Snapshot", status: "pass", durationMs: 430 },
			{ viewport: "390px Mobile", theme: "Light", datasetMode: "Live Stream", status: "pass", durationMs: 720 },
			{ viewport: "390px Mobile", theme: "Light", datasetMode: "Cached Snapshot", status: "pass", durationMs: 480 },
			{ viewport: "390px Mobile", theme: "Dark", datasetMode: "Live Stream", status: "fail", durationMs: 890 },
			{ viewport: "390px Mobile", theme: "Dark", datasetMode: "Cached Snapshot", status: "pass", durationMs: 510 },
		],
	},
	{
		id: "rep-2026-11-29-b",
		runDate: "2026-11-29 · 06:00 UTC",
		platformArea: "Time-Series Breakdown Export Drawer",
		totalCombinations: 8,
		passedCombinations: 6,
		failedCombinations: 2,
		failureSummary:
			"CSV export button remained disabled after clearing date range presets in Cached Snapshot mode.",
		failingSelector: "button[data-action='export-csv']",
		proposedRemediation:
			"Derive export disabled state from filteredRows.length === 0 instead of stale presetId string.",
		diffSnippet: `- disabled={!selectedPresetId}
+ disabled={filteredRows.length === 0}`,
		reviewStatus: "approved",
		reviewerNote: "Merged in PR #812 — verified green on morning shard.",
		matrix: [
			{ viewport: "1440px Desktop", theme: "Light", datasetMode: "Live Stream", status: "pass", durationMs: 590 },
			{ viewport: "1440px Desktop", theme: "Light", datasetMode: "Cached Snapshot", status: "fail", durationMs: 520 },
			{ viewport: "1440px Desktop", theme: "Dark", datasetMode: "Live Stream", status: "pass", durationMs: 610 },
			{ viewport: "1440px Desktop", theme: "Dark", datasetMode: "Cached Snapshot", status: "fail", durationMs: 540 },
			{ viewport: "390px Mobile", theme: "Light", datasetMode: "Live Stream", status: "pass", durationMs: 680 },
			{ viewport: "390px Mobile", theme: "Light", datasetMode: "Cached Snapshot", status: "pass", durationMs: 490 },
			{ viewport: "390px Mobile", theme: "Dark", datasetMode: "Live Stream", status: "pass", durationMs: 700 },
			{ viewport: "390px Mobile", theme: "Dark", datasetMode: "Cached Snapshot", status: "pass", durationMs: 505 },
		],
	},
];

export const INITIAL_MOBILE_RUNS: MobileRunRecord[] = [
	{
		id: "mob-run-409",
		startedAt: Date.now() - 1000 * 60 * 52,
		deviceSerial: "pixel-9-farm-us-04:5555",
		leaseExpired: true,
		recoveredAutomatically: true,
		passedTests: 18,
		totalTests: 18,
		durationSec: 94,
	},
];

export function buildMobileRunSteps(
	simulateLeaseExpiry: boolean,
): MobileSuiteStep[] {
	const baseStart: MobileSuiteStep[] = [
		{
			id: "mob-1",
			label: "Acquire Remote Android Device Lease",
			command: "device-farm lease --pool android-staging --ttl 10m",
			detail: "Assigned pixel-9-farm-us-04:5555 via ADB over TLS",
		},
		{
			id: "mob-2",
			label: "Install Staging APK & Seed Auth Session",
			command: "adb -s pixel-9-farm-us-04:5555 install -r app-staging.apk",
			detail: "Verified signature and preloaded staging OAuth cookies",
		},
		{
			id: "mob-3",
			label: "Execute Onboarding & Checkout Specs (1–11)",
			command: "qa-cli mobile --shard 1/2 --record-on-fail",
			detail: "11/18 integration specs passed cleanly on staging backend",
		},
	];

	const recoverySteps: MobileSuiteStep[] = simulateLeaseExpiry
		? [
				{
					id: "mob-4-fault",
					label: "Fault Detected: Device Lease Expired (ADB Offline)",
					command: "adb: error: device 'pixel-9-farm-us-04:5555' offline (lease expired)",
					detail:
						"Autonomous runner intercepted ADB disconnection instead of failing the CI build",
					isFaultStep: true,
				},
				{
					id: "mob-5-renew",
					label: "Autonomous Recovery: Renew Remote Device Lease",
					command: "device-farm lease renew --serial pixel-9-farm-us-04 --ttl 15m",
					detail: "Obtained fresh device lease token and preserved local test checkpoint",
					isRecoveryStep: true,
				},
				{
					id: "mob-6-reconnect",
					label: "Re-Establish ADB Bridge & Resume from Spec 12",
					command: "adb connect pixel-9-farm-us-04:5555 && qa-cli mobile --resume-checkpoint",
					detail: "Verified healthy ADB transport and resumed remaining 7 integration specs",
					isRecoveryStep: true,
				},
			]
		: [];

	const finishStep: MobileSuiteStep[] = [
		{
			id: "mob-7-done",
			label: "Complete Suite & Publish Staging Artifacts",
			command: "qa-cli report upload --suite mobile-integration --videos",
			detail: "18/18 mobile integration tests passed; logs and video traces archived",
		},
	];

	return [...baseStart, ...recoverySteps, ...finishStep];
}

// Pure musical scale & filter math for the interactive Canvas + Web Audio API prototype
const PENTATONIC_HZ = [
	261.63, // C4
	293.66, // D4
	329.63, // E4
	392.0, // G4
	440.0, // A4
	523.25, // C5
	587.33, // D5
	659.25, // E5
	783.99, // G5
	880.0, // A5
];

const PENTATONIC_LABELS = [
	"C4",
	"D4",
	"E4",
	"G4",
	"A4",
	"C5",
	"D5",
	"E5",
	"G5",
	"A5",
];

export function noteFromNormalizedX(normX: number): {
	frequencyHz: number;
	noteLabel: string;
	index: number;
} {
	const clamped = Math.max(0, Math.min(0.9999, normX));
	const index = Math.floor(clamped * PENTATONIC_HZ.length);
	return {
		frequencyHz: PENTATONIC_HZ[index],
		noteLabel: PENTATONIC_LABELS[index],
		index,
	};
}

export function cutoffFromNormalizedY(normY: number): number {
	const clamped = Math.max(0, Math.min(1, normY));
	// Higher on canvas (smaller Y) => brighter cutoff up to 5200 Hz; lower => warm 260 Hz
	const inverted = 1 - clamped;
	return Math.round(260 * Math.pow(20, inverted));
}
