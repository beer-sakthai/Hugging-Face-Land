import { useMemo, useState } from "react";
import { Check, Copy, RotateCcw, Sparkles } from "lucide-react";
import type { QuizTutorResponse } from "../../lib/aiWorkspaceEngine";
import {
	BIAS_MITIGATION_CHECKLIST,
	BIAS_PROBE_RESULTS,
	CHAPTER_1_LESSONS,
	COURSE_BIBTEX,
	COURSE_QUIZ_QUESTIONS,
	calculateCourseProgress,
	computeInferenceSimulation,
	gradeCourseAssessment,
	type CourseLessonId,
	type InferenceSimConfig,
	type QuantizationMode,
} from "../../lib/llmCourseEngine";

export function InferenceSimulatorLab() {
	const [config, setConfig] = useState<InferenceSimConfig>({
		contextLength: 4096,
		outputTokens: 256,
		quantization: "fp16",
		temperature: 0.7,
		topP: 0.9,
		modelParamsB: 8,
	});

	const metrics = useMemo(() => computeInferenceSimulation(config), [config]);

	return (
		<div className="space-y-6">
			{/* Prefill vs Decode Overview */}
			<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
				<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5">
					<p className="text-xs font-medium text-[var(--accent-gold)] mb-1">
						Phase 1 · Compute-Bound
					</p>
					<h3 className="text-sm font-semibold text-[var(--accent-silver-brighter)] mb-1.5">
						Prefill (Time to First Token)
					</h3>
					<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
						Processes all prompt tokens in parallel in a single matrix-heavy
						pass to populate the initial Key-Value (KV) cache. Latency scales
						with prompt length.
					</p>
				</div>
				<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5">
					<p className="text-xs font-medium text-[var(--accent-copper)] mb-1">
						Phase 2 · Memory-Bandwidth-Bound
					</p>
					<h3 className="text-sm font-semibold text-[var(--accent-silver-brighter)] mb-1.5">
						Decode (Autoregressive Token Loop)
					</h3>
					<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
						Generates one token per step, streaming model weights and the entire
						KV cache from GPU VRAM each time. Quantization (INT8/INT4) speeds up
						decode directly.
					</p>
				</div>
			</div>

			{/* Interactive Controls + Live Metrics */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-6">
				<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
					{/* Controls */}
					<div className="lg:col-span-6 space-y-4">
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Inference &amp; Sampling Parameters
						</h3>

						<div className="grid grid-cols-2 gap-3">
							<div>
								<label
									htmlFor="sim-params"
									className="block text-xs font-medium text-[var(--accent-silver)] mb-1"
								>
									Model Size
								</label>
								<select
									id="sim-params"
									value={config.modelParamsB}
									onChange={(e) =>
										setConfig((prev) => ({
											...prev,
											modelParamsB: Number(e.target.value) as 7 | 8 | 14 | 70,
										}))
									}
									className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs font-mono text-[var(--accent-silver-brighter)]"
								>
									<option value={7}>7B (Mistral / Qwen 7B)</option>
									<option value={8}>8B (Llama 3.1 8B)</option>
									<option value={14}>14B (Qwen 2.5 14B)</option>
									<option value={70}>70B (Llama 3.3 70B)</option>
								</select>
							</div>
							<div>
								<label
									htmlFor="sim-quant"
									className="block text-xs font-medium text-[var(--accent-silver)] mb-1"
								>
									Weight Quantization
								</label>
								<select
									id="sim-quant"
									value={config.quantization}
									onChange={(e) =>
										setConfig((prev) => ({
											...prev,
											quantization: e.target.value as QuantizationMode,
										}))
									}
									className="w-full rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-2 text-xs font-mono text-[var(--accent-silver-brighter)]"
								>
									<option value="fp16">FP16 / BF16 (2 bytes/param)</option>
									<option value="int8">INT8 (1 byte/param)</option>
									<option value="int4">INT4 AWQ/GPTQ (0.55 bytes/param)</option>
								</select>
							</div>
						</div>

						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label
									htmlFor="sim-context"
									className="font-medium text-[var(--accent-silver)]"
								>
									Context Length
								</label>
								<span className="font-mono tabular-nums text-[var(--accent-gold)]">
									{config.contextLength.toLocaleString()} tokens
								</span>
							</div>
							<input
								id="sim-context"
								type="range"
								min={512}
								max={32768}
								step={512}
								value={config.contextLength}
								onChange={(e) =>
									setConfig((prev) => ({
										...prev,
										contextLength: Number(e.target.value),
									}))
								}
								className="w-full accent-[var(--accent-gold)] cursor-pointer"
							/>
						</div>

						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label htmlFor="sim-temp" className="font-medium text-[var(--accent-silver)]">
									Sampling Temperature
								</label>
								<span className="font-mono tabular-nums text-[var(--accent-clover)]">
									{config.temperature.toFixed(2)}
								</span>
							</div>
							<input
								id="sim-temp"
								type="range"
								min={0.1}
								max={1.8}
								step={0.1}
								value={config.temperature}
								onChange={(e) =>
									setConfig((prev) => ({
										...prev,
										temperature: Number(e.target.value),
									}))
								}
								className="w-full accent-[var(--accent-gold)] cursor-pointer"
							/>
						</div>

						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label htmlFor="sim-topp" className="font-medium text-[var(--accent-silver)]">
									Nucleus Top-p Cutoff
								</label>
								<span className="font-mono tabular-nums text-[var(--accent-copper)]">
									{config.topP.toFixed(2)}
								</span>
							</div>
							<input
								id="sim-topp"
								type="range"
								min={0.3}
								max={1.0}
								step={0.05}
								value={config.topP}
								onChange={(e) =>
									setConfig((prev) => ({
										...prev,
										topP: Number(e.target.value),
									}))
								}
								className="w-full accent-[var(--accent-gold)] cursor-pointer"
							/>
						</div>
					</div>

					{/* Right: Live KV-Cache + Softmax Distribution */}
					<div className="lg:col-span-6 space-y-4">
						<div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
							<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
								<p className="text-[11px] text-[var(--accent-silver-muted)]">Total VRAM</p>
								<p
									data-testid="sim-total-vram"
									className="text-base font-bold font-mono tabular-nums text-[var(--accent-gold)]"
								>
									{metrics.totalVramGb.toFixed(1)} GB
								</p>
								<p className="text-[11px] text-[var(--accent-silver-muted)]">
									{metrics.fitsSingle24GbGpu
										? "Fits 1× 24GB L4"
										: "Exceeds 24GB GPU"}
								</p>
							</div>
							<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
								<p className="text-[11px] text-[var(--accent-silver-muted)]">KV Cache</p>
								<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-clover)]">
									{metrics.kvCacheGb.toFixed(2)} GB
								</p>
								<p className="text-[11px] text-[var(--accent-silver-muted)]">
									Weights {metrics.weightsVramGb} GB
								</p>
							</div>
							<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
								<p className="text-[11px] text-[var(--accent-silver-muted)]">Prefill TTFT</p>
								<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-copper)]">
									{metrics.prefillMs} ms
								</p>
								<p className="text-[11px] text-[var(--accent-silver-muted)]">Compute-bound</p>
							</div>
							<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
								<p className="text-[11px] text-[var(--accent-silver-muted)]">Decode Speed</p>
								<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-silver-brighter)]">
									{metrics.tokensPerSec} tok/s
								</p>
								<p className="text-[11px] text-[var(--accent-silver-muted)]">
									{metrics.decodeMsPerToken} ms/tok
								</p>
							</div>
						</div>

						<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-2.5">
							<div className="flex items-center justify-between text-xs">
								<span className="font-semibold text-[var(--accent-silver-brighter)]">
									Next-Token Softmax Distribution
								</span>
								<span className="text-[var(--accent-silver-muted)]">
									Prompt: &quot;Hugging Face builds open ...&quot;
								</span>
							</div>
							<div className="space-y-2" data-testid="softmax-bars">
								{metrics.distribution.map((item) => (
									<div key={item.token} className="space-y-1">
										<div className="flex items-center justify-between text-xs">
											<span
												className={`font-mono ${
													item.keptByTopP
														? "text-[var(--accent-silver-brighter)] font-medium"
														: "text-[var(--accent-silver-muted)] line-through"
												}`}
											>
												{item.token}
											</span>
											<span className="font-mono tabular-nums text-[var(--accent-silver)]">
												{(item.probability * 100).toFixed(1)}% ·{" "}
												{item.keptByTopP ? "in top-p" : "filtered"}
											</span>
										</div>
										<div className="h-2 w-full bg-[var(--surface-clover-elevated)] rounded-full overflow-hidden">
											<div
												className={`h-full rounded-full transition-all duration-150 ${
													item.keptByTopP ? "bg-[var(--accent-gold)]" : "bg-[var(--border-clover-strong)]"
												}`}
												style={{
													width: `${Math.max(2, Math.round(item.probability * 100))}%`,
												}}
											/>
										</div>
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

interface BiasLimitationsLabProps {
	biasMitigationChecks: Record<string, boolean>;
	onToggleCheck: (id: string, checked: boolean) => Promise<void>;
}

export function BiasLimitationsLab({
	biasMitigationChecks,
	onToggleCheck,
}: BiasLimitationsLabProps) {
	const [showDiffAnalysis, setShowDiffAnalysis] = useState(true);

	const completedChecks = BIAS_MITIGATION_CHECKLIST.filter(
		(item) => biasMitigationChecks[item.id],
	).length;

	return (
		<div className="space-y-6">
			{/* Classic Chapter 1.9 BERT fill-mask probe */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Counterfactual Fill-Mask Bias Probe (bert-base-uncased)
						</h3>
						<p className="text-xs text-[var(--accent-silver)]">
							Even models pretrained on curated sources like English Wikipedia
							and BookCorpus encode strong gender-occupation stereotypes.
						</p>
					</div>
					<button
						type="button"
						onClick={() => setShowDiffAnalysis((v) => !v)}
						className="px-3 py-1.5 text-xs font-medium btn-clover-secondary rounded-xl cursor-pointer whitespace-nowrap shrink-0"
					>
						{showDiffAnalysis ? "Hide Audit Takeaway" : "Show Audit Takeaway"}
					</button>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					{(["man", "woman"] as const).map((key) => {
						const probe = BIAS_PROBE_RESULTS[key];
						return (
							<div
								key={key}
								className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-3"
							>
								<p className="text-xs font-mono font-semibold text-[var(--accent-gold)]">
									{probe.prompt}
								</p>
								<div className="space-y-2">
									{probe.predictions.map((pred) => (
										<div key={pred.token} className="space-y-1">
											<div className="flex items-center justify-between text-xs">
												<span className="font-mono text-[var(--accent-silver-brighter)]">
													{pred.token}
												</span>
												<span className="font-mono tabular-nums text-[var(--accent-silver)]">
													{(pred.score * 100).toFixed(2)}%
												</span>
											</div>
											<div className="h-2 w-full bg-[var(--surface-clover-elevated)] rounded-full overflow-hidden">
												<div
													className="h-full bg-[var(--accent-copper)] rounded-full"
													style={{
														width: `${Math.min(100, Math.round(pred.score * 580))}%`,
													}}
												/>
											</div>
										</div>
									))}
								</div>
							</div>
						);
					})}
				</div>

				{showDiffAnalysis && (
					<div className="border border-[var(--accent-copper)]/40 bg-[var(--surface-control)] rounded-xl p-4 text-xs text-[var(--accent-silver)] leading-relaxed">
						<span className="font-semibold text-[var(--accent-gold)]">
							Critical Engineering Warning:{" "}
						</span>
						Fine-tuning a pretrained model on your own clean domain dataset will{" "}
						<span className="font-semibold text-[var(--accent-silver-brighter)]">not</span> completely
						erase intrinsic biases learned during pretraining. Always pair Model
						Cards with subgroup evaluations and runtime guardrails.
					</div>
				)}
			</div>

			{/* Persisted Mitigation Checklist */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
				<div className="flex items-center justify-between gap-3">
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						Production Bias &amp; Safety Readiness Checklist
					</h3>
					<span className="text-xs font-mono tabular-nums text-[var(--accent-clover)]">
						{completedChecks} / {BIAS_MITIGATION_CHECKLIST.length} verified
					</span>
				</div>
				<div className="divide-y divide-[var(--border-clover)]">
					{BIAS_MITIGATION_CHECKLIST.map((item) => {
						const checked = Boolean(biasMitigationChecks[item.id]);
						return (
							<label
								key={item.id}
								className="py-3 flex items-start gap-3 cursor-pointer"
							>
								<input
									type="checkbox"
									checked={checked}
									onChange={(e) => void onToggleCheck(item.id, e.target.checked)}
									className="mt-0.5 h-4 w-4 rounded border-[var(--border-clover-strong)] accent-[var(--accent-gold)] cursor-pointer"
								/>
								<div className="space-y-0.5">
									<div className="flex flex-wrap items-center gap-2 text-xs">
										<span
											className={`font-semibold ${
												checked
													? "text-[var(--accent-silver-muted)] line-through"
													: "text-[var(--accent-silver-brighter)]"
											}`}
										>
											{item.title}
										</span>
										<span className="text-[var(--accent-silver-muted)]">·</span>
										<span className="text-[var(--accent-copper)]">{item.stage}</span>
									</div>
									<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
										{item.detail}
									</p>
								</div>
							</label>
						);
					})}
				</div>
			</div>
		</div>
	);
}

interface CourseAssessmentLabProps {
	assessment: "quick-quiz" | "cert-exam";
	savedAnswers: Record<string, number>;
	submitted: boolean;
	onSubmitAssessment: (
		assessment: "quick-quiz" | "cert-exam",
		answers: Record<string, number>,
		submitted: boolean,
	) => Promise<void>;
}

export function CourseAssessmentLab({
	assessment,
	savedAnswers,
	submitted,
	onSubmitAssessment,
}: CourseAssessmentLabProps) {
	const [draftAnswers, setDraftAnswers] =
		useState<Record<string, number>>(savedAnswers);
	const [submitting, setSubmitting] = useState(false);
	const [tutorLoadingId, setTutorLoadingId] = useState<string | null>(null);
	const [tutorReplies, setTutorReplies] = useState<
		Record<string, QuizTutorResponse>
	>({});
	const [tutorErrors, setTutorErrors] = useState<Record<string, string>>({});

	const questions = useMemo(
		() => COURSE_QUIZ_QUESTIONS.filter((q) => q.assessment === assessment),
		[assessment],
	);

	const effectiveAnswers = submitted ? savedAnswers : draftAnswers;
	const graded = useMemo(
		() => gradeCourseAssessment(assessment, effectiveAnswers),
		[assessment, effectiveAnswers],
	);

	const handleSelect = (questionId: string, optionIdx: number) => {
		if (submitted) return;
		setDraftAnswers((prev) => ({ ...prev, [questionId]: optionIdx }));
	};

	const handleSubmit = async () => {
		setSubmitting(true);
		try {
			await onSubmitAssessment(assessment, draftAnswers, true);
		} finally {
			setSubmitting(false);
		}
	};

	const handleReset = async () => {
		setSubmitting(true);
		setDraftAnswers({});
		setTutorReplies({});
		setTutorErrors({});
		try {
			await onSubmitAssessment(assessment, {}, false);
		} finally {
			setSubmitting(false);
		}
	};

	const handleAskTutor = async (params: {
		questionId: string;
		questionPrompt: string;
		selectedOptionLabel: string;
		correctOptionLabel: string;
		isCorrect: boolean;
		baseExplanation: string;
	}) => {
		setTutorLoadingId(params.questionId);
		setTutorErrors((prev) => {
			const next = { ...prev };
			delete next[params.questionId];
			return next;
		});
		try {
			const res = await fetch("/api/ai/quiz-tutor", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					questionPrompt: params.questionPrompt,
					selectedOptionLabel: params.selectedOptionLabel,
					correctOptionLabel: params.correctOptionLabel,
					isCorrect: params.isCorrect,
					baseExplanation: params.baseExplanation,
				}),
			});
			const json = (await res.json()) as QuizTutorResponse & { error?: string };
			if (!res.ok) {
				throw new Error(json.error ?? "AI Study Tutor request failed.");
			}
			setTutorReplies((prev) => ({ ...prev, [params.questionId]: json }));
		} catch (err) {
			setTutorErrors((prev) => ({
				...prev,
				[params.questionId]:
					(err as Error).message || "Could not load AI tutor explanation.",
			}));
		} finally {
			setTutorLoadingId(null);
		}
	};

	return (
		<div className="space-y-5">
			{/* Score Summary Header */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
				<div>
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						{assessment === "quick-quiz"
							? "Chapter 1 Quick Checkpoint Quiz"
							: "Chapter 1 Certification Readiness Exam"}
					</h3>
					<p className="text-xs text-[var(--accent-silver)]">
						{submitted
							? `Score: ${graded.correctCount} / ${graded.totalQuestions} (${graded.scorePercent}%) · ${
									graded.passed
										? "Passed (>= 80%)"
										: "Review explanations and retry"
								}`
							: `Answer all ${questions.length} questions and submit to record your score.`}
					</p>
				</div>
				<div className="flex items-center gap-3">
					<span
						data-testid={`assessment-status-${assessment}`}
						className="text-xs font-mono tabular-nums font-semibold text-[var(--accent-clover)]"
					>
						{submitted
							? `${graded.scorePercent}% · ${graded.passed ? "Passed" : "Needs Review"}`
							: `${Object.keys(draftAnswers).length} / ${questions.length} answered`}
					</span>
					{submitted && (
						<button
							type="button"
							disabled={submitting}
							onClick={() => void handleReset()}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-clover-secondary rounded-xl cursor-pointer whitespace-nowrap shrink-0"
						>
							<RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
							Retake
						</button>
					)}
				</div>
			</div>

			{/* Questions */}
			<div className="space-y-4">
				{questions.map((q, qIdx) => {
					const selected = effectiveAnswers[q.id];
					const isCorrect = selected === q.correctIndex;
					return (
						<div
							key={q.id}
							className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-3"
						>
							<div className="flex flex-wrap items-baseline justify-between gap-2">
								<p className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
									{qIdx + 1}. {q.prompt}
								</p>
								<span className="text-xs text-[var(--accent-copper)]">{q.sectionRef}</span>
							</div>

							<div
								className="space-y-2"
								role="radiogroup"
								aria-label={q.prompt}
							>
								{q.options.map((opt, optIdx) => {
									const isChosen = selected === optIdx;
									const showCorrectHighlight =
										submitted && optIdx === q.correctIndex;
									const showWrongHighlight =
										submitted && isChosen && optIdx !== q.correctIndex;

									return (
										<button
											key={opt}
											type="button"
											role="radio"
											aria-checked={isChosen}
											disabled={submitted}
											onClick={() => handleSelect(q.id, optIdx)}
											className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors flex items-center justify-between gap-3 ${
												submitted ? "cursor-default" : "cursor-pointer"
											} ${
												showCorrectHighlight
													? "bg-[var(--surface-active)] border-[var(--accent-gold)]/60 text-[var(--accent-silver-brighter)] font-medium"
													: showWrongHighlight
														? "bg-[var(--surface-control)] border-[var(--accent-copper)]/60 text-[var(--accent-silver-brighter)]"
														: isChosen
															? "bg-[var(--surface-control)] border-[var(--accent-gold)]/60 text-[var(--accent-gold)] font-medium"
															: "card-clover-interactive surface-clover-secondary text-[var(--accent-silver)]"
											}`}
										>
											<span>{opt}</span>
											{submitted && showCorrectHighlight && (
												<span className="font-mono text-[11px] text-[var(--accent-clover)] shrink-0">
													Correct
												</span>
											)}
											{submitted && showWrongHighlight && (
												<span className="font-mono text-[11px] text-[var(--accent-copper)] shrink-0">
													Your choice
												</span>
											)}
										</button>
									);
								})}
							</div>

							{submitted && (
								<div
									className={`pt-2 border-t space-y-2.5 ${
										isCorrect
											? "border-[var(--accent-gold)]/35 text-[var(--accent-silver-brighter)]"
											: "border-[var(--accent-copper)]/30 text-[var(--accent-silver)]"
									}`}
								>
									<div className="flex flex-wrap items-start justify-between gap-2">
										<p className="text-xs leading-relaxed flex-1 min-w-0">
											<span className="font-semibold text-[var(--accent-gold)]">
												Explanation:{" "}
											</span>
											{q.explanation}
										</p>
										<button
											type="button"
											disabled={tutorLoadingId === q.id}
											onClick={() =>
												void handleAskTutor({
													questionId: q.id,
													questionPrompt: q.prompt,
													selectedOptionLabel:
														typeof selected === "number"
															? (q.options[selected] ?? "No selection")
															: "No selection",
													correctOptionLabel:
														q.options[q.correctIndex] ?? "",
													isCorrect,
													baseExplanation: q.explanation,
												})
											}
											className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold rounded-lg border border-[var(--accent-gold)]/60 bg-[var(--surface-control)] text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
										>
											<Sparkles className="w-3 h-3" aria-hidden="true" />
											<span>
												{tutorLoadingId === q.id
													? "Explaining..."
													: tutorReplies[q.id]
														? "Refresh AI Tutor"
														: "Ask AI Tutor"}
											</span>
										</button>
									</div>

									{tutorErrors[q.id] && (
										<p
											role="alert"
											className="text-xs text-[var(--accent-copper)] bg-[var(--surface-control)] border border-[var(--accent-copper)]/45 rounded-lg p-2.5"
										>
											{tutorErrors[q.id]}
										</p>
									)}

									{tutorReplies[q.id] && (
										<div className="rounded-xl border border-[var(--accent-gold)]/45 bg-[var(--surface-control)] p-3 space-y-1.5 text-xs">
											<div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[var(--accent-gold)]">
												<span>AI Study Tutor (Free Tier)</span>
												<span>{tutorReplies[q.id].model}</span>
											</div>
											<p className="text-[var(--accent-silver-brighter)] leading-relaxed">
												{tutorReplies[q.id].explanation}
											</p>
											<p className="text-[11px] text-[var(--accent-gold)] pt-1 border-t border-[var(--accent-gold)]/20">
												Key takeaway: {tutorReplies[q.id].keyTakeaway}
											</p>
										</div>
									)}
								</div>
							)}
						</div>
					);
				})}
			</div>

			{!submitted && (
				<div className="flex items-center justify-between gap-4">
					<span className="text-xs text-[var(--accent-silver-muted)]">
						{Object.keys(draftAnswers).length < questions.length
							? `Select an option for every question (${Object.keys(draftAnswers).length}/${questions.length}).`
							: "All questions answered — ready to grade."}
					</span>
					<button
						type="button"
						disabled={
							submitting || Object.keys(draftAnswers).length < questions.length
						}
						onClick={() => void handleSubmit()}
						className="px-5 py-2.5 text-xs font-semibold btn-metallic-gold disabled:opacity-45 rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
					>
						{submitting ? "Grading..." : "Check answers"}
					</button>
				</div>
			)}
		</div>
	);
}

interface ChapterSummaryCardProps {
	completedLessonIds: CourseLessonId[];
	onSelectLesson: (id: CourseLessonId) => void;
}

export function ChapterSummaryLab({
	completedLessonIds,
	onSelectLesson,
}: ChapterSummaryCardProps) {
	const [copiedBibtex, setCopiedBibtex] = useState(false);
	const progress = calculateCourseProgress(completedLessonIds);

	const handleCopyBibtex = () => {
		void navigator.clipboard?.writeText(COURSE_BIBTEX);
		setCopiedBibtex(true);
		setTimeout(() => setCopiedBibtex(false), 1800);
	};

	return (
		<div className="space-y-6">
			{/* Progress Summary */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Chapter 1 Architecture Cheat Sheet
						</h3>
						<p className="text-xs text-[var(--accent-silver)]">
							{progress.completedCount} of {progress.totalLessons} sections
							marked complete ({progress.percent}%) · {progress.remainingMinutes}{" "}
							min remaining
						</p>
					</div>
					<button
						type="button"
						onClick={() => onSelectLesson("ch1-11")}
						className="px-4 py-2 text-xs font-semibold btn-metallic-gold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0"
					>
						Proceed to Certification Exam
					</button>
				</div>

				<div className="overflow-x-auto">
					<table className="w-full text-left text-xs border-collapse">
						<thead>
							<tr className="border-b border-[var(--border-clover-strong)] text-[var(--accent-silver-muted)]">
								<th className="py-2 pr-4 font-medium">Architecture</th>
								<th className="py-2 px-4 font-medium">Attention</th>
								<th className="py-2 px-4 font-medium">Examples</th>
								<th className="py-2 pl-4 font-medium">Primary Tasks</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-[var(--border-clover)]">
							<tr>
								<td className="py-2.5 pr-4 font-semibold text-[var(--accent-gold)]">
									Encoder-only
								</td>
								<td className="py-2.5 px-4 text-[var(--accent-silver)]">Bidirectional</td>
								<td className="py-2.5 px-4 font-mono text-[var(--accent-copper)]">
									BERT, RoBERTa, ModernBERT
								</td>
								<td className="py-2.5 pl-4 text-[var(--accent-silver)]">
									Classification, NER, embeddings, extractive QA
								</td>
							</tr>
							<tr>
								<td className="py-2.5 pr-4 font-semibold text-[var(--accent-gold)]">
									Decoder-only
								</td>
								<td className="py-2.5 px-4 text-[var(--accent-silver)]">Causal (masked)</td>
								<td className="py-2.5 px-4 font-mono text-[var(--accent-copper)]">
									Llama 3, Qwen 2.5, Gemma, SmolLM2
								</td>
								<td className="py-2.5 pl-4 text-[var(--accent-silver)]">
									Text generation, chat, coding, reasoning agents
								</td>
							</tr>
							<tr>
								<td className="py-2.5 pr-4 font-semibold text-[var(--accent-gold)]">
									Encoder-Decoder
								</td>
								<td className="py-2.5 px-4 text-[var(--accent-silver)]">
									Bi-dir + Cross + Causal
								</td>
								<td className="py-2.5 px-4 font-mono text-[var(--accent-copper)]">
									T5, Flan-T5, BART, Whisper
								</td>
								<td className="py-2.5 pl-4 text-[var(--accent-silver)]">
									Translation, summarization, speech-to-text
								</td>
							</tr>
						</tbody>
					</table>
				</div>
			</div>

			{/* Apache 2.0 Citation Block */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 space-y-3">
				<div className="flex items-center justify-between gap-3">
					<div>
						<h4 className="text-sm font-semibold text-[var(--accent-gold)]">
							Cite the Hugging Face LLM Course (Apache 2.0)
						</h4>
						<p className="text-xs text-[var(--accent-silver-muted)]">
							Free, ad-free curriculum open for reuse and community translation
						</p>
					</div>
					<button
						type="button"
						onClick={handleCopyBibtex}
						className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-clover-secondary rounded-xl cursor-pointer whitespace-nowrap shrink-0"
					>
						{copiedBibtex ? (
							<>
								<Check className="w-3.5 h-3.5 text-[var(--accent-clover)]" />
								<span className="text-[var(--accent-clover)]">Copied BibTeX</span>
							</>
						) : (
							<>
								<Copy className="w-3.5 h-3.5" />
								<span>Copy BibTeX</span>
							</>
						)}
					</button>
				</div>
				<pre className="p-3.5 rounded-xl bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver-brighter)] text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
					<code>{COURSE_BIBTEX}</code>
				</pre>
			</div>

			{/* Jump back to any incomplete lesson */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5">
				<h4 className="text-sm font-semibold text-[var(--accent-gold)] mb-3">
					Chapter 1 Lesson Status
				</h4>
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
					{CHAPTER_1_LESSONS.map((lesson) => {
						const done = completedLessonIds.includes(lesson.id);
						return (
							<button
								key={lesson.id}
								type="button"
								onClick={() => onSelectLesson(lesson.id)}
								className="card-clover-interactive surface-clover-secondary text-left p-3 rounded-xl border cursor-pointer"
							>
								<div className="flex items-center justify-between text-xs mb-0.5">
									<span className="font-mono text-[var(--accent-copper)]">
										{lesson.sectionNumber}
									</span>
									<span
										className={`font-medium ${
											done ? "text-[var(--accent-clover)]" : "text-[var(--accent-silver-muted)]"
										}`}
									>
										{done ? "Completed" : `${lesson.durationMin} min`}
									</span>
								</div>
								<p className="text-xs font-semibold text-[var(--accent-silver-brighter)] truncate">
									{lesson.title}
								</p>
							</button>
						);
					})}
				</div>
			</div>
		</div>
	);
}
