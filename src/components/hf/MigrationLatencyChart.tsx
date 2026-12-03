import { useMemo } from "react";
import {
	Bar,
	BarChart,
	CartesianGrid,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import {
	getActiveLatencyMs,
	type DashboardWidgetRecord,
	type MigrationStage,
} from "../../lib/dashboardMigrationEngine";

interface MigrationLatencyChartProps {
	records: DashboardWidgetRecord[];
	stage: MigrationStage;
}

const SHORT_WIDGET_LABELS: Record<string, string> = {
	"wdg-inference-slo": "Inference",
	"wdg-eval-leaderboard": "Evaluation",
	"wdg-gpu-quota": "Billing",
	"wdg-spaces-coldstart": "Spaces",
	"wdg-card-compliance": "Governance",
	"wdg-dataset-viewer": "Datasets",
};

export function MigrationLatencyChart({
	records,
	stage,
}: MigrationLatencyChartProps) {
	const chartData = useMemo(
		() =>
			records.map((rec) => ({
				shortName: SHORT_WIDGET_LABELS[rec.id] ?? rec.domain,
				widgetName: rec.widgetName,
				legacyMs: rec.legacyLatencyMs,
				activeMs: getActiveLatencyMs(rec, stage),
			})),
		[records, stage],
	);

	const activeLabel =
		stage === "legacy-v1"
			? "Active (Legacy REST v1)"
			: stage === "dual-write"
				? "Active (Dual-Write Bridge)"
				: "Active (Stream v2)";

	return (
		<section
			aria-label="Backend latency comparison across dashboard widgets"
			className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl p-5 flex flex-col"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[var(--border-clover)]">
				<div>
					<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
						Widget Response Latency by Pipeline Source
					</h2>
					<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
						Comparing deprecated REST v1 baseline against the live active adapter (ms, lower is faster)
					</p>
				</div>
				<div className="flex items-center gap-4 text-xs text-[var(--accent-silver-muted)]">
					<span className="inline-flex items-center gap-1.5">
						<span
							className="inline-block w-2.5 h-2.5 rounded-xs bg-[#c8703f]"
							aria-hidden="true"
						/>
						Legacy REST v1
					</span>
					<span className="inline-flex items-center gap-1.5">
						<span
							className="inline-block w-2.5 h-2.5 rounded-xs bg-[#f5d887]"
							aria-hidden="true"
						/>
						{activeLabel}
					</span>
				</div>
			</div>

			<div className="h-[250px] w-full pt-4">
				<ResponsiveContainer width="100%" height="100%">
					<BarChart
						data={chartData}
						margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
						barGap={6}
					>
						<CartesianGrid
							stroke="rgba(217, 167, 62, 0.14)"
							strokeDasharray="3 3"
							vertical={false}
						/>
						<XAxis
							dataKey="shortName"
							stroke="#a9b1bc"
							tick={{ fill: "#a9b1bc", fontSize: 11 }}
							axisLine={{ stroke: "rgba(217, 167, 62, 0.24)" }}
							tickLine={false}
						/>
						<YAxis
							width={56}
							stroke="#a9b1bc"
							tick={{ fill: "#a9b1bc", fontSize: 11 }}
							axisLine={false}
							tickLine={false}
							unit=" ms"
						/>
						<Tooltip
							cursor={{ fill: "rgba(217, 167, 62, 0.08)" }}
							contentStyle={{
								backgroundColor: "#0a0908",
								border: "1px solid rgba(217, 167, 62, 0.44)",
								borderRadius: "8px",
								color: "#e8ecf2",
								fontSize: "12px",
							}}
							labelFormatter={(_label, payload) =>
								(payload?.[0]?.payload as { widgetName?: string } | undefined)
									?.widgetName ?? ""
							}
						/>
						<Bar
							dataKey="legacyMs"
							name="Legacy REST v1 (ms)"
							fill="#c8703f"
							radius={[3, 3, 0, 0]}
							maxBarSize={26}
						/>
						<Bar
							dataKey="activeMs"
							name={`${activeLabel} (ms)`}
							fill="#f5d887"
							radius={[3, 3, 0, 0]}
							maxBarSize={26}
						/>
					</BarChart>
				</ResponsiveContainer>
			</div>
		</section>
	);
}
