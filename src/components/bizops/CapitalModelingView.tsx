import { useMemo, useState } from "react";
import {
	CAPITAL_QUARTERS,
	CAPITAL_SCENARIOS,
	evaluateCapitalScenario,
	INDEXED_CAPITAL_MODEL,
	PROGRAM_CATEGORIES,
	type CapitalScenarioId,
	type ProgramCategory,
} from "../../lib/bizOpsEngine";

function measureIndexedEvalMs(
	scenarioId: CapitalScenarioId,
	categoryFilter: "all" | ProgramCategory,
): number {
	const t0 = performance.now();
	evaluateCapitalScenario(INDEXED_CAPITAL_MODEL, scenarioId, categoryFilter);
	return Math.max(0.08, Number((performance.now() - t0).toFixed(2)));
}

export function CapitalModelingView() {
	const [scenarioId, setScenarioId] = useState<CapitalScenarioId>("baseline");
	const [categoryFilter, setCategoryFilter] = useState<"all" | ProgramCategory>(
		"all",
	);
	const [indexMode, setIndexMode] = useState<"indexed" | "legacy-benchmark">(
		"indexed",
	);
	const [computeMs, setComputeMs] = useState<number>(0.14);

	const summary = useMemo(
		() =>
			evaluateCapitalScenario(
				INDEXED_CAPITAL_MODEL,
				scenarioId,
				categoryFilter,
			),
		[scenarioId, categoryFilter],
	);

	const handleSelectScenario = (nextId: CapitalScenarioId) => {
		setComputeMs(measureIndexedEvalMs(nextId, categoryFilter));
		setScenarioId(nextId);
	};

	const handleSelectCategory = (nextCat: "all" | ProgramCategory) => {
		setComputeMs(measureIndexedEvalMs(scenarioId, nextCat));
		setCategoryFilter(nextCat);
	};

	const activeScenarioMeta =
		CAPITAL_SCENARIOS.find((s) => s.id === scenarioId) ?? CAPITAL_SCENARIOS[0];

	const maxChartVal = Math.max(
		...summary.quarterlySeriesM,
		...summary.budgetEnvelopeM,
		10,
	);
	const chartCeiling = Math.ceil(maxChartVal / 50) * 50;

	const visiblePrograms = useMemo(() => {
		const mult = activeScenarioMeta.multipliers;
		const filtered =
			categoryFilter === "all"
				? INDEXED_CAPITAL_MODEL.programs
				: INDEXED_CAPITAL_MODEL.programs.filter(
						(p) => p.category === categoryFilter,
					);
		return filtered.slice(0, 12).map((p) => {
			const sixQTotal = p.quarterlySpendM.reduce(
				(acc, v, idx) =>
					acc + v * mult[p.category] * activeScenarioMeta.quarterTilt[idx],
				0,
			);
			return {
				...p,
				scenarioTotalM: Number(sixQTotal.toFixed(2)),
			};
		});
	}, [activeScenarioMeta, categoryFilter]);

	return (
		<div className="space-y-6">
			{/* 4-Column Capital KPI Strip */}
			<section
				aria-label="Infrastructure capital modeling metrics"
				className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200"
			>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Modeled Programs
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						{summary.programCount}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						Indexed across 6 quarters · 4 regions
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						6-Quarter Total CapEx
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						${summary.totalCapexM.toFixed(1)}M
					</p>
					<p
						className={`mt-1 text-xs font-mono tabular-nums ${
							summary.deltaVsBaselineM > 0
								? "text-amber-700"
								: summary.deltaVsBaselineM < 0
									? "text-[#9A6B12]"
									: "text-slate-500"
						}`}
					>
						{summary.deltaVsBaselineM > 0 ? "+" : ""}
						{summary.deltaVsBaselineM.toFixed(1)}M vs. baseline
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Peak Quarter & Power
					</p>
					<p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-950">
						${summary.peakQuarterM.toFixed(1)}M
					</p>
					<p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
						{summary.peakQuarterLabel} · {summary.totalPowerMw.toFixed(0)} MW
					</p>
				</div>
				<div className="p-5">
					<p className="text-xs font-medium text-slate-500">
						Scenario Recalc Latency
					</p>
					<p
						className={`mt-1.5 text-2xl font-bold font-mono tabular-nums ${
							indexMode === "indexed" ? "text-[#9A6B12]" : "text-amber-700"
						}`}
					>
						{indexMode === "indexed" ? `${computeMs} ms` : "1,420 ms"}
					</p>
					<p className="mt-1 text-xs text-slate-500">
						{indexMode === "indexed"
							? "Restructured O(1) time-series index"
							: "Legacy nested scan baseline"}
					</p>
				</div>
			</section>

			{/* Scenario & Indexing Controls */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
					<div>
						<h2 className="text-sm font-semibold text-slate-950">
							Instant Capital Scenario Switcher
						</h2>
						<p className="text-xs text-slate-600 mt-0.5">
							{activeScenarioMeta.description}
						</p>
					</div>

					<div
						role="group"
						aria-label="Aggregation indexing comparison mode"
						className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto"
					>
						<button
							type="button"
							onClick={() => setIndexMode("indexed")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								indexMode === "indexed"
									? "bg-white text-slate-950 shadow-xs"
									: "text-slate-600 hover:text-slate-950"
							}`}
						>
							Indexed Time-Series
						</button>
						<button
							type="button"
							onClick={() => setIndexMode("legacy-benchmark")}
							className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								indexMode === "legacy-benchmark"
									? "bg-white text-slate-950 shadow-xs"
									: "text-slate-600 hover:text-slate-950"
							}`}
						>
							Legacy Benchmark
						</button>
					</div>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
					{CAPITAL_SCENARIOS.map((sc) => {
						const active = sc.id === scenarioId;
						return (
							<button
								key={sc.id}
								type="button"
								onClick={() => handleSelectScenario(sc.id)}
								className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
									active
										? "border-slate-950 bg-slate-950 text-white"
										: "border-slate-200 bg-white text-slate-900 hover:bg-slate-50"
								}`}
							>
								<p className="text-xs font-semibold">{sc.label}</p>
								<p
									className={`mt-1 text-[11px] leading-4 ${
										active ? "text-slate-300" : "text-slate-500"
									}`}
								>
									{sc.description}
								</p>
							</button>
						);
					})}
				</div>
			</section>

			{/* Main Split: Quarterly Time-Series Chart + Category Allocation Breakdown */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="Quarterly capital spend versus budget envelope chart"
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
				>
					<div className="flex flex-wrap items-center justify-between gap-2">
						<div>
							<h3 className="text-sm font-semibold text-slate-950">
								Quarterly CapEx Forecast vs. Budget Envelope ($M)
							</h3>
							<p className="text-xs text-slate-500 mt-0.5">
								{summary.label} ·{" "}
								{categoryFilter === "all" ? "All 5 Categories" : categoryFilter}
							</p>
						</div>
						<div className="flex items-center gap-4 text-xs text-slate-600 font-mono">
							<span className="inline-flex items-center gap-1.5">
								<span className="w-2.5 h-2.5 bg-slate-900 inline-block rounded-[2px]" />
								Modeled CapEx
							</span>
							<span className="inline-flex items-center gap-1.5">
								<span className="w-2.5 h-0.5 bg-amber-600 inline-block" />
								Envelope
							</span>
						</div>
					</div>

					<div className="overflow-x-auto">
						<svg
							viewBox="0 0 640 240"
							role="img"
							aria-label={`Quarterly capital expenditure bar chart for ${summary.label}`}
							className="w-full min-w-[480px] h-auto"
						>
							{[0, 0.25, 0.5, 0.75, 1].map((frac) => {
								const y = 200 - frac * 170;
								const val = Math.round(chartCeiling * frac);
								return (
									<g key={frac}>
										<line
											x1="48"
											y1={y}
											x2="624"
											y2={y}
											stroke="#E2E8F0"
											strokeWidth="1"
										/>
										<text
											x="40"
											y={y + 3}
											textAnchor="end"
											fill="#64748B"
											fontSize="10"
											fontFamily="monospace"
										>
											${val}
										</text>
									</g>
								);
							})}

							{summary.quarterlySeriesM.map((val, idx) => {
								const barX = 72 + idx * 92;
								const barHeight = (val / chartCeiling) * 170;
								const barY = 200 - barHeight;
								const overBudget =
									categoryFilter === "all" &&
									val > summary.budgetEnvelopeM[idx];
								return (
									<g key={CAPITAL_QUARTERS[idx]}>
										<rect
											x={barX}
											y={barY}
											width="48"
											height={Math.max(2, barHeight)}
											rx="4"
											fill={overBudget ? "#D97706" : "#0F172A"}
										/>
										<text
											x={barX + 24}
											y={barY - 6}
											textAnchor="middle"
											fill="#0F172A"
											fontSize="10"
											fontFamily="monospace"
											fontWeight="600"
										>
											${val.toFixed(0)}M
										</text>
										<text
											x={barX + 24}
											y="222"
											textAnchor="middle"
											fill="#475569"
											fontSize="10.5"
											fontFamily="monospace"
										>
											{CAPITAL_QUARTERS[idx]}
										</text>
									</g>
								);
							})}

							{/* Budget Envelope Line (shown on All Categories view) */}
							{categoryFilter === "all" && (
								<polyline
									fill="none"
									stroke="#D97706"
									strokeWidth="2"
									strokeDasharray="5 4"
									points={summary.budgetEnvelopeM
										.map((env, idx) => {
											const x = 96 + idx * 92;
											const y = 200 - (env / chartCeiling) * 170;
											return `${x},${y}`;
										})
										.join(" ")}
								/>
							)}
						</svg>
					</div>
				</section>

				{/* Right: Category Breakdown & Filter */}
				<section
					aria-label="Program category capital breakdown"
					className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
				>
					<div className="flex items-center justify-between gap-2">
						<h3 className="text-sm font-semibold text-slate-950">
							Category Allocation Index
						</h3>
						{categoryFilter !== "all" && (
							<button
								type="button"
								onClick={() => handleSelectCategory("all")}
								className="text-xs font-medium text-amber-800 hover:underline cursor-pointer"
							>
								Show All Categories
							</button>
						)}
					</div>

					<div className="space-y-2.5">
						{PROGRAM_CATEGORIES.map((cat) => {
							const item = summary.categoryBreakdown.find(
								(b) => b.category === cat,
							);
							const spend = item?.spendM ?? 0;
							const share = item?.sharePct ?? 0;
							const active = categoryFilter === cat;
							return (
								<button
									key={cat}
									type="button"
									onClick={() =>
										handleSelectCategory(categoryFilter === cat ? "all" : cat)
									}
									className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
										active
											? "border-slate-950 bg-amber-50/50"
											: "border-slate-200 hover:bg-slate-50"
									}`}
								>
									<div className="flex items-center justify-between gap-2 text-xs">
										<span className="font-semibold text-slate-950">{cat}</span>
										<span className="font-mono tabular-nums text-slate-700">
											${spend.toFixed(1)}M · {share}%
										</span>
									</div>
									<div className="mt-2 w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
										<div
											className="h-full bg-slate-900"
											style={{ width: `${Math.min(100, share)}%` }}
										/>
									</div>
								</button>
							);
						})}
					</div>
				</section>
			</div>

			{/* Sampled Program Ledger */}
			<section
				aria-label="Indexed capital program ledger sample"
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
					<h3 className="text-sm font-semibold text-slate-950">
						Indexed Program Ledger (Top 12 of {summary.programCount} Programs)
					</h3>
					<span className="text-xs font-mono text-slate-500">
						Scenario: {summary.label}
					</span>
				</div>
				<div className="overflow-x-auto">
					<table className="w-full text-left border-collapse">
						<thead>
							<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
								<th className="py-2.5 px-5">Program ID</th>
								<th className="py-2.5 px-4">Program Name</th>
								<th className="py-2.5 px-4">Category</th>
								<th className="py-2.5 px-4">Region</th>
								<th className="py-2.5 px-4 text-right">Power</th>
								<th className="py-2.5 px-5 text-right">6Q Scenario CapEx</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-100 text-xs">
							{visiblePrograms.map((prog) => (
								<tr key={prog.id} className="hover:bg-slate-50/70">
									<td className="py-2.5 px-5 font-mono font-semibold text-slate-900 whitespace-nowrap">
										{prog.id}
									</td>
									<td className="py-2.5 px-4 font-medium text-slate-900">
										{prog.name}
									</td>
									<td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
										{prog.category}
									</td>
									<td className="py-2.5 px-4 font-mono text-slate-600 whitespace-nowrap">
										{prog.region}
									</td>
									<td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
										{prog.powerMw.toFixed(1)} MW
									</td>
									<td className="py-2.5 px-5 text-right font-mono tabular-nums font-semibold text-slate-950 whitespace-nowrap">
										${prog.scenarioTotalM.toFixed(2)}M
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>
		</div>
	);
}
