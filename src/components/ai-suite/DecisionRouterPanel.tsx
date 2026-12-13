import { useState } from "react";
import { CheckCircle2, Gauge, Loader2, Scale, Sparkles } from "lucide-react";
import {
	DECISION_PRESETS,
	type DecisionPreset,
} from "../../lib/aiSuiteEngine";

type DecisionAnswer =
	| {
			type: "noul";
			noul: number;
			confidence: number;
	  }
	| {
			type: "choice";
			choice: string;
			probabilities: Record<string, number>;
			confidence: number;
	  }
	| {
			type: "score";
			score: number;
			legend: Record<string, string>;
			probabilities: Record<string, number>;
			confidence: number;
	  };

interface DecisionsApiResponse {
	model: string;
	answers: Record<string, DecisionAnswer>;
	usage?: {
		total_input_tokens?: number;
		total_output_tokens?: number;
	} | null;
	generatedAt: string;
}

export function DecisionRouterPanel({
	onToast,
}: {
	onToast?: (msg: string) => void;
}) {
	const [selectedPresetId, setSelectedPresetId] = useState<string>(
		DECISION_PRESETS[0].id,
	);
	const currentPreset: DecisionPreset =
		DECISION_PRESETS.find((p) => p.id === selectedPresetId) ??
		DECISION_PRESETS[0];

	const [inputText, setInputText] = useState<string>(
		DECISION_PRESETS[0].sampleInput,
	);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [result, setResult] = useState<DecisionsApiResponse | null>(null);

	const handleSelectPreset = (preset: DecisionPreset) => {
		setSelectedPresetId(preset.id);
		setInputText(preset.sampleInput);
		setResult(null);
		setError(null);
	};

	const handleEvaluate = async () => {
		if (inputText.trim().length < 3) {
			setError("Enter at least 3 characters of content to evaluate.");
			return;
		}
		setLoading(true);
		setError(null);
		try {
			const res = await fetch("/api/ai-suite/decide", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					input: inputText.trim(),
					questions: currentPreset.questions,
				}),
			});
			const data = (await res.json()) as DecisionsApiResponse & {
				error?: string;
			};
			if (!res.ok) {
				throw new Error(data.error || `Decisions request failed (${res.status}).`);
			}
			setResult(data);
			onToast?.("Evaluated calibrated decisions with gemini-decision-1.");
		} catch (err) {
			setError(
				err instanceof Error ? err.message : "Failed to run Decisions API.",
			);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="space-y-6" data-testid="decision-router-panel">
			<div className="rounded-xl border border-neutral-800 bg-neutral-950/90 p-5 space-y-4">
				<div>
					<h2 className="text-base font-semibold text-neutral-100 flex items-center gap-2">
						<Scale className="w-4 h-4 text-[var(--accent-gold)]" aria-hidden="true" />
						<span>Sort, Score &amp; Decide</span>
					</h2>
					<p className="text-xs text-neutral-400 mt-1">
						Run fast, calibrated yes/no gates (<code>noul</code>), multi-class
						routing (<code>choice</code>), and ordered rubric scoring (
						<code>score</code>) in one zero-output-token pass via{" "}
						<span className="font-mono text-neutral-200">gemini-decision-1</span>.
					</p>
				</div>

				<div className="flex flex-wrap gap-2.5">
					{DECISION_PRESETS.map((preset) => {
						const active = preset.id === currentPreset.id;
						return (
							<button
								key={preset.id}
								type="button"
								onClick={() => handleSelectPreset(preset)}
								className={`px-3.5 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
									active
										? "border-[var(--accent-gold)] bg-neutral-800 text-neutral-50 font-semibold"
										: "border-neutral-700 bg-neutral-900 text-neutral-300 hover:bg-neutral-800"
								}`}
							>
								{preset.label}
							</button>
						);
					})}
				</div>

				<p className="text-xs text-neutral-400">{currentPreset.description}</p>

				<div className="space-y-2">
					<label
						htmlFor="decision-input-textarea"
						className="block text-xs font-medium text-neutral-300"
					>
						Input payload to evaluate
					</label>
					<textarea
						id="decision-input-textarea"
						rows={4}
						value={inputText}
						onChange={(e) => setInputText(e.target.value)}
						placeholder="Paste an incident report, support ticket, PR description, or model card..."
						className="w-full rounded-lg border border-neutral-700 bg-neutral-900 px-3.5 py-2.5 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-[var(--accent-gold)]"
					/>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-3 gap-3">
					{Object.entries(currentPreset.questions).map(([key, q]) => (
						<div
							key={key}
							className="rounded-lg border border-neutral-800 bg-neutral-900/70 p-3 space-y-1"
						>
							<div className="flex items-center justify-between gap-2">
								<span className="font-mono text-xs text-[var(--accent-gold)]">
									{key}
								</span>
								<span className="px-2 py-0.5 rounded border border-neutral-700 bg-neutral-950 font-mono text-[11px] text-neutral-300">
									{q.type}
								</span>
							</div>
							<p className="text-xs text-neutral-300 leading-relaxed">
								{q.instructions}
							</p>
						</div>
					))}
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3">
					<button
						type="button"
						disabled={loading}
						onClick={() => void handleEvaluate()}
						className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[var(--accent-gold)] text-neutral-950 font-semibold text-sm hover:opacity-90 disabled:opacity-60 cursor-pointer"
					>
						{loading ? (
							<>
								<Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
								<span>Evaluating Calibrated Decisions...</span>
							</>
						) : (
							<>
								<Sparkles className="w-4 h-4" aria-hidden="true" />
								<span>Evaluate All Questions</span>
							</>
						)}
					</button>

					{result?.usage && (
						<span className="font-mono text-xs text-neutral-400">
							Input tokens: {result.usage.total_input_tokens ?? "—"} · Output
							tokens: {result.usage.total_output_tokens ?? 0}
						</span>
					)}
				</div>

				{error && (
					<div
						role="alert"
						className="rounded-lg border border-red-500/40 bg-red-950/40 px-4 py-3 text-xs text-red-200"
					>
						{error}
					</div>
				)}
			</div>

			{result && (
				<div
					data-testid="decision-results-grid"
					className="grid grid-cols-1 lg:grid-cols-3 gap-4"
				>
					{Object.entries(result.answers).map(([key, answer]) => (
						<div
							key={key}
							className="rounded-xl border border-neutral-800 bg-neutral-950 p-4 space-y-3"
						>
							<div className="flex items-center justify-between gap-2">
								<span className="font-mono text-xs font-semibold text-neutral-100">
									{key}
								</span>
								<span className="inline-flex items-center gap-1 text-xs text-[var(--accent-gold)]">
									<Gauge className="w-3.5 h-3.5" aria-hidden="true" />
									{Math.round((answer.confidence ?? 0) * 100)}% conf.
								</span>
							</div>

							{answer.type === "noul" && (
								<div className="space-y-2">
									<div className="flex items-baseline justify-between">
										<span className="text-lg font-bold text-neutral-50">
											{answer.noul >= 0.5 ? "YES" : "NO"}
										</span>
										<span className="font-mono text-xs text-neutral-300">
											P(yes) = {(answer.noul * 100).toFixed(1)}%
										</span>
									</div>
									<div className="h-2 rounded-full bg-neutral-800 overflow-hidden">
										<div
											className="h-full bg-[var(--accent-gold)] transition-all"
											style={{ width: `${Math.round(answer.noul * 100)}%` }}
										/>
									</div>
								</div>
							)}

							{answer.type === "choice" && (
								<div className="space-y-2.5">
									<div className="flex items-center gap-1.5 text-sm font-semibold text-neutral-50">
										<CheckCircle2
											className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
											aria-hidden="true"
										/>
										<span className="font-mono">{answer.choice}</span>
									</div>
									<div className="space-y-1.5">
										{Object.entries(answer.probabilities ?? {})
											.sort(([, a], [, b]) => b - a)
											.map(([opt, prob]) => (
												<div key={opt} className="space-y-0.5">
													<div className="flex justify-between text-[11px] text-neutral-300">
														<span className="font-mono">{opt}</span>
														<span>{(prob * 100).toFixed(1)}%</span>
													</div>
													<div className="h-1.5 rounded-full bg-neutral-800 overflow-hidden">
														<div
															className="h-full bg-[var(--accent-gold)]/85"
															style={{ width: `${Math.round(prob * 100)}%` }}
														/>
													</div>
												</div>
											))}
									</div>
								</div>
							)}

							{answer.type === "score" && (
								<div className="space-y-2.5">
									<div className="flex items-baseline justify-between">
										<span className="text-lg font-bold text-neutral-50">
											{answer.score.toFixed(2)} /{" "}
											{Math.max(1, Object.keys(answer.legend ?? {}).length - 1)}
										</span>
										<span className="text-xs text-neutral-400">
											Expected rubric score
										</span>
									</div>
									<div className="space-y-1.5">
										{Object.entries(answer.legend ?? {}).map(([idx, label]) => {
											const prob = answer.probabilities?.[idx] ?? 0;
											return (
												<div key={idx} className="space-y-0.5">
													<div className="flex justify-between gap-2 text-[11px] text-neutral-300">
														<span className="truncate">
															[{idx}] {label}
														</span>
														<span className="shrink-0">
															{(prob * 100).toFixed(1)}%
														</span>
													</div>
													<div className="h-1.5 rounded-full bg-neutral-800 overflow-hidden">
														<div
															className="h-full bg-[var(--accent-copper)]"
															style={{ width: `${Math.round(prob * 100)}%` }}
														/>
													</div>
												</div>
											);
										})}
									</div>
								</div>
							)}
						</div>
					))}
				</div>
			)}
		</div>
	);
}
