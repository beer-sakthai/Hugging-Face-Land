import { useState } from "react";
import { ArrowRight, CheckCircle2, AlertTriangle, Sparkles } from "lucide-react";
import type {
	HfProjectIdentity,
	HfTrainingConfig,
	TrainingEstimate,
} from "../../lib/hfLandEngine";
import {
	buildTrainFormationStages,
	computeMemorySegments,
	type TrainFormationStageId,
} from "../../lib/trainFormationEngine";

interface TrainFormationPipelineProps {
	identity: HfProjectIdentity;
	trainingConfig: HfTrainingConfig;
	estimate: TrainingEstimate;
	onAutoFitGpu: () => void;
}

export function TrainFormationPipeline({
	identity,
	trainingConfig,
	estimate,
	onAutoFitGpu,
}: TrainFormationPipelineProps) {
	const [selectedStageId, setSelectedStageId] =
		useState<TrainFormationStageId>("trainer-loop");

	const stages = buildTrainFormationStages(identity, trainingConfig, estimate);
	const activeStage =
		stages.find((stage) => stage.id === selectedStageId) ?? stages[0];
	const bar = computeMemorySegments(estimate, 1000);

	const adapterX = bar.baseWidth;
	const optimizerX = bar.baseWidth + bar.adapterWidth;

	return (
		<section
			aria-label="Interactive 5-stage training formation"
			data-testid="train-formation-pipeline"
			className="surface-clover-secondary border rounded-2xl overflow-hidden"
		>
			{/* Section Header */}
			<div className="px-5 sm:px-6 py-4 border-b border-[var(--border-clover)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
				<div>
					<h2 className="text-base font-semibold text-[var(--accent-silver-brighter)]">
						Training Formation Blueprint
					</h2>
					<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
						Inspect how data, weights, LoRA adapters, and trainer memory flow across your target GPU.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 shrink-0">
					<span
						data-testid="formation-fit-status"
						className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${
							estimate.fitsInGpu
								? "text-[var(--accent-gold)]"
								: "text-[var(--accent-copper)]"
						}`}
					>
						{estimate.fitsInGpu ? (
							<CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
						) : (
							<AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
						)}
						<span>
							{estimate.fitsInGpu
								? `Fits ${trainingConfig.targetGpu} · ${estimate.headroomGb} GB spare`
								: `Exceeds ${trainingConfig.targetGpu} by ${Math.abs(estimate.headroomGb)} GB`}
						</span>
					</span>

					{!estimate.fitsInGpu && (
						<button
							type="button"
							onClick={onAutoFitGpu}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)]"
						>
							<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Auto-Fit GPU</span>
						</button>
					)}
				</div>
			</div>

			{/* 5-Stage Formation Flow Grid */}
			<div className="p-5 sm:p-6 space-y-5">
				<div
					role="tablist"
					aria-label="Training formation stages"
					className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3"
				>
					{stages.map((stage, idx) => {
						const active = stage.id === activeStage.id;
						const metricColor =
							stage.tone === "copper"
								? "text-[var(--accent-copper)]"
								: stage.tone === "gold"
									? "text-[var(--accent-gold)]"
									: "text-[var(--accent-silver-brighter)]";

						return (
							<div key={stage.id} className="relative flex items-stretch">
								<button
									type="button"
									role="tab"
									aria-selected={active}
									data-testid={`formation-stage-${stage.id}`}
									onClick={() => setSelectedStageId(stage.id)}
									className={`card-clover-interactive w-full text-left rounded-xl p-4 border flex flex-col justify-between gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)] border-[var(--accent-gold-rich)]/70"
											: "bg-[var(--surface-clover-dark)]/80 border-[var(--border-silver)] hover:border-[var(--border-clover-strong)]"
									}`}
								>
									<div>
										<div className="flex items-center justify-between gap-2 text-xs">
											<span className="font-mono font-semibold text-[var(--accent-gold)]">
												{stage.stepNumber}.
											</span>
											<span className="text-[11px] font-mono text-[var(--accent-silver-muted)] truncate">
												{stage.roleLabel}
											</span>
										</div>
										<p className="mt-1.5 text-sm font-semibold text-[var(--accent-silver-brighter)]">
											{stage.title}
										</p>
									</div>

									<div className="pt-2.5 border-t border-[var(--border-silver)]/60">
										<p
											className={`text-base font-semibold font-mono tabular-nums leading-tight ${metricColor}`}
										>
											{stage.primaryMetric}
										</p>
										<p className="mt-0.5 text-[11px] text-[var(--accent-silver-muted)] font-mono tabular-nums truncate">
											{stage.secondaryMetric}
										</p>
									</div>
								</button>

								{idx < stages.length - 1 && (
									<span
										aria-hidden="true"
										className="hidden xl:flex items-center justify-center absolute -right-2.5 top-1/2 -translate-y-1/2 z-10 w-4 h-4 rounded-full bg-[var(--surface-clover-secondary)] border border-[var(--border-clover)] text-[var(--accent-gold)]"
									>
										<ArrowRight className="w-2.5 h-2.5" />
									</span>
								)}
							</div>
						);
					})}
				</div>

				{/* Active Stage Detail Readout (clean hairline callout, zero nested cards) */}
				<div
					role="tabpanel"
					aria-live="polite"
					data-testid="formation-stage-detail"
					className="pt-4 border-t border-[var(--border-clover)]/75 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
				>
					<div className="space-y-1 min-w-0">
						<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
							<span className="font-semibold text-[var(--accent-gold)]">
								Stage {activeStage.stepNumber} · {activeStage.title}
							</span>
							<span aria-hidden="true" className="text-[var(--accent-silver-muted)]">
								·
							</span>
							<span className="font-mono text-[var(--accent-silver)]">
								{activeStage.hfComponent}
							</span>
						</div>
						<p className="text-[var(--accent-silver-muted)] leading-relaxed max-w-4xl">
							{activeStage.detailText}
						</p>
					</div>

					<div className="font-mono tabular-nums text-[var(--accent-silver)] shrink-0">
						{activeStage.memoryGb !== null
							? `Stage VRAM: ${activeStage.memoryGb} GB`
							: `Output: ${activeStage.primaryMetric}`}
					</div>
				</div>

				{/* Precision SVG GPU VRAM Budget Gauge (zero inline styles) */}
				<div className="pt-4 border-t border-[var(--border-clover)]/75 space-y-2.5">
					<div className="flex flex-wrap items-center justify-between gap-2 text-xs">
						<span className="font-medium text-[var(--accent-silver)]">
							GPU Memory Allocation ({trainingConfig.targetGpu})
						</span>
						<span className="font-mono font-semibold tabular-nums text-[var(--accent-silver-brighter)]">
							{estimate.totalVramGb} GB / {estimate.gpuMemoryLimitGb} GB (
							{bar.usedPct}%)
						</span>
					</div>

					<svg
						viewBox="0 0 1000 14"
						preserveAspectRatio="none"
						role="img"
						aria-label={`GPU memory allocation: ${estimate.totalVramGb} GB used out of ${estimate.gpuMemoryLimitGb} GB`}
						className="w-full h-3.5 rounded-full overflow-hidden block bg-[var(--surface-clover-elevated)] border border-[var(--border-silver)]/70"
					>
						<rect
							x={0}
							y={0}
							width={bar.baseWidth}
							height={14}
							className="fill-[var(--accent-silver)]"
						/>
						<rect
							x={adapterX}
							y={0}
							width={bar.adapterWidth}
							height={14}
							className="fill-[var(--accent-gold)]"
						/>
						<rect
							x={optimizerX}
							y={0}
							width={bar.optimizerWidth}
							height={14}
							className={
								estimate.fitsInGpu
									? "fill-[var(--accent-gold-rich)]"
									: "fill-[var(--accent-copper)]"
							}
						/>
					</svg>

					<div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1.5 text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
						<div className="flex flex-wrap items-center gap-x-5 gap-y-1">
							<span className="inline-flex items-center gap-1.5">
								<span
									aria-hidden="true"
									className="w-2 h-2 rounded-xs bg-[var(--accent-silver)] shrink-0"
								/>
								<span>Base Weights: {estimate.baseWeightsGb} GB</span>
							</span>
							<span className="inline-flex items-center gap-1.5">
								<span
									aria-hidden="true"
									className="w-2 h-2 rounded-xs bg-[var(--accent-gold)] shrink-0"
								/>
								<span>LoRA &amp; Grads: {estimate.adapterAndGradientsGb} GB</span>
							</span>
							<span className="inline-flex items-center gap-1.5">
								<span
									aria-hidden="true"
									className={`w-2 h-2 rounded-xs shrink-0 ${
										estimate.fitsInGpu
											? "bg-[var(--accent-gold-rich)]"
											: "bg-[var(--accent-copper)]"
									}`}
								/>
								<span>
									Optimizer &amp; Activations: {estimate.optimizerAndActivationGb} GB
								</span>
							</span>
						</div>

						<span
							className={
								estimate.fitsInGpu
									? "text-[var(--accent-gold)]"
									: "text-[var(--accent-copper)] font-semibold"
							}
						>
							{estimate.fitsInGpu
								? `Headroom: ${estimate.headroomGb} GB`
								: `Overflow: +${bar.overflowGb} GB`}
						</span>
					</div>
				</div>
			</div>
		</section>
	);
}
