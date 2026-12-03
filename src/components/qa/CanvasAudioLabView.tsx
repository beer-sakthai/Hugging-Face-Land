import { useCallback, useEffect, useRef, useState } from "react";
import { Play, Square, Volume2, VolumeX } from "lucide-react";
import {
	cutoffFromNormalizedY,
	noteFromNormalizedX,
} from "../../lib/qaLabEngine";

type WaveformType = OscillatorType;

interface RippleNode {
	x: number;
	y: number;
	radius: number;
	alpha: number;
	label: string;
}

const WAVEFORMS: Array<{ id: WaveformType; label: string }> = [
	{ id: "sine", label: "Sine" },
	{ id: "triangle", label: "Triangle" },
	{ id: "sawtooth", label: "Sawtooth" },
	{ id: "square", label: "Square" },
];

export function CanvasAudioLabView() {
	const canvasRef = useRef<HTMLCanvasElement | null>(null);
	const audioCtxRef = useRef<AudioContext | null>(null);
	const analyserRef = useRef<AnalyserNode | null>(null);
	const masterGainRef = useRef<GainNode | null>(null);
	const ripplesRef = useRef<RippleNode[]>([]);
	const pointerDownRef = useRef(false);
	const lastDragNoteRef = useRef<number>(-1);
	const arpIntervalRef = useRef<number | null>(null);
	const arpStepRef = useRef<number>(0);

	const [waveform, setWaveform] = useState<WaveformType>("triangle");
	const [volume, setVolume] = useState(0.28);
	const [resonance, setResonance] = useState(4.2);
	const [muted, setMuted] = useState(false);
	const [arpActive, setArpActive] = useState(false);
	const [activeNote, setActiveNote] = useState("C4");
	const [activeFreq, setActiveFreq] = useState(261.63);
	const [activeCutoff, setActiveCutoff] = useState(1480);
	const [notesTriggered, setNotesTriggered] = useState(0);

	const ensureAudioContext = useCallback((): AudioContext | null => {
		if (typeof window === "undefined") return null;
		const Ctx =
			window.AudioContext ??
			(window as unknown as { webkitAudioContext?: typeof AudioContext })
				.webkitAudioContext;
		if (!Ctx) return null;

		if (!audioCtxRef.current) {
			const ctx = new Ctx();
			const master = ctx.createGain();
			master.gain.value = muted ? 0 : volume;
			const analyser = ctx.createAnalyser();
			analyser.fftSize = 256;
			master.connect(analyser);
			analyser.connect(ctx.destination);

			audioCtxRef.current = ctx;
			masterGainRef.current = master;
			analyserRef.current = analyser;
		}
		if (audioCtxRef.current.state === "suspended") {
			void audioCtxRef.current.resume().catch(() => {});
		}
		return audioCtxRef.current;
	}, [muted, volume]);

	useEffect(() => {
		if (masterGainRef.current && audioCtxRef.current) {
			masterGainRef.current.gain.setTargetAtTime(
				muted ? 0 : volume,
				audioCtxRef.current.currentTime,
				0.02,
			);
		}
	}, [volume, muted]);

	const triggerToneAt = useCallback(
		(normX: number, normY: number) => {
			const note = noteFromNormalizedX(normX);
			const cutoff = cutoffFromNormalizedY(normY);

			setActiveNote(note.noteLabel);
			setActiveFreq(note.frequencyHz);
			setActiveCutoff(cutoff);
			setNotesTriggered((c) => c + 1);

			const canvas = canvasRef.current;
			if (canvas) {
				const rect = canvas.getBoundingClientRect();
				ripplesRef.current.push({
					x: normX * rect.width,
					y: normY * rect.height,
					radius: 10,
					alpha: 0.95,
					label: note.noteLabel,
				});
				if (ripplesRef.current.length > 24) ripplesRef.current.shift();
			}

			const ctx = ensureAudioContext();
			const master = masterGainRef.current;
			if (!ctx || !master) return;

			const now = ctx.currentTime;
			const osc = ctx.createOscillator();
			const filter = ctx.createBiquadFilter();
			const env = ctx.createGain();

			osc.type = waveform;
			osc.frequency.setValueAtTime(note.frequencyHz, now);

			filter.type = "lowpass";
			filter.frequency.setValueAtTime(cutoff, now);
			filter.Q.setValueAtTime(resonance, now);

			env.gain.setValueAtTime(0.0001, now);
			env.gain.exponentialRampToValueAtTime(0.55, now + 0.02);
			env.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

			osc.connect(filter);
			filter.connect(env);
			env.connect(master);

			osc.start(now);
			osc.stop(now + 0.48);
		},
		[ensureAudioContext, resonance, waveform],
	);

	// Autonomous arpeggio loop
	useEffect(() => {
		if (!arpActive) {
			if (arpIntervalRef.current !== null) {
				window.clearInterval(arpIntervalRef.current);
				arpIntervalRef.current = null;
			}
			return;
		}

		const pattern = [0.05, 0.25, 0.45, 0.65, 0.85, 0.55, 0.35, 0.75];
		const yCurve = [0.55, 0.42, 0.3, 0.24, 0.35, 0.48, 0.38, 0.22];

		arpIntervalRef.current = window.setInterval(() => {
			const idx = arpStepRef.current % pattern.length;
			arpStepRef.current += 1;
			triggerToneAt(pattern[idx], yCurve[idx]);
		}, 280);

		return () => {
			if (arpIntervalRef.current !== null) {
				window.clearInterval(arpIntervalRef.current);
				arpIntervalRef.current = null;
			}
		};
	}, [arpActive, triggerToneAt]);

	// Clean up Web Audio on unmount
	useEffect(() => {
		return () => {
			if (arpIntervalRef.current !== null) {
				window.clearInterval(arpIntervalRef.current);
			}
			if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
				void audioCtxRef.current.close().catch(() => {});
			}
		};
	}, []);

	// Real-time 60fps Canvas Oscilloscope & Harmonic Ripple Renderer
	useEffect(() => {
		let rafId = 0;
		const timeData = new Uint8Array(128);
		let phase = 0;

		const render = () => {
			const canvas = canvasRef.current;
			if (canvas) {
				const rect = canvas.getBoundingClientRect();
				const dpr = Math.min(window.devicePixelRatio || 1, 2);
				const targetW = Math.max(1, Math.floor(rect.width * dpr));
				const targetH = Math.max(1, Math.floor(rect.height * dpr));
				if (canvas.width !== targetW || canvas.height !== targetH) {
					canvas.width = targetW;
					canvas.height = targetH;
				}

				const ctx = canvas.getContext("2d");
				if (ctx) {
					ctx.save();
					ctx.scale(dpr, dpr);
					const w = rect.width;
					const h = rect.height;

					// Crisp obsidian instrument surface
					ctx.fillStyle = "#0F172A";
					ctx.fillRect(0, 0, w, h);

					// Subtle pentatonic column guides (10 notes)
					ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
					ctx.lineWidth = 1;
					const cols = 10;
					for (let c = 1; c < cols; c++) {
						const x = (w / cols) * c;
						ctx.beginPath();
						ctx.moveTo(x, 0);
						ctx.lineTo(x, h);
						ctx.stroke();
					}
					for (let r = 1; r < 4; r++) {
						const y = (h / 4) * r;
						ctx.beginPath();
						ctx.moveTo(0, y);
						ctx.lineTo(w, y);
						ctx.stroke();
					}

					// Live Web Audio Analyser waveform (or idle harmonic baseline)
					const analyser = analyserRef.current;
					ctx.beginPath();
					ctx.strokeStyle = "#F59E0B";
					ctx.lineWidth = 2;

					if (analyser) {
						analyser.getByteTimeDomainData(timeData);
						for (let i = 0; i < timeData.length; i++) {
							const x = (i / (timeData.length - 1)) * w;
							const v = (timeData[i] - 128) / 128;
							const y = h * 0.5 + v * (h * 0.36);
							if (i === 0) ctx.moveTo(x, y);
							else ctx.lineTo(x, y);
						}
					} else {
						phase += 0.035;
						for (let x = 0; x <= w; x += 6) {
							const y =
								h * 0.5 +
								Math.sin((x / w) * Math.PI * 4 + phase) * 14 *
									Math.sin((x / w) * Math.PI);
							if (x === 0) ctx.moveTo(x, y);
							else ctx.lineTo(x, y);
						}
					}
					ctx.stroke();

					// Expanding pointer / arpeggio harmonic ripples
					const nextRipples: RippleNode[] = [];
					for (const rp of ripplesRef.current) {
						rp.radius += 2.2;
						rp.alpha *= 0.94;
						if (rp.alpha > 0.04) {
							ctx.beginPath();
							ctx.strokeStyle = `rgba(251, 191, 36, ${rp.alpha.toFixed(2)})`;
							ctx.lineWidth = 1.75;
							ctx.arc(rp.x, rp.y, rp.radius, 0, Math.PI * 2);
							ctx.stroke();

							ctx.fillStyle = `rgba(248, 250, 252, ${Math.min(1, rp.alpha * 1.1).toFixed(2)})`;
							ctx.font = "600 11px JetBrains Mono, monospace";
							ctx.fillText(rp.label, rp.x - 8, rp.y - rp.radius - 6);
							nextRipples.push(rp);
						}
					}
					ripplesRef.current = nextRipples;

					ctx.restore();
				}
			}
			rafId = window.requestAnimationFrame(render);
		};

		rafId = window.requestAnimationFrame(render);
		return () => window.cancelAnimationFrame(rafId);
	}, []);

	const handlePointerEvent = (
		e: React.PointerEvent<HTMLCanvasElement>,
		isMove: boolean,
	) => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		const rect = canvas.getBoundingClientRect();
		const normX = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
		const normY = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
		const note = noteFromNormalizedX(normX);

		if (isMove && note.index === lastDragNoteRef.current) return;
		lastDragNoteRef.current = note.index;
		triggerToneAt(normX, normY);
	};

	return (
		<div className="space-y-6">
			{/* Controls Bar */}
			<section className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
				<div>
					<h2 className="text-base font-semibold text-slate-950">
						Interactive Canvas & Web Audio Synthesizer Prototype
					</h2>
					<p className="text-xs text-slate-600 mt-0.5">
						Click or drag across the acoustic canvas to trigger pentatonic
						oscillators (X-axis) and sweep the lowpass filter cutoff (Y-axis) in
						real time.
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-3 shrink-0">
					<div
						role="group"
						aria-label="Oscillator waveform"
						className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg"
					>
						{WAVEFORMS.map((wf) => (
							<button
								key={wf.id}
								type="button"
								onClick={() => setWaveform(wf.id)}
								className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
									waveform === wf.id
										? "bg-white text-slate-950 shadow-xs"
										: "text-slate-600 hover:text-slate-950"
								}`}
							>
								{wf.label}
							</button>
						))}
					</div>

					<button
						type="button"
						onClick={() => setArpActive((prev) => !prev)}
						className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
							arpActive
								? "text-amber-900 bg-amber-100 border border-amber-300"
								: "text-white bg-slate-950 hover:bg-slate-800"
						}`}
					>
						{arpActive ? (
							<>
								<Square className="w-3 h-3" aria-hidden="true" />
								<span>Stop Arpeggio</span>
							</>
						) : (
							<>
								<Play className="w-3.5 h-3.5" aria-hidden="true" />
								<span>Play Auto-Arpeggio</span>
							</>
						)}
					</button>

					<button
						type="button"
						aria-label={muted ? "Unmute audio" : "Mute audio"}
						onClick={() => setMuted((m) => !m)}
						className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg cursor-pointer"
					>
						{muted ? (
							<VolumeX className="w-3.5 h-3.5 text-red-700" aria-hidden="true" />
						) : (
							<Volume2 className="w-3.5 h-3.5 text-slate-700" aria-hidden="true" />
						)}
						<span>{muted ? "Muted" : "Audio On"}</span>
					</button>
				</div>
			</section>

			{/* Main Instrument Canvas + Live Parameters */}
			<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
				<div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
					<div className="flex items-center justify-between text-xs text-slate-500 mb-3">
						<span className="font-medium text-slate-800">
							2D Harmonic Field & Live AnalyserNode Oscilloscope
						</span>
						<span className="font-mono tabular-nums">
							X: Pitch (C4–A5) · Y: Lowpass Cutoff (260–5200 Hz)
						</span>
					</div>

					<canvas
						ref={canvasRef}
						aria-label="Interactive Web Audio harmonic synthesizer canvas"
						onPointerDown={(e) => {
							pointerDownRef.current = true;
							handlePointerEvent(e, false);
						}}
						onPointerMove={(e) => {
							if (pointerDownRef.current) handlePointerEvent(e, true);
						}}
						onPointerUp={() => {
							pointerDownRef.current = false;
							lastDragNoteRef.current = -1;
						}}
						onPointerLeave={() => {
							pointerDownRef.current = false;
							lastDragNoteRef.current = -1;
						}}
						className="w-full h-[320px] rounded-lg cursor-crosshair touch-none select-none border border-slate-800"
					/>
				</div>

				<aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-5">
					<div>
						<h3 className="text-sm font-semibold text-slate-950">
							Real-Time Synth Telemetry
						</h3>
						<dl className="mt-4 grid grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-xs">
							<div>
								<dt className="text-slate-500">Active Note</dt>
								<dd className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-950">
									{activeNote}
								</dd>
							</div>
							<div>
								<dt className="text-slate-500">Oscillator Freq</dt>
								<dd className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-950">
									{activeFreq.toFixed(1)} Hz
								</dd>
							</div>
							<div>
								<dt className="text-slate-500">Lowpass Cutoff</dt>
								<dd className="mt-1 text-lg font-semibold font-mono tabular-nums text-amber-800">
									{activeCutoff} Hz
								</dd>
							</div>
							<div>
								<dt className="text-slate-500">Events Triggered</dt>
								<dd className="mt-1 text-lg font-semibold font-mono tabular-nums text-slate-900">
									{notesTriggered}
								</dd>
							</div>
						</dl>
					</div>

					<div className="space-y-4 pt-4 border-t border-slate-100">
						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label
									htmlFor="synth-resonance"
									className="font-medium text-slate-600"
								>
									Filter Resonance (Q)
								</label>
								<span className="font-mono tabular-nums text-slate-900">
									{resonance.toFixed(1)}
								</span>
							</div>
							<input
								id="synth-resonance"
								type="range"
								min={0.5}
								max={12}
								step={0.5}
								value={resonance}
								onChange={(e) => setResonance(Number(e.target.value))}
								className="w-full accent-slate-950 cursor-pointer"
							/>
						</div>

						<div>
							<div className="flex items-center justify-between text-xs mb-1">
								<label
									htmlFor="synth-volume"
									className="font-medium text-slate-600"
								>
									Master Gain
								</label>
								<span className="font-mono tabular-nums text-slate-900">
									{Math.round(volume * 100)}%
								</span>
							</div>
							<input
								id="synth-volume"
								type="range"
								min={0.05}
								max={0.6}
								step={0.05}
								value={volume}
								onChange={(e) => setVolume(Number(e.target.value))}
								className="w-full accent-slate-950 cursor-pointer"
							/>
						</div>
					</div>
				</aside>
			</div>
		</div>
	);
}
