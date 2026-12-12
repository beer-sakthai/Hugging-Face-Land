import { useMemo, useState } from "react";
import {
	ArrowLeft,
	ArrowRight,
	BookOpen,
	Check,
	ChevronDown,
	ChevronUp,
	Copy,
	ExternalLink,
} from "lucide-react";
import {
	CHAPTER_1_LESSONS,
	COURSE_BIBTEX,
	COURSE_CHAPTERS_ROADMAP,
	COURSE_TRANSLATIONS,
	calculateCourseProgress,
	gradeCourseAssessment,
	type CourseLessonId,
	type LlmCourseStatePayload,
	type PipelineTaskId,
} from "../../lib/llmCourseEngine";
import { PipelineSandboxLab } from "./PipelineSandboxLab";
import {
	ArchitecturesWorkbenchLab,
	SelfAttentionLab,
	TransferLearningLab,
} from "./AttentionArchitectureLab";
import {
	BiasLimitationsLab,
	ChapterSummaryLab,
	CourseAssessmentLab,
	InferenceSimulatorLab,
} from "./InferenceBiasQuizLabs";

interface LlmCourseViewProps {
	activeLessonId: CourseLessonId;
	onSelectLesson: (id: CourseLessonId) => void;
	courseState: LlmCourseStatePayload;
	onToggleLessonComplete: (
		lessonId: CourseLessonId,
		completed: boolean,
	) => Promise<void>;
	onSubmitAssessment: (
		assessment: "quick-quiz" | "cert-exam",
		answers: Record<string, number>,
		submitted: boolean,
	) => Promise<void>;
	onToggleBiasCheck: (id: string, checked: boolean) => Promise<void>;
	onRecordPipelineRun: (payload: {
		task: PipelineTaskId;
		modelId: string;
		inputPreview: string;
		topResult: string;
		latencyMs: number;
	}) => Promise<void>;
}

const NLP_TASK_CARDS = [
	{
		id: "classify",
		name: "Whole-Sentence Classification",
		exampleInput: "Review: 'The fine-tuning guide saved our team two weeks.'",
		exampleOutput: "POSITIVE (0.98) · Topic: Developer Docs",
		challenge:
			"Sarcasm, negation ('not bad at all'), and domain jargon require full sentence context.",
		pipelineTask: "sentiment-analysis",
	},
	{
		id: "ner",
		name: "Token Classification (NER)",
		exampleInput: "Sylvain works at Hugging Face in Brooklyn.",
		exampleOutput: "Sylvain [PER] · Hugging Face [ORG] · Brooklyn [LOC]",
		challenge:
			"The same word ('Apple', 'Jordan') shifts entity type depending on surrounding context.",
		pipelineTask: "ner",
	},
	{
		id: "generation",
		name: "Text Generation & Chat",
		exampleInput: "Explain KV caching in two concise sentences:",
		exampleOutput:
			"KV caching stores prior key and value tensors so autoregressive decoding avoids recomputing past tokens.",
		challenge:
			"Maintaining factual grounding, coherence, and instruction adherence over long outputs.",
		pipelineTask: "text-generation",
	},
	{
		id: "zeroshot",
		name: "Zero-Shot Routing",
		exampleInput: "Ticket: 'Our invoice shows duplicate regional seats.'",
		exampleOutput: "billing (0.91) · security (0.05) · onboarding (0.04)",
		challenge:
			"Product labels evolve faster than teams can collect labeled training datasets.",
		pipelineTask: "zero-shot-classification",
	},
	{
		id: "qa",
		name: "Extractive & Generative QA",
		exampleInput: "Context + Question: 'Which license covers the HF Course?'",
		exampleOutput: "Apache 2.0 license",
		challenge:
			"Pinpointing exact evidence spans without hallucinating unsupported claims.",
		pipelineTask: "question-answering",
	},
	{
		id: "translation",
		name: "Translation & Summarization",
		exampleInput: "Long technical RFC or multilingual documentation page",
		exampleOutput: "Faithful target-language text or 3-bullet executive digest",
		challenge:
			"Restructuring syntax across languages while preserving technical accuracy.",
		pipelineTask: "summarization",
	},
];

export function LlmCourseView({
	activeLessonId,
	onSelectLesson,
	courseState,
	onToggleLessonComplete,
	onSubmitAssessment,
	onToggleBiasCheck,
	onRecordPipelineRun,
}: LlmCourseViewProps) {
	const [roadmapOpen, setRoadmapOpen] = useState(false);
	const [translationQuery, setTranslationQuery] = useState("");
	const [translationFilter, setTranslationFilter] = useState<
		"all" | "Complete" | "Community WIP"
	>("all");
	const [copiedBibtex, setCopiedBibtex] = useState(false);
	const [activeNlpTaskId, setActiveNlpTaskId] = useState<string>(
		NLP_TASK_CARDS[0].id,
	);

	const activeIndex = CHAPTER_1_LESSONS.findIndex(
		(l) => l.id === activeLessonId,
	);
	const activeLesson =
		CHAPTER_1_LESSONS[activeIndex >= 0 ? activeIndex : 0];
	const prevLesson = activeIndex > 0 ? CHAPTER_1_LESSONS[activeIndex - 1] : null;
	const nextLesson =
		activeIndex >= 0 && activeIndex < CHAPTER_1_LESSONS.length - 1
			? CHAPTER_1_LESSONS[activeIndex + 1]
			: null;

	const isLessonComplete = courseState.completedLessonIds.includes(
		activeLesson.id,
	);
	const progress = useMemo(
		() => calculateCourseProgress(courseState.completedLessonIds),
		[courseState.completedLessonIds],
	);

	const quickQuizGrade = useMemo(
		() => gradeCourseAssessment("quick-quiz", courseState.quickQuizAnswers),
		[courseState.quickQuizAnswers],
	);
	const certExamGrade = useMemo(
		() => gradeCourseAssessment("cert-exam", courseState.certExamAnswers),
		[courseState.certExamAnswers],
	);

	const filteredTranslations = useMemo(() => {
		const q = translationQuery.trim().toLowerCase();
		return COURSE_TRANSLATIONS.filter((item) => {
			if (translationFilter !== "all" && item.status !== translationFilter) {
				return false;
			}
			if (!q) return true;
			return (
				item.language.toLowerCase().includes(q) ||
				item.code.toLowerCase().includes(q) ||
				item.contributors.some((c) => c.toLowerCase().includes(q))
			);
		});
	}, [translationQuery, translationFilter]);

	const activeNlpTask =
		NLP_TASK_CARDS.find((t) => t.id === activeNlpTaskId) ?? NLP_TASK_CARDS[0];

	const handleCopyBibtex = () => {
		void navigator.clipboard?.writeText(COURSE_BIBTEX);
		setCopiedBibtex(true);
		setTimeout(() => setCopiedBibtex(false), 1800);
	};

	const navigateToLesson = (id: CourseLessonId) => {
		onSelectLesson(id);
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	return (
		<div className="space-y-8">
			{/* Top Chapter Header Strip */}
			<section className="relative overflow-hidden bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-6 sm:p-8">
				<div
					className="absolute top-0 left-0 right-0 h-px metallic-hairline"
					aria-hidden="true"
				/>
				<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
					<div className="space-y-2.5 max-w-3xl">
						<div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[var(--accent-silver-muted)]">
							<span className="font-semibold text-[var(--accent-gold)]">
								Hugging Face LLM Course
							</span>
							<span aria-hidden="true">/</span>
							<span>Chapter 1: Transformer models</span>
							<span aria-hidden="true">/</span>
							<span>Apache 2.0</span>
						</div>
						<h1
							className="font-editorial text-3xl sm:text-4xl font-normal tracking-tight text-[var(--accent-gold)] flex flex-wrap items-baseline gap-x-3"
							style={{ textWrap: "balance" }}
						>
							<span className="font-mono text-sm text-[var(--accent-silver-muted)]">
								{activeLesson.sectionNumber}
							</span>
							<span>{activeLesson.title}</span>
						</h1>
						<p className="text-sm text-[var(--accent-silver-muted)] max-w-2xl leading-relaxed">
							{activeLesson.summary}
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-3 shrink-0">
						<div className="border border-[var(--border-clover)] bg-[var(--surface-clover-dark)] px-4 py-2 text-xs">
							<p className="text-[10px] uppercase tracking-[0.14em] text-[var(--accent-silver-muted)]">
								Chapter Progress
							</p>
							<p
								data-testid="course-progress-count"
								className="font-mono tabular-nums font-semibold text-[var(--accent-gold)] mt-0.5"
							>
								{progress.completedCount} / {progress.totalLessons} ({progress.percent}%)
							</p>
						</div>
						<a
							href={activeLesson.hfUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs uppercase tracking-[0.12em] font-medium btn-clover-secondary whitespace-nowrap shrink-0"
						>
							<span>HF Learn</span>
							<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
						</a>
					</div>
				</div>
			</section>

			{/* Minimalist Episode List Grid (Chapter 1: 11 Episodes) */}
			<section aria-label="Chapter 1 episode list" className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[var(--border-clover)]">
					<div className="flex items-baseline gap-3">
						<h2 className="text-xs uppercase tracking-[0.18em] font-semibold text-[var(--accent-gold)]">
							Episode List · Chapter 1
						</h2>
						<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
							{CHAPTER_1_LESSONS.length} Episodes
						</span>
					</div>

					<div className="flex flex-wrap items-center gap-4 text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)]">
						<span>
							Quiz:{" "}
							<strong className="text-[var(--accent-gold)]">
								{courseState.quickQuizSubmitted
									? `${quickQuizGrade.scorePercent}%`
									: "—"}
							</strong>
						</span>
						<span>
							Exam:{" "}
							<strong className="text-[var(--accent-gold)]">
								{courseState.certExamSubmitted
									? `${certExamGrade.scorePercent}%`
									: "—"}
							</strong>
						</span>
						<button
							type="button"
							aria-expanded={roadmapOpen}
							onClick={() => setRoadmapOpen((v) => !v)}
							className="inline-flex items-center gap-1.5 uppercase tracking-[0.12em] text-[var(--accent-gold)] hover:opacity-75 cursor-pointer transition-opacity"
						>
							<BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
							<span>Roadmap</span>
							{roadmapOpen ? (
								<ChevronUp className="w-3.5 h-3.5" />
							) : (
								<ChevronDown className="w-3.5 h-3.5" />
							)}
						</button>
					</div>
				</div>

				<nav
					data-testid="episode-list-grid"
					aria-label="Chapter 1 syllabus"
					className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 border-t border-l border-[var(--border-clover)] bg-[var(--surface-obsidian)]"
				>
					{CHAPTER_1_LESSONS.map((lesson) => {
						const active = lesson.id === activeLesson.id;
						const done = courseState.completedLessonIds.includes(lesson.id);
						return (
							<button
								key={lesson.id}
								type="button"
								onClick={() => navigateToLesson(lesson.id)}
								aria-current={active ? "page" : undefined}
								className={`text-left p-5 border-r border-b border-[var(--border-clover)] transition-colors flex flex-col justify-between gap-4 min-h-[112px] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-gold)] ${
									active
										? "bg-[var(--cta-bg)] text-[var(--cta-ink)]"
										: "bg-[var(--surface-charcoal)] text-[var(--accent-silver)] hover:bg-[var(--surface-clover-elevated)]"
								}`}
							>
								<div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
									<span
										className={
											active
												? "opacity-75 font-semibold"
												: "text-[var(--accent-silver-muted)]"
										}
									>
										EP {lesson.sectionNumber}
									</span>
									{done ? (
										<Check
											className="w-3.5 h-3.5 shrink-0"
											aria-label="Completed"
										/>
									) : (
										<span
											className={
												active
													? "opacity-75"
													: "text-[var(--accent-silver-muted)]"
											}
										>
											{lesson.durationMin}m
										</span>
									)}
								</div>
								<p className="font-editorial text-base leading-snug font-medium">
									{lesson.shortTitle}
								</p>
							</button>
						);
					})}
				</nav>

				{roadmapOpen && (
					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-px bg-[var(--border-clover)] border border-[var(--border-clover)]">
						{COURSE_CHAPTERS_ROADMAP.map((ch) => (
							<div
								key={ch.chapter}
								className={`p-4 text-xs ${
									ch.active
										? "bg-[var(--surface-clover-elevated)]"
										: "bg-[var(--surface-charcoal)]"
								}`}
							>
								<div className="flex items-center justify-between gap-2">
									<span className="font-semibold text-[var(--accent-gold)]">
										{ch.chapter}. {ch.title}
									</span>
									<span className="text-[10px] font-mono uppercase tracking-[0.12em] text-[var(--accent-silver-muted)] shrink-0">
										{ch.part}
									</span>
								</div>
								<p className="text-[11px] text-[var(--accent-silver-muted)] mt-1 leading-snug">
									{ch.summary}
								</p>
							</div>
						))}
					</div>
				)}
			</section>

			{/* Main Episode Content Stage */}
			<div className="space-y-6">
				{/* Learning Objectives Strip */}
				<div className="bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-6">
						<div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
							<h2 className="text-xs font-semibold text-[var(--accent-gold)]">
								What you will learn in Section {activeLesson.sectionNumber}
							</h2>
							<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
								Estimated {activeLesson.durationMin} min
							</span>
						</div>
						<ul className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-[var(--accent-silver)]">
							{activeLesson.learningGoals.map((goal, idx) => (
								<li
									key={goal}
									className="card-clover-interactive surface-clover-secondary border rounded-xl p-3 leading-relaxed"
								>
									<span className="font-mono text-[var(--accent-copper)] font-semibold mr-1.5">
										0{idx + 1}.
									</span>
									{goal}
								</li>
							))}
						</ul>
					</div>

					{/* Section-Specific Interactive Content */}
					{activeLesson.id === "ch1-1" && (
						<div className="space-y-6">
							{/* Understanding NLP vs LLMs */}
							<div className="bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-5 sm:p-6 space-y-4">
								<div>
									<h2 className="text-base font-semibold text-[var(--accent-gold)]">
										Understanding NLP and Large Language Models
									</h2>
									<p className="text-xs text-[var(--accent-silver-muted)] mt-1 leading-relaxed">
										Originally built around Natural Language Processing, the
										course now bridges classic NLP foundations and modern Large
										Language Models using Transformers, Datasets, Tokenizers,
										Accelerate, and the Hugging Face Hub.
									</p>
								</div>

								<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
									<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4 space-y-2">
										<p className="text-xs font-semibold text-[var(--accent-copper)]">
											Broader Discipline
										</p>
										<h3 className="text-sm font-semibold text-[var(--accent-silver)]">
											NLP (Natural Language Processing)
										</h3>
										<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
											Enables computers to understand, interpret, and generate
											human language across specialized tasks including
											sentiment analysis, named entity recognition, extractive
											QA, and neural machine translation.
										</p>
									</div>
									<div className="card-clover-interactive surface-clover-elevated border border-[var(--border-clover-strong)] rounded-xl p-4 space-y-2">
										<p className="text-xs font-semibold text-[var(--accent-clover)]">
											Frontier Subset
										</p>
										<h3 className="text-sm font-semibold text-[var(--accent-silver)]">
											LLMs (Large Language Models)
										</h3>
										<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
											Massive Transformer models (Llama, Qwen, Gemma, Mistral,
											GPT, Claude) trained on web-scale corpora that generalize
											across reasoning, coding, and instruction following with
											minimal task-specific retraining.
										</p>
									</div>
								</div>
							</div>

							{/* 4-Part Curriculum Arc (Chapters 1–12) */}
							<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
								<div className="flex flex-wrap items-baseline justify-between gap-2">
									<h2 className="text-base font-semibold text-[var(--accent-gold)]">
										What to Expect Across the 12 Chapters
									</h2>
									<span className="text-xs text-[var(--accent-silver-muted)]">
										Requires Python · Prior PyTorch/TF helpful, not mandatory
									</span>
								</div>
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
									<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
										<p className="text-xs font-mono text-[var(--accent-gold)] font-semibold mb-1">
											Chapters 1–4 · Foundations
										</p>
										<p className="text-sm font-semibold text-[var(--accent-silver)] mb-1">
											Transformers, Fine-Tuning &amp; Hub Sharing
										</p>
										<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
											Master Transformer architectures, use checkpoints from the
											Hub, fine-tune on custom datasets, and publish Model
											Cards.
										</p>
									</div>
									<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
										<p className="text-xs font-mono text-[var(--accent-copper)] font-semibold mb-1">
											Chapters 5–8 · Core Libraries
										</p>
										<p className="text-sm font-semibold text-[var(--accent-silver)] mb-1">
											Datasets, Tokenizers &amp; Classical NLP
										</p>
										<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
											Stream large corpora with Datasets, train fast Rust
											tokenizers, solve classical NLP pipelines, and debug
											models systematically.
										</p>
									</div>
									<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
										<p className="text-xs font-mono text-[var(--accent-clover)] font-semibold mb-1">
											Chapter 9 · Interactive Demos
										</p>
										<p className="text-sm font-semibold text-[var(--accent-silver)] mb-1">
											Gradio Apps on Hugging Face Spaces
										</p>
										<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
											Turn trained models into interactive web demos and deploy
											them publicly on Spaces.
										</p>
									</div>
									<div className="card-clover-interactive surface-clover-secondary border rounded-xl p-4">
										<p className="text-xs font-mono text-[var(--accent-gold)] font-semibold mb-1">
											Chapters 10–12 · Advanced LLMs
										</p>
										<p className="text-sm font-semibold text-[var(--accent-silver)] mb-1">
											Data Curation, SFT/DPO &amp; Reasoning Models
										</p>
										<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
											Curate high-signal datasets, fine-tune LLMs with LoRA/TRL,
											and build verifiable reasoning models with GRPO.
										</p>
									</div>
								</div>
							</div>

							{/* Interactive Community Translations Table & Apache 2.0 Citation */}
							<div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
								<div className="xl:col-span-7 bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-5 space-y-4">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div>
											<h3 className="text-sm font-semibold text-[var(--accent-gold)]">
												Languages &amp; Community Translations
											</h3>
											<p className="text-xs text-[var(--accent-silver-muted)]">
												{COURSE_TRANSLATIONS.length} languages contributed via
												huggingface/course
											</p>
										</div>
										<div className="flex items-center gap-1 p-1 bg-[var(--surface-control)] border border-[var(--border-clover)]">
											{(["all", "Complete", "Community WIP"] as const).map(
												(st) => (
													<button
														key={st}
														type="button"
														onClick={() => setTranslationFilter(st)}
														className={`px-2.5 py-1 text-xs font-medium cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
															translationFilter === st
																? "bg-[var(--cta-bg)] text-[var(--cta-ink)]"
																: "text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)]"
														}`}
													>
														{st === "all" ? "All" : st}
													</button>
												),
											)}
										</div>
									</div>

									<div>
										<label
											htmlFor="translation-search"
											className="sr-only"
										>
											Filter translations
										</label>
										<input
											id="translation-search"
											type="text"
											value={translationQuery}
											onChange={(e) => setTranslationQuery(e.target.value)}
											placeholder="Filter by language, code (e.g. TH, FR, JA), or contributor..."
											className="w-full border border-[var(--border-clover)] bg-[var(--surface-control)] px-3.5 py-2 text-xs text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)]/75 focus:border-[var(--accent-gold)] focus:outline-none"
										/>
									</div>

									<div className="max-h-60 overflow-y-auto border border-[var(--border-clover)]">
										<table className="w-full text-left text-xs border-collapse">
											<thead className="bg-[var(--surface-clover-dark)] sticky top-0 border-b border-[var(--border-clover)] text-[var(--accent-silver-muted)]">
												<tr>
													<th className="py-2 px-3 font-medium">Language</th>
													<th className="py-2 px-3 font-medium">Status</th>
													<th className="py-2 px-3 font-medium">Contributors</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-[var(--border-silver)]">
												{filteredTranslations.map((tr) => (
													<tr key={tr.code}>
														<td className="py-2 px-3 font-medium text-[var(--accent-silver)] whitespace-nowrap">
															{tr.language}{" "}
															<span className="font-mono text-[var(--accent-silver-muted)]">
																({tr.code})
															</span>
														</td>
														<td className="py-2 px-3 whitespace-nowrap text-[var(--accent-gold)]">
															{tr.status}
														</td>
														<td className="py-2 px-3 font-mono text-[11px] text-[var(--accent-silver-muted)]">
															{tr.contributors.join(", ")}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</div>

								<div className="xl:col-span-5 bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-5 space-y-4">
									<div className="flex items-center justify-between gap-2">
										<div>
											<h3 className="text-sm font-semibold text-[var(--accent-gold)]">
												Reuse &amp; BibTeX Citation
											</h3>
											<p className="text-xs text-[var(--accent-silver-muted)]">
												Free, ad-free, Apache 2.0 licensed
											</p>
										</div>
										<button
											type="button"
											onClick={handleCopyBibtex}
											className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium btn-clover-secondary cursor-pointer whitespace-nowrap shrink-0"
										>
											{copiedBibtex ? (
												<>
													<Check className="w-3.5 h-3.5" />
													<span>Copied</span>
												</>
											) : (
												<>
													<Copy className="w-3.5 h-3.5" />
													<span>Copy BibTeX</span>
												</>
											)}
										</button>
									</div>

									<pre className="p-3.5 bg-[var(--surface-control)] border border-[var(--border-clover)] text-[var(--accent-silver)] text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
										<code>{COURSE_BIBTEX}</code>
									</pre>

									<div className="pt-2 border-t border-[var(--border-silver)] space-y-2">
										<p className="text-xs font-semibold text-[var(--accent-gold)]">
											Ready to jump into hands-on practice?
										</p>
										<div className="flex flex-wrap gap-2">
											<button
												type="button"
												onClick={() => navigateToLesson("ch1-3")}
												className="px-3.5 py-2 text-xs font-semibold btn-metallic-gold cursor-pointer whitespace-nowrap shrink-0"
											>
												Launch pipeline() Playground
											</button>
											<button
												type="button"
												onClick={() => navigateToLesson("ch1-6")}
												className="px-3.5 py-2 text-xs font-medium btn-clover-secondary cursor-pointer whitespace-nowrap shrink-0"
											>
												Compare Architectures
											</button>
										</div>
									</div>
								</div>
							</div>
						</div>
					)}

					{activeLesson.id === "ch1-2" && (
						<div className="bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-5 sm:p-6 space-y-5">
							<div>
								<h2 className="text-base font-semibold text-[var(--accent-gold)]">
									Core NLP &amp; LLM Task Explorer
								</h2>
								<p className="text-xs text-[var(--accent-silver-muted)] mt-1">
									Select a real-world language problem to inspect why human
									context makes it challenging and which Hugging Face pipeline
									solves it.
								</p>
							</div>

							<div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
								<div className="md:col-span-5 space-y-1.5">
									{NLP_TASK_CARDS.map((card) => {
										const active = card.id === activeNlpTask.id;
										return (
											<button
												key={card.id}
												type="button"
												onClick={() => setActiveNlpTaskId(card.id)}
												className={`w-full text-left px-3.5 py-2.5 border text-xs cursor-pointer transition-colors ${
													active
														? "bg-[var(--cta-bg)] border-[var(--cta-bg)] text-[var(--cta-ink)] font-semibold"
														: "surface-clover-secondary text-[var(--accent-silver)] hover:bg-[var(--surface-clover-hover)]"
												}`}
											>
												{card.name}
											</button>
										);
									})}
								</div>

								<div className="md:col-span-7 surface-clover-secondary border p-5 space-y-4">
									<div className="flex items-center justify-between gap-2">
										<h3 className="text-sm font-semibold text-[var(--accent-gold)]">
											{activeNlpTask.name}
										</h3>
										<span className="text-xs font-mono text-[var(--accent-silver-muted)]">
											pipeline(&quot;{activeNlpTask.pipelineTask}&quot;)
										</span>
									</div>
									<div className="space-y-2 text-xs">
										<div className="p-3 bg-[var(--surface-control)] border border-[var(--border-clover)]">
											<p className="text-[var(--accent-silver-muted)] mb-0.5">Sample Input</p>
											<p className="font-mono text-[var(--accent-silver)]">
												{activeNlpTask.exampleInput}
											</p>
										</div>
										<div className="p-3 bg-[var(--surface-clover-elevated)] border border-[var(--border-clover-strong)]">
											<p className="text-[var(--accent-silver-muted)] mb-0.5">Structured Output</p>
											<p className="font-mono text-[var(--accent-gold)] font-medium">
												{activeNlpTask.exampleOutput}
											</p>
										</div>
									</div>
									<p className="text-xs text-[var(--accent-silver)] leading-relaxed">
										<span className="font-semibold text-[var(--accent-gold)]">
											Why context matters:{" "}
										</span>
										{activeNlpTask.challenge}
									</p>
									<button
										type="button"
										onClick={() => navigateToLesson("ch1-3")}
										className="px-4 py-2 text-xs font-semibold btn-metallic-gold cursor-pointer whitespace-nowrap shrink-0"
									>
										Try it live in Section 1.3 pipeline() Lab
									</button>
								</div>
							</div>
						</div>
					)}

					{activeLesson.id === "ch1-3" && (
						<PipelineSandboxLab
							pipelineRuns={courseState.pipelineRuns}
							onRecordRun={onRecordPipelineRun}
						/>
					)}

					{activeLesson.id === "ch1-4" && <TransferLearningLab />}

					{activeLesson.id === "ch1-5" && <SelfAttentionLab />}

					{activeLesson.id === "ch1-6" && <ArchitecturesWorkbenchLab />}

					{activeLesson.id === "ch1-7" && (
						<CourseAssessmentLab
							assessment="quick-quiz"
							savedAnswers={courseState.quickQuizAnswers}
							submitted={courseState.quickQuizSubmitted}
							onSubmitAssessment={onSubmitAssessment}
						/>
					)}

					{activeLesson.id === "ch1-8" && <InferenceSimulatorLab />}

					{activeLesson.id === "ch1-9" && (
						<BiasLimitationsLab
							biasMitigationChecks={courseState.biasMitigationChecks}
							onToggleCheck={onToggleBiasCheck}
						/>
					)}

					{activeLesson.id === "ch1-10" && (
						<ChapterSummaryLab
							completedLessonIds={courseState.completedLessonIds}
							onSelectLesson={navigateToLesson}
						/>
					)}

					{activeLesson.id === "ch1-11" && (
						<CourseAssessmentLab
							assessment="cert-exam"
							savedAnswers={courseState.certExamAnswers}
							submitted={courseState.certExamSubmitted}
							onSubmitAssessment={onSubmitAssessment}
						/>
					)}

					{/* Lesson Completion & Prev/Next Footer Navigation */}
					<div className="border border-[var(--border-clover)] bg-[var(--surface-charcoal)] p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
						<div className="flex items-center gap-3">
							<button
								type="button"
								onClick={() =>
									void onToggleLessonComplete(
										activeLesson.id,
										!isLessonComplete,
									)
								}
								className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs uppercase tracking-[0.12em] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
									isLessonComplete
										? "btn-clover-secondary border-[var(--border-clover-strong)]"
										: "btn-metallic-gold"
								}`}
							>
								<Check className="w-3.5 h-3.5" aria-hidden="true" />
								{isLessonComplete ? "Episode Completed" : "Mark Complete"}
							</button>
						</div>

						<div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
							{prevLesson ? (
								<button
									type="button"
									onClick={() => navigateToLesson(prevLesson.id)}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-[0.1em] font-medium btn-clover-secondary cursor-pointer whitespace-nowrap shrink-0"
								>
									<ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
									<span>
										{prevLesson.sectionNumber} {prevLesson.shortTitle}
									</span>
								</button>
							) : (
								<span className="text-[11px] uppercase tracking-[0.12em] text-[var(--accent-silver-muted)] px-2">
									First Episode
								</span>
							)}

							{nextLesson ? (
								<button
									type="button"
									onClick={() => navigateToLesson(nextLesson.id)}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-[0.1em] font-semibold btn-metallic-gold cursor-pointer whitespace-nowrap shrink-0"
								>
									<span>
										Next · {nextLesson.sectionNumber} {nextLesson.shortTitle}
									</span>
									<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							) : (
								<button
									type="button"
									onClick={() => navigateToLesson("ch1-1")}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-[0.1em] font-medium btn-clover-secondary cursor-pointer whitespace-nowrap shrink-0"
								>
									<span>Back to 1.1 Introduction</span>
								</button>
							)}
						</div>
					</div>
			</div>
		</div>
	);
}
