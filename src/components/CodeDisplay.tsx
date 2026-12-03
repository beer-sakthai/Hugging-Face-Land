import type { JSX } from "react";
import {
	generateWorkflowArtifact,
	getRevisionLabel,
} from "../lib/patchingEngine";
import type {
	ArtifactRevision,
	DataSourceMode,
	PatchWorkflowConfig,
	ServiceFleetItem,
	WorkflowStatus,
} from "../types";

interface CodeDisplayProps {
	config: PatchWorkflowConfig;
	services: ServiceFleetItem[];
	sourceMode: DataSourceMode;
	currentStep: string | null;
	workflowStatus: WorkflowStatus;
	onConfigChange: (next: PatchWorkflowConfig) => void;
}

const REVISIONS: ArtifactRevision[] = [
	"v1-prototype",
	"v2-canary-guard",
	"v3-dual-source",
];

function highlightSyntax(line: string): JSX.Element {
	if (line.trim().startsWith("//")) {
		return <span className="text-slate-400">{line}</span>;
	}

	const tokens = line.split(
		/(\b(?:export|class|extends|async|await|const|return|if|true|false)\b|'[^']*'|"[^"]*"|\b\d+(?:\.\d+)?\b)/g,
	);

	return (
		<>
			{tokens.map((token, i) => {
				if (!token) return null;
				if (
					/^(export|class|extends|async|await|const|return|if|true|false)$/.test(
						token,
					)
				) {
					return (
						<span key={i} className="text-blue-700 font-medium">
							{token}
						</span>
					);
				}
				if (/^['"]/.test(token)) {
					return (
						<span key={i} className="text-emerald-700">
							{token}
						</span>
					);
				}
				if (/^\d+(?:\.\d+)?$/.test(token)) {
					return (
						<span key={i} className="text-amber-700">
							{token}
						</span>
					);
				}
				return <span key={i}>{token}</span>;
			})}
		</>
	);
}

export function CodeDisplay({
	config,
	services,
	sourceMode,
	currentStep,
	workflowStatus,
	onConfigChange,
}: CodeDisplayProps) {
	const selectedService =
		services.find((s) => s.id === config.serviceId) ?? services[0];
	const isLocked =
		workflowStatus === "running" || workflowStatus === "waiting";

	const artifact = generateWorkflowArtifact(
		config,
		selectedService?.name ?? "openssl-edge-proxy",
		selectedService?.cveId ?? "CVE-2026-4108",
		sourceMode,
	);

	const lines = artifact.code.split("\n");
	const highlightRange = currentStep
		? artifact.lineRanges[currentStep]
		: undefined;

	return (
		<section
			aria-label="State machine artifact"
			className="bg-white border border-slate-200 rounded-xl flex flex-col h-full overflow-hidden"
		>
			{/* Artifact header */}
			<div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-2 min-w-0">
					<h2 className="text-sm font-semibold text-slate-900 font-mono truncate">
						{artifact.filename}
					</h2>
					<span className="text-xs text-slate-400" aria-hidden="true">
						·
					</span>
					<span className="text-xs text-slate-500 whitespace-nowrap">
						State Machine Artifact
					</span>
				</div>

				{/* Artifact revision switcher */}
				<div
					role="group"
					aria-label="Artifact revision"
					className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg max-w-full overflow-x-auto"
				>
					{REVISIONS.map((rev) => {
						const active = config.revision === rev;
						return (
							<button
								key={rev}
								type="button"
								disabled={isLocked}
								onClick={() => onConfigChange({ ...config, revision: rev })}
								className={`px-2 sm:px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed ${
									active
										? "bg-white text-slate-900 shadow-xs"
										: "text-slate-600 hover:text-slate-900"
								}`}
							>
								{getRevisionLabel(rev)}
							</button>
						);
					})}
				</div>
			</div>

			{/* Editable state machine parameters */}
			<div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
				<div className="sm:col-span-2 lg:col-span-6">
					<label
						htmlFor="target-service-select"
						className="block text-xs font-medium text-slate-600 mb-1"
					>
						Target Advisory & Service
					</label>
					<select
						id="target-service-select"
						value={config.serviceId}
						disabled={isLocked}
						onChange={(e) =>
							onConfigChange({ ...config, serviceId: e.target.value })
						}
						className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-500"
					>
						{services.map((svc) => (
							<option key={svc.id} value={svc.id}>
								{svc.cveId} · {svc.name}
							</option>
						))}
					</select>
				</div>

				<div className="lg:col-span-3">
					<label
						htmlFor="canary-traffic-select"
						className="block text-xs font-medium text-slate-600 mb-1"
					>
						Canary Traffic
					</label>
					<select
						id="canary-traffic-select"
						value={config.canaryPercent}
						disabled={isLocked}
						onChange={(e) =>
							onConfigChange({
								...config,
								canaryPercent: Number(e.target.value) as 5 | 15 | 25,
							})
						}
						className="w-full h-9 px-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 disabled:bg-slate-100 disabled:text-slate-500"
					>
						<option value={5}>5% traffic</option>
						<option value={15}>15% traffic</option>
						<option value={25}>25% traffic</option>
					</select>
				</div>

				<div className="lg:col-span-3 flex items-center h-9">
					<label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer select-none whitespace-nowrap">
						<input
							type="checkbox"
							checked={config.requireApproval}
							disabled={isLocked}
							onChange={(e) =>
								onConfigChange({
									...config,
									requireApproval: e.target.checked,
								})
							}
							className="w-4 h-4 rounded border-slate-300 text-slate-900 focus:ring-blue-600"
						/>
						<span>Require SecOps gate</span>
					</label>
				</div>
			</div>

			{/* Synchronized TypeScript artifact view */}
			<div className="flex-1 overflow-auto bg-white">
				<pre className="py-4 px-5 text-[13px] font-mono leading-6 text-slate-800">
					<code>
						{lines.map((line, idx) => {
							const lineNum = idx + 1;
							const isHighlighted =
								highlightRange !== undefined &&
								lineNum >= highlightRange[0] &&
								lineNum <= highlightRange[1];

							return (
								<div
									key={lineNum}
									className={`flex items-start -mx-5 px-5 transition-colors duration-150 ${
										isHighlighted ? "bg-blue-50/90" : ""
									}`}
								>
									<span
										aria-hidden="true"
										className={`w-8 shrink-0 select-none text-right pr-4 tabular-nums text-xs leading-6 ${
											isHighlighted
												? "text-blue-700 font-semibold"
												: "text-slate-400"
										}`}
									>
										{lineNum}
									</span>
									<span className="whitespace-pre flex-1">
										{highlightSyntax(line || " ")}
									</span>
								</div>
							);
						})}
					</code>
				</pre>
			</div>
		</section>
	);
}
