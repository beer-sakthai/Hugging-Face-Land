import { useMemo, useState } from "react";
import { ArrowRight, Play, Search } from "lucide-react";
import { BatchPartitionTuner } from "./BatchPartitionTuner";
import {
	computeFleetMetrics,
	filterFleetServices,
	formatRawBackendRecord,
	getSchemaMappings,
} from "../lib/patchingEngine";
import type {
	BatchPipelineConfig,
	DataSourceMode,
	ServiceFleetItem,
	ServicePatchStatus,
	SeverityLevel,
	WorkflowRunSummary,
} from "../types";

interface DataPipelineViewProps {
	sourceMode: DataSourceMode;
	services: ServiceFleetItem[];
	runHistory: WorkflowRunSummary[];
	isWorkflowRunning: boolean;
	batchConfig: BatchPipelineConfig;
	onChangeSourceMode: (mode: DataSourceMode) => Promise<void>;
	onChangeBatchConfig: (next: BatchPipelineConfig) => Promise<void>;
	onLaunchServicePatch: (serviceId: string) => void;
}

const SOURCE_OPTIONS: Array<{
	id: DataSourceMode;
	label: string;
	detail: string;
}> = [
	{
		id: "legacy-v1",
		label: "Legacy REST v1",
		detail: "Polled vulnerability feed with numeric patch codes",
	},
	{
		id: "dual-write",
		label: "Dual-Write Shadow",
		detail: "Live parity bridge comparing v1 REST and v2 Stream",
	},
	{
		id: "stream-v2",
		label: "Unified Event Stream v2",
		detail: "Direct GraphQL and event bus advisory contract",
	},
];

const STATUS_FILTERS: Array<{
	id: "all" | ServicePatchStatus;
	label: string;
}> = [
	{ id: "all", label: "All" },
	{ id: "needs-patch", label: "Needs Patch" },
	{ id: "patching", label: "Patching" },
	{ id: "patched", label: "Patched" },
	{ id: "rolled-back", label: "Rolled Back" },
];

function formatPatchStatus(status: ServicePatchStatus): {
	label: string;
	className: string;
} {
	switch (status) {
		case "patched":
			return { label: "Patched", className: "text-emerald-700" };
		case "patching":
			return { label: "Patching", className: "text-blue-700" };
		case "rolled-back":
			return { label: "Rolled Back", className: "text-amber-700" };
		default:
			return { label: "Needs Patch", className: "text-red-700" };
	}
}

function formatSeverity(severity: SeverityLevel): {
	label: string;
	className: string;
} {
	switch (severity) {
		case "critical":
			return { label: "Critical", className: "text-red-700 font-semibold" };
		case "high":
			return { label: "High", className: "text-amber-700 font-medium" };
		default:
			return { label: "Medium", className: "text-slate-700 font-medium" };
	}
}

export function DataPipelineView({
	sourceMode,
	services,
	runHistory,
	isWorkflowRunning,
	batchConfig,
	onChangeSourceMode,
	onChangeBatchConfig,
	onLaunchServicePatch,
}: DataPipelineViewProps) {
	const [subView, setSubView] = useState<"schema-fleet" | "batch-tuner">(
		"schema-fleet",
	);
	const [query, setQuery] = useState("");
	const [statusFilter, setStatusFilter] = useState<"all" | ServicePatchStatus>(
		"all",
	);
	const [severityFilter, setSeverityFilter] = useState<"all" | SeverityLevel>(
		"all",
	);
	const [inspectedServiceId, setInspectedServiceId] = useState<string>(
		services[0]?.id ?? "",
	);
	const [payloadTab, setPayloadTab] = useState<"raw" | "normalized">("raw");
	const [switchingSource, setSwitchingSource] = useState(false);

	const metrics = useMemo(
		() => computeFleetMetrics(services, runHistory),
		[services, runHistory],
	);

	const filteredServices = useMemo(
		() => filterFleetServices(services, query, statusFilter, severityFilter),
		[services, query, statusFilter, severityFilter],
	);

	const schemaMappings = useMemo(
		() => getSchemaMappings(sourceMode),
		[sourceMode],
	);

	const inspectedService =
		services.find((s) => s.id === inspectedServiceId) ?? services[0];

	const inspectedPayload = useMemo(() => {
		if (!inspectedService) return {};
		return payloadTab === "raw"
			? formatRawBackendRecord(inspectedService, sourceMode)
			: inspectedService;
	}, [inspectedService, payloadTab, sourceMode]);

	const handleSourceSwitch = async (mode: DataSourceMode) => {
		if (mode === sourceMode || switchingSource) return;
		setSwitchingSource(true);
		try {
			await onChangeSourceMode(mode);
		} finally {
			setSwitchingSource(false);
		}
	};

	const activeSourceMeta = SOURCE_OPTIONS.find((opt) => opt.id === sourceMode);

	return (
		<div className="space-y-6">
			{/* Page header */}
			<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-900">
						Fleet Dashboard & Data Pipeline
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Switch backend data sources with zero broken workflows, or tune
						high-concurrency batch partitions to eliminate timeouts.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 self-start lg:self-auto">
					{/* Workspace sub-view switcher */}
					<div
						role="group"
						aria-label="Data pipeline workspace tab"
						className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
					>
						<button
							type="button"
							onClick={() => setSubView("schema-fleet")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								subView === "schema-fleet"
									? "bg-white text-slate-900 shadow-xs"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							Schema & Fleet
						</button>
						<button
							type="button"
							onClick={() => setSubView("batch-tuner")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								subView === "batch-tuner"
									? "bg-white text-slate-900 shadow-xs"
									: "text-slate-600 hover:text-slate-900"
							}`}
						>
							Batch Partition Tuner
						</button>
					</div>

					{/* Live backend data source switcher (shown on Schema & Fleet) */}
					{subView === "schema-fleet" && (
						<div
							role="group"
							aria-label="Backend data source mode"
							className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg"
						>
							{SOURCE_OPTIONS.map((option) => {
								const active = sourceMode === option.id;
								return (
									<button
										key={option.id}
										type="button"
										disabled={switchingSource}
										onClick={() => void handleSourceSwitch(option.id)}
										className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											active
												? "bg-white text-slate-900 shadow-xs"
												: "text-slate-600 hover:text-slate-900"
										}`}
									>
										{option.label}
									</button>
								);
							})}
						</div>
					)}
				</div>
			</div>

			{subView === "batch-tuner" ? (
				<BatchPartitionTuner
					config={batchConfig}
					onChangeConfig={onChangeBatchConfig}
				/>
			) : (
				<>

			{/* 4-Column full-width KPI strip */}
			<section
				aria-label="Fleet security posture metrics"
				className="bg-white border border-slate-200 rounded-xl grid grid-cols-2 lg:grid-cols-4"
			>
				<div className="p-5 border-b border-r border-slate-200 lg:border-b-0">
					<p className="text-xs font-medium text-slate-500">
						Fleet Patch Coverage
					</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						{metrics.patchCoveragePct}%
					</p>
					<p className="mt-1 text-xs text-slate-500 tabular-nums">
						{metrics.patchedCount} of {metrics.totalServices} services verified
					</p>
				</div>

				<div className="p-5 border-b border-slate-200 lg:border-b-0 lg:border-r">
					<p className="text-xs font-medium text-slate-500">
						Open Critical Advisories
					</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						{metrics.openCriticalCount}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						CVSS 9.0+ requiring canary promotion
					</p>
				</div>

				<div className="p-5 border-r border-slate-200">
					<p className="text-xs font-medium text-slate-500">
						Workflow Runs Recorded
					</p>
					<p className="mt-2 text-2xl font-bold text-slate-900 font-mono tabular-nums">
						{metrics.activeOrCompletedRuns}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Zero broken workflows across source cuts
					</p>
				</div>

				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Pipeline Contract Parity
					</p>
					<p className="mt-2 text-2xl font-bold text-emerald-700 font-mono tabular-nums">
						{metrics.contractParityPct}%
					</p>
					<p className="mt-1 text-xs text-slate-500 truncate">
						{activeSourceMeta?.detail}
					</p>
				</div>
			</section>

			{/* Schema transformation matrix + live payload inspector */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
				<section
					aria-label="Schema contract field mapping"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
				>
					<div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-sm font-semibold text-slate-900">
								Pipeline Field Contract Mapping
							</h2>
							<p className="text-xs text-slate-500 mt-0.5">
								Active adapter normalizes backend records into one stable UI
								contract
							</p>
						</div>
						<span className="text-xs font-medium text-emerald-700 whitespace-nowrap">
							5 of 5 fields compatible
						</span>
					</div>

					<div className="overflow-x-auto flex-1">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-5">Legacy v1</th>
									<th className="py-2.5 px-4">Stream v2</th>
									<th className="py-2.5 px-4">UI Field</th>
									<th className="py-2.5 px-5">Active Transform</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{schemaMappings.map((row) => (
									<tr key={row.uiContractField} className="hover:bg-slate-50/60">
										<td className="py-3 px-5 font-mono text-slate-600 whitespace-nowrap">
											{row.legacyField}
										</td>
										<td className="py-3 px-4 font-mono text-slate-900 whitespace-nowrap">
											{row.streamField}
										</td>
										<td className="py-3 px-4 font-mono font-medium text-blue-700 whitespace-nowrap">
											{row.uiContractField}
										</td>
										<td className="py-3 px-5 text-slate-600">
											{row.transformRule}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</section>

				<section
					aria-label="Live backend payload inspector"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
				>
					<div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
						<div>
							<h2 className="text-sm font-semibold text-slate-900">
								Live Record Inspector
							</h2>
							<p className="text-xs text-slate-500 mt-0.5 font-mono">
								{inspectedService?.name}
							</p>
						</div>

						<div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
							<button
								type="button"
								onClick={() => setPayloadTab("raw")}
								className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
									payloadTab === "raw"
										? "bg-white text-slate-900 shadow-xs"
										: "text-slate-600 hover:text-slate-900"
								}`}
							>
								Raw Source
							</button>
							<button
								type="button"
								onClick={() => setPayloadTab("normalized")}
								className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
									payloadTab === "normalized"
										? "bg-white text-slate-900 shadow-xs"
										: "text-slate-600 hover:text-slate-900"
								}`}
							>
								UI Contract
							</button>
						</div>
					</div>

					<div className="p-4 flex-1 overflow-auto bg-slate-50/50">
						<pre className="text-xs font-mono leading-5 text-slate-800 whitespace-pre-wrap break-words">
							{JSON.stringify(inspectedPayload, null, 2)}
						</pre>
					</div>
				</section>
			</div>

			{/* Refactored Service Fleet Table */}
			<section
				aria-label="Service fleet patch status"
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-5 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-3">
						<div className="relative">
							<Search
								className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
								aria-hidden="true"
							/>
							<label htmlFor="fleet-search-input" className="sr-only">
								Search services or CVEs
							</label>
							<input
								id="fleet-search-input"
								type="search"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder="Search service, CVE, cluster..."
								className="h-9 w-64 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
							/>
						</div>

						<label htmlFor="severity-filter-select" className="sr-only">
							Filter by severity
						</label>
						<select
							id="severity-filter-select"
							value={severityFilter}
							onChange={(e) =>
								setSeverityFilter(e.target.value as "all" | SeverityLevel)
							}
							className="h-9 px-3 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						>
							<option value="all">All Severities</option>
							<option value="critical">Critical Only</option>
							<option value="high">High Only</option>
							<option value="medium">Medium Only</option>
						</select>
					</div>

					<div
						role="group"
						aria-label="Filter fleet by patch status"
						className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto"
					>
						{STATUS_FILTERS.map((filter) => {
							const active = statusFilter === filter.id;
							return (
								<button
									key={filter.id}
									type="button"
									onClick={() => setStatusFilter(filter.id)}
									className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
										active
											? "bg-white text-slate-900 shadow-xs"
											: "text-slate-600 hover:text-slate-900"
									}`}
								>
									{filter.label}
								</button>
							);
						})}
					</div>
				</div>

				{filteredServices.length === 0 ? (
					<div className="px-5 py-10 text-center">
						<p className="text-sm font-medium text-slate-800">
							No services match the active filter criteria
						</p>
						<p className="text-xs text-slate-500 mt-1">
							Adjust the search query or reset status filters to inspect the
							full fleet.
						</p>
						<button
							type="button"
							onClick={() => {
								setQuery("");
								setStatusFilter("all");
								setSeverityFilter("all");
							}}
							className="mt-4 px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
						>
							Clear Filters
						</button>
					</div>
				) : (
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
									<th className="py-2.5 px-5">Service & Cluster</th>
									<th className="py-2.5 px-4">Advisory & Package</th>
									<th className="py-2.5 px-4">Severity</th>
									<th className="py-2.5 px-4 text-right">CVSS</th>
									<th className="py-2.5 px-4 text-right">Hosts</th>
									<th className="py-2.5 px-4">Status</th>
									<th className="py-2.5 px-5 text-right">Action</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-slate-100 text-xs">
								{filteredServices.map((svc) => {
									const statusMeta = formatPatchStatus(svc.status);
									const sevMeta = formatSeverity(svc.severity);
									const isSelected = svc.id === inspectedService?.id;

									return (
										<tr
											key={svc.id}
											className={`transition-colors ${
												isSelected ? "bg-blue-50/40" : "hover:bg-slate-50/70"
											}`}
										>
											<td className="py-3 px-5">
												<button
													type="button"
													onClick={() => setInspectedServiceId(svc.id)}
													className="text-left group cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
												>
													<p className="text-sm font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
														{svc.name}
													</p>
													<p className="text-xs text-slate-500">
														{svc.cluster} · {svc.ownerTeam}
													</p>
												</button>
											</td>
											<td className="py-3 px-4 whitespace-nowrap">
												<p className="font-mono font-medium text-slate-900">
													{svc.cveId}
												</p>
												<p className="text-slate-500 font-mono">
													{svc.packageName} {svc.currentVersion}{" "}
													<ArrowRight
														className="w-3 h-3 inline mx-0.5 text-slate-400"
														aria-hidden="true"
													/>{" "}
													{svc.targetVersion}
												</p>
											</td>
											<td
												className={`py-3 px-4 whitespace-nowrap ${sevMeta.className}`}
											>
												{sevMeta.label}
											</td>
											<td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
												{svc.cvssScore.toFixed(1)}
											</td>
											<td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
												{svc.hostCount}
											</td>
											<td
												className={`py-3 px-4 font-medium whitespace-nowrap ${statusMeta.className}`}
											>
												{statusMeta.label}
											</td>
											<td className="py-3 px-5 text-right whitespace-nowrap">
												<button
													type="button"
													disabled={isWorkflowRunning}
													onClick={() => onLaunchServicePatch(svc.id)}
													aria-label={`Patch ${svc.name}`}
													className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:bg-slate-900 hover:text-white hover:border-slate-900 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
												>
													<Play className="w-3 h-3" aria-hidden="true" />
													<span>
														{svc.status === "patched"
															? "Re-verify"
															: "Patch Now"}
													</span>
												</button>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				)}
			</section>
				</>
			)}
		</div>
	);
}
