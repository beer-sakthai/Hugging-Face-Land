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
			? "Current (Old Feed v1)"
			: stage === "dual-write"
				? "Current (Test Mode)"
				: "Current (New Stream v2)";

	return (
		<section
			aria-label="Card speed comparison across data feeds"
			className="bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] rounded-xl p-5 flex flex-col"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[var(--border-clover)]">
				<div>
					<h2 className="text-sm font-semibold text-[var(--accent-silver)]">
						Card Speed: Old Feed vs. Current Feed
					</h2>
					<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
						Compare how fast each dashboard card loads (lower ms means faster)
					</p>
				</div>
				<div className="flex items-center gap-4 text-xs text-[var(--accent-silver-muted)]">
					<span className="inline-flex items-center gap-1.5">
						<span
							className="inline-block w-2.5 h-2.5 rounded-xs bg-[var(--accent-copper-rich)]"
							aria-hidden="true"
						/>
						Old Feed (v1)
					</span>
					<span className="inline-flex items-center gap-1.5">
						<span
							className="inline-block w-2.5 h-2.5 rounded-xs bg-[var(--chart-gold)]"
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
							stroke="var(--chart-grid)"
							strokeDasharray="3 3"
							vertical={false}
						/>
						<XAxis
							dataKey="shortName"
							stroke="var(--accent-silver-muted)"
							tick={{ fill: "var(--accent-silver-muted)", fontSize: 11 }}
							axisLine={{ stroke: "var(--border-clover)" }}
							tickLine={false}
						/>
						<YAxis
							width={56}
							stroke="var(--accent-silver-muted)"
							tick={{ fill: "var(--accent-silver-muted)", fontSize: 11 }}
							axisLine={false}
							tickLine={false}
							unit=" ms"
						/>
						<Tooltip
							cursor={{ fill: "var(--chart-grid)" }}
							contentStyle={{
								backgroundColor: "var(--surface-popover)",
								border: "1px solid var(--border-clover-strong)",
								borderRadius: "8px",
								color: "var(--accent-silver)",
								fontSize: "12px",
							}}
							labelFormatter={(_label, payload) =>
								(payload?.[0]?.payload as { widgetName?: string } | undefined)
									?.widgetName ?? ""
							}
						/>
						<Bar
							dataKey="legacyMs"
							name="Old Feed v1 (ms)"
							fill="var(--accent-copper-rich)"
							radius={[3, 3, 0, 0]}
							maxBarSize={26}
						/>
						<Bar
							dataKey="activeMs"
							name={`${activeLabel} (ms)`}
							fill="var(--chart-gold)"
							radius={[3, 3, 0, 0]}
							maxBarSize={26}
						/>
					</BarChart>
				</ResponsiveContainer>
			</div>
		</section>
	);
}
