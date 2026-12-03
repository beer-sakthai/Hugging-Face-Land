import { useMemo, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp } from "lucide-react";
import {
	calculateFuelingPlan,
	calculatePaceZones,
	COACHING_ARTICLES,
	computePlanProgress,
	formatPace,
	TRAINING_PLANS,
	type TrainingPlanId,
} from "../../lib/marathonEngine";
import { MARATHON_MEDIA } from "./mediaAssets";
import { ResilientMedia } from "./ResilientMedia";

interface TrainingAdviceViewProps {
	completedWeeksByPlan: Record<TrainingPlanId, number[]>;
	onToggleWeek: (
		planId: TrainingPlanId,
		week: number,
		completed: boolean,
	) => Promise<void>;
}

export function TrainingAdviceView({
	completedWeeksByPlan,
	onToggleWeek,
}: TrainingAdviceViewProps) {
	const [goalHours, setGoalHours] = useState(3);
	const [goalMinutes, setGoalMinutes] = useState(30);
	const [goalSeconds, setGoalSeconds] = useState(0);
	const [paceUnit, setPaceUnit] = useState<"mi" | "km">("mi");
	const [bodyWeightKg, setBodyWeightKg] = useState(68);
	const [carbsPerHour, setCarbsPerHour] = useState(70);

	const [selectedPlanId, setSelectedPlanId] =
		useState<TrainingPlanId>("sub-330");
	const [phaseFilter, setPhaseFilter] = useState<
		"All" | "Base" | "Build" | "Peak" | "Taper"
	>("All");
	const [expandedArticleId, setExpandedArticleId] = useState<string>(
		COACHING_ARTICLES[0].id,
	);

	const paceResult = useMemo(
		() => calculatePaceZones(goalHours, goalMinutes, goalSeconds),
		[goalHours, goalMinutes, goalSeconds],
	);

	const fuelingResult = useMemo(
		() =>
			calculateFuelingPlan(
				paceResult.goalTotalSeconds,
				bodyWeightKg,
				carbsPerHour,
			),
		[paceResult.goalTotalSeconds, bodyWeightKg, carbsPerHour],
	);

	const activePlan =
		TRAINING_PLANS.find((p) => p.id === selectedPlanId) ?? TRAINING_PLANS[0];
	const completedWeeks = useMemo(
		() => completedWeeksByPlan[activePlan.id] ?? [],
		[completedWeeksByPlan, activePlan.id],
	);
	const completedSet = useMemo(() => new Set(completedWeeks), [completedWeeks]);
	const progress = useMemo(
		() => computePlanProgress(activePlan, completedWeeks),
		[activePlan, completedWeeks],
	);

	const visibleWeeks =
		phaseFilter === "All"
			? activePlan.weeks
			: activePlan.weeks.filter((w) => w.phase === phaseFilter);

	return (
		<div className="space-y-10">
			{/* Editorial Intro Split */}
			<section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
				<div className="lg:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
					<div className="space-y-3">
						<p className="text-xs font-medium text-[#D9381E]">
							Training Advice · Pacing, Fueling &amp; 16-Week Plans
						</p>
						<h1 className="text-[clamp(1.85rem,3vw,2.65rem)] leading-tight font-semibold tracking-tight text-[#11161D]">
							Dial in your marathon paces, fueling clock, and weekly build.
						</h1>
						<p className="text-sm sm:text-base text-[#4E5A68] max-w-[58ch] leading-relaxed">
							Calculate physiologically grounded training zones from your target
							finish time, plan race-day carbohydrates and fluids, and check off
							each week across four structured 16-week marathon blocks.
						</p>
					</div>

					<div className="mt-6 pt-5 border-t border-[#EFF2F6] grid grid-cols-3 gap-4">
						<div>
							<p className="text-xs text-[#6C7886]">Current Goal</p>
							<p className="font-mono text-lg font-semibold text-[#11161D] tabular-nums">
								{paceResult.goalFormatted}
							</p>
						</div>
						<div>
							<p className="text-xs text-[#6C7886]">Marathon Pace</p>
							<p className="font-mono text-lg font-semibold text-[#D9381E] tabular-nums">
								{paceUnit === "mi"
									? `${paceResult.pacePerMileLabel} /mi`
									: `${paceResult.pacePerKmLabel} /km`}
							</p>
						</div>
						<div>
							<p className="text-xs text-[#6C7886]">Active Plan</p>
							<p className="font-mono text-lg font-semibold text-[#15803D] tabular-nums">
								{progress.completedCount}/{progress.totalWeeks} wks
							</p>
						</div>
					</div>
				</div>

				<div className="lg:col-span-5">
					<ResilientMedia
						src={MARATHON_MEDIA.trackIntervals}
						alt="Distance runners performing sunrise interval repeats on a red running track"
						caption="Threshold tempos & aerobic base discipline"
						className="rounded-2xl border border-[#E2E7EE] aspect-[4/3] lg:aspect-auto lg:h-full min-h-[220px]"
					/>
				</div>
			</section>

			{/* Interactive Pace & Fueling Calculator */}
			<section
				aria-labelledby="calculator-heading"
				className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start"
			>
				{/* Left: Pace & Splits Calculator */}
				<div className="xl:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-6 sm:p-7 space-y-6">
					<div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
						<div>
							<h2
								id="calculator-heading"
								className="text-xl font-semibold text-[#11161D]"
							>
								Marathon Pace &amp; Training Zones
							</h2>
							<p className="text-xs text-[#6C7886] mt-0.5">
								Enter your goal marathon finish time to derive splits and training paces.
							</p>
						</div>

						<div
							role="group"
							aria-label="Pace display unit"
							className="inline-flex items-center p-1 bg-[#EFF2F6] rounded-lg self-start"
						>
							<button
								type="button"
								onClick={() => setPaceUnit("mi")}
								className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
									paceUnit === "mi"
										? "bg-white text-[#11161D] shadow-xs"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								min / mi
							</button>
							<button
								type="button"
								onClick={() => setPaceUnit("km")}
								className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
									paceUnit === "km"
										? "bg-white text-[#11161D] shadow-xs"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								min / km
							</button>
						</div>
					</div>

					{/* Goal Time Inputs */}
					<div className="grid grid-cols-3 gap-4">
						<div>
							<label
								htmlFor="calc-hours"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Hours (2–7)
							</label>
							<input
								id="calc-hours"
								type="number"
								min={2}
								max={7}
								value={goalHours}
								onChange={(e) => setGoalHours(Number(e.target.value) || 2)}
								className="w-full px-3.5 py-2 font-mono text-base font-semibold tabular-nums bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="calc-minutes"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Minutes (0–59)
							</label>
							<input
								id="calc-minutes"
								type="number"
								min={0}
								max={59}
								value={goalMinutes}
								onChange={(e) =>
									setGoalMinutes(
										Math.max(0, Math.min(59, Number(e.target.value) || 0)),
									)
								}
								className="w-full px-3.5 py-2 font-mono text-base font-semibold tabular-nums bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="calc-seconds"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Seconds (0–59)
							</label>
							<input
								id="calc-seconds"
								type="number"
								min={0}
								max={59}
								value={goalSeconds}
								onChange={(e) =>
									setGoalSeconds(
										Math.max(0, Math.min(59, Number(e.target.value) || 0)),
									)
								}
								className="w-full px-3.5 py-2 font-mono text-base font-semibold tabular-nums bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
					</div>

					{/* Projected Splits Strip */}
					<div className="grid grid-cols-2 sm:grid-cols-5 gap-3 py-4 border-y border-[#EFF2F6]">
						{paceResult.splits.map((split) => (
							<div key={split.label}>
								<p className="text-[11px] text-[#6C7886]">{split.label}</p>
								<p className="font-mono text-sm font-semibold text-[#11161D] tabular-nums mt-0.5">
									{split.elapsedFormatted}
								</p>
							</div>
						))}
					</div>

					{/* 5 Physiological Training Zones */}
					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-[#E2E7EE] text-xs font-semibold text-[#6C7886]">
									<th className="py-2.5 pr-3">Training Zone</th>
									<th className="py-2.5 px-3">Effort</th>
									<th className="py-2.5 pl-3 text-right">
										Target Pace ({paceUnit === "mi" ? "/mi" : "/km"})
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#EFF2F6] text-sm">
								{paceResult.zones.map((zone) => {
									const fast =
										paceUnit === "mi"
											? formatPace(zone.minPerMileSec)
											: formatPace(zone.minPerKmSec);
									const slow =
										paceUnit === "mi"
											? formatPace(zone.maxPerMileSec)
											: formatPace(zone.maxPerKmSec);
									return (
										<tr key={zone.id} className="hover:bg-[#F7F8FA]">
											<td className="py-3 pr-3">
												<p className="font-semibold text-[#11161D]">
													{zone.name}
												</p>
												<p className="text-xs text-[#6C7886] mt-0.5">
													{zone.purpose}
												</p>
											</td>
											<td className="py-3 px-3 text-xs text-[#4E5A68] whitespace-nowrap font-mono tabular-nums">
												{zone.percentEffort}
											</td>
											<td className="py-3 pl-3 text-right font-mono font-semibold text-[#11161D] whitespace-nowrap tabular-nums">
												{fast} – {slow}
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</div>

				{/* Right: Fueling & Hydration Planner */}
				<div className="xl:col-span-5 bg-white border border-[#E2E7EE] rounded-2xl p-6 sm:p-7 space-y-6">
					<div>
						<h2 className="text-xl font-semibold text-[#11161D]">
							Race-Day Fueling Planner
						</h2>
						<p className="text-xs text-[#6C7886] mt-0.5">
							Synced to your{" "}
							<span className="font-mono font-semibold text-[#11161D] tabular-nums">
								{paceResult.goalFormatted}
							</span>{" "}
							goal finish duration.
						</p>
					</div>

					<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
						<div>
							<label
								htmlFor="fuel-weight"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Body Weight (kg):{" "}
								<span className="font-mono font-semibold text-[#11161D] tabular-nums">
									{bodyWeightKg} kg
								</span>
							</label>
							<input
								id="fuel-weight"
								type="range"
								min={48}
								max={105}
								value={bodyWeightKg}
								onChange={(e) => setBodyWeightKg(Number(e.target.value))}
								className="w-full accent-[#D9381E]"
							/>
						</div>
						<div>
							<label
								htmlFor="fuel-carbs"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Carb Target:{" "}
								<span className="font-mono font-semibold text-[#11161D] tabular-nums">
									{carbsPerHour} g/hr
								</span>
							</label>
							<input
								id="fuel-carbs"
								type="range"
								min={50}
								max={90}
								step={5}
								value={carbsPerHour}
								onChange={(e) => setCarbsPerHour(Number(e.target.value))}
								className="w-full accent-[#D9381E]"
							/>
						</div>
					</div>

					<div className="grid grid-cols-2 gap-4 py-4 border-y border-[#EFF2F6]">
						<div>
							<p className="text-xs text-[#6C7886]">25g Gels Needed</p>
							<p className="font-mono text-2xl font-semibold text-[#11161D] tabular-nums mt-0.5">
								{fuelingResult.gelsNeeded} gels
							</p>
							<p className="text-xs text-[#4E5A68] font-mono tabular-nums">
								{fuelingResult.totalCarbsGrams} g total carbs
							</p>
						</div>
						<div>
							<p className="text-xs text-[#6C7886]">Gel Cadence</p>
							<p className="font-mono text-2xl font-semibold text-[#D9381E] tabular-nums mt-0.5">
								Every {fuelingResult.gelIntervalMinutes}m
							</p>
							<p className="text-xs text-[#4E5A68] font-mono tabular-nums">
								{fuelingResult.fluidMlPerHour} ml/hr ·{" "}
								{fuelingResult.sodiumMgPerHour} mg Na
							</p>
						</div>
					</div>

					<ol className="space-y-3">
						{fuelingResult.milestones.map((step) => (
							<li
								key={step.mile}
								className="flex items-start justify-between gap-3 text-sm pb-3 border-b border-[#EFF2F6] last:border-b-0 last:pb-0"
							>
								<div className="space-y-0.5">
									<p className="font-semibold text-[#11161D] text-xs">
										{step.mile}{" "}
										<span className="text-[#6C7886] font-normal">
											· {step.timing}
										</span>
									</p>
									<p className="text-xs text-[#4E5A68] leading-relaxed">
										{step.action}
									</p>
								</div>
							</li>
						))}
					</ol>
				</div>
			</section>

			{/* 16-Week Marathon Plans Section */}
			<section aria-labelledby="plans-heading" className="space-y-5">
				<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
					<div>
						<h2
							id="plans-heading"
							className="text-2xl font-semibold tracking-tight text-[#11161D]"
						>
							16-Week Marathon Training Plans
						</h2>
						<p className="text-sm text-[#4E5A68] mt-1">
							Select your goal tier and check off completed weeks as your build progresses.
						</p>
					</div>

					<div
						role="group"
						aria-label="Select marathon training plan"
						className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F6] rounded-xl"
					>
						{TRAINING_PLANS.map((plan) => (
							<button
								key={plan.id}
								type="button"
								onClick={() => setSelectedPlanId(plan.id)}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									selectedPlanId === plan.id
										? "bg-white text-[#11161D] shadow-xs font-semibold"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								{plan.name.split(" — ")[0].split(" (")[0]}
							</button>
						))}
					</div>
				</div>

				<div className="bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-5">
					<div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-[#EFF2F6]">
						<div className="space-y-1">
							<h3 className="text-lg font-semibold text-[#11161D]">
								{activePlan.name}
							</h3>
							<p className="text-xs text-[#6C7886]">
								{activePlan.audience} · Peak{" "}
								<span className="font-mono font-semibold text-[#11161D] tabular-nums">
									{activePlan.peakMileage} mi/wk
								</span>{" "}
								·{" "}
								<span className="font-mono font-semibold text-[#11161D] tabular-nums">
									{activePlan.daysPerWeek} days/wk
								</span>
							</p>
							<p className="text-sm text-[#4E5A68] max-w-[68ch]">
								{activePlan.summary}
							</p>
						</div>

						<div className="md:w-64 shrink-0 space-y-2">
							<div className="flex items-center justify-between text-xs">
								<span className="font-medium text-[#4E5A68]">
									Block Completion
								</span>
								<span className="font-mono font-semibold text-[#11161D] tabular-nums">
									{progress.percentComplete}% ({progress.completedCount}/
									{progress.totalWeeks})
								</span>
							</div>
							<div className="h-2 w-full rounded-full bg-[#EFF2F6] overflow-hidden">
								<div
									className="h-full bg-[#15803D] transition-all duration-200"
									style={{ width: `${progress.percentComplete}%` }}
								/>
							</div>
							<p className="text-[11px] text-[#6C7886] font-mono tabular-nums">
								{progress.completedMiles} / {progress.totalPlanMiles} total plan
								miles logged
							</p>
						</div>
					</div>

					{/* Phase Filter */}
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div
							role="group"
							aria-label="Filter training weeks by phase"
							className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F6] rounded-lg"
						>
							{(["All", "Base", "Build", "Peak", "Taper"] as const).map(
								(phase) => (
									<button
										key={phase}
										type="button"
										onClick={() => setPhaseFilter(phase)}
										className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
											phaseFilter === phase
												? "bg-white text-[#11161D] shadow-xs font-semibold"
												: "text-[#4E5A68] hover:text-[#11161D]"
										}`}
									>
										{phase}
									</button>
								),
							)}
						</div>
						<p className="text-xs text-[#6C7886]">
							Check off weeks as you complete your Sunday long run.
						</p>
					</div>

					<div className="overflow-x-auto">
						<table className="w-full text-left border-collapse">
							<thead>
								<tr className="border-b border-[#E2E7EE] text-xs font-semibold text-[#6C7886]">
									<th className="py-2.5 pr-3">Done</th>
									<th className="py-2.5 px-3">Week</th>
									<th className="py-2.5 px-3">Volume</th>
									<th className="py-2.5 px-3">Midweek Key</th>
									<th className="py-2.5 px-3">Tempo / MP</th>
									<th className="py-2.5 pl-3">Weekend Long Run</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-[#EFF2F6] text-sm">
								{visibleWeeks.map((week) => {
									const done = completedSet.has(week.week);
									return (
										<tr
											key={week.week}
											className={done ? "bg-[#F6FBF7]" : "hover:bg-[#F7F8FA]"}
										>
											<td className="py-3.5 pr-3 align-top">
												<input
													type="checkbox"
													aria-label={`Mark Week ${week.week} of ${activePlan.name} completed`}
													checked={done}
													onChange={(e) =>
														void onToggleWeek(
															activePlan.id,
															week.week,
															e.target.checked,
														)
													}
													className="w-4 h-4 mt-0.5 accent-[#15803D] cursor-pointer"
												/>
											</td>
											<td className="py-3.5 px-3 align-top whitespace-nowrap">
												<p className="font-mono font-semibold text-[#11161D] tabular-nums">
													Week {week.week}
												</p>
												<p className="text-xs text-[#6C7886]">{week.phase}</p>
											</td>
											<td className="py-3.5 px-3 align-top font-mono font-semibold text-[#11161D] whitespace-nowrap tabular-nums">
												{week.totalMiles} mi
											</td>
											<td className="py-3.5 px-3 align-top text-[#35404E]">
												{week.keyMidweek}
											</td>
											<td className="py-3.5 px-3 align-top text-[#35404E]">
												{week.tempoSession}
											</td>
											<td className="py-3.5 pl-3 align-top">
												<p className="font-semibold text-[#11161D]">
													{week.longRun}
												</p>
												<p className="text-xs text-[#6C7886] mt-0.5">
													{week.coachNote}
												</p>
											</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				</div>
			</section>

			{/* Curated Coaching Advice Briefs */}
			<section aria-labelledby="coaching-guides-heading" className="space-y-5">
				<div>
					<h2
						id="coaching-guides-heading"
						className="text-2xl font-semibold tracking-tight text-[#11161D]"
					>
						Coaching Advice &amp; Race Execution Guides
					</h2>
					<p className="text-sm text-[#4E5A68] mt-1">
						Evidence-backed principles for pacing, carbohydrate fueling, tapering, and staying healthy through peak mileage.
					</p>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-5">
					{COACHING_ARTICLES.map((article) => {
						const expanded = expandedArticleId === article.id;
						return (
							<article
								key={article.id}
								className="bg-white border border-[#E2E7EE] rounded-2xl p-6 space-y-3.5"
							>
								<div className="flex items-center justify-between gap-2 text-xs text-[#6C7886]">
									<span>
										<strong className="font-medium text-[#D9381E]">
											{article.topic}
										</strong>{" "}
										· {article.readMinutes} min read
									</span>
								</div>

								<h3 className="text-lg font-semibold text-[#11161D] leading-snug">
									{article.title}
								</h3>

								<p className="text-sm text-[#4E5A68] leading-relaxed">
									{article.summary}
								</p>

								<button
									type="button"
									aria-expanded={expanded}
									onClick={() =>
										setExpandedArticleId(expanded ? "" : article.id)
									}
									className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#11161D] hover:text-[#D9381E] cursor-pointer"
								>
									<span>
										{expanded ? "Hide Coaching Protocol" : "Read Key Takeaways & Drill"}
									</span>
									{expanded ? (
										<ChevronUp className="w-4 h-4" aria-hidden="true" />
									) : (
										<ChevronDown className="w-4 h-4" aria-hidden="true" />
									)}
								</button>

								{expanded && (
									<div className="pt-3 border-t border-[#EFF2F6] space-y-3">
										<ul className="space-y-2">
											{article.keyTakeaways.map((point) => (
												<li
													key={point}
													className="flex items-start gap-2 text-xs sm:text-sm text-[#35404E]"
												>
													<CheckCircle2
														className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5"
														aria-hidden="true"
													/>
													<span>{point}</span>
												</li>
											))}
										</ul>
										<p className="text-xs text-[#11161D] bg-[#F7F8FA] rounded-xl p-3.5 leading-relaxed">
											{article.protocol}
										</p>
									</div>
								)}
							</article>
						);
					})}
				</div>
			</section>
		</div>
	);
}
