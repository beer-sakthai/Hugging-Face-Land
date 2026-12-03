import { useMemo, useState } from "react";
import {
	ARCHITECTURE_PROFILES,
	ATTENTION_SAMPLE_SENTENCES,
	TASK_TO_ARCH_RECOMMENDATIONS,
	computeAttentionMatrix,
	type TransformerArchId,
} from "../../lib/llmCourseEngine";

const TRANSFORMER_TIMELINE = [
	{
		year: "2017",
		milestone: "Original Transformer",
		detail:
			"'Attention Is All You Need' replaces recurrence (RNN/LSTM) with parallelizable self-attention for translation.",
	},
	{
		year: "2018",
		milestone: "GPT & BERT Split",
		detail:
			"GPT proves Decoder-only causal pretraining; BERT proves Encoder-only bidirectional masked pretraining.",
	},
	{
		year: "2019–2020",
		milestone: "T5, BART, DistilBERT & GPT-3",
		detail:
			"Seq2Seq unifies text-to-text tasks; distillation shrinks models; 175B parameters unlock few-shot in-context learning.",
	},
	{
		year: "2023–2026",
		milestone: "Open-Weight LLMs & Reasoning",
		detail:
			"Llama, Mistral, Qwen, Gemma, SmolLM2, ModernBERT, and GRPO reasoning models make frontier capabilities open on the Hub.",
	},
];

export function TransferLearningLab() {
	const [objective, setObjective] = useState<"clm" | "mlm">("clm");
	const [stepIndex, setStepIndex] = useState<number>(3);

	const clmTokens = ["Hugging", "Face", "makes", "open", "models", "accessible"];
	const mlmTokens = ["Transformers", "use", "[MASK]", "to", "weigh", "context"];

	return (
		<div className="space-y-6">
			{/* Timeline */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6">
				<h3 className="text-base font-semibold text-[var(--accent-gold)] mb-4">
					Evolution of Transformer Models (2017–2026)
				</h3>
				<div className="grid grid-cols-1 md:grid-cols-4 gap-4">
					{TRANSFORMER_TIMELINE.map((item) => (
						<div
							key={item.year}
							className="card-clover-interactive surface-clover-secondary border rounded-xl p-4"
						>
							<p className="text-xs font-mono tabular-nums font-semibold text-[var(--accent-copper)] mb-1">
								{item.year}
							</p>
							<p className="text-sm font-semibold text-[#ECEEF2] mb-1.5">
								{item.milestone}
							</p>
							<p className="text-xs text-[#B4BAC4] leading-relaxed">
								{item.detail}
							</p>
						</div>
					))}
				</div>
			</div>

			{/* Pretraining vs Fine-tuning Comparison */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6">
				<h3 className="text-base font-semibold text-[var(--accent-gold)] mb-1">
					Transfer Learning: Pretraining vs. Fine-Tuning
				</h3>
				<p className="text-xs text-[#B4BAC4] mb-4">
					Training a frontier LLM from scratch requires trillions of tokens and
					thousands of GPU-days. Transfer learning downloads the pretrained
					weights from the Hub and adapts them to your task in minutes.
				</p>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-2">
						<div className="flex items-center justify-between text-xs text-[#9CA2AD]">
							<span className="font-semibold text-[#ECEEF2] text-sm">
								Stage 1: Self-Supervised Pretraining
							</span>
							<span className="font-mono tabular-nums">
								Weeks · Trillions of tokens
							</span>
						</div>
						<p className="text-xs text-[#B4BAC4] leading-relaxed">
							Starts from random weights and optimizes a self-supervised
							language objective directly over raw text—no manual human labels
							needed.
						</p>
						<div className="pt-2 border-t border-[#24231F] grid grid-cols-2 gap-3 text-xs">
							<div>
								<p className="text-[#8E95A1]">Compute Budget</p>
								<p className="font-mono tabular-nums font-semibold text-[var(--accent-copper)]">
									10,000+ GPU hrs
								</p>
							</div>
							<div>
								<p className="text-[#8E95A1]">Output Artifact</p>
								<p className="font-semibold text-[#ECEEF2]">
									General Base Model
								</p>
							</div>
						</div>
					</div>

					<div className="border border-[#D4AF37]/40 rounded-xl p-4 bg-[#17130D] space-y-2">
						<div className="flex items-center justify-between text-xs text-[#9CA2AD]">
							<span className="font-semibold text-[#ECEEF2] text-sm">
								Stage 2: Task Fine-Tuning (Transfer)
							</span>
							<span className="font-mono tabular-nums text-[var(--accent-clover)]">
								Minutes · 1K–50K examples
							</span>
						</div>
						<p className="text-xs text-[#C8CDD6] leading-relaxed">
							Initializes from the Hub checkpoint and updates weights (or LoRA
							adapters) on domain-specific labeled data with dramatically lower
							cost and emissions.
						</p>
						<div className="pt-2 border-t border-[#D4AF37]/25 grid grid-cols-2 gap-3 text-xs">
							<div>
								<p className="text-[#9CA2AD]">Compute Budget</p>
								<p className="font-mono tabular-nums font-semibold text-[var(--accent-clover)]">
									0.5–4 GPU hrs
								</p>
							</div>
							<div>
								<p className="text-[#9CA2AD]">Output Artifact</p>
								<p className="font-semibold text-[var(--accent-gold)]">
									Domain Specialist Model
								</p>
							</div>
						</div>
					</div>
				</div>
			</div>

			{/* Interactive Self-Supervised Objective Stepper */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Interactive Pretraining Objective Explorer
						</h3>
						<p className="text-xs text-[#B4BAC4]">
							Toggle between Causal Language Modeling (Decoder LLMs) and Masked
							Language Modeling (Encoders).
						</p>
					</div>
					<div className="flex items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
						<button
							type="button"
							onClick={() => setObjective("clm")}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								objective === "clm"
									? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[#A7ADB7] hover:text-[#ECEEF2] border border-transparent"
							}`}
						>
							Causal LM (Next Token)
						</button>
						<button
							type="button"
							onClick={() => setObjective("mlm")}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
								objective === "mlm"
									? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[#A7ADB7] hover:text-[#ECEEF2] border border-transparent"
							}`}
						>
							Masked LM (Fill Mask)
						</button>
					</div>
				</div>

				{objective === "clm" ? (
					<div className="space-y-4 card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<label
								htmlFor="clm-step-slider"
								className="text-xs font-medium text-[#D4D8DF]"
							>
								Autoregressive step: {stepIndex} of {clmTokens.length - 1}
							</label>
							<input
								id="clm-step-slider"
								type="range"
								min={1}
								max={clmTokens.length - 1}
								value={stepIndex}
								onChange={(e) => setStepIndex(Number(e.target.value))}
								className="w-44 accent-[#D4AF37] cursor-pointer"
							/>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							{clmTokens.map((tok, idx) => {
								const isInput = idx < stepIndex;
								const isTarget = idx === stepIndex;
								return (
									<span
										key={tok}
										className={`px-3 py-1.5 rounded-xl text-sm font-mono border ${
											isTarget
												? "btn-metallic-gold border-[#D4AF37] font-semibold"
												: isInput
													? "bg-[#191916] text-[#ECEEF2] border-[#32312C]"
													: "bg-[#11110F] text-[#666C76] border-dashed border-[#2C2B27]"
										}`}
									>
										{isTarget ? `Predict: "${tok}"` : isInput ? tok : "hidden"}
									</span>
								);
							})}
						</div>
						<p className="text-xs text-[#B4BAC4]">
							The decoder reads only the visible prefix tokens on the left and
							predicts the highlighted next token. Future tokens remain masked
							out.
						</p>
					</div>
				) : (
					<div className="space-y-4 card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<div className="flex flex-wrap items-center gap-2">
							{mlmTokens.map((tok) => {
								const isMask = tok === "[MASK]";
								return (
									<span
										key={tok}
										className={`px-3 py-1.5 rounded-xl text-sm font-mono border ${
											isMask
												? "bg-[#D4AF37]/20 text-[#F3E2BA] border-[#D4AF37]/50 font-semibold"
												: "bg-[#191916] text-[#ECEEF2] border-[#32312C]"
										}`}
									>
										{isMask ? "[MASK] -> self-attention (94.2%)" : tok}
									</span>
								);
							})}
						</div>
						<p className="text-xs text-[#B4BAC4]">
							The encoder sees both left context (&quot;Transformers use&quot;)
							and right context (&quot;to weigh context&quot;) simultaneously to
							reconstruct the masked token.
						</p>
					</div>
				)}
			</div>
		</div>
	);
}

export function SelfAttentionLab() {
	const [sentenceId, setSentenceId] = useState<string>(
		ATTENTION_SAMPLE_SENTENCES[0].id,
	);
	const [focusIdx, setFocusIdx] = useState<number>(6);
	const [mode, setMode] = useState<"encoder" | "decoder">("encoder");

	const sentence =
		ATTENTION_SAMPLE_SENTENCES.find((s) => s.id === sentenceId) ??
		ATTENTION_SAMPLE_SENTENCES[0];

	const safeFocus = Math.min(focusIdx, sentence.tokens.length - 1);

	const attention = useMemo(
		() => computeAttentionMatrix(sentence.tokens, mode),
		[sentence.tokens, mode],
	);

	const focusedWeights = attention.weights[safeFocus] ?? [];
	const tokenCount = sentence.tokens.length;
	const svgWidth = 760;
	const svgHeight = 205;
	const padX = 48;
	const stepX = (svgWidth - padX * 2) / Math.max(1, tokenCount - 1);
	const baselineY = 160;

	return (
		<div className="space-y-6">
			{/* 3-Part Architecture Flow: Tokenizer -> Body -> Head */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Interactive Self-Attention Arc Visualizer
						</h3>
						<p className="text-xs text-[#B4BAC4]">
							Click any token below to inspect which context words receive the
							highest attention weight.
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<div className="flex items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
							{ATTENTION_SAMPLE_SENTENCES.map((s) => (
								<button
									key={s.id}
									type="button"
									onClick={() => {
										setSentenceId(s.id);
										setFocusIdx(s.id === "pronoun" ? 6 : 5);
									}}
									className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										sentenceId === s.id
											? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
											: "text-[#A7ADB7] hover:text-[#ECEEF2] border border-transparent"
									}`}
								>
									{s.label}
								</button>
							))}
						</div>
						<div className="flex items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
							<button
								type="button"
								onClick={() => setMode("encoder")}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									mode === "encoder"
										? "bg-[#22211D] text-[var(--accent-clover)] border border-[#D4AF37]/35"
										: "text-[#A7ADB7] hover:text-[#ECEEF2] border border-transparent"
								}`}
							>
								Bidirectional
							</button>
							<button
								type="button"
								onClick={() => setMode("decoder")}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									mode === "decoder"
										? "bg-[#22211D] text-[var(--accent-clover)] border border-[#D4AF37]/35"
										: "text-[#A7ADB7] hover:text-[#ECEEF2] border border-transparent"
								}`}
							>
								Causal Mask
							</button>
						</div>
					</div>
				</div>

				{/* Interactive SVG Arc Diagram */}
				<div className="border border-[#282723] rounded-xl bg-[#0D0D0B] p-4 overflow-x-auto">
					<svg
						viewBox={`0 0 ${svgWidth} ${svgHeight}`}
						className="w-full min-w-[560px] h-auto"
						role="img"
						aria-label={`Self-attention arcs for token ${sentence.tokens[safeFocus]}`}
					>
						{sentence.tokens.map((tok, targetIdx) => {
							const w = focusedWeights[targetIdx] ?? 0;
							if (w <= 0.005) return null;
							const x1 = padX + safeFocus * stepX;
							const x2 = padX + targetIdx * stepX;
							const midX = (x1 + x2) / 2;
							const span = Math.abs(targetIdx - safeFocus);
							const arcHeight =
								targetIdx === safeFocus
									? 36
									: Math.min(130, 32 + span * 18);
							const d =
								targetIdx === safeFocus
									? `M ${x1 - 8} ${baselineY - 12} C ${x1 - 24} ${baselineY - 56}, ${x1 + 24} ${baselineY - 56}, ${x1 + 8} ${baselineY - 12}`
									: `M ${x1} ${baselineY - 12} Q ${midX} ${baselineY - arcHeight} ${x2} ${baselineY - 12}`;
							const opacity = Math.min(1, 0.2 + w * 2.1);
							const strokeWidth = Math.max(1.2, w * 9.5);
							return (
								<path
									key={`arc-${tok}-${targetIdx}`}
									d={d}
									fill="none"
									stroke={w > 0.25 ? "#D4AF37" : "#E5C98B"}
									strokeOpacity={opacity}
									strokeWidth={strokeWidth}
									strokeLinecap="round"
								/>
							);
						})}

						{sentence.tokens.map((tok, idx) => {
							const cx = padX + idx * stepX;
							const isFocused = idx === safeFocus;
							const w = focusedWeights[idx] ?? 0;
							const isBlocked = !attention.mask[safeFocus]?.[idx];
							return (
								<g key={`node-${tok}-${idx}`}>
									<circle
										cx={cx}
										cy={baselineY - 8}
										r={isFocused ? 6.5 : 4.5}
										fill={
											isFocused
												? "#E5C98B"
												: isBlocked
													? "#3B3A35"
													: "#D4AF37"
										}
										fillOpacity={
											isFocused
												? 1
												: isBlocked
													? 0.7
													: Math.max(0.3, w * 2.4)
										}
									/>
									<text
										x={cx}
										y={baselineY + 14}
										textAnchor="middle"
										className="fill-[#ECEEF2] font-mono"
										style={{
											fontSize: "12px",
											fontWeight: isFocused ? 700 : 500,
										}}
									>
										{tok}
									</text>
									<text
										x={cx}
										y={baselineY + 31}
										textAnchor="middle"
										className="fill-[#9CA2AD] font-mono"
										style={{ fontSize: "10px" }}
									>
										{isBlocked ? "masked" : `${Math.round(w * 100)}%`}
									</text>
								</g>
							);
						})}
					</svg>
				</div>

				{/* Accessible Token Focus Buttons */}
				<div className="flex flex-wrap items-center gap-2">
					<span className="text-xs text-[#9CA2AD] mr-1">Focus token:</span>
					{sentence.tokens.map((tok, idx) => {
						const active = idx === safeFocus;
						return (
							<button
								key={`btn-${tok}-${idx}`}
								type="button"
								onClick={() => setFocusIdx(idx)}
								className={`px-3 py-1.5 rounded-xl text-xs font-mono transition-all cursor-pointer whitespace-nowrap shrink-0 border ${
									active
										? "btn-metallic-gold border-[#D4AF37] font-semibold"
										: "bg-[#0F0F0D] text-[#D4D8DF] border-[#2E2D28] hover:border-[#D4AF37]/50"
								}`}
							>
								{tok}
							</button>
						);
					})}
				</div>

				<p className="text-xs text-[#B4BAC4]">{sentence.description}</p>
			</div>

			{/* Shared Body vs Task-Specific Heads */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6">
				<h3 className="text-base font-semibold text-[var(--accent-gold)] mb-3">
					Body + Swappable Task Head Pattern
				</h3>
				<div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="font-semibold text-[var(--accent-gold)] mb-1">
							1. Shared Transformer Body
						</p>
						<p className="text-[#B4BAC4] leading-relaxed">
							Outputs a high-dimensional hidden vector (e.g., 768 or 4096 dims)
							for every input token, encoding rich grammar and meaning.
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="font-semibold text-[var(--accent-copper)] mb-1">
							2. Task-Specific Head
						</p>
						<p className="text-[#B4BAC4] leading-relaxed">
							A lightweight linear projection layer attached on top: sequence
							classification (2–N classes), token NER, or vocabulary LM head
							(32K–128K logits).
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="font-semibold text-[var(--accent-clover)] mb-1">
							3. Why This Matters
						</p>
						<p className="text-[#B4BAC4] leading-relaxed">
							The exact same pretrained checkpoint can solve sentiment, NER, or
							retrieval simply by swapping the final head during fine-tuning.
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

const MATRIX_TOKENS = ["The", "LLM", "learns", "fast"];

export function ArchitecturesWorkbenchLab() {
	const [selectedArch, setSelectedArch] =
		useState<TransformerArchId>("decoder");

	const profile =
		ARCHITECTURE_PROFILES.find((a) => a.id === selectedArch) ??
		ARCHITECTURE_PROFILES[1];

	const matrixData = useMemo(
		() =>
			computeAttentionMatrix(
				MATRIX_TOKENS,
				selectedArch === "decoder" ? "decoder" : "encoder",
			),
		[selectedArch],
	);

	return (
		<div className="space-y-6">
			{/* Architecture Selector Tabs */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Three Transformer Families
						</h3>
						<p className="text-xs text-[#B4BAC4]">
							Inspect attention masks, pretraining objectives, and ideal
							production tasks for each architecture.
						</p>
					</div>
					<div
						role="tablist"
						aria-label="Transformer architecture family"
						className="flex flex-wrap items-center gap-1 p-1 surface-clover-secondary border rounded-xl"
					>
						{ARCHITECTURE_PROFILES.map((item) => {
							const active = item.id === selectedArch;
							return (
								<button
									key={item.id}
									type="button"
									role="tab"
									aria-selected={active}
									onClick={() => setSelectedArch(item.id)}
									className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										active
											? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
											: "text-[#A7ADB7] hover:text-[#ECEEF2] border border-transparent"
									}`}
								>
									{item.name}
								</button>
							);
						})}
					</div>
				</div>

				<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
					{/* Left: Architecture Spec */}
					<div className="lg:col-span-7 space-y-4">
						<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-5 space-y-3">
							<p className="text-xs font-medium text-[var(--accent-copper)]">
								{profile.tagline}
							</p>
							<h4 className="text-lg font-semibold text-[#ECEEF2]">
								{profile.name}
							</h4>

							<div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
								<div>
									<p className="text-[#8E95A1] mb-0.5">Attention Pattern</p>
									<p className="font-medium text-[var(--accent-gold)]">
										{profile.attentionPattern}
									</p>
								</div>
								<div>
									<p className="text-[#8E95A1] mb-0.5">Pretraining Objective</p>
									<p className="font-medium text-[var(--accent-clover)]">
										{profile.pretrainingObjective}
									</p>
								</div>
							</div>

							<div className="pt-2 border-t border-[#24231F]">
								<p className="text-xs text-[#8E95A1] mb-1.5">
									Representative Model Families
								</p>
								<p className="text-xs font-mono text-[#D4D8DF]">
									{profile.representativeModels.join(" · ")}
								</p>
							</div>

							<div className="pt-2 border-t border-[#24231F]">
								<p className="text-xs font-semibold text-[#ECEEF2] mb-1.5">
									Best Production Use Cases
								</p>
								<ul className="space-y-1 text-xs text-[#B4BAC4] list-disc pl-4">
									{profile.bestUseCases.map((u) => (
										<li key={u}>{u}</li>
									))}
								</ul>
							</div>

							<p className="text-xs text-[#B4BAC4] pt-2 border-t border-[#24231F]">
								<span className="font-semibold text-[var(--accent-copper)]">
									Trade-off:{" "}
								</span>
								{profile.notIdealFor}
							</p>
						</div>
					</div>

					{/* Right: Interactive Attention Mask Matrix */}
					<div className="lg:col-span-5 card-clover-interactive surface-clover-secondary border rounded-xl p-5 space-y-3">
						<div className="flex items-center justify-between">
							<h4 className="text-xs font-semibold text-[#ECEEF2]">
								Attention Mask Matrix ({MATRIX_TOKENS.length}×
								{MATRIX_TOKENS.length})
							</h4>
							<span className="text-xs text-[var(--accent-gold)] font-mono">
								{selectedArch === "decoder"
									? "Causal Lower-Triangular"
									: selectedArch === "encoder"
										? "Full Bidirectional"
										: "Encoder Bi-Dir + Cross"}
							</span>
						</div>

						<div className="overflow-x-auto">
							<table
								className="w-full border-collapse text-xs font-mono"
								data-testid="attention-mask-matrix"
							>
								<thead>
									<tr>
										<th className="p-1.5 text-left text-[#8B919C] font-normal">
											Q \ K
										</th>
										{MATRIX_TOKENS.map((tok) => (
											<th
												key={`col-${tok}`}
												className="p-1.5 text-center font-medium text-[#D4D8DF]"
											>
												{tok}
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{MATRIX_TOKENS.map((rowTok, rIdx) => (
										<tr key={`row-${rowTok}`}>
											<td className="p-1.5 font-medium text-[#D4D8DF]">
												{rowTok}
											</td>
											{MATRIX_TOKENS.map((colTok, cIdx) => {
												const allowed = matrixData.mask[rIdx][cIdx];
												const weight = matrixData.weights[rIdx][cIdx];
												return (
													<td
														key={`${rowTok}-${colTok}`}
														className="p-1 text-center"
													>
														<div
															className={`rounded-lg py-2 px-1 tabular-nums text-[11px] border ${
																allowed
																	? "bg-[#D4AF37]/15 border-[#D4AF37]/45 text-[#F3E2BA] font-semibold"
																	: "bg-[#181815] border-[#262522] text-[#666C76]"
															}`}
														>
															{allowed ? weight.toFixed(2) : "−∞"}
														</div>
													</td>
												);
											})}
										</tr>
									))}
								</tbody>
							</table>
						</div>

						<p className="text-xs text-[#9CA2AD] leading-relaxed">
							{selectedArch === "decoder"
								? "Upper-right cells are set to −∞ before softmax so tokens cannot inspect future words during autoregressive generation."
								: selectedArch === "encoder"
									? "Every query token attends to every key token across the full sequence simultaneously."
									: "The encoder uses this full bidirectional matrix over the source text, while a separate causal decoder cross-attends to encoder states."}
						</p>
					</div>
				</div>
			</div>

			{/* Task-to-Architecture Decision Matrix */}
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6">
				<h3 className="text-base font-semibold text-[var(--accent-gold)] mb-3">
					Choosing the Right Architecture for Your Task
				</h3>
				<div className="overflow-x-auto">
					<table className="w-full text-left text-xs border-collapse">
						<thead>
							<tr className="border-b border-[#262522] text-[#9CA2AD]">
								<th className="py-2.5 pr-4 font-medium">Product Task</th>
								<th className="py-2.5 px-4 font-medium">Recommended</th>
								<th className="py-2.5 px-4 font-medium">Why It Fits</th>
								<th className="py-2.5 pl-4 font-medium">Hub Starting Point</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-[#22211D]">
							{TASK_TO_ARCH_RECOMMENDATIONS.map((row) => (
								<tr key={row.id} className="align-top">
									<td className="py-3 pr-4 font-medium text-[#ECEEF2]">
										{row.task}
									</td>
									<td className="py-3 px-4 whitespace-nowrap">
										<button
											type="button"
											onClick={() => setSelectedArch(row.recommended)}
											className="text-[var(--accent-gold)] hover:text-[var(--accent-clover)] underline font-medium cursor-pointer"
										>
											{row.recommended}
										</button>
									</td>
									<td className="py-3 px-4 text-[#B4BAC4]">{row.rationale}</td>
									<td className="py-3 pl-4 font-mono text-[var(--accent-copper)]">
										{row.exampleModel}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>
		</div>
	);
}
