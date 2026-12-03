import { useMemo, useRef, useState } from "react";
import { Play, RefreshCw, SlidersHorizontal, Sparkles, Square } from "lucide-react";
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
		label: "Inference Providers",
		detail: "Serverless dev routing across hosted Hub models",
	},
	{
		id: "inference-endpoints",
		label: "Inference Endpoints",
		detail: "Dedicated managed GPU endpoint via HF_ENDPOINT_URL",
	},
	{
		id: "tei-embeddings",
		label: "Text Embeddings (TEI)",
		detail: "High-throughput dense vectors & semantic reranking",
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
		<div className="space-y-6">
			{/* Header + Serving Mode Switcher */}
			<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold tracking-tight text-slate-950">
						Inference Serving & Client AI Lab
					</h1>
					<p className="mt-1 text-sm text-slate-600">
						Test server-side SSE streaming via{" "}
						<span className="font-mono text-slate-800">POST /api/hf/inference</span>{" "}
						with environment-based serving toggles and instant client-side
						preprocessing.
					</p>
				</div>

				<div
					role="group"
					aria-label="Serving mode switcher"
					className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start lg:self-auto"
				>
					{SERVING_MODES.map((mode) => {
						const active = servingMode === mode.id;
						return (
							<button
								key={mode.id}
								type="button"
								onClick={() => void onChangeServingMode(mode.id)}
								className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									active
										? "bg-white text-slate-950 shadow-xs"
										: "text-slate-600 hover:text-slate-950"
								}`}
							>
								{mode.label}
							</button>
						);
					})}
				</div>
			</div>

			{/* Security & Health Strip */}
			<section className="bg-white border border-slate-200 rounded-xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
					<span className="font-semibold text-slate-950">
						Backend Proxy Security
					</span>
					<span aria-hidden="true">·</span>
					<span className="font-mono text-slate-700">
						Model: {identity.baseModelId}
					</span>
					<span aria-hidden="true">·</span>
					<span>
						{hfTokenConfigured
							? "HF_TOKEN loaded server-side (live upstream enabled)"
							: "Local sandbox streaming active (add HF_TOKEN to server env for live Hub calls)"}
					</span>
				</div>

				<div className="flex items-center gap-3 shrink-0">
					{healthResult && (
						<span className="text-xs font-mono text-amber-800 whitespace-nowrap">
							200 OK · {healthResult.servingMode}
						</span>
					)}
					<button
						type="button"
						disabled={checkingHealth}
						onClick={() => void handleCheckHealth()}
						className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
					>
						<RefreshCw
							className={`w-3.5 h-3.5 ${checkingHealth ? "animate-spin" : ""}`}
							aria-hidden="true"
						/>
						<span>Check /api/hf/health</span>
					</button>
				</div>
			</section>

			{/* Stitch Docs-Inspired Unified Serving Mode Filter (Syncs Trend Chart + Histogram) */}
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
					className="xl:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden"
				>
					<div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
						<div>
							<h2 className="text-sm font-semibold text-slate-950">
								Streaming SSE Playground
							</h2>
							<p className="text-xs text-slate-500 mt-0.5">
								{
									SERVING_MODES.find((m) => m.id === servingMode)?.detail
								}
							</p>
						</div>

						<button
							type="button"
							onClick={() => setShowSettings((prev) => !prev)}
							className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-950 border border-slate-300 bg-white rounded-lg transition-colors whitespace-nowrap cursor-pointer"
						>
							<SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
							<span>{showSettings ? "Hide Parameters" : "Parameters"}</span>
						</button>
					</div>

					{/* Collapsible Parameters Drawer */}
					{showSettings && (
						<div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 grid grid-cols-1 sm:grid-cols-2 gap-4">
							<div>
								<div className="flex items-center justify-between text-xs mb-1">
									<label
										htmlFor="inf-temp-range"
										className="font-medium text-slate-600"
									>
										Temperature
									</label>
									<span className="font-mono tabular-nums text-slate-900">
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
									className="w-full accent-slate-950 cursor-pointer"
								/>
							</div>

							<div>
								<div className="flex items-center justify-between text-xs mb-1">
									<label
										htmlFor="inf-tokens-range"
										className="font-medium text-slate-600"
									>
										Max Tokens
									</label>
									<span className="font-mono tabular-nums text-slate-900">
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
									className="w-full accent-slate-950 cursor-pointer"
								/>
							</div>
						</div>
					)}

					<form onSubmit={(e) => void handleRunInference(e)} className="p-5 space-y-4">
						<div>
							<div className="flex items-center justify-between mb-1.5">
								<label
									htmlFor="hf-inference-prompt"
									className="text-xs font-medium text-slate-600"
								>
									Prompt Input
								</label>
								<button
									type="button"
									onClick={() => setPrompt(modalityRec.samplePrompt)}
									className="text-xs font-medium text-amber-800 hover:text-amber-950 cursor-pointer"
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
								className="w-full p-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
							/>
						</div>

						{errorMsg && (
							<p role="alert" className="text-xs font-medium text-red-700">
								{errorMsg}
							</p>
						)}

						<div className="flex flex-wrap items-center justify-between gap-3">
							<div className="flex items-center gap-2">
								<button
									type="submit"
									disabled={streaming}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
								>
									<Play className="w-3.5 h-3.5" aria-hidden="true" />
									<span>{streaming ? "Streaming..." : "Stream Prediction"}</span>
								</button>

								{streaming && (
									<button
										type="button"
										onClick={handleCancel}
										className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
									>
										<Square className="w-3 h-3" aria-hidden="true" />
										<span>Stop Stream</span>
									</button>
								)}
							</div>

							{output && !streaming && (
								<button
									type="button"
									onClick={() => setOutput("")}
									className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
								>
									Clear Output
								</button>
							)}
						</div>

						{/* Output Frame */}
						<div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 min-h-[190px]">
							<div className="flex items-center justify-between text-xs text-slate-500 mb-2">
								<span className="font-medium text-slate-700">
									Streamed Response
								</span>
								{latestRun && (
									<span className="font-mono tabular-nums">
										TTFT {latestRun.ttftMs} ms · {latestRun.tokensPerSec} tok/s
									</span>
								)}
							</div>
							{output ? (
								<div className="text-sm leading-6 text-slate-800 whitespace-pre-wrap">
									{output}
								</div>
							) : (
								<p className="text-xs text-slate-500 py-8 text-center">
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
						className="bg-white border border-slate-200 rounded-xl p-5"
					>
						<h2 className="text-sm font-semibold text-slate-950">
							Task 04 · In-Browser Client Preprocessing
						</h2>
						<p className="text-xs text-slate-500 mt-0.5">
							Instant zero-cost browser-side prompt inspection before calling
							the backend route
						</p>

						<dl className="mt-4 grid grid-cols-2 gap-3 pt-4 border-t border-slate-100 text-xs">
							<div
								tabIndex={0}
								className="card-clover-interactive card-clover-light bg-slate-50/70 border border-slate-200/80 rounded-lg p-3 focus-visible:outline-none"
							>
								<dt className="text-slate-500">Estimated Tokens</dt>
								<dd className="mt-1 text-lg font-bold font-mono tabular-nums text-slate-950">
									{clientAnalysis.estimatedTokens}
								</dd>
							</div>
							<div
								tabIndex={0}
								className="card-clover-interactive card-clover-light bg-slate-50/70 border border-slate-200/80 rounded-lg p-3 focus-visible:outline-none"
							>
								<dt className="text-slate-500">Local Guardrail</dt>
								<dd
									className={`mt-1 text-sm font-semibold ${
										clientAnalysis.sanitizationStatus === "clean"
											? "text-amber-800"
											: "text-orange-800"
									}`}
								>
									{clientAnalysis.sanitizationStatus === "clean"
										? "Clean & Valid"
										: "Trim Recommended"}
								</dd>
							</div>
							<div
								tabIndex={0}
								className="card-clover-interactive card-clover-light bg-slate-50/70 border border-slate-200/80 rounded-lg p-3 focus-visible:outline-none"
							>
								<dt className="text-slate-500">Detected Topic</dt>
								<dd className="mt-1 text-sm font-medium text-slate-900">
									{clientAnalysis.detectedIntent}
								</dd>
							</div>
							<div
								tabIndex={0}
								className="card-clover-interactive card-clover-light bg-slate-50/70 border border-slate-200/80 rounded-lg p-3 focus-visible:outline-none"
							>
								<dt className="text-slate-500">Local Latency</dt>
								<dd className="mt-1 text-sm font-mono tabular-nums text-slate-700">
									{clientAnalysis.latencyMs} ms
								</dd>
							</div>
						</dl>
					</section>

					<section
						aria-label="Recent inference latency measurements"
						className="bg-white border border-slate-200 rounded-xl overflow-hidden"
					>
						<div className="px-5 py-3.5 border-b border-slate-200">
							<h2 className="text-sm font-semibold text-slate-950">
								Measured Latency Log ({inferenceRuns.length})
							</h2>
							<p className="text-xs text-slate-500 mt-0.5">
								Feeds directly into the Task 05 TTFT benchmark report
							</p>
						</div>

						<div className="overflow-x-auto">
							<table className="w-full text-left border-collapse">
								<thead>
									<tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
										<th className="py-2.5 px-4">Mode</th>
										<th className="py-2.5 px-3 text-right">TTFT</th>
										<th className="py-2.5 px-3 text-right">Total</th>
										<th className="py-2.5 px-4 text-right">Speed</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-slate-100 text-xs">
									{inferenceRuns.slice(0, 5).map((run) => (
										<tr key={run.id} className="hover:bg-slate-50/60">
											<td className="py-2.5 px-4">
												<p className="font-medium text-slate-900 truncate max-w-[160px]">
													{run.servingMode}
												</p>
												<p className="text-slate-500 truncate max-w-[160px]">
													{run.promptPreview}
												</p>
											</td>
											<td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
												{run.ttftMs} ms
											</td>
											<td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
												{run.totalLatencyMs} ms
											</td>
											<td className="py-2.5 px-4 text-right font-mono tabular-nums text-amber-800 whitespace-nowrap">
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
				className="bg-white border border-slate-200 rounded-xl overflow-hidden"
			>
				<div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
					<div>
						<div className="flex flex-wrap items-center gap-2">
							<Sparkles
								className="w-4 h-4 text-amber-700 shrink-0"
								aria-hidden="true"
							/>
							<h2 className="text-sm font-semibold text-slate-950">
								Live Free-Tier Gemini Side-by-Side Latency Lab
							</h2>
							<span className="text-xs font-mono text-amber-800">
								POST /api/ai/compare-stream · Free Tier
							</span>
						</div>
						<p className="text-xs text-slate-500 mt-0.5">
							Stream the same prompt concurrently through Gemini 3.1 Flash-Lite
							and Gemini 4 Flash to measure real TTFT, total latency, and
							tokens/sec side-by-side.
						</p>
					</div>

					<button
						type="button"
						onClick={() => setComparePrompt(prompt)}
						className="text-xs font-medium text-amber-800 hover:text-amber-950 whitespace-nowrap cursor-pointer self-start md:self-auto"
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
							className="flex-1 h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600/20 focus:border-amber-600"
						/>
						<div className="flex items-center gap-2 shrink-0">
							<button
								type="submit"
								disabled={comparing}
								className="h-10 inline-flex items-center gap-1.5 px-4 text-xs font-semibold text-white bg-slate-950 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
							>
								<Sparkles className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
								<span>
									{comparing ? "Streaming Both..." : "Compare Free Models"}
								</span>
							</button>
							{comparing && (
								<button
									type="button"
									onClick={handleStopCompare}
									className="h-10 inline-flex items-center gap-1.5 px-3 text-xs font-medium text-red-700 border border-red-200 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer whitespace-nowrap"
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
							className="p-3 rounded-lg border border-orange-300 bg-orange-50 text-xs font-medium text-orange-900"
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
									className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col gap-3 min-h-[200px]"
								>
									<div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200">
										<div>
											<p className="text-xs font-semibold text-slate-950">
												{modelInfo.label}
											</p>
											<p className="text-[11px] font-mono text-slate-500">
												{modelInfo.id} · {modelInfo.tierLabel}
											</p>
										</div>

										<div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums">
											{lane.ttftMs !== null && (
												<span className="text-slate-800">
													TTFT {lane.ttftMs}ms
												</span>
											)}
											{lane.totalLatencyMs !== null && (
												<span className="text-slate-600">
													Total {lane.totalLatencyMs}ms
												</span>
											)}
											{lane.tokensPerSec !== null && (
												<span className="font-semibold text-amber-800">
													{lane.tokensPerSec} tok/s
												</span>
											)}
										</div>
									</div>

									{lane.error ? (
										<p
											role="alert"
											className="text-xs font-medium text-orange-900 bg-orange-50 border border-orange-200 rounded-lg p-3"
										>
											{lane.error}
										</p>
									) : lane.text ? (
										<div className="text-xs leading-relaxed text-slate-800 whitespace-pre-wrap max-h-64 overflow-y-auto">
											{lane.text}
										</div>
									) : (
										<p className="text-xs text-slate-500 my-auto text-center py-6">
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
