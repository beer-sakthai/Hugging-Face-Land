import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import {
	COOKBOOK_RECIPES,
	computeContextWindowBudget,
	computeDiffusionSchedule,
	computeGameFrameBudget,
	computeRlLearningCurve,
	computeVitPatchMetrics,
	type HfCourseId,
} from "../../lib/hfLearnCatalog";

interface CourseInteractiveLabProps {
	courseId: Exclude<HfCourseId, "llm-course">;
}

function CopyCodeBlock({
	label,
	code,
}: {
	label: string;
	code: string;
}) {
	const [copied, setCopied] = useState(false);
	const handleCopy = () => {
		void navigator.clipboard?.writeText(code);
		setCopied(true);
		setTimeout(() => setCopied(false), 1800);
	};

	return (
		<div className="border border-[var(--border-clover)] rounded-xl overflow-hidden bg-[var(--surface-control)] text-[var(--accent-silver)]">
			<div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)] text-xs text-[var(--accent-silver-muted)]">
				<span className="font-mono text-[var(--accent-copper)]">{label}</span>
				<button
					type="button"
					onClick={handleCopy}
					className="inline-flex items-center gap-1 text-[var(--accent-silver)] hover:text-[var(--accent-gold)] cursor-pointer"
				>
					{copied ? (
						<>
							<Check className="w-3.5 h-3.5 text-[var(--accent-clover)]" />
							<span className="text-[var(--accent-clover)]">Copied</span>
						</>
					) : (
						<>
							<Copy className="w-3.5 h-3.5" />
							<span>Copy</span>
						</>
					)}
				</button>
			</div>
			<pre className="p-3.5 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words text-[var(--accent-silver-brighter)]">
				<code>{code}</code>
			</pre>
		</div>
	);
}

function DiffusionCourseLab() {
	const [scheduler, setScheduler] = useState<
		"DDPM" | "DDIM" | "Euler a" | "DPM++ 2M"
	>("DPM++ 2M");
	const [steps, setSteps] = useState(25);
	const [cfgScale, setCfgScale] = useState(7.5);

	const sim = useMemo(
		() => computeDiffusionSchedule(scheduler, steps, cfgScale),
		[scheduler, steps, cfgScale],
	);

	const svgW = 540;
	const svgH = 180;
	const padX = 36;
	const padY = 20;
	const innerW = svgW - padX * 2;
	const innerH = svgH - padY * 2;

	const noisePath = sim.trajectory
		.map((pt, i) => {
			const x = padX + (i / (sim.trajectory.length - 1)) * innerW;
			const y = padY + (1 - pt.noiseLevel) * innerH;
			return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
		})
		.join(" ");

	const signalPath = sim.trajectory
		.map((pt, i) => {
			const x = padX + (i / (sim.trajectory.length - 1)) * innerW;
			const y = padY + (1 - pt.signalQuality) * innerH;
			return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
		})
		.join(" ");

	const signalAreaPath = `${signalPath} L ${(padX + innerW).toFixed(1)} ${(padY + innerH).toFixed(1)} L ${padX.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

	return (
		<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						Interactive Denoising Schedule &amp; CFG Guidance Lab
					</h3>
					<p className="text-xs text-[var(--accent-silver)]">
						Adjust scheduler, inference steps, and Classifier-Free Guidance
						scale to balance prompt fidelity, diversity, and runtime.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
					{(["DDPM", "DDIM", "Euler a", "DPM++ 2M"] as const).map((sch) => (
						<button
							key={sch}
							type="button"
							onClick={() => setScheduler(sch)}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
								scheduler === sch
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
							}`}
						>
							{sch}
						</button>
					))}
				</div>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
				<div className="lg:col-span-5 space-y-4">
					<div>
						<div className="flex items-center justify-between text-xs mb-1">
							<label htmlFor="diff-steps" className="font-medium text-[var(--accent-silver)]">
								Denoising Steps
							</label>
							<span className="font-mono tabular-nums text-[var(--accent-gold)]">
								{steps} steps
							</span>
						</div>
						<input
							id="diff-steps"
							type="range"
							min={4}
							max={50}
							step={1}
							value={steps}
							onChange={(e) => setSteps(Number(e.target.value))}
							className="w-full accent-[var(--accent-gold)] cursor-pointer"
						/>
					</div>

					<div>
						<div className="flex items-center justify-between text-xs mb-1">
							<label htmlFor="diff-cfg" className="font-medium text-[var(--accent-silver)]">
								Classifier-Free Guidance (CFG)
							</label>
							<span className="font-mono tabular-nums text-[var(--accent-gold)]">
								{cfgScale.toFixed(1)}
							</span>
						</div>
						<input
							id="diff-cfg"
							type="range"
							min={1.0}
							max={15.0}
							step={0.5}
							value={cfgScale}
							onChange={(e) => setCfgScale(Number(e.target.value))}
							className="w-full accent-[var(--accent-gold)] cursor-pointer"
						/>
					</div>

					<div className="grid grid-cols-3 gap-2.5">
						<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
							<p className="text-[11px] text-[var(--accent-silver-muted)]">Est. Time</p>
							<p
								data-testid="diff-est-sec"
								className="text-sm font-bold font-mono tabular-nums text-[var(--accent-gold)]"
							>
								{sim.estimatedSec}s
							</p>
						</div>
						<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
							<p className="text-[11px] text-[var(--accent-silver-muted)]">Prompt Fit</p>
							<p className="text-sm font-bold font-mono tabular-nums text-[var(--accent-clover)]">
								{sim.promptAdherenceScore}%
							</p>
						</div>
						<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
							<p className="text-[11px] text-[var(--accent-silver-muted)]">Diversity</p>
							<p className="text-sm font-bold font-mono tabular-nums text-[var(--accent-copper)]">
								{sim.diversityScore}%
							</p>
						</div>
					</div>
				</div>

				<div className="lg:col-span-7 space-y-3">
					<div className="border border-[var(--border-clover-strong)] rounded-xl p-4 bg-[var(--surface-control)]">
						<div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-2">
							<span className="font-semibold text-[var(--accent-silver-brighter)]">
								Latent Noise vs. Signal Recovery Trajectory
							</span>
							<span className="text-[var(--accent-silver-muted)] font-mono">
								Gold: Signal · Copper: Residual Noise
							</span>
						</div>
						<svg
							viewBox={`0 0 ${svgW} ${svgH}`}
							className="w-full h-auto"
							role="img"
							aria-label="Diffusion denoising trajectory curve"
						>
							<defs>
								<linearGradient
									id="obsidianGoldArea"
									x1="0"
									y1="0"
									x2="0"
									y2="1"
								>
									<stop offset="0%" stopColor="var(--accent-gold)" stopOpacity="0.28" />
									<stop offset="100%" stopColor="var(--accent-gold)" stopOpacity="0.01" />
								</linearGradient>
							</defs>
							<line
								x1={padX}
								y1={padY + innerH}
								x2={padX + innerW}
								y2={padY + innerH}
								stroke="var(--border-clover)"
								strokeWidth={1}
							/>
							<line
								x1={padX}
								y1={padY}
								x2={padX}
								y2={padY + innerH}
								stroke="var(--border-clover)"
								strokeWidth={1}
							/>
							<path d={signalAreaPath} fill="url(#obsidianGoldArea)" />
							<path
								d={noisePath}
								fill="none"
								stroke="var(--accent-gold)"
								strokeWidth={2}
								strokeDasharray="5 4"
							/>
							<path
								d={signalPath}
								fill="none"
								stroke="var(--accent-gold)"
								strokeWidth={2.5}
							/>
							<text
								x={padX}
								y={svgH - 4}
								className="fill-[var(--accent-silver-muted)] font-mono"
								style={{ fontSize: "10px" }}
							>
								Step 0 (Pure Gaussian Noise)
							</text>
							<text
								x={padX + innerW}
								y={svgH - 4}
								textAnchor="end"
								className="fill-[var(--accent-gold)] font-mono"
								style={{ fontSize: "10px" }}
							>
								Step {steps} (Decoded Image)
							</text>
						</svg>
					</div>

					<CopyCodeBlock
						label={`python · diffusers (${scheduler})`}
						code={`from diffusers import StableDiffusionPipeline\nimage = pipe(\n    "architectural glass greenhouse at dawn, editorial photo",\n    num_inference_steps=${steps},\n    guidance_scale=${cfgScale.toFixed(1)},\n).images[0]`}
					/>
				</div>
			</div>
		</div>
	);
}

function AgentsCourseLab() {
	const [framework, setFramework] = useState<
		"smolagents" | "LlamaIndex" | "LangGraph"
	>("smolagents");
	const [activeStep, setActiveStep] = useState(0);

	const traceSteps = [
		{
			phase: "01. Thought",
			summary: "Decompose GAIA multi-step question & choose tool",
			detail:
				"The user asks for the VRAM ratio between FP16 and INT4 for Llama 3.1 8B plus its release year. I will query the model card metadata first and compute the exact ratio in Python.",
		},
		{
			phase: "02. Action",
			summary:
				framework === "smolagents"
					? "Emit executable Python CodeAgent block"
					: framework === "LlamaIndex"
						? "Invoke FunctionTool inside AgentWorkflow"
						: "Transition LangGraph node -> ToolNode",
			detail:
				framework === "smolagents"
					? 'card = hf_model_search("meta-llama/Llama-3.1-8B-Instruct")\nratio = round((8 * 2.0) / (8 * 0.55), 2)'
					: '{"tool": "hf_model_search", "args": {"repo_id": "meta-llama/Llama-3.1-8B-Instruct"}}',
		},
		{
			phase: "03. Observation",
			summary: "Inspect deterministic tool output & verify grounding",
			detail:
				"Model card confirms 8.03B parameters (released July 2024). Computed FP16-to-INT4 weight memory ratio = 3.64x (16.0 GB vs 4.4 GB).",
		},
		{
			phase: "04. Final Answer",
			summary: "Return concise cited response & terminate loop",
			detail:
				"Llama 3.1 8B (2024) requires ~16.0 GB in FP16 vs. ~4.4 GB in INT4—a 3.64x reduction in weight VRAM.",
		},
	];

	return (
		<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						Thought → Action → Observation Agent Loop Lab
					</h3>
					<p className="text-xs text-[var(--accent-silver)]">
						Compare how smolagents, LlamaIndex, and LangGraph execute the same
						agentic RAG reasoning cycle.
					</p>
				</div>
				<div className="flex items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
					{(["smolagents", "LlamaIndex", "LangGraph"] as const).map((fw) => (
						<button
							key={fw}
							type="button"
							onClick={() => setFramework(fw)}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
								framework === fw
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
							}`}
						>
							{fw}
						</button>
					))}
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
				{traceSteps.map((st, idx) => (
					<button
						key={st.phase}
						type="button"
						onClick={() => setActiveStep(idx)}
						className={`card-clover-interactive text-left p-3.5 rounded-xl border text-xs cursor-pointer ${
							activeStep === idx
								? "bg-[var(--surface-active)] border-[var(--accent-clover)]/65 text-[var(--accent-silver)]"
								: "surface-clover-secondary text-[var(--accent-silver-muted)]"
						}`}
					>
						<p className="font-mono font-semibold text-[var(--accent-gold)] mb-0.5">
							{st.phase}
						</p>
						<p className="font-medium leading-snug">{st.summary}</p>
					</button>
				))}
			</div>

			<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-2">
				<div className="flex items-center justify-between text-xs">
					<span className="font-semibold text-[var(--accent-clover)]">
						{traceSteps[activeStep].phase} · {framework}
					</span>
					<span className="font-mono text-[var(--accent-silver-muted)]">
						Step {activeStep + 1} / {traceSteps.length}
					</span>
				</div>
				<pre className="p-3 rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] text-xs font-mono text-[var(--accent-silver-brighter)] whitespace-pre-wrap break-words leading-relaxed">
					{traceSteps[activeStep].detail}
				</pre>
			</div>
		</div>
	);
}

function ContextCourseLab() {
	const [skillsLoaded, setSkillsLoaded] = useState(2);
	const [mcpServers, setMcpServers] = useState(2);
	const [subagentIsolation, setSubagentIsolation] = useState(true);
	const [hooksEnabled, setHooksEnabled] = useState(true);

	const budget = useMemo(
		() =>
			computeContextWindowBudget({
				skillsLoaded,
				mcpServers,
				subagentIsolation,
				hooksEnabled,
			}),
		[skillsLoaded, mcpServers, subagentIsolation, hooksEnabled],
	);

	const sliceColors = ["var(--accent-gold)", "var(--accent-gold-rich)", "var(--accent-silver)", "var(--accent-copper)", "var(--accent-silver-muted)"];

	return (
		<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div>
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						Context Engineering Token Budget &amp; Isolation Lab
					</h3>
					<p className="text-xs text-[var(--accent-silver)]">
						See how progressive-disclosure Agent Skills, MCP tool schemas,
						sub-agent isolation, and hooks affect your 128K context headroom.
					</p>
				</div>
				<span
					data-testid="context-budget-status"
					className="text-xs font-mono tabular-nums font-semibold text-[var(--accent-clover)]"
				>
					{budget.utilizationPercent}% used · {budget.status}
				</span>
			</div>

			{/* Visual Context Bar */}
			<div className="space-y-2">
				<div className="h-5 w-full rounded-lg bg-[var(--surface-control)] border border-[var(--border-clover)] overflow-hidden flex">
					{budget.slices.map((s, idx) => (
						<div
							key={s.label}
							style={{
								width: `${Math.max(2, (s.tokens / budget.windowLimitTokens) * 100)}%`,
								backgroundColor: sliceColors[idx % sliceColors.length],
							}}
							title={`${s.label}: ${s.tokens.toLocaleString()} tokens`}
						/>
					))}
				</div>
				<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--accent-silver)]">
					{budget.slices.map((s) => (
						<span key={s.label} className="font-mono tabular-nums">
							{s.label}: {(s.tokens / 1000).toFixed(1)}k
						</span>
					))}
					<span className="font-mono tabular-nums font-semibold text-[var(--accent-clover)]">
						Reasoning Headroom: {(budget.headroomTokens / 1000).toFixed(1)}k
					</span>
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
				<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-3">
					<div>
						<div className="flex justify-between text-xs mb-1">
							<label htmlFor="ctx-skills" className="font-medium text-[var(--accent-silver)]">
								Loaded SKILL.md Modules
							</label>
							<span className="font-mono tabular-nums text-[var(--accent-gold)]">
								{skillsLoaded}
							</span>
						</div>
						<input
							id="ctx-skills"
							type="range"
							min={0}
							max={10}
							value={skillsLoaded}
							onChange={(e) => setSkillsLoaded(Number(e.target.value))}
							className="w-full accent-[var(--accent-gold)] cursor-pointer"
						/>
					</div>
					<div>
						<div className="flex justify-between text-xs mb-1">
							<label htmlFor="ctx-mcp" className="font-medium text-[var(--accent-silver)]">
								Connected MCP Servers
							</label>
							<span className="font-mono tabular-nums text-[var(--accent-copper)]">
								{mcpServers}
							</span>
						</div>
						<input
							id="ctx-mcp"
							type="range"
							min={0}
							max={8}
							value={mcpServers}
							onChange={(e) => setMcpServers(Number(e.target.value))}
							className="w-full accent-[var(--accent-gold)] cursor-pointer"
						/>
					</div>
				</div>

				<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-3 text-xs">
					<label className="flex items-start gap-2.5 cursor-pointer">
						<input
							type="checkbox"
							checked={subagentIsolation}
							onChange={(e) => setSubagentIsolation(e.target.checked)}
							className="mt-0.5 h-4 w-4 accent-[var(--accent-gold)] cursor-pointer"
						/>
						<span>
							<span className="font-semibold text-[var(--accent-silver-brighter)] block">
								Isolate Exploration in Sub-Agents
							</span>
							<span className="text-[var(--accent-silver-muted)]">
								Prevents 44k+ tokens of grep/test logs from polluting the
								orchestrator context window.
							</span>
						</span>
					</label>
					<label className="flex items-start gap-2.5 cursor-pointer">
						<input
							type="checkbox"
							checked={hooksEnabled}
							onChange={(e) => setHooksEnabled(e.target.checked)}
							className="mt-0.5 h-4 w-4 accent-[var(--accent-gold)] cursor-pointer"
						/>
						<span>
							<span className="font-semibold text-[var(--accent-silver-brighter)] block">
								Enable PreToolUse / PostToolUse Hooks
							</span>
							<span className="text-[var(--accent-silver-muted)]">
								Deterministically blocks unsafe shell commands and runs fast
								auto-formatters outside the prompt loop.
							</span>
						</span>
					</label>
				</div>
			</div>
		</div>
	);
}

function DeepRlCourseLab() {
	const [algorithm, setAlgorithm] = useState<
		"Q-Learning" | "DQN" | "Actor-Critic" | "PPO"
	>("PPO");
	const [gamma, setGamma] = useState(0.99);
	const [epsilon, setEpsilon] = useState(0.08);

	const curve = useMemo(
		() => computeRlLearningCurve(algorithm, gamma, epsilon),
		[algorithm, gamma, epsilon],
	);

	const svgW = 540;
	const svgH = 180;
	const padX = 42;
	const padY = 18;
	const innerW = svgW - padX * 2;
	const innerH = svgH - padY * 2;

	const mapY = (r: number) => {
		const clamped = Math.max(-200, Math.min(300, r));
		return padY + ((300 - clamped) / 500) * innerH;
	};

	const pathD = curve.points
		.map((pt, i) => {
			const x = padX + (i / (curve.points.length - 1)) * innerW;
			return `${i === 0 ? "M" : "L"} ${x.toFixed(1)} ${mapY(pt.reward).toFixed(1)}`;
		})
		.join(" ");

	const areaD = `${pathD} L ${(padX + innerW).toFixed(1)} ${(padY + innerH).toFixed(1)} L ${padX.toFixed(1)} ${(padY + innerH).toFixed(1)} Z`;

	const thresholdY = mapY(200);

	return (
		<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						LunarLander-v3 Policy &amp; Bellman Convergence Lab
					</h3>
					<p className="text-xs text-[var(--accent-silver)]">
						Compare value-based vs. policy-gradient algorithms and tune discount
						factor γ and exploration rate ε.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
					{(["Q-Learning", "DQN", "Actor-Critic", "PPO"] as const).map((alg) => (
						<button
							key={alg}
							type="button"
							onClick={() => setAlgorithm(alg)}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
								algorithm === alg
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
							}`}
						>
							{alg}
						</button>
					))}
				</div>
			</div>

			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
				<div className="lg:col-span-5 space-y-4">
					<div>
						<div className="flex justify-between text-xs mb-1">
							<label htmlFor="rl-gamma" className="font-medium text-[var(--accent-silver)]">
								Discount Factor (γ)
							</label>
							<span className="font-mono tabular-nums text-[var(--accent-gold)]">
								{gamma.toFixed(2)}
							</span>
						</div>
						<input
							id="rl-gamma"
							type="range"
							min={0.5}
							max={0.99}
							step={0.01}
							value={gamma}
							onChange={(e) => setGamma(Number(e.target.value))}
							className="w-full accent-[var(--accent-gold)] cursor-pointer"
						/>
					</div>
					<div>
						<div className="flex justify-between text-xs mb-1">
							<label htmlFor="rl-eps" className="font-medium text-[var(--accent-silver)]">
								Exploration Rate (ε)
							</label>
							<span className="font-mono tabular-nums text-[var(--accent-copper)]">
								{epsilon.toFixed(2)}
							</span>
						</div>
						<input
							id="rl-eps"
							type="range"
							min={0.01}
							max={0.55}
							step={0.02}
							value={epsilon}
							onChange={(e) => setEpsilon(Number(e.target.value))}
							className="w-full accent-[var(--accent-gold)] cursor-pointer"
						/>
					</div>

					<div className="grid grid-cols-2 gap-3">
						<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
							<p className="text-[11px] text-[var(--accent-silver-muted)]">Mean Reward (1k ep)</p>
							<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-gold)]">
								{curve.finalReward}
							</p>
						</div>
						<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3">
							<p className="text-[11px] text-[var(--accent-silver-muted)]">Solved (≥ 200)</p>
							<p
								className={`text-sm font-bold ${
									curve.solvedThresholdMet
										? "text-[var(--accent-clover)]"
										: "text-[var(--accent-copper)]"
								}`}
							>
								{curve.solvedThresholdMet ? "Passed" : "Tuning Needed"}
							</p>
						</div>
					</div>
				</div>

				<div className="lg:col-span-7 border border-[var(--border-clover-strong)] rounded-xl p-4 bg-[var(--surface-control)]">
					<svg
						viewBox={`0 0 ${svgW} ${svgH}`}
						className="w-full h-auto"
						role="img"
						aria-label="RL episode reward learning curve"
					>
						<defs>
							<linearGradient id="rlGoldFill" x1="0" y1="0" x2="0" y2="1">
								<stop offset="0%" stopColor="var(--accent-gold)" stopOpacity="0.25" />
								<stop offset="100%" stopColor="var(--accent-gold)" stopOpacity="0.01" />
							</linearGradient>
						</defs>
						<line
							x1={padX}
							y1={thresholdY}
							x2={padX + innerW}
							y2={thresholdY}
							stroke="var(--accent-gold)"
							strokeWidth={1.3}
							strokeDasharray="4 4"
						/>
						<text
							x={padX + innerW}
							y={thresholdY - 4}
							textAnchor="end"
							className="fill-[var(--accent-gold)] font-mono"
							style={{ fontSize: "10px" }}
						>
							Solved threshold (+200)
						</text>
						<path d={areaD} fill="url(#rlGoldFill)" />
						<path d={pathD} fill="none" stroke="var(--accent-gold)" strokeWidth={2.5} />
						<text
							x={padX}
							y={svgH - 2}
							className="fill-[var(--accent-silver-muted)] font-mono"
							style={{ fontSize: "10px" }}
						>
							Ep 0
						</text>
						<text
							x={padX + innerW}
							y={svgH - 2}
							textAnchor="end"
							className="fill-[var(--accent-silver-muted)] font-mono"
							style={{ fontSize: "10px" }}
						>
							Ep 1,000
						</text>
					</svg>
				</div>
			</div>
		</div>
	);
}

function ComputerVisionLab() {
	const [imageSize, setImageSize] = useState<224 | 384 | 512>(224);
	const [patchSize, setPatchSize] = useState<14 | 16 | 32>(16);

	const vit = useMemo(
		() => computeVitPatchMetrics(imageSize, patchSize),
		[imageSize, patchSize],
	);

	const previewCells = Math.min(12, vit.gridDim);

	return (
		<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						Vision Transformer (ViT) Patchify &amp; Attention Scaling Lab
					</h3>
					<p className="text-xs text-[var(--accent-silver)]">
						Smaller patches preserve fine spatial detail but grow self-attention
						token pairs quadratically (O(N²)).
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2 text-xs">
					<select
						aria-label="Image resolution"
						value={imageSize}
						onChange={(e) =>
							setImageSize(Number(e.target.value) as 224 | 384 | 512)
						}
						className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-2.5 py-1.5 font-mono text-[var(--accent-silver-brighter)]"
					>
						<option value={224}>224 × 224 px</option>
						<option value={384}>384 × 384 px</option>
						<option value={512}>512 × 512 px</option>
					</select>
					<select
						aria-label="Patch size"
						value={patchSize}
						onChange={(e) =>
							setPatchSize(Number(e.target.value) as 14 | 16 | 32)
						}
						className="rounded-xl border border-[var(--border-clover)] bg-[var(--surface-control)] px-2.5 py-1.5 font-mono text-[var(--accent-silver-brighter)]"
					>
						<option value={32}>Patch 32×32</option>
						<option value={16}>Patch 16×16</option>
						<option value={14}>Patch 14×14</option>
					</select>
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
				<div className="md:col-span-5 flex justify-center">
					<div
						className="w-48 h-48 border border-[var(--accent-gold)]/35 rounded-xl bg-[var(--surface-control)] p-1.5 grid gap-0.5"
						style={{
							gridTemplateColumns: `repeat(${previewCells}, minmax(0, 1fr))`,
						}}
						aria-label={`${vit.gridDim} by ${vit.gridDim} ViT patch grid`}
					>
						{Array.from({ length: previewCells * previewCells }, (_, idx) => (
							<div
								key={idx}
								className={`rounded-[2px] ${
									idx === 0
										? "bg-[var(--accent-gold)]"
										: idx % (previewCells + 1) === 0
											? "bg-[var(--accent-gold)]/85"
											: "bg-[var(--surface-clover-elevated)]"
								}`}
							/>
						))}
					</div>
				</div>
				<div className="md:col-span-7 grid grid-cols-2 gap-3">
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5">
						<p className="text-[11px] text-[var(--accent-silver-muted)]">Patch Grid</p>
						<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-gold)]">
							{vit.gridDim} × {vit.gridDim}
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5">
						<p className="text-[11px] text-[var(--accent-silver-muted)]">Sequence Tokens (+CLS)</p>
						<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-clover)]">
							{vit.patchTokens.toLocaleString()}
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5">
						<p className="text-[11px] text-[var(--accent-silver-muted)]">Attention Pairs (N²)</p>
						<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-copper)]">
							{vit.attentionPairs.toLocaleString()}
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5">
						<p className="text-[11px] text-[var(--accent-silver-muted)]">Relative Compute</p>
						<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-silver-brighter)]">
							{vit.relativeFlops}
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

function GenericSpecializedLab({
	courseId,
}: {
	courseId:
		| "ml-for-3d-course"
		| "audio-course"
		| "robotics-course"
		| "ml-games-course"
		| "smol-course"
		| "cookbook";
}) {
	const [selectedIdx, setSelectedIdx] = useState(0);
	const [recipeCategory, setRecipeCategory] = useState<
		"All" | "RAG" | "Agents" | "Multimodal" | "Fine-Tuning"
	>("All");
	const [gameBrain, setGameBrain] = useState<
		"fsm" | "sentis-embedding" | "cloud-llm"
	>("sentis-embedding");

	if (courseId === "cookbook") {
		const filtered = COOKBOOK_RECIPES.filter(
			(r) => recipeCategory === "All" || r.category === recipeCategory,
		);
		return (
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							Open-Source AI Cookbook Recipes
						</h3>
						<p className="text-xs text-[var(--accent-silver)]">
							Production blueprints tested with open models from the Hugging
							Face Hub.
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
						{(["All", "RAG", "Agents", "Multimodal", "Fine-Tuning"] as const).map(
							(cat) => (
								<button
									key={cat}
									type="button"
									onClick={() => setRecipeCategory(cat)}
									className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
										recipeCategory === cat
											? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
											: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
									}`}
								>
									{cat}
								</button>
							),
						)}
					</div>
				</div>

				<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
					{filtered.map((recipe) => (
						<div
							key={recipe.id}
							className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-3"
						>
							<div className="space-y-1">
								<p className="text-xs text-[var(--accent-copper)] font-medium">
									{recipe.category} ·{" "}
									<span className="text-[var(--accent-clover)]">{recipe.models}</span>
								</p>
								<h4 className="text-sm font-semibold text-[var(--accent-silver-brighter)]">
									{recipe.title}
								</h4>
								<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
									{recipe.summary}
								</p>
							</div>
							<ol className="list-decimal pl-4 space-y-1 text-xs text-[var(--accent-silver)]">
								{recipe.steps.map((s) => (
									<li key={s}>{s}</li>
								))}
							</ol>
							<CopyCodeBlock label="python · recipe" code={recipe.snippet} />
						</div>
					))}
				</div>
			</div>
		);
	}

	if (courseId === "ml-games-course") {
		const budget = computeGameFrameBudget(gameBrain);
		return (
			<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div>
						<h3 className="text-base font-semibold text-[var(--accent-gold)]">
							60 FPS Frame Budget vs. NPC AI Latency Lab
						</h3>
						<p className="text-xs text-[var(--accent-silver)]">
							Compare deterministic FSMs, local Unity Sentis ONNX models, and
							cloud LLM dialogue against a 16.6 ms frame budget.
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
						{(
							[
								{ id: "fsm", label: "Classical FSM" },
								{ id: "sentis-embedding", label: "Unity Sentis Local" },
								{ id: "cloud-llm", label: "Cloud LLM NPC" },
							] as const
						).map((item) => (
							<button
								key={item.id}
								type="button"
								onClick={() => setGameBrain(item.id)}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
									gameBrain === item.id
										? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
										: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
								}`}
							>
								{item.label}
							</button>
						))}
					</div>
				</div>

				<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="text-xs text-[var(--accent-silver-muted)]">AI Inference Latency</p>
						<p className="text-lg font-bold font-mono tabular-nums text-[var(--accent-gold)]">
							{budget.aiLatencyMs} ms
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="text-xs text-[var(--accent-silver-muted)]">60 FPS Inline Fit (16.6 ms)</p>
						<p
							className={`text-sm font-bold ${
								budget.fits60FpsInline ? "text-[var(--accent-clover)]" : "text-[var(--accent-copper)]"
							}`}
						>
							{budget.fits60FpsInline
								? "Fits Main Frame"
								: "Must Run Async Off-Thread"}
						</p>
					</div>
					<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
						<p className="text-xs text-[var(--accent-silver-muted)]">Recommended Pattern</p>
						<p className="text-xs font-semibold text-[var(--accent-silver-brighter)] mt-1">
							{budget.recommendedExecution}
						</p>
					</div>
				</div>
			</div>
		);
	}

	const MATRIX_DATA: Record<
		"ml-for-3d-course" | "audio-course" | "robotics-course" | "smol-course",
		{
			title: string;
			subtitle: string;
			tabs: Array<{
				label: string;
				metricA: { label: string; value: string };
				metricB: { label: string; value: string };
				metricC: { label: string; value: string };
				explanation: string;
				code: string;
			}>;
		}
	> = {
		"ml-for-3d-course": {
			title: "3D Representation & Reconstruction Workbench",
			subtitle:
				"Compare modern 3D representations taught in Units 1–4 across real-time render speed, memory, and engine exportability.",
			tabs: [
				{
					label: "3D Gaussian Splatting",
					metricA: { label: "Render Speed", value: "120+ FPS" },
					metricB: { label: "Training Time", value: "5–15 min" },
					metricC: { label: "Best For", value: "Photoreal scenes" },
					explanation:
						"Represents scenes as millions of differentiable 3D Gaussians rasterized directly on GPU tiles—eliminating slow volumetric ray marching.",
					code: `# Render novel viewpoints at 100+ FPS via differentiable Gaussian tile rasterizer`,
				},
				{
					label: "Triangle Mesh (.glb)",
					metricA: { label: "Render Speed", value: "240+ FPS" },
					metricB: { label: "Engine Support", value: "Universal" },
					metricC: { label: "Best For", value: "Games & CAD" },
					explanation:
						"Explicit vertices, faces, and UV textures extracted via Marching Cubes or FlexiCubes—directly editable in Blender, Unity, and Three.js.",
					code: `import trimesh\nmesh = trimesh.load("generated_asset.glb")\nprint(len(mesh.vertices), len(mesh.faces))`,
				},
				{
					label: "Multi-View Diffusion",
					metricA: { label: "Input Required", value: "1 Image" },
					metricB: { label: "Synthesized Views", value: "6–16 cams" },
					metricC: { label: "Best For", value: "Image-to-3D" },
					explanation:
						"Conditions a 2D diffusion model on relative camera pose embeddings to synthesize consistent multi-angle views before 3D reconstruction.",
					code: `# Generate 6 camera-consistent views -> reconstruct mesh or Gaussian splats`,
				},
			],
		},
		"audio-course": {
			title: "Sampling Rate, Mel-Spectrogram & Whisper ASR Workbench",
			subtitle:
				"Compare core Hugging Face Audio pipelines and sampling trade-offs taught across Chapters 1–6.",
			tabs: [
				{
					label: "Whisper ASR (16 kHz)",
					metricA: { label: "Sampling Rate", value: "16,000 Hz" },
					metricB: { label: "Nyquist Limit", value: "8.0 kHz" },
					metricC: { label: "Eval Metric", value: "WER (%)" },
					explanation:
						"Resamples raw audio to 16 kHz, computes 80-channel log-Mel spectrograms over 30s chunks, and decodes multilingual transcripts.",
					code: `from transformers import pipeline\nasr = pipeline("automatic-speech-recognition", model="openai/whisper-small")\nprint(asr("meeting.wav", return_timestamps=True))`,
				},
				{
					label: "Audio Classification",
					metricA: { label: "Architecture", value: "AST / Wav2Vec2" },
					metricB: { label: "Input Feature", value: "Mel Patches" },
					metricC: { label: "Use Case", value: "Intent / Events" },
					explanation:
						"Treats the 2D time-frequency Mel-spectrogram like an image for Vision-Transformer-style acoustic event classification.",
					code: `clf = pipeline("audio-classification", model="MIT/ast-finetuned-audioset-10-10-0.4593")`,
				},
				{
					label: "Text-to-Audio / MusicGen",
					metricA: { label: "Sampling Rate", value: "32,000 Hz" },
					metricB: { label: "Codec", value: "EnCodec RVQ" },
					metricC: { label: "Use Case", value: "TTS & Music" },
					explanation:
						"Predicts discrete residual vector quantization (RVQ) audio tokens autoregressively and decodes crisp waveforms.",
					code: `music = pipeline("text-to-audio", model="facebook/musicgen-small")\naudio = music("warm acoustic guitar chord progression")`,
				},
			],
		},
		"robotics-course": {
			title: "LeRobot Manipulation Policy Workbench",
			subtitle:
				"Compare classical control against modern imitation, diffusion, and Vision-Language-Action policies in LeRobot.",
			tabs: [
				{
					label: "ACT (Imitation)",
					metricA: { label: "Control Rate", value: "50 Hz" },
					metricB: { label: "Action Chunk", value: "100 steps" },
					metricC: { label: "Demos Needed", value: "50 episodes" },
					explanation:
						"Action Chunking with Transformers predicts smooth multi-step trajectories to eliminate compounding teleoperation errors.",
					code: `lerobot-train --dataset.repo_id=lerobot/aloha_sim_insertion_human --policy.type=act`,
				},
				{
					label: "Diffusion Policy",
					metricA: { label: "Control Rate", value: "20 Hz" },
					metricB: { label: "Strength", value: "Multimodal paths" },
					metricC: { label: "Input", value: "RGB + Proprio" },
					explanation:
						"Denoises continuous action horizons so robots can pick left-or-right around obstacles instead of averaging two conflicting paths.",
					code: `lerobot-train --dataset.repo_id=lerobot/pusht --policy.type=diffusion`,
				},
				{
					label: "SmolVLA (Generalist)",
					metricA: { label: "Parameters", value: "450M VLA" },
					metricB: { label: "Conditioning", value: "Vision + Text" },
					metricC: { label: "Hardware", value: "Consumer GPU" },
					explanation:
						"Compact open Vision-Language-Action model trained on community LeRobot datasets for natural-language manipulation on SO-100/101 arms.",
					code: `lerobot-train --policy.path=lerobot/smolvla_base --dataset.repo_id=your-org/so101_tasks`,
				},
			],
		},
		"smol-course": {
			title: "Smol Post-Training Pipeline Workbench (SFT -> DPO -> Eval)",
			subtitle:
				"Inspect memory footprints and training recipes for compact models on a single consumer GPU.",
			tabs: [
				{
					label: "Unit 1: SFT (SmolLM2-1.7B)",
					metricA: { label: "QLoRA VRAM", value: "6.4 GB" },
					metricB: { label: "Trainer", value: "TRL SFTTrainer" },
					metricC: { label: "Target", value: "Chat & Tool Use" },
					explanation:
						"Applies chat template formatting and supervised loss over assistant turns with sequence packing for high GPU utilization.",
					code: `from trl import SFTTrainer, SFTConfig\ntrainer = SFTTrainer(model="HuggingFaceTB/SmolLM2-1.7B", train_dataset=ds, args=SFTConfig(packing=True))`,
				},
				{
					label: "Unit 2: DPO Alignment",
					metricA: { label: "Beta (KL)", value: "0.10" },
					metricB: { label: "Trainer", value: "TRL DPOTrainer" },
					metricC: { label: "Data Format", value: "Chosen / Rejected" },
					explanation:
						"Directly increases likelihood of preferred completions over rejected ones without training a separate reward model.",
					code: `from trl import DPOTrainer, DPOConfig\ntrainer = DPOTrainer(model=sft_model, args=DPOConfig(beta=0.1), train_dataset=prefs)`,
				},
				{
					label: "Unit 4: LightEval Benchmark",
					metricA: { label: "Suites", value: "IFEval / GSM8K" },
					metricB: { label: "Reproducibility", value: "Deterministic" },
					metricC: { label: "Artifact", value: "Hub Model Card" },
					explanation:
						"Verifies instruction adherence and reasoning improvements before publishing your adapted checkpoint to the Hub.",
					code: `lighteval accelerate "pretrained=your-org/smollm2-dpo" "leaderboard|ifeval|0|0"`,
				},
			],
		},
	};

	const spec = MATRIX_DATA[courseId];
	const active = spec.tabs[selectedIdx] ?? spec.tabs[0];

	return (
		<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h3 className="text-base font-semibold text-[var(--accent-gold)]">
						{spec.title}
					</h3>
					<p className="text-xs text-[var(--accent-silver)]">{spec.subtitle}</p>
				</div>
				<div className="flex flex-wrap items-center gap-1 p-1 surface-clover-secondary border rounded-xl">
					{spec.tabs.map((tab, i) => (
						<button
							key={tab.label}
							type="button"
							onClick={() => setSelectedIdx(i)}
							className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
								selectedIdx === i
									? "bg-[var(--surface-active)] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/50"
									: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-silver-brighter)] border border-transparent"
							}`}
						>
							{tab.label}
						</button>
					))}
				</div>
			</div>

			<div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
				<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5">
					<p className="text-[11px] text-[var(--accent-silver-muted)]">{active.metricA.label}</p>
					<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-gold)]">
						{active.metricA.value}
					</p>
				</div>
				<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5">
					<p className="text-[11px] text-[var(--accent-silver-muted)]">{active.metricB.label}</p>
					<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-clover)]">
						{active.metricB.value}
					</p>
				</div>
				<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-3.5">
					<p className="text-[11px] text-[var(--accent-silver-muted)]">{active.metricC.label}</p>
					<p className="text-base font-bold font-mono tabular-nums text-[var(--accent-copper)]">
						{active.metricC.value}
					</p>
				</div>
			</div>

			<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
				{active.explanation}
			</p>

			<CopyCodeBlock label={`code · ${active.label}`} code={active.code} />
		</div>
	);
}

export function CourseInteractiveLab({ courseId }: CourseInteractiveLabProps) {
	if (courseId === "diffusion-course") return <DiffusionCourseLab />;
	if (courseId === "agents-course") return <AgentsCourseLab />;
	if (courseId === "context-course") return <ContextCourseLab />;
	if (courseId === "deep-rl-course") return <DeepRlCourseLab />;
	if (courseId === "computer-vision-course") return <ComputerVisionLab />;
	return <GenericSpecializedLab courseId={courseId} />;
}
