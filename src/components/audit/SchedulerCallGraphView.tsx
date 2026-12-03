import { useMemo, useState } from "react";
import { Check, GitPullRequestDraft } from "lucide-react";
import {
	evaluateSchedulerTtlEdgeCase,
	SCHEDULER_FILTER_NODES,
	type CleanupPrStatus,
	type SchedulerPr,
	type TtlEdgeCaseInput,
} from "../../lib/codebaseAuditEngine";

interface SchedulerCallGraphViewProps {
	prs: SchedulerPr[];
	onUpdatePrStatus: (id: string, status: CleanupPrStatus) => Promise<void>;
}

const NODE_COORDS: Record<string, { x: number; y: number }> = {
	"flt-affinity": { x: 24, y: 24 },
	"flt-resource": { x: 204, y: 24 },
	"flt-taint": { x: 384, y: 24 },
	"flt-ttl-evict": { x: 564, y: 24 },
	"flt-rack-pin": { x: 384, y: 128 },
};

export function SchedulerCallGraphView({
	prs,
	onUpdatePrStatus,
}: SchedulerCallGraphViewProps) {
	const [selectedNodeId, setSelectedNodeId] = useState<string>("flt-rack-pin");
	const [ttlInput, setTtlInput] = useState<TtlEdgeCaseInput>({
		ttlMode: "unset",
		ttlSeconds: 300,
		gracePeriodSeconds: 15,
		syncIntervalSeconds: 30,
		applyPatch: false,
	});
	const [busyPrId, setBusyPrId] = useState<string | null>(null);

	const activeNode =
		SCHEDULER_FILTER_NODES.find((n) => n.id === selectedNodeId) ??
		SCHEDULER_FILTER_NODES[3];

	const ttlEval = useMemo(
		() => evaluateSchedulerTtlEdgeCase(ttlInput),
		[ttlInput],
	);

	const handleTogglePr = async (pr: SchedulerPr) => {
		setBusyPrId(pr.id);
		try {
			const next: CleanupPrStatus =
				pr.status === "draft"
					? "approved"
					: pr.status === "approved"
						? "merged"
						: "draft";
			await onUpdatePrStatus(pr.id, next);
		} finally {
			setBusyPrId(null);
		}
	};

	return (
		<div className="space-y-6">
			{/* Top Split: Interactive Scheduler Filter Call Graph + Git History Inspector */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="Cluster scheduler filter call graph"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
				>
					<div>
						<h2 className="text-sm font-semibold text-slate-950">
							Cluster Scheduler Filter Pipeline & Reachability Graph
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Select any filter node to trace its git commit history, live
							callers, and redesign findings
						</p>
					</div>

					{/* Call Graph Visualization */}
					<div className="rounded-lg border border-slate-200 bg-slate-950 p-4 overflow-x-auto">
						<svg
							viewBox="0 0 740 204"
							role="img"
							aria-label="Cluster scheduler filter call graph showing active pipeline filters, unreachable LegacyRackPinFilter, and EphemTtlEvictionFilter edge case"
							className="w-full min-w-[640px] h-auto"
						>
							<defs>
								<marker
									id="sched-arrow"
									viewBox="0 0 10 10"
									refX="8"
									refY="5"
									markerWidth="6"
									markerHeight="6"
									orient="auto-start-reverse"
								>
									<path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
								</marker>
							</defs>

							{/* Active Pipeline Edges */}
							<line
								x1="176"
								y1="56"
								x2="202"
								y2="56"
								stroke="#64748B"
								strokeWidth="1.5"
								markerEnd="url(#sched-arrow)"
							/>
							<line
								x1="356"
								y1="56"
								x2="382"
								y2="56"
								stroke="#64748B"
								strokeWidth="1.5"
								markerEnd="url(#sched-arrow)"
							/>
							<line
								x1="536"
								y1="56"
								x2="562"
								y2="56"
								stroke="#64748B"
								strokeWidth="1.5"
								markerEnd="url(#sched-arrow)"
							/>

							{/* Bypassed / Unreachable dashed edge from old pipeline commit */}
							<path
								d="M 460 88 L 460 124"
								stroke="#EF4444"
								strokeWidth="1.5"
								strokeDasharray="4 4"
								opacity="0.7"
							/>
							<text
								x="470"
								y="110"
								fill="#FCA5A5"
								fontSize="9"
								fontFamily="monospace"
							>
								bypassed in d41a88b (0 callers)
							</text>

							{SCHEDULER_FILTER_NODES.map((node) => {
								const pos = NODE_COORDS[node.id];
								const isSelected = node.id === activeNode.id;
								const stroke =
									node.reachability === "unreachable"
										? "#EF4444"
										: node.reachability === "edge-case"
											? "#F59E0B"
											: isSelected
												? "#F8FAFC"
												: "#334155";
								const subtitle =
									node.reachability === "unreachable"
										? "UNREACHABLE · 0 callers"
										: node.reachability === "edge-case"
											? "TTL EDGE CASE · 2 callers"
											: `ACTIVE · ${node.callers.length} callers`;
								const subtitleFill =
									node.reachability === "unreachable"
										? "#FCA5A5"
										: node.reachability === "edge-case"
											? "#FCD34D"
											: "#94A3B8";

								return (
									<g
										key={node.id}
										onClick={() => setSelectedNodeId(node.id)}
										className="cursor-pointer"
									>
										<rect
											x={pos.x}
											y={pos.y}
											width="152"
											height="62"
											rx="8"
											fill={isSelected ? "#1E293B" : "#0F172A"}
											stroke={stroke}
											strokeWidth={isSelected ? "2" : "1.2"}
										/>
										<text
											x={pos.x + 10}
											y={pos.y + 24}
											fill="#F8FAFC"
											fontSize="10.5"
											fontWeight="600"
											fontFamily="monospace"
										>
											{node.name}
										</text>
										<text
											x={pos.x + 10}
											y={pos.y + 44}
											fill={subtitleFill}
											fontSize="8.8"
											fontFamily="monospace"
										>
											{subtitle}
										</text>
									</g>
								);
							})}
						</svg>
					</div>

					{/* Accessible Node Selector Buttons */}
					<div
						role="group"
						aria-label="Inspect scheduler filter nodes"
						className="flex flex-wrap items-center gap-2"
					>
						{SCHEDULER_FILTER_NODES.map((node) => {
							const active = node.id === activeNode.id;
							return (
								<button
									key={node.id}
									type="button"
									onClick={() => setSelectedNodeId(node.id)}
									className={`px-3 py-1.5 text-xs font-mono rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										active
											? "border-slate-950 bg-slate-950 text-white"
											: "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
									}`}
								>
									{node.name}
								</button>
							);
						})}
					</div>
				</section>

				{/* Right: Git History & Callers Inspector */}
				<aside
					aria-label="Selected scheduler filter git history and findings"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
				>
					<div>
						<div className="flex items-center justify-between gap-2 text-xs font-mono">
							<span className="text-slate-500">
								commit {activeNode.lastTouchedCommit} ·{" "}
								{activeNode.lastTouchedDate}
							</span>
							<span
								className={`font-semibold ${
									activeNode.reachability === "unreachable"
										? "text-red-700"
										: activeNode.reachability === "edge-case"
											? "text-amber-700"
											: "text-[#9A6B12]"
								}`}
							>
								{activeNode.reachability === "unreachable"
									? "Unreachable"
									: activeNode.reachability === "edge-case"
										? "Edge Case"
										: "Reachable"}
							</span>
						</div>
						<h3 className="mt-1 text-base font-bold text-slate-950 font-mono">
							{activeNode.name}
						</h3>
						<p className="text-xs font-mono text-slate-500 mt-0.5">
							{activeNode.filePath}
						</p>
					</div>

					<div className="pt-3 border-t border-slate-100 space-y-3">
						<div>
							<p className="text-xs font-semibold text-slate-500">
								Audit Finding
							</p>
							<p className="mt-1 text-sm font-semibold text-slate-900">
								{activeNode.findingTitle}
							</p>
							<p className="mt-1 text-xs leading-5 text-slate-700">
								{activeNode.findingDetail}
							</p>
						</div>

						<div>
							<p className="text-xs font-semibold text-slate-500">
								Upstream Callers ({activeNode.callers.length})
							</p>
							{activeNode.callers.length === 0 ? (
								<p className="mt-1 text-xs font-mono text-red-700">
									0 callers found across scheduler pipeline and plugin registry
								</p>
							) : (
								<ul className="mt-1 space-y-1 text-xs font-mono text-slate-700">
									{activeNode.callers.map((caller) => (
										<li key={caller}>· {caller}</li>
									))}
								</ul>
							)}
						</div>

						<div>
							<p className="text-xs font-semibold text-slate-500">
								Git History Context
							</p>
							<p className="mt-1 text-xs leading-5 text-slate-600">
								{activeNode.historySummary}
							</p>
						</div>
					</div>
				</aside>
			</div>

			{/* Interactive TTL Edge-Case Simulator + Two Draft PRs for Team Review */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="TTL configuration edge-case simulator"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
				>
					<div>
						<h2 className="text-sm font-semibold text-slate-950">
							TTL Configuration Edge-Case Verifier
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Reproduce how unset TTL configs collide with zero-value defaults in{" "}
							<span className="font-mono">EphemTtlEvictionFilter</span>
						</p>
					</div>

					<div className="space-y-3">
						<div>
							<p className="text-xs font-medium text-slate-700 mb-1.5">
								TTL Config Mode
							</p>
							<div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
								{(
									[
										{ id: "unset", label: "Unset (nil)" },
										{ id: "zero", label: "Explicit 0s" },
										{ id: "positive", label: "Positive (300s)" },
									] as const
								).map((opt) => (
									<button
										key={opt.id}
										type="button"
										onClick={() =>
											setTtlInput((prev) => ({ ...prev, ttlMode: opt.id }))
										}
										className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											ttlInput.ttlMode === opt.id
												? "bg-white text-slate-950 shadow-xs"
												: "text-slate-600 hover:text-slate-950"
										}`}
									>
										{opt.label}
									</button>
								))}
							</div>
						</div>

						<div className="grid grid-cols-2 gap-3">
							<div>
								<div className="flex justify-between text-xs mb-1">
									<label htmlFor="grace-slider" className="text-slate-700">
										Grace Period
									</label>
									<span className="font-mono tabular-nums text-slate-900">
										{ttlInput.gracePeriodSeconds}s
									</span>
								</div>
								<input
									id="grace-slider"
									type="range"
									min={5}
									max={60}
									step={5}
									value={ttlInput.gracePeriodSeconds}
									onChange={(e) =>
										setTtlInput((prev) => ({
											...prev,
											gracePeriodSeconds: Number(e.target.value),
										}))
									}
									className="w-full accent-slate-950"
								/>
							</div>

							<div>
								<div className="flex justify-between text-xs mb-1">
									<label htmlFor="sync-slider" className="text-slate-700">
										Sync Interval
									</label>
									<span className="font-mono tabular-nums text-slate-900">
										{ttlInput.syncIntervalSeconds}s
									</span>
								</div>
								<input
									id="sync-slider"
									type="range"
									min={5}
									max={60}
									step={5}
									value={ttlInput.syncIntervalSeconds}
									onChange={(e) =>
										setTtlInput((prev) => ({
											...prev,
											syncIntervalSeconds: Number(e.target.value),
										}))
									}
									className="w-full accent-slate-950"
								/>
							</div>
						</div>

						<label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
							<input
								type="checkbox"
								checked={ttlInput.applyPatch}
								onChange={(e) =>
									setTtlInput((prev) => ({
										...prev,
										applyPatch: e.target.checked,
									}))
								}
								className="rounded border-slate-300 text-slate-950 focus:ring-amber-600"
							/>
							<span>Apply PR #815 pointer-TTL guard (*int)</span>
						</label>
					</div>

					<div
						className={`p-4 rounded-lg border space-y-1.5 ${
							ttlEval.riskLevel === "critical"
								? "bg-red-50/70 border-red-200"
								: "bg-[#FAF3DF]/70 border-[#DFC278]"
						}`}
					>
						<p
							className={`text-xs font-semibold ${
								ttlEval.riskLevel === "critical"
									? "text-red-800"
									: "text-[#7A5209]"
							}`}
						>
							{ttlEval.riskLevel === "critical"
								? "Edge Case Triggered"
								: "Safe Scheduling Outcome"}
							: {ttlEval.effectiveBehavior}
						</p>
						<p className="text-xs leading-5 text-slate-700">
							{ttlEval.explanation}
						</p>
					</div>
				</section>

				{/* Right: Two Draft PRs for Team Review */}
				<section
					aria-label="Scheduler filter cleanup and TTL fix pull requests"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<h2 className="text-sm font-semibold text-slate-950">
							Drafted Pull Requests for Team Review ({prs.length})
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Prepared directly from git history and call-graph findings before
							starting the filter redesign
						</p>
					</div>

					<div className="divide-y divide-slate-100">
						{prs.map((pr) => (
							<div key={pr.id} className="p-5 space-y-3">
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div className="min-w-0">
										<div className="flex flex-wrap items-center gap-2 text-xs font-mono">
											<span className="font-semibold text-amber-800">
												PR #{pr.prNumber}
											</span>
											<span className="text-slate-400">·</span>
											<span className="text-[#9A6B12] tabular-nums">
												+{pr.addedLines}
											</span>
											<span className="text-red-700 tabular-nums">
												-{pr.deletedLines}
											</span>
											<span className="text-slate-400">·</span>
											<span
												className={`font-semibold capitalize ${
													pr.status === "merged"
														? "text-[#9A6B12]"
														: pr.status === "approved"
															? "text-blue-700"
															: "text-slate-600"
												}`}
											>
												{pr.status}
											</span>
										</div>
										<h3 className="mt-1 text-sm font-semibold text-slate-950">
											{pr.title}
										</h3>
										<p className="mt-1 text-xs leading-5 text-slate-600">
											{pr.summary}
										</p>
									</div>

									<button
										type="button"
										disabled={busyPrId === pr.id}
										onClick={() => void handleTogglePr(pr)}
										className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
											pr.status === "merged"
												? "border border-[#DFC278] bg-[#FAF3DF] text-[#7A5209] hover:bg-[#F3E6C0]"
												: "bg-slate-950 text-white hover:bg-slate-800"
										}`}
									>
										{pr.status === "draft" ? (
											<>
												<GitPullRequestDraft
													className="w-3.5 h-3.5"
													aria-hidden="true"
												/>
												<span>Approve PR #{pr.prNumber}</span>
											</>
										) : pr.status === "approved" ? (
											<>
												<Check className="w-3.5 h-3.5" aria-hidden="true" />
												<span>Merge PR #{pr.prNumber}</span>
											</>
										) : (
											<span>Merged (Reset)</span>
										)}
									</button>
								</div>

								<pre className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono leading-5 text-slate-800 whitespace-pre-wrap break-words">
									{pr.diffSnippet}
								</pre>
							</div>
						))}
					</div>
				</section>
			</div>
		</div>
	);
}
