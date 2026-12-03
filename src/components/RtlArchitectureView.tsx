import { useMemo, useState } from "react";
import { ArrowRight, Cpu, Layers, Search } from "lucide-react";
import {
	computeDataflowLatencyCycles,
	RTL_CONNECTIONS,
	RTL_DATAFLOW_PATHS,
	RTL_MODULE_BLOCKS,
} from "../lib/architectureEngine";
import type { RtlBusType } from "../types";

const BUS_FILTERS: Array<{ id: "all" | RtlBusType; label: string }> = [
	{ id: "all", label: "All Buses" },
	{ id: "data", label: "Data Path" },
	{ id: "control", label: "Control Path" },
	{ id: "memory", label: "Memory Bus" },
];

// Normalized SVG node center coordinates for the 3x3 architectural diagram (viewBox 860x390)
const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
	"host-dma": { x: 112, y: 70 },
	"cmd-scheduler": { x: 430, y: 70 },
	"sram-bank": { x: 112, y: 195 },
	"systolic-core": { x: 430, y: 195 },
	"vector-post": { x: 748, y: 195 },
	"noc-ring": { x: 430, y: 320 },
	"hbm-ctrl": { x: 748, y: 320 },
};

function busStrokeColor(bus: RtlBusType): string {
	switch (bus) {
		case "data":
			return "#2563EB";
		case "control":
			return "#D97706";
		case "memory":
			return "#15803D";
	}
}

function busTextClass(bus: RtlBusType): string {
	switch (bus) {
		case "data":
			return "text-blue-700";
		case "control":
			return "text-amber-700";
		case "memory":
			return "text-emerald-700";
	}
}

export function RtlArchitectureView() {
	const [selectedBlockId, setSelectedBlockId] = useState<string>("systolic-core");
	const [busFilter, setBusFilter] = useState<"all" | RtlBusType>("all");
	const [activePathId, setActivePathId] = useState<string>("activation-compute");
	const [moduleQuery, setModuleQuery] = useState("");

	const selectedBlock =
		RTL_MODULE_BLOCKS.find((b) => b.id === selectedBlockId) ??
		RTL_MODULE_BLOCKS[0];

	const activePath = useMemo(
		() => computeDataflowLatencyCycles(activePathId),
		[activePathId],
	);

	const activePathSet = useMemo(
		() => new Set(activePath.blocks.map((b) => b.id)),
		[activePath.blocks],
	);

	const activeEdgePairs = useMemo(() => {
		const pairs = new Set<string>();
		const ids = activePath.blocks.map((b) => b.id);
		for (let i = 0; i < ids.length - 1; i++) {
			pairs.add(`${ids[i]}->${ids[i + 1]}`);
			pairs.add(`${ids[i + 1]}->${ids[i]}`);
		}
		return pairs;
	}, [activePath.blocks]);

	const filteredModules = useMemo(() => {
		const q = moduleQuery.trim().toLowerCase();
		if (!q) return RTL_MODULE_BLOCKS;
		return RTL_MODULE_BLOCKS.filter(
			(m) =>
				m.name.toLowerCase().includes(q) ||
				m.repoPath.toLowerCase().includes(q) ||
				m.summary.toLowerCase().includes(q),
		);
	}, [moduleQuery]);

	const visibleConnections = useMemo(
		() =>
			busFilter === "all"
				? RTL_CONNECTIONS
				: RTL_CONNECTIONS.filter((c) => c.bus === busFilter),
		[busFilter],
	);

	return (
		<div className="space-y-6">
			{/* Page header */}
			<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-900">
						Accelerator RTL Architecture & Dataflow Map
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Explore synthesized RTL module summaries, sub-block signal buses,
						and hop-by-hop dataflow latency across accelerator repos.
					</p>
				</div>

				{/* Bus filter */}
				<div
					role="group"
					aria-label="Filter interconnects by bus type"
					className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start lg:self-auto"
				>
					{BUS_FILTERS.map((filter) => {
						const active = busFilter === filter.id;
						return (
							<button
								key={filter.id}
								type="button"
								onClick={() => setBusFilter(filter.id)}
								className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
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

			{/* Dataflow path trace bar */}
			<section
				aria-label="Dataflow trace selector"
				className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
			>
				<div className="flex flex-wrap items-center gap-2">
					<span className="text-xs font-semibold text-slate-700 mr-1">
						Trace Dataflow:
					</span>
					{RTL_DATAFLOW_PATHS.map((path) => {
						const active = activePathId === path.id;
						return (
							<button
								key={path.id}
								type="button"
								onClick={() => setActivePathId(path.id)}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
									active
										? "bg-slate-900 text-white border-slate-900"
										: "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
								}`}
							>
								{path.name}
							</button>
						);
					})}
					<button
						type="button"
						onClick={() => setActivePathId("")}
						className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
							activePathId === ""
								? "bg-slate-100 text-slate-900 border-slate-300"
								: "bg-white text-slate-500 border-slate-200 hover:text-slate-800"
						}`}
					>
						Clear Trace
					</button>
				</div>

				{activePath.blocks.length > 0 && (
					<div className="text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
						Cumulative path latency:{" "}
						<span className="font-semibold text-slate-900">
							{activePath.totalCycles} cycles
						</span>{" "}
						({activePath.blocks.length} hops)
					</div>
				)}
			</section>

			{/* Main 2-column Topology Diagram + RTL Module Inspector */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				{/* Left: Interactive Sub-Block Topology */}
				<section
					aria-label="Accelerator sub-block communication diagram"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
						<div>
							<h2 className="text-sm font-semibold text-slate-900">
								Sub-Block Communication Topology
							</h2>
							<p className="text-xs text-slate-500 mt-0.5">
								Select any RTL module to inspect its ports, clock domain, and
								upstream/downstream links
							</p>
						</div>

						<div className="flex items-center gap-3 text-[11px] font-medium text-slate-600">
							<span className="text-blue-700">Data Path</span>
							<span aria-hidden="true" className="text-slate-300">
								·
							</span>
							<span className="text-amber-700">Control Path</span>
							<span aria-hidden="true" className="text-slate-300">
								·
							</span>
							<span className="text-emerald-700">Memory Bus</span>
						</div>
					</div>

					{/* Responsive interactive SVG + accessible block overlay */}
					<div className="p-5 overflow-x-auto">
						<div className="relative min-w-[700px] h-[390px] bg-slate-50/60 border border-slate-200/80 rounded-lg">
							<svg
								viewBox="0 0 860 390"
								className="absolute inset-0 w-full h-full pointer-events-none"
								aria-hidden="true"
							>
								{visibleConnections.map((conn) => {
									const from = NODE_POSITIONS[conn.fromId];
									const to = NODE_POSITIONS[conn.toId];
									if (!from || !to) return null;

									const isHighlighted =
										activeEdgePairs.has(`${conn.fromId}->${conn.toId}`) ||
										conn.fromId === selectedBlock.id ||
										conn.toId === selectedBlock.id;

									const midX = (from.x + to.x) / 2;
									const midY = (from.y + to.y) / 2;
									const labelWidth = Math.max(96, conn.label.length * 6.5 + 14);

									return (
										<g key={conn.id}>
											<line
												x1={from.x}
												y1={from.y}
												x2={to.x}
												y2={to.y}
												stroke={busStrokeColor(conn.bus)}
												strokeWidth={isHighlighted ? 2.5 : 1.25}
												strokeOpacity={isHighlighted ? 0.9 : 0.3}
												strokeDasharray={
													conn.bus === "control" ? "5 4" : undefined
												}
											/>
											<rect
												x={midX - labelWidth / 2}
												y={midY - 9}
												width={labelWidth}
												height={18}
												rx={4}
												fill="#FFFFFF"
												stroke="#E2E8F0"
												strokeWidth={1}
												opacity={isHighlighted ? 1 : 0.85}
											/>
											<text
												x={midX}
												y={midY + 3.5}
												textAnchor="middle"
												fontSize="9.5"
												fontFamily="JetBrains Mono, monospace"
												fill={isHighlighted ? "#0F172A" : "#64748B"}
											>
												{conn.label}
											</text>
										</g>
									);
								})}
							</svg>

							{/* Interactive accessible RTL block buttons positioned precisely on viewBox percentages */}
							{RTL_MODULE_BLOCKS.map((block) => {
								const pos = NODE_POSITIONS[block.id];
								const isSelected = block.id === selectedBlock.id;
								const isInTrace = activePathSet.has(block.id);

								return (
									<button
										key={block.id}
										type="button"
										onClick={() => setSelectedBlockId(block.id)}
										aria-pressed={isSelected}
										style={{
											left: `${(pos.x / 860) * 100}%`,
											top: `${(pos.y / 390) * 100}%`,
										}}
										className={`absolute -translate-x-1/2 -translate-y-1/2 w-[144px] px-2.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
											isSelected
												? "bg-slate-900 text-white border-slate-900 shadow-sm z-20"
												: isInTrace
													? "bg-blue-50 text-slate-900 border-blue-400 z-10"
													: "bg-white text-slate-900 border-slate-300 hover:border-slate-500 z-10"
										}`}
									>
										<div className="flex items-center justify-between gap-1">
											<span className="text-xs font-semibold truncate">
												{block.shortName}
											</span>
											<span
												className={`text-[10px] font-mono tabular-nums shrink-0 ${
													isSelected ? "text-slate-300" : "text-slate-500"
												}`}
											>
												{block.pipelineCycles}c
											</span>
										</div>
										<p
											className={`text-[10px] font-mono truncate mt-0.5 ${
												isSelected ? "text-slate-300" : "text-slate-500"
											}`}
										>
											{block.repoPath.split("/").pop()}
										</p>
									</button>
								);
							})}
						</div>

						{/* Active dataflow hop strip */}
						{activePath.blocks.length > 0 && (
							<div className="mt-4 pt-4 border-t border-slate-200">
								<p className="text-xs text-slate-600 mb-2">
									{
										RTL_DATAFLOW_PATHS.find((p) => p.id === activePathId)
											?.description
									}
								</p>
								<div className="flex flex-wrap items-center gap-1.5 text-xs">
									{activePath.blocks.map((block, idx) => (
										<span
											key={block.id}
											className="inline-flex items-center gap-1.5"
										>
											<button
												type="button"
												onClick={() => setSelectedBlockId(block.id)}
												className={`font-mono text-xs underline-offset-2 hover:underline cursor-pointer ${
													block.id === selectedBlock.id
														? "font-semibold text-blue-700"
														: "text-slate-800"
												}`}
											>
												{block.shortName} ({block.pipelineCycles}c)
											</button>
											{idx < activePath.blocks.length - 1 && (
												<ArrowRight
													className="w-3 h-3 text-slate-400"
													aria-hidden="true"
												/>
											)}
										</span>
									))}
								</div>
							</div>
						)}
					</div>
				</section>

				{/* Right: RTL Module Summary & Interface Inspector */}
				<section
					aria-label="RTL module summary inspector"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-4 border-b border-slate-200">
						<div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
							<Cpu className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
							<span className="truncate">{selectedBlock.repoPath}</span>
						</div>
						<h2 className="mt-1.5 text-base font-semibold text-slate-900">
							{selectedBlock.name}
						</h2>
						<div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
							<span className="capitalize">{selectedBlock.category} block</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono">{selectedBlock.clockGhz} GHz</span>
							<span aria-hidden="true">·</span>
							<span className="font-mono">
								{selectedBlock.pipelineCycles} pipeline cycles
							</span>
						</div>
					</div>

					<div className="p-5 space-y-5">
						<div>
							<h3 className="text-xs font-semibold text-slate-700 mb-1.5">
								Synthesized Module Summary
							</h3>
							<p className="text-xs text-slate-600 leading-relaxed">
								{selectedBlock.summary}
							</p>
						</div>

						<div>
							<h3 className="text-xs font-semibold text-slate-700 mb-1.5">
								Key Hardware Responsibilities
							</h3>
							<ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
								{selectedBlock.responsibilities.map((item) => (
									<li key={item}>{item}</li>
								))}
							</ul>
						</div>

						<div>
							<h3 className="text-xs font-semibold text-slate-700 mb-2">
								Signal Ports & Sub-Block Interfaces ({selectedBlock.ports.length})
							</h3>
							<div className="overflow-x-auto border border-slate-200 rounded-lg">
								<table className="w-full text-left border-collapse text-xs">
									<thead>
										<tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
											<th className="py-2 px-3 font-medium">Port</th>
											<th className="py-2 px-2 font-medium">Dir</th>
											<th className="py-2 px-2 font-medium text-right">Bits</th>
											<th className="py-2 px-3 font-medium">Peer Block</th>
										</tr>
									</thead>
									<tbody className="divide-y divide-slate-100">
										{selectedBlock.ports.map((port) => {
											const peer = RTL_MODULE_BLOCKS.find(
												(b) => b.id === port.peerBlockId,
											);
											return (
												<tr key={port.name} className="hover:bg-slate-50/60">
													<td className="py-2 px-3 font-mono text-slate-900">
														<div>{port.name}</div>
														<div
															className={`text-[11px] font-sans ${busTextClass(port.bus)}`}
														>
															{port.protocol}
														</div>
													</td>
													<td className="py-2 px-2 font-mono text-slate-600">
														{port.direction}
													</td>
													<td className="py-2 px-2 text-right font-mono tabular-nums text-slate-800">
														{port.widthBits}b
													</td>
													<td className="py-2 px-3">
														{peer ? (
															<button
																type="button"
																onClick={() => setSelectedBlockId(peer.id)}
																className="text-blue-700 hover:underline font-medium cursor-pointer text-left"
															>
																{peer.shortName}
															</button>
														) : (
															<span className="text-slate-500">External</span>
														)}
													</td>
												</tr>
											);
										})}
									</tbody>
								</table>
							</div>
						</div>
					</div>
				</section>
			</div>

			{/* Searchable Cross-Repo RTL Module Directory */}
			<section
				aria-label="Indexed RTL module directory"
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-5 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
					<div className="flex items-center gap-2">
						<Layers className="w-4 h-4 text-slate-400" aria-hidden="true" />
						<h2 className="text-sm font-semibold text-slate-900">
							Indexed Cross-Repo RTL Modules ({filteredModules.length})
						</h2>
					</div>

					<div className="relative">
						<Search
							className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
							aria-hidden="true"
						/>
						<label htmlFor="rtl-module-search" className="sr-only">
							Search RTL modules or file paths
						</label>
						<input
							id="rtl-module-search"
							type="search"
							value={moduleQuery}
							onChange={(e) => setModuleQuery(e.target.value)}
							placeholder="Search RTL module, file, or function..."
							className="h-9 w-72 max-w-full pl-9 pr-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
						/>
					</div>
				</div>

				<div className="overflow-x-auto">
					<table className="w-full text-left border-collapse text-xs">
						<thead>
							<tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500">
								<th className="py-2.5 px-5 font-medium">Module</th>
								<th className="py-2.5 px-4 font-medium">Source File</th>
								<th className="py-2.5 px-4 font-medium text-right">Clock</th>
								<th className="py-2.5 px-4 font-medium text-right">Latency</th>
								<th className="py-2.5 px-5 font-medium">Summary</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-100">
							{filteredModules.map((mod) => {
								const isSelected = mod.id === selectedBlock.id;
								return (
									<tr
										key={mod.id}
										className={
											isSelected ? "bg-blue-50/50" : "hover:bg-slate-50/70"
										}
									>
										<td className="py-3 px-5 whitespace-nowrap">
											<button
												type="button"
												onClick={() => setSelectedBlockId(mod.id)}
												className="font-semibold text-slate-900 hover:text-blue-700 cursor-pointer"
											>
												{mod.name}
											</button>
										</td>
										<td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
											{mod.repoPath}
										</td>
										<td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
											{mod.clockGhz.toFixed(2)} GHz
										</td>
										<td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
											{mod.pipelineCycles} cycles
										</td>
										<td className="py-3 px-5 text-slate-600 max-w-md truncate">
											{mod.summary}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</section>
		</div>
	);
}
