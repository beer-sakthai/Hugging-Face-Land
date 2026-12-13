import { useMemo, useRef, useState } from "react";
import {
	Check,
	Copy,
	Play,
	RefreshCw,
	SlidersHorizontal,
	Sparkles,
	Square,
} from "lucide-react";
import {
	getRecommendedAssetsForModality,
	runClientSidePromptAnalysis,
	type HfInferenceRun,
	type HfProjectIdentity,
	type HfServingMode,
} from "../../lib/hfLandEngine";
import { InferenceLatencyTrendsChart } from "./InferenceLatencyTrendsChart";
import { InferenceLatencyHistogram } from "./InferenceLatencyHistogram";
import { ServingModeFilterBar } from "./ServingModeFilterBar";
import type { ServingModeFilter } from "../../lib/inferenceLatencyAnalytics";
import {
	FREE_GEMINI_MODELS,
	type CompareStreamEvent,
	type FreeGeminiModelId,
} from "../../lib/aiWorkspaceEngine";

interface HfInferenceLabViewProps {
	identity: HfProjectIdentity;
	servingMode: HfServingMode;
	inferenceRuns: HfInferenceRun[];
	hfTokenConfigured: boolean;
	onChangeServingMode: (mode: HfServingMode) => Promise<void>;
	onUpdateRuns: (runs: HfInferenceRun[]) => void;
}

const SERVING_MODES: Array<{
	id: HfServingMode;
	label: string;
	detail: string;
}> = [
	{
		id: "inference-providers",
		label: "Shared Cloud",
		detail: "Quick pay-as-you-go routing to hosted Hugging Face models",
	},
	{
		id: "inference-endpoints",
		label: "Private Server",
		detail: "Your own dedicated GPU server for steady speed",
	},
	{
		id: "tei-embeddings",
		label: "Search Vectors",
		detail: "Fast text matching and smart search ranking",
	},
];

export function HfInferenceLabView({
	identity,
	servingMode,
	inferenceRuns,
	hfTokenConfigured,
	onChangeServingMode,
	onUpdateRuns,
}: HfInferenceLabViewProps) {
	const modalityRec = useMemo(
		() => getRecommendedAssetsForModality(identity.modality),
		[identity.modality],
	);

	const [prompt, setPrompt] = useState(modalityRec.samplePrompt);
	const [temperature, setTemperature] = useState(0.4);
	const [maxTokens, setMaxTokens] = useState(256);
	const [showSettings, setShowSettings] = useState(false);
	const [telemetryModeFilter, setTelemetryModeFilter] =
		useState<ServingModeFilter>("all");

	const [output, setOutput] = useState("");
	const [copiedOutput, setCopiedOutput] = useState(false);
	const [streaming, setStreaming] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [healthResult, setHealthResult] = useState<{
		status: string;
		servingMode: string;
		modelId: string;
		hfTokenConfigured: boolean;
		checkedAt: string;
	} | null>(null);
	const [checkingHealth, setCheckingHealth] = useState(false);

	const abortRef = useRef<AbortController | null>(null);
	const compareAbortRef = useRef<AbortController | null>(null);

	// Live Free-Tier Gemini Side-by-Side Compare Lab state
	const [comparePrompt, setComparePrompt] = useState(
		"Explain KV-cache memory scaling during long-context autoregressive decoding in 3 concise bullets.",
	);
	const [comparing, setComparing] = useState(false);
	const [compareGlobalError, setCompareGlobalError] = useState<string | null>(
		null,
	);
	const [compareState, setCompareState] = useState<
		Record<
			FreeGeminiModelId,
			{
				text: string;
				ttftMs: number | null;
				totalLatencyMs: number | null;
				outputTokens: number | null;
				tokensPerSec: number | null;
				done: boolean;
				error: string | null;
			}
		>
	>({
		"gemini-3.1-flash-lite": {
			text: "",
			ttftMs: null,
			totalLatencyMs: null,
			outputTokens: null,
			tokensPerSec: null,
			done: false,
			error: null,
		},
		"gemini-4-hydrogen": {
			text: "",
			ttftMs: null,
			totalLatencyMs: null,
			outputTokens: null,
			tokensPerSec: null,
			done: false,
			error: null,
		},
	});

	const clientAnalysis = useMemo(
		() => runClientSidePromptAnalysis(prompt),
		[prompt],
	);

	const handleCopyOutput = async () => {
		if (!output) return;
		try {
			await navigator.clipboard.writeText(output);
			setCopiedOutput(true);
			setTimeout(() => setCopiedOutput(false), 1800);
		} catch {
			// Ignore clipboard permission errors in restricted contexts
		}
	};

	const handleCheckHealth = async () => {
		setCheckingHealth(true);
		try {
			const res = await fetch("/api/hf/health");
			if (res.ok) {
				const data = await res.json();
				setHealthResult(data);
			}
		} finally {
			setCheckingHealth(false);
		}
	};

	const handleRunInference = async (e?: React.FormEvent) => {
		e?.preventDefault();
		setErrorMsg(null);

		if (prompt.trim().length < 3) {
			setErrorMsg("Enter a prompt of at least 3 characters before streaming.");
			return;
		}

		abortRef.current?.abort();
		const controller = new AbortController();
		abortRef.current = controller;

		setOutput("");
		setStreaming(true);

		try {
			const response = await fetch("/api/hf/inference", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					prompt: prompt.trim(),
					temperature,
					maxTokens,
					servingMode,
				}),
				signal: controller.signal,
			});

			if (!response.ok) {
				const errBody = (await response.json().catch(() => ({}))) as {
					error?: string;
				};
				throw new Error(errBody.error ?? "Inference request failed.");
			}

			const reader = response.body?.getReader();
			if (!reader) throw new Error("Streaming reader unavailable.");

			const decoder = new TextDecoder();
			let buffer = "";

			while (true) {
				const { value, done } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });

				const events = buffer.split("\n\n");
				buffer = events.pop() ?? "";

				for (const rawEvent of events) {
					const line = rawEvent.trim();
					if (!line.startsWith("data:")) continue;
					const jsonStr = line.slice(5).trim();
					if (!jsonStr || jsonStr === "[DONE]") continue;

					try {
						const parsed = JSON.parse(jsonStr) as {
							type?: string;
							delta?: string;
							runs?: HfInferenceRun[];
						};
						if (parsed.type === "delta" && typeof parsed.delta === "string") {
							setOutput((prev) => prev + parsed.delta);
						} else if (parsed.type === "done" && Array.isArray(parsed.runs)) {
							onUpdateRuns(parsed.runs);
						}
					} catch {
						// Skip partial chunk
					}
				}
			}
		} catch (err) {
			if ((err as Error).name !== "AbortError") {
				setErrorMsg((err as Error).message || "Stream interrupted.");
			}
		} finally {
			setStreaming(false);
		}
	};

	const handleCancel = () => {
		abortRef.current?.abort();
		setStreaming(false);
	};

	const handleRunGeminiCompare = async (e?: React.FormEvent) => {
		e?.preventDefault();
		setCompareGlobalError(null);
		if (comparePrompt.trim().length < 2) {
			setCompareGlobalError(
				"Enter a prompt of at least 2 characters to benchmark both free-tier Gemini models.",
			);
			return;
		}

		compareAbortRef.current?.abort();
		const controller = new AbortController();
		compareAbortRef.current = controller;

		setComparing(true);
		setCompareState({
			"gemini-3.1-flash-lite": {
				text: "",
				ttftMs: null,
				totalLatencyMs: null,
				outputTokens: null,
				tokensPerSec: null,
				done: false,
				error: null,
			},
			"gemini-4-hydrogen": {
				text: "",
				ttftMs: null,
				totalLatencyMs: null,
				outputTokens: null,
				tokensPerSec: null,
				done: false,
				error: null,
			},
		});

		try {
			const response = await fetch("/api/ai/compare-stream", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ prompt: comparePrompt.trim() }),
				signal: controller.signal,
			});

			if (!response.ok) {
				const errJson = (await response.json().catch(() => ({}))) as {
					error?: string;
				};
				throw new Error(
					errJson.error ?? "Gemini side-by-side comparison failed.",
				);
			}

			const reader = response.body?.getReader();
			if (!reader) throw new Error("Streaming reader unavailable.");

			const decoder = new TextDecoder();
			let buffer = "";

			while (true) {
				const { value, done } = await reader.read();
				if (done) break;
				buffer += decoder.decode(value, { stream: true });

				const chunks = buffer.split("\n\n");
				buffer = chunks.pop() ?? "";

				for (const rawChunk of chunks) {
					const trimmed = rawChunk.trim();
					if (!trimmed.startsWith("data:")) continue;
					const jsonStr = trimmed.slice(5).trim();
					if (!jsonStr) continue;
					try {
						const evt = JSON.parse(jsonStr) as CompareStreamEvent;
						if (evt.type === "delta") {
							setCompareState((prev) => ({
								...prev,
								[evt.model]: {
									...prev[evt.model],
									text: prev[evt.model].text + evt.delta,
								},
							}));
						} else if (evt.type === "model-done") {
							setCompareState((prev) => ({
								...prev,
								[evt.model]: {
									...prev[evt.model],
									ttftMs: evt.ttftMs,
									totalLatencyMs: evt.totalLatencyMs,
									outputTokens: evt.outputTokens,
									tokensPerSec: evt.tokensPerSec,
									done: true,
								},
							}));
						} else if (evt.type === "model-error") {
							setCompareState((prev) => ({
								...prev,
								[evt.model]: {
									...prev[evt.model],
									error: evt.error,
									done: true,
								},
							}));
						}
					} catch {
						// Ignore incomplete SSE line
					}
				}
			}
		} catch (err) {
			if ((err as Error).name !== "AbortError") {
				setCompareGlobalError(
					(err as Error).message || "Gemini comparison stream interrupted.",
				);
			}
		} finally {
			setComparing(false);
		}
	};

	const handleStopCompare = () => {
		compareAbortRef.current?.abort();
		setComparing(false);
	};

	const latestRun = inferenceRuns[0];

	return (
		<div className="space-y-6" data-testid="hf-inference-lab-view">
			{/* Dimensional Hero Header + Serving Mode Switcher */}
			<section className="dimension-hero rounded-2xl border border-[var(--border-clover)] bg-[var(--surface-clover-secondary)] p-6 space-y-5">
				<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
					<div>
						<h1 className="font-editorial text-2xl sm:text-3xl font-bold tracking-tight text-[var(--accent-silver-brighter)]">
							Test Models &amp; Speed Lab
						</h1>
						<p className="mt-1.5 text-sm text-[var(--accent-silver)] max-w-2xl">
							Try out live streaming replies, switch hosting options, and see how
							fast your model answers—with zero API key required in free sandbox
							mode.
						</p>
					</div>

					<div
						role="group"
						aria-label="Serving mode switcher"
						className="inline-flex flex-wrap items-center gap-1 p-1 bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-xl self-start lg:self-auto"
					>
						{SERVING_MODES.map((mode) => {
							const active = servingMode === mode.id;
							return (
								<button
									key={mode.id}
									type="button"
									aria-pressed={active}
									onClick={() => void onChangeServingMode(mode.id)}
									className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)] ${
										active
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] font-semibold border border-[var(--accent-gold-rich)]/55"
											: "border border-transparent text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)]"
									}`}
								>
									{mode.label}
								</button>
							);
						})}
					</div>
				</div>

				{/* Connection & Mode Strip */}
				<div className="pt-4 border-t border-[var(--border-silver)]/70 flex flex-col md:flex-row md:items-center justify-between gap-4">
					<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--accent-silver-muted)]">
						<span className="font-semibold text-[var(--accent-silver-brighter)]">
							Safe Server Connection
						</span>
						<span aria-hidden="true">·</span>
						<span className="font-mono text-[var(--accent-gold)]">
							Model: {identity.baseModelId}
						</span>
						<span aria-hidden="true">·</span>
						<span className="text-[var(--accent-silver)]">
							{hfTokenConfigured
								? "Connected to live Hugging Face account"
								: "Free built-in test mode is active (no API key needed)"}
						</span>
					</div>

					<div className="flex items-center gap-3 shrink-0">
						{healthResult && (
							<span className="text-xs font-mono font-medium text-[var(--accent-gold)] whitespace-nowrap">
								200 OK · {healthResult.servingMode}
							</span>
						)}
						<button
							type="button"
							disabled={checkingHealth}
							onClick={() => void handleCheckHealth()}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--accent-silver-brighter)] hover:text-[var(--accent-gold)] border border-[var(--border-silver)] bg-[var(--surface-control)] hover:border-[var(--accent-gold)] rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
						>
							<RefreshCw
								className={`w-3.5 h-3.5 ${checkingHealth ? "animate-spin" : ""}`}
								aria-hidden="true"
							/>
							<span>Check /api/hf/health</span>
						</button>
					</div>
				</div>
			</section>

			{/* Unified Serving Mode Filter (Syncs Trend Chart + Histogram) */}
			<ServingModeFilterBar
				inferenceRuns={inferenceRuns}
				modeFilter={telemetryModeFilter}
				onChangeModeFilter={setTelemetryModeFilter}
			/>

			{/* Recharts Latency & Throughput Trends Visualization */}
			<InferenceLatencyTrendsChart
				inferenceRuns={inferenceRuns}
				activeServingMode={servingMode}
				modeFilter={telemetryModeFilter}
			/>

			{/* Recharts Latency Distribution Histogram (Long-Tail Bottlenecks) */}
			<InferenceLatencyHistogram
				inferenceRuns={inferenceRuns}
				activeServingMode={servingMode}
				modeFilter={telemetryModeFilter}
			/>

			{/* Main Split: Streaming Playground + In-Browser Analysis & Latency Log */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
				<section
					aria-label="Streaming inference workspace"
					className="xl:col-span-7 surface-clover-secondary border rounded-2xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-[var(--border-silver)]/70 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
								Streaming SSE Playground
							</h2>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
								{SERVING_MODES.find((m) => m.id === servingMode)?.detail}
							</p>
						</div>

						<button
							type="button"
							aria-expanded={showSettings}
							onClick={() => setShowSettings((prev) => !prev)}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--accent-silver-brighter)] hover:text-[var(--accent-gold)] border border-[var(--border-silver)] bg-[var(--surface-control)] hover:border-[var(--accent-gold)] rounded-lg transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
						>
							<SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
							<span>{showSettings ? "Hide Parameters" : "Parameters"}</span>
						</button>
					</div>

					{/* Collapsible Parameters Drawer */}
					{showSettings && (
						<div className="px-5 py-4 border-b border-[var(--border-silver)]/70 bg-[var(--surface-clover-dark)]/60 grid grid-cols-1 sm:grid-cols-2 gap-4">
							<div>
								<div className="flex items-center justify-between text-xs mb-1">
									<label
										htmlFor="inf-temp-range"
										className="font-medium text-[var(--accent-silver-muted)]"
									>
										Temperature
									</label>
									<span className="font-mono tabular-nums text-[var(--accent-gold)]">
										{temperature.toFixed(1)}
									</span>
								</div>
								<input
									id="inf-temp-range"
									type="range"
									min={0}
									max={1.2}
									step={0.1}
									value={temperature}
									onChange={(e) => setTemperature(Number(e.target.value))}
									className="w-full accent-[var(--accent-gold)] cursor-pointer"
								/>
							</div>

							<div>
								<div className="flex items-center justify-between text-xs mb-1">
									<label
										htmlFor="inf-tokens-range"
										className="font-medium text-[var(--accent-silver-muted)]"
									>
										Max Tokens
									</label>
									<span className="font-mono tabular-nums text-[var(--accent-gold)]">
										{maxTokens}
									</span>
								</div>
								<input
									id="inf-tokens-range"
									type="range"
									min={64}
									max={512}
									step={32}
									value={maxTokens}
									onChange={(e) => setMaxTokens(Number(e.target.value))}
									className="w-full accent-[var(--accent-gold)] cursor-pointer"
								/>
							</div>
						</div>
					)}

					<form
						onSubmit={(e) => void handleRunInference(e)}
						className="p-5 space-y-4"
					>
						<div>
							<div className="flex items-center justify-between mb-1.5">
								<label
									htmlFor="hf-inference-prompt"
									className="text-xs font-medium text-[var(--accent-silver-muted)]"
								>
									Prompt Input
								</label>
								<button
									type="button"
									onClick={() => setPrompt(modalityRec.samplePrompt)}
									className="text-xs font-medium text-[var(--accent-gold)] hover:text-[var(--accent-silver-brighter)] cursor-pointer"
								>
									Load Modality Sample
								</button>
							</div>
							<textarea
								id="hf-inference-prompt"
								rows={3}
								value={prompt}
								onChange={(e) => setPrompt(e.target.value)}
								placeholder="Enter a prompt to stream through POST /api/hf/inference..."
								className="w-full p-3 text-sm bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
							/>
						</div>

						{errorMsg && (
							<p
								role="alert"
								className="text-xs font-medium text-[var(--accent-copper)]"
							>
								{errorMsg}
							</p>
						)}

						<div className="flex flex-wrap items-center justify-between gap-3">
							<div className="flex items-center gap-2">
								<button
									type="submit"
									disabled={streaming}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[var(--cta-ink)] bg-[var(--cta-bg)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
								>
									<Play className="w-3.5 h-3.5" aria-hidden="true" />
									<span>{streaming ? "Streaming..." : "Stream Prediction"}</span>
								</button>

								{streaming && (
									<button
										type="button"
										onClick={handleCancel}
										className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[var(--accent-copper)] border border-[var(--accent-copper)]/45 bg-[var(--surface-critical)] hover:opacity-90 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
									>
										<Square className="w-3 h-3" aria-hidden="true" />
										<span>Stop Stream</span>
									</button>
								)}
							</div>

							{output && !streaming && (
								<div className="flex items-center gap-3">
									<button
										type="button"
										onClick={() => void handleCopyOutput()}
										className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-gold)] hover:text-[var(--accent-silver-brighter)] cursor-pointer"
									>
										{copiedOutput ? (
											<Check className="w-3.5 h-3.5" aria-hidden="true" />
										) : (
											<Copy className="w-3.5 h-3.5" aria-hidden="true" />
										)}
										<span>{copiedOutput ? "Copied" : "Copy"}</span>
									</button>
									<button
										type="button"
										onClick={() => setOutput("")}
										className="text-xs font-medium text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] cursor-pointer"
									>
										Clear Output
									</button>
								</div>
							)}
						</div>

						{/* Output Frame */}
						<div className="rounded-xl border border-[var(--border-silver)]/80 bg-[var(--surface-clover-dark)] p-4 min-h-[190px]">
							<div className="flex items-center justify-between text-xs text-[var(--accent-silver-muted)] mb-2">
								<span className="font-medium text-[var(--accent-silver-brighter)]">
									Streamed Response
								</span>
								{latestRun && (
									<span className="font-mono tabular-nums text-[var(--accent-gold)]">
										TTFT {latestRun.ttftMs} ms · {latestRun.tokensPerSec} tok/s
									</span>
								)}
							</div>
							{output ? (
								<div className="text-sm leading-6 text-[var(--accent-silver)] whitespace-pre-wrap">
									{output}
								</div>
							) : (
								<p className="text-xs text-[var(--accent-silver-muted)] py-8 text-center">
									Submit a prompt above to verify live Server-Sent Events
									streaming and measure Time-to-First-Token.
								</p>
							)}
						</div>
					</form>
				</section>

				{/* Right Column: Client-Side Transformers.js Analysis + Recent Run Latency Table */}
				<div className="xl:col-span-5 space-y-6">
					<section
						aria-label="Client-side in-browser preprocessing"
						className="surface-clover-secondary border rounded-2xl p-5"
					>
						<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
							Task 04 · In-Browser Client Preprocessing
						</h2>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Instant zero-cost browser-side prompt inspection before calling
							the backend route
						</p>

						<dl className="mt-4 grid grid-cols-2 gap-3 pt-4 border-t border-[var(--border-silver)]/70 text-xs">
							<div
								tabIndex={0}
								className="card-clover-interactive bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]/70 rounded-xl p-3 focus-visible:outline-none"
							>
								<dt className="text-[var(--accent-silver-muted)]">
									Estimated Tokens
								</dt>
								<dd className="mt-1 text-lg font-bold font-mono tabular-nums text-[var(--accent-silver-brighter)]">
									{clientAnalysis.estimatedTokens}
								</dd>
							</div>
							<div
								tabIndex={0}
								className="card-clover-interactive bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]/70 rounded-xl p-3 focus-visible:outline-none"
							>
								<dt className="text-[var(--accent-silver-muted)]">
									Local Guardrail
								</dt>
								<dd
									className={`mt-1 text-sm font-semibold ${
										clientAnalysis.sanitizationStatus === "clean"
											? "text-[var(--accent-gold)]"
											: "text-[var(--accent-copper)]"
									}`}
								>
									{clientAnalysis.sanitizationStatus === "clean"
										? "Clean & Valid"
										: "Trim Recommended"}
								</dd>
							</div>
							<div
								tabIndex={0}
								className="card-clover-interactive bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]/70 rounded-xl p-3 focus-visible:outline-none"
							>
								<dt className="text-[var(--accent-silver-muted)]">
									Detected Topic
								</dt>
								<dd className="mt-1 text-sm font-medium text-[var(--accent-silver-brighter)]">
									{clientAnalysis.detectedIntent}
								</dd>
							</div>
							<div
								tabIndex={0}
								className="card-clover-interactive bg-[var(--surface-clover-dark)] border border-[var(--border-silver)]/70 rounded-xl p-3 focus-visible:outline-none"
							>
								<dt className="text-[var(--accent-silver-muted)]">
									Local Latency
								</dt>
								<dd className="mt-1 text-sm font-mono tabular-nums text-[var(--accent-silver)]">
									{clientAnalysis.latencyMs} ms
								</dd>
							</div>
						</dl>
					</section>

					<section
						aria-label="Recent inference latency measurements"
						className="surface-clover-secondary border rounded-2xl overflow-hidden"
					>
						<div className="px-5 py-3.5 border-b border-[var(--border-silver)]/70">
							<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
								Measured Latency Log ({inferenceRuns.length})
							</h2>
							<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
								Feeds directly into the Task 05 TTFT benchmark report
							</p>
						</div>

						<div className="overflow-x-auto">
							<table className="w-full text-left border-collapse">
								<thead>
									<tr className="border-b border-[var(--border-silver)]/70 bg-[var(--surface-clover-dark)]/60 text-xs font-medium text-[var(--accent-silver-muted)]">
										<th className="py-2.5 px-4">Mode</th>
										<th className="py-2.5 px-3 text-right">TTFT</th>
										<th className="py-2.5 px-3 text-right">Total</th>
										<th className="py-2.5 px-4 text-right">Speed</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-[var(--border-silver)]/50 text-xs">
									{inferenceRuns.slice(0, 5).map((run) => (
										<tr
											key={run.id}
											className="hover:bg-[var(--surface-active)]/40 transition-colors"
										>
											<td className="py-2.5 px-4">
												<p className="font-medium text-[var(--accent-silver-brighter)] truncate max-w-[160px]">
													{run.servingMode}
												</p>
												<p className="text-[var(--accent-silver-muted)] truncate max-w-[160px]">
													{run.promptPreview}
												</p>
											</td>
											<td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--accent-silver)] whitespace-nowrap">
												{run.ttftMs} ms
											</td>
											<td className="py-2.5 px-3 text-right font-mono tabular-nums text-[var(--accent-silver-muted)] whitespace-nowrap">
												{run.totalLatencyMs} ms
											</td>
											<td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[var(--accent-gold)] whitespace-nowrap">
												{run.tokensPerSec} t/s
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</section>
				</div>
			</div>

			{/* Live Free-Tier Side-by-Side Gemini Prompt & Latency Compare Lab */}
			<section
				aria-label="Free-tier Gemini side-by-side streaming comparison"
				className="surface-clover-secondary border rounded-2xl overflow-hidden"
			>
				<div className="px-5 py-4 border-b border-[var(--border-silver)]/70 flex flex-col md:flex-row md:items-center justify-between gap-3">
					<div>
						<div className="flex flex-wrap items-center gap-2">
							<Sparkles
								className="w-4 h-4 text-[var(--accent-gold)] shrink-0"
								aria-hidden="true"
							/>
							<h2 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
								Live Free-Tier Gemini Side-by-Side Latency Lab
							</h2>
							<span className="text-xs font-mono text-[var(--accent-gold)]">
								POST /api/ai/compare-stream · Free Tier
							</span>
						</div>
						<p className="text-xs text-[var(--accent-silver-muted)] mt-0.5">
							Stream the same prompt concurrently through Gemini 3.1 Flash-Lite
							and Gemini 4 Flash to measure real TTFT, total latency, and
							tokens/sec side-by-side.
						</p>
					</div>

					<button
						type="button"
						onClick={() => setComparePrompt(prompt)}
						className="text-xs font-medium text-[var(--accent-gold)] hover:text-[var(--accent-silver-brighter)] whitespace-nowrap cursor-pointer self-start md:self-auto"
					>
						Copy Prompt from Lab Above
					</button>
				</div>

				<form
					onSubmit={(e) => void handleRunGeminiCompare(e)}
					className="p-5 space-y-4"
				>
					<div className="flex flex-col sm:flex-row gap-2.5">
						<label htmlFor="gemini-compare-prompt" className="sr-only">
							Prompt for side-by-side free-tier Gemini comparison
						</label>
						<input
							id="gemini-compare-prompt"
							type="text"
							value={comparePrompt}
							onChange={(e) => setComparePrompt(e.target.value)}
							placeholder="Enter a technical prompt to compare Gemini 3.1 Flash-Lite vs Gemini 4 Flash..."
							className="flex-1 h-10 px-3 text-sm bg-[var(--surface-control)] border border-[var(--border-silver)] rounded-lg text-[var(--accent-silver-brighter)] placeholder:text-[var(--accent-silver-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-gold)]/30 focus:border-[var(--accent-gold)]"
						/>
						<div className="flex items-center gap-2 shrink-0">
							<button
								type="submit"
								disabled={comparing}
								className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-semibold text-[var(--cta-ink)] bg-[var(--cta-bg)] hover:bg-[var(--cta-hover)] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-gold)]"
							>
								<Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
								<span>
									{comparing ? "Streaming Both..." : "Compare Free Models"}
								</span>
							</button>
							{comparing && (
								<button
									type="button"
									onClick={handleStopCompare}
									className="h-10 inline-flex items-center gap-1.5 px-3 text-xs font-medium text-[var(--accent-copper)] border border-[var(--accent-copper)]/45 bg-[var(--surface-critical)] hover:opacity-90 rounded-lg cursor-pointer whitespace-nowrap"
								>
									<Square className="w-3 h-3" aria-hidden="true" />
									<span>Stop</span>
								</button>
							)}
						</div>
					</div>

					{compareGlobalError && (
						<div
							role="alert"
							className="p-3 rounded-lg border border-[var(--accent-copper)]/50 bg-[var(--surface-critical)] text-xs font-medium text-[var(--accent-copper)]"
						>
							{compareGlobalError}
						</div>
					)}

					<div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
						{FREE_GEMINI_MODELS.map((modelInfo) => {
							const lane = compareState[modelInfo.id];
							return (
								<div
									key={modelInfo.id}
									className="rounded-xl border border-[var(--border-silver)]/80 bg-[var(--surface-clover-dark)] p-4 flex flex-col gap-3 min-h-[200px]"
								>
									<div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-silver)]/70">
										<div>
											<p className="text-xs font-semibold text-[var(--accent-silver-brighter)]">
												{modelInfo.label}
											</p>
											<p className="text-[11px] font-mono text-[var(--accent-silver-muted)]">
												{modelInfo.id} · {modelInfo.tierLabel}
											</p>
										</div>

										<div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
											{lane.ttftMs !== null && (
												<span className="text-[var(--accent-silver)]">
													TTFT {lane.ttftMs}ms
												</span>
											)}
											{lane.totalLatencyMs !== null && (
												<span className="text-[var(--accent-silver-muted)]">
													Total {lane.totalLatencyMs}ms
												</span>
											)}
											{lane.tokensPerSec !== null && (
												<span className="font-semibold text-[var(--accent-gold)]">
													{lane.tokensPerSec} tok/s
												</span>
											)}
										</div>
									</div>

									{lane.error ? (
										<p
											role="alert"
											className="text-xs font-medium text-[var(--accent-copper)] bg-[var(--surface-critical)] border border-[var(--accent-copper)]/45 rounded-lg p-3"
										>
											{lane.error}
										</p>
									) : lane.text ? (
										<div className="text-xs leading-relaxed text-[var(--accent-silver)] whitespace-pre-wrap max-h-64 overflow-y-auto">
											{lane.text}
										</div>
									) : (
										<p className="text-xs text-[var(--accent-silver-muted)] my-auto text-center py-6">
											{comparing
												? "Awaiting first token..."
												: "Click Compare Free Models to stream live tokens and measure TTFT."}
										</p>
									)}
								</div>
							);
						})}
					</div>
				</form>
			</section>
		</div>
	);
}
