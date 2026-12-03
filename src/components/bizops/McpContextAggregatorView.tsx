import { useState } from "react";
import { Layers } from "lucide-react";
import {
	MCP_CONNECTORS,
	MCP_SKILL_TEMPLATES,
	type McpAggregatedBrief,
	type McpConnector,
	type McpSkillTemplate,
} from "../../lib/bizOpsEngine";

interface McpContextAggregatorViewProps {
	briefs: McpAggregatedBrief[];
	onAggregate: (payload: {
		skillId: McpSkillTemplate["id"];
		connectors: Array<McpConnector["id"]>;
		topicQuery: string;
	}) => Promise<void>;
}

export function McpContextAggregatorView({
	briefs,
	onAggregate,
}: McpContextAggregatorViewProps) {
	const [skillId, setSkillId] = useState<McpSkillTemplate["id"]>("exec-weekly");
	const [selectedConnectors, setSelectedConnectors] = useState<
		Array<McpConnector["id"]>
	>(["issue-tracker", "eng-docs", "reporting-tables"]);
	const [topicQuery, setTopicQuery] = useState(
		"Q4 Infrastructure CapEx & Scheduling Ops",
	);
	const [running, setRunning] = useState(false);
	const [validationErr, setValidationErr] = useState<string | null>(null);

	const activeBrief = briefs[0];

	const toggleConnector = (id: McpConnector["id"]) => {
		setSelectedConnectors((prev) =>
			prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
		);
	};

	const handleRun = async (e: React.FormEvent) => {
		e.preventDefault();
		if (selectedConnectors.length === 0) {
			setValidationErr("Select at least one MCP connector to aggregate.");
			return;
		}
		setValidationErr(null);
		setRunning(true);
		try {
			await onAggregate({
				skillId,
				connectors: selectedConnectors,
				topicQuery,
			});
		} finally {
			setRunning(false);
		}
	};

	return (
		<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
			{/* Left: Custom Skills + MCP Connector Configuration */}
			<form
				onSubmit={(e) => void handleRun(e)}
				className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5"
			>
				<div>
					<h2 className="text-sm font-semibold text-slate-950">
						Custom Skills & MCP Context Connectors
					</h2>
					<p className="text-xs text-slate-500 mt-0.5">
						Aggregate issue trackers, docs, and reporting tables into a single
						cited brief
					</p>
				</div>

				<div className="space-y-2">
					<p className="text-xs font-semibold text-slate-700">
						1. Select Custom Skill
					</p>
					<div className="grid grid-cols-1 gap-2">
						{MCP_SKILL_TEMPLATES.map((sk) => {
							const active = sk.id === skillId;
							return (
								<button
									key={sk.id}
									type="button"
									onClick={() => setSkillId(sk.id)}
									className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
										active
											? "border-slate-950 bg-slate-950 text-white"
											: "border-slate-200 bg-white hover:bg-slate-50"
									}`}
								>
									<div className="flex items-center justify-between gap-2 text-xs">
										<span className="font-semibold">{sk.name}</span>
										<span
											className={`font-mono tabular-nums ${
												active ? "text-amber-300" : "text-[#9A6B12]"
											}`}
										>
											Saves ~{sk.manualMinutesSaved}m
										</span>
									</div>
									<p
										className={`mt-1 text-[11px] leading-4 ${
											active ? "text-slate-300" : "text-slate-500"
										}`}
									>
										{sk.description}
									</p>
								</button>
							);
						})}
					</div>
				</div>

				<div className="space-y-2">
					<p className="text-xs font-semibold text-slate-700">
						2. Active MCP Integrations
					</p>
					<div className="space-y-2">
						{MCP_CONNECTORS.map((conn) => {
							const checked = selectedConnectors.includes(conn.id);
							return (
								<label
									key={conn.id}
									className="flex items-start gap-3 p-3 rounded-lg border border-slate-200 hover:bg-slate-50 cursor-pointer"
								>
									<input
										type="checkbox"
										checked={checked}
										onChange={() => toggleConnector(conn.id)}
										className="mt-0.5 rounded border-slate-300 text-slate-950 focus:ring-amber-600"
									/>
									<div className="min-w-0 flex-1">
										<div className="flex items-center justify-between gap-2 text-xs">
											<span className="font-semibold text-slate-900">
												{conn.name}
											</span>
											<span className="font-mono tabular-nums text-slate-500">
												{conn.recordsIndexed} records
											</span>
										</div>
										<p className="text-[11px] text-slate-500 mt-0.5">
											{conn.sourceType} · synced {conn.lastSyncedLabel}
										</p>
									</div>
								</label>
							);
						})}
					</div>
				</div>

				<div className="space-y-1.5">
					<label
						htmlFor="mcp-topic-input"
						className="text-xs font-semibold text-slate-700 block"
					>
						3. Focus Program or Topic
					</label>
					<input
						id="mcp-topic-input"
						type="text"
						value={topicQuery}
						onChange={(e) => setTopicQuery(e.target.value)}
						placeholder="e.g. EMEA Capacity & Scheduling Rollout"
						className="w-full h-9 px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
					/>
				</div>

				{validationErr && (
					<p role="alert" className="text-xs font-medium text-red-700">
						{validationErr}
					</p>
				)}

				<button
					type="submit"
					disabled={running}
					className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
				>
					<Layers className="w-3.5 h-3.5" aria-hidden="true" />
					<span>
						{running ? "Synthesizing Context..." : "Synthesize Unified Summary"}
					</span>
				</button>
			</form>

			{/* Right: Unified Summary Output + History */}
			<div className="xl:col-span-7 space-y-6">
				{activeBrief && (
					<section
						aria-label="Latest unified MCP context summary"
						className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
					>
						<div className="flex flex-wrap items-start justify-between gap-3">
							<div>
								<p className="text-xs font-mono text-amber-800 font-semibold">
									{activeBrief.skillName} · {activeBrief.connectorsUsed.length}{" "}
									MCP sources
								</p>
								<h3 className="mt-1 text-lg font-bold text-slate-950">
									{activeBrief.headline}
								</h3>
							</div>
							<div className="text-right text-xs font-mono tabular-nums">
								<p className="font-semibold text-[#9A6B12]">
									{activeBrief.retrievalSeconds}s unified
								</p>
								<p className="text-slate-500">
									Saves ~{activeBrief.manualMinutesSaved} min manual
								</p>
							</div>
						</div>

						<div className="pt-3 border-t border-slate-100 space-y-2">
							<p className="text-xs font-semibold text-slate-500">
								Cross-System Key Takeaways
							</p>
							<ul className="space-y-1.5 text-xs leading-5 text-slate-800">
								{activeBrief.highlights.map((h) => (
									<li key={h}>· {h}</li>
								))}
							</ul>
						</div>

						<div className="pt-3 border-t border-slate-100 space-y-2.5">
							<p className="text-xs font-semibold text-slate-500">
								Grounded Source Citations
							</p>
							<div className="space-y-2">
								{activeBrief.citations.map((cit) => (
									<div
										key={`${cit.source}-${cit.ref}`}
										className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1"
									>
										<div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
											<span className="font-semibold text-slate-900">
												{cit.source}
											</span>
											<span className="text-amber-800">{cit.ref}</span>
										</div>
										<p className="text-xs text-slate-700">{cit.detail}</p>
									</div>
								))}
							</div>
						</div>
					</section>
				)}

				<section
					aria-label="Recent unified summary history"
					className="bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-slate-200">
						<h3 className="text-sm font-semibold text-slate-950">
							Generated Business Systems Summaries ({briefs.length})
						</h3>
					</div>
					<div className="divide-y divide-slate-100 text-xs">
						{briefs.map((item) => (
							<div
								key={item.id}
								className="px-5 py-3 flex flex-wrap items-center justify-between gap-2"
							>
								<div>
									<p className="font-semibold text-slate-900">{item.headline}</p>
									<p className="text-[11px] font-mono text-slate-500 mt-0.5">
										{item.connectorsUsed.join(" · ")}
									</p>
								</div>
								<span className="font-mono tabular-nums text-[#9A6B12]">
									{item.retrievalSeconds}s (-{item.manualMinutesSaved}m)
								</span>
							</div>
						))}
					</div>
				</section>
			</div>
		</div>
	);
}
