import { useState } from "react";
import { Check, Copy, Play } from "lucide-react";
import {
	PIPELINE_PRESETS,
	runPipelineSimulation,
	type PipelineRunRecord,
	type PipelineSimulationResult,
	type PipelineTaskId,
} from "../../lib/llmCourseEngine";

interface PipelineSandboxLabProps {
	pipelineRuns: PipelineRunRecord[];
	onRecordRun: (payload: {
		task: PipelineTaskId;
		modelId: string;
		inputPreview: string;
		topResult: string;
		latencyMs: number;
	}) => Promise<void>;
}

const ENTITY_STYLES: Record<string, string> = {
	PER: "bg-[var(--surface-control)] text-[var(--accent-gold)] border-[var(--accent-gold-rich)]/50",
	ORG: "bg-[var(--surface-control)] text-[var(--accent-clover)] border-[var(--accent-clover)]/50",
	LOC: "bg-[var(--surface-control)] text-[var(--accent-copper)] border-[var(--accent-copper)]/50",
	MISC: "bg-[var(--surface-clover-dark)] text-[var(--accent-silver)] border-[var(--border-clover)]",
};

export function PipelineSandboxLab({
	pipelineRuns,
	onRecordRun,
}: PipelineSandboxLabProps) {
	const [selectedTask, setSelectedTask] =
		useState<PipelineTaskId>("sentiment-analysis");
	const [inputText, setInputText] = useState<string>(
		PIPELINE_PRESETS[0].defaultInput,
	);
	const [candidateLabels, setCandidateLabels] = useState<string>(
		"education, politics, business",
	);
	const [result, setResult] = useState<PipelineSimulationResult>(() =>
		runPipelineSimulation("sentiment-analysis", PIPELINE_PRESETS[0].defaultInput),
	);
	const [running, setRunning] = useState(false);
	const [copied, setCopied] = useState(false);

	const activePreset =
		PIPELINE_PRESETS.find((p) => p.task === selectedTask) ??
		PIPELINE_PRESETS[0];

	const handleSwitchTask = (task: PipelineTaskId) => {
		const preset =
			PIPELINE_PRESETS.find((p) => p.task === task) ?? PIPELINE_PRESETS[0];
		setSelectedTask(task);
		setInputText(preset.defaultInput);
		if (preset.defaultLabels) {
			setCandidateLabels(preset.defaultLabels);
		}
		setResult(
			runPipelineSimulation(
				task,
				preset.defaultInput,
				preset.defaultLabels ?? candidateLabels,
			),
		);
	};

	const handleRun = async () => {
		setRunning(true);
		const next = runPipelineSimulation(selectedTask, inputText, candidateLabels);
		setResult(next);

		const topResult = next.bars?.[0]
			? `${next.bars[0].label} (${(next.bars[0].score * 100).toFixed(1)}%)`
			: next.entities && next.entities.length > 0
				? `${next.entities.length} entities (${next.entities[0].word}: ${next.entities[0].entity})`
				: next.generatedText
					? `${next.generatedText.slice(0, 48)}...`
					: next.summaryText
						? `${next.summaryText.slice(0, 48)}...`
						: "Completed";

		try {
			await onRecordRun({
				task: selectedTask,
				modelId: next.modelId,
				inputPreview: inputText.trim().slice(0, 84),
				topResult,
				latencyMs: next.latencyMs,
			});
		} finally {
			setRunning(false);
		}
	};

	const handleCopyCode = () => {
		void navigator.clipboard?.writeText(result.pythonSnippet);
		setCopied(true);
		setTimeout(() => setCopied(false), 1800);
	};

	return (
		<div className="space-y-6">
			{/* 3-Stage pipeline() internal anatomy */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5">
				<div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
					<h3 className="text-sm font-semibold text-[var(--accent-gold)]">
						Inside transformers.pipeline()
					</h3>
					<span className="text-xs text-[var(--accent-silver-muted)]">
						Three automatic stages wrapped in one function call
					</span>
				</div>
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="text-xs font-semibold text-[var(--accent-gold)] mb-1">
							01. Preprocessing
						</p>
						<p className="text-sm font-semibold text-[var(--accent-silver)] mb-1">
							Tokenizer &amp; Tensor Packing
						</p>
						<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
							Splits raw strings into subword IDs, inserts special tokens, and
							constructs attention masks matching the checkpoint.
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="text-xs font-semibold text-[var(--accent-copper)] mb-1">
							02. Model Forward Pass
						</p>
						<p className="text-sm font-semibold text-[var(--accent-silver)] mb-1">
							Pretrained Transformer Weights
						</p>
						<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
							Passes token embeddings through stacked self-attention layers to
							produce raw unnormalized task logits.
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="text-xs font-semibold text-[var(--accent-clover)] mb-1">
							03. Postprocessing
						</p>
						<p className="text-sm font-semibold text-[var(--accent-silver)] mb-1">
							Softmax, Decoding &amp; Spans
						</p>
						<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
							Converts logits into probabilities, readable labels, grouped NER
							spans, or decoded text sequences.
						</p>
					</div>
				</div>
			</div>

			{/* Task Selector + Interactive Two-Zone Sandbox */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
				<div className="flex flex-col gap-3">
					<div className="flex flex-wrap items-center justify-between gap-2">
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Interactive pipeline() Playground
						</h3>
						<span className="text-xs text-[var(--accent-copper)] font-mono tabular-nums">
							{activePreset.modelId}
						</span>
					</div>

					<div
						role="tablist"
						aria-label="Pipeline task selector"
						className="flex flex-wrap items-center gap-1.5 p-1 surface-clover-secondary border rounded-xl"
					>
						{PIPELINE_PRESETS.map((preset) => {
							const active = preset.task === selectedTask;
							return (
								<button
									key={preset.task}
									type="button"
									role="tab"
									aria-selected={active}
									onClick={() => handleSwitchTask(preset.task)}
									className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
											: "text-[var(--accent-silver-muted)] hover:bg-[var(--surface-clover-hover)] hover:text-[var(--accent-silver)] border border-transparent"
									}`}
								>
									{preset.label}
								</button>
							);
						})}
					</div>
				</div>

				<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
					{/* Left: Input Controls */}
					<div className="lg:col-span-6 space-y-4">
						<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
							{activePreset.description}
						</p>

						<div>
							<label
								htmlFor="pipeline-input"
								className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
							>
								Input text
							</label>
							<textarea
								id="pipeline-input"
								rows={4}
								value={inputText}
								onChange={(e) => setInputText(e.target.value)}
								className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-sm text-[var(--accent-silver-brighter)] focus:border-[var(--accent-gold)] focus:outline-none"
							/>
						</div>

						{selectedTask === "zero-shot-classification" && (
							<div>
								<label
									htmlFor="pipeline-labels"
									className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
								>
									Candidate labels (comma-separated)
								</label>
								<input
									id="pipeline-labels"
									type="text"
									value={candidateLabels}
									onChange={(e) => setCandidateLabels(e.target.value)}
									className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-sm text-[var(--accent-silver-brighter)] focus:border-[var(--accent-gold)] focus:outline-none"
								/>
							</div>
						)}

						<div className="flex flex-wrap items-center justify-between gap-3 pt-1">
							<button
								type="button"
								disabled={running}
								onClick={() => void handleRun()}
								className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold btn-metallic-gold disabled:opacity-60 rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer"
							>
								<Play className="w-3.5 h-3.5" aria-hidden="true" />
								{running ? "Running..." : "Run pipeline()"}
							</button>
							<span className="text-xs text-[var(--accent-silver-muted)] font-mono tabular-nums">
								Architecture: {activePreset.architecture} · {result.latencyMs}{" "}
								ms
							</span>
						</div>

						{/* Runnable Python snippet */}
						<div className="border border-[var(--border-clover-strong)] rounded-xl overflow-hidden bg-[var(--surface-control)] text-[var(--accent-silver-brighter)]">
							<div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--border-clover)] text-xs text-[var(--accent-silver-muted)]">
								<span className="font-mono text-[var(--accent-copper)]">
									python · transformers
								</span>
								<button
									type="button"
									onClick={handleCopyCode}
									className="inline-flex items-center gap-1 text-[var(--accent-silver)] hover:text-[var(--accent-gold)] cursor-pointer"
								>
									{copied ? (
										<>
											<Check className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
											<span className="text-[var(--accent-gold)]">Copied</span>
										</>
									) : (
										<>
											<Copy className="w-3.5 h-3.5" />
											<span>Copy code</span>
										</>
									)}
								</button>
							</div>
							<pre className="p-3.5 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words text-[var(--accent-silver-brighter)]">
								<code>{result.pythonSnippet}</code>
							</pre>
						</div>
					</div>

					{/* Right: Live Model Output */}
					<div className="lg:col-span-6 space-y-4">
						<div className="surface-clover-secondary border rounded-xl p-5 space-y-4">
							<div className="flex items-center justify-between gap-2">
								<span className="text-xs font-semibold text-[var(--accent-gold)]">
									Model Output
								</span>
								<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
									{result.latencyMs} ms · deterministic sim
								</span>
							</div>

							{result.bars && (
								<div className="space-y-3" data-testid="pipeline-bars">
									{result.bars.map((bar) => (
										<div key={bar.label} className="space-y-1">
											<div className="flex items-center justify-between text-xs">
												<span className="font-medium text-[var(--accent-silver-brighter)] font-mono">
													{bar.label}
												</span>
												<span className="font-mono tabular-nums text-[var(--accent-gold)]">
													{(bar.score * 100).toFixed(2)}%
												</span>
											</div>
											<div className="h-2.5 w-full bg-[var(--surface-clover-elevated)] rounded-full overflow-hidden">
												<div
													className="h-full bg-[var(--accent-gold)] rounded-full transition-all duration-200"
													style={{
														width: `${Math.max(2, Math.round(bar.score * 100))}%`,
													}}
												/>
											</div>
										</div>
									))}
								</div>
							)}

							{result.generatedText && (
								<div
									data-testid="pipeline-generated"
									className="p-4 rounded-xl bg-[var(--surface-control)] border border-[var(--border-clover)] text-sm text-[var(--accent-silver)] leading-relaxed"
								>
									<span className="font-semibold text-[var(--accent-silver-brighter)]">
										{inputText.trim()}
									</span>
									<span className="text-[var(--accent-gold)]">
										{result.generatedText.slice(inputText.trim().length)}
									</span>
								</div>
							)}

							{result.summaryText && (
								<div
									data-testid="pipeline-summary"
									className="p-4 rounded-xl bg-[var(--surface-control)] border border-[var(--border-clover)] text-sm text-[var(--accent-silver)] leading-relaxed"
								>
									{result.summaryText}
								</div>
							)}

							{result.entities && (
								<div className="space-y-3" data-testid="pipeline-entities">
									{result.entities.length === 0 ? (
										<p className="text-xs text-[var(--accent-silver-muted)]">
											No named entities detected. Try including a person,
											organization, or city name (e.g., Sylvain, Hugging Face,
											Brooklyn).
										</p>
									) : (
										<div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
											{result.entities.map((ent, idx) => (
												<div
													key={`${ent.word}-${idx}`}
													className={`border rounded-xl px-3 py-2 flex items-center justify-between text-xs ${
														ENTITY_STYLES[ent.entity] ?? ENTITY_STYLES.MISC
													}`}
												>
													<div>
														<p className="font-semibold">{ent.word}</p>
														<p className="text-[11px] opacity-80">
															Entity: {ent.entity}
														</p>
													</div>
													<span className="font-mono tabular-nums font-medium">
														{(ent.score * 100).toFixed(1)}%
													</span>
												</div>
											))}
										</div>
									)}
								</div>
							)}

							<p className="text-xs text-[var(--accent-silver-muted)] pt-2 border-t border-[var(--border-clover)]">
								{result.note}
							</p>
						</div>

						{/* Persisted Recent Runs */}
						<div className="surface-clover-secondary border rounded-xl p-4">
							<div className="flex items-center justify-between mb-3">
								<h4 className="text-xs font-semibold text-[var(--accent-silver-brighter)]">
									Recent Pipeline Runs
								</h4>
								<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
									{pipelineRuns.length} recorded
								</span>
							</div>
							<div className="divide-y divide-[var(--border-clover)]">
								{pipelineRuns.slice(0, 4).map((run) => (
									<div
										key={run.id}
										className="py-2 flex items-center justify-between gap-3 text-xs"
									>
										<div className="min-w-0">
											<p className="font-medium text-[var(--accent-silver-brighter)] truncate">
												{run.task} ·{" "}
												<span className="text-[var(--accent-gold)]">{run.topResult}</span>
											</p>
											<p className="text-[var(--accent-silver-muted)] truncate">
												{run.inputPreview}
											</p>
										</div>
										<span className="font-mono tabular-nums text-[var(--accent-copper)] shrink-0">
											{run.latencyMs} ms
										</span>
									</div>
								))}
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
