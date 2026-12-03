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
import { CourseCloverEmblem } from "./CourseCloverEmblem";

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
		<div className="space-y-6">
			{/* Top Chapter Header Strip */}
			<section className="relative overflow-hidden bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6">
				<div
					className="absolute top-0 left-0 right-0 h-px metallic-hairline"
					aria-hidden="true"
				/>
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
					<div className="flex items-start gap-4">
						<CourseCloverEmblem courseId="llm-course" />
						<div className="space-y-1.5">
							<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--accent-silver-muted)]">
								<span className="font-semibold text-[var(--accent-gold)]">
									Hugging Face LLM Course
								</span>
								<span aria-hidden="true">·</span>
								<span className="text-[var(--accent-copper)] font-medium">
									Chapter 1: Transformer models
								</span>
								<span aria-hidden="true">·</span>
								<span className="text-[var(--accent-clover)] font-medium">
									Apache 2.0 Open Curriculum
								</span>
							</div>
							<h1
								className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--accent-gold)] flex flex-wrap items-baseline gap-x-2.5"
								style={{ textWrap: "balance" }}
							>
								<span className="font-mono text-[var(--accent-copper)]">
									{activeLesson.sectionNumber}
								</span>
								<span>{activeLesson.title}</span>
							</h1>
							<p className="text-sm text-[var(--accent-silver-muted)] max-w-3xl leading-relaxed">
								{activeLesson.summary}
							</p>
						</div>
					</div>

					<div className="flex flex-wrap items-center gap-3 shrink-0">
						<div className="surface-clover-secondary border rounded-xl px-3.5 py-2 text-xs">
							<p className="text-[var(--accent-silver-muted)]">
								Chapter 1 Progress
							</p>
							<p
								data-testid="course-progress-count"
								className="font-mono tabular-nums font-semibold text-[var(--accent-clover)]"
							>
								{progress.completedCount} / {progress.totalLessons} lessons (
								{progress.percent}%)
							</p>
						</div>
						<a
							href={activeLesson.hfUrl}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-clover-secondary rounded-xl whitespace-nowrap shrink-0"
						>
							<span>Open on HF Learn</span>
							<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
						</a>
					</div>
				</div>
			</section>

			{/* Two-Zone Layout: Left Syllabus Sidebar + Right Interactive Lesson Stage */}
			<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
				{/* Left Sidebar: Chapter 1 Syllabus & 12-Chapter Roadmap — Darker Prominent Clover Theme */}
				<aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-6">
					{/* Mobile Lesson Quick Select */}
					<div className="lg:hidden surface-clover-secondary border rounded-2xl p-4">
						<label
							htmlFor="mobile-lesson-select"
							className="block text-xs font-medium text-[var(--accent-silver)] mb-1.5"
						>
							Chapter 1 Section
						</label>
						<select
							id="mobile-lesson-select"
							value={activeLesson.id}
							onChange={(e) =>
								navigateToLesson(e.target.value as CourseLessonId)
							}
							className="w-full rounded-xl border border-[var(--border-clover-strong)] bg-[#080807] px-3 py-2 text-xs text-[var(--accent-silver)]"
						>
							{CHAPTER_1_LESSONS.map((l) => (
								<option key={l.id} value={l.id} className="bg-[#0A0908]">
									{l.sectionNumber} {l.title}
								</option>
							))}
						</select>
					</div>

					{/* Desktop Chapter 1 Navigation */}
					<nav
						aria-label="Chapter 1 syllabus"
						className="hidden lg:block surface-clover-secondary border rounded-2xl p-4 space-y-3"
					>
						<div className="space-y-2 pb-2 border-b border-[var(--border-clover)]">
							<div className="flex items-center justify-between text-xs">
								<span className="font-semibold text-[var(--accent-silver)]">
									1. Transformer models
								</span>
								<span className="font-mono tabular-nums text-[var(--accent-clover)] font-semibold">
									{progress.percent}%
								</span>
							</div>
							<div className="h-1.5 w-full bg-[#060606] border border-[var(--border-clover)]/60 rounded-full overflow-hidden">
								<div
									className="h-full bg-[var(--accent-gold-rich)] rounded-full transition-all duration-200"
									style={{ width: `${progress.percent}%` }}
								/>
							</div>
						</div>

						<div className="space-y-1">
							{CHAPTER_1_LESSONS.map((lesson) => {
								const active = lesson.id === activeLesson.id;
								const done = courseState.completedLessonIds.includes(lesson.id);
								return (
									<button
										key={lesson.id}
										type="button"
										onClick={() => navigateToLesson(lesson.id)}
										aria-current={active ? "page" : undefined}
										className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
											active
												? "bg-[#1A1610] text-[var(--accent-gold)] font-semibold border border-[var(--accent-gold-rich)]/55"
												: "text-[var(--accent-silver-muted)] hover:bg-[var(--surface-clover-hover)] hover:text-[var(--accent-silver)] border border-transparent"
										}`}
									>
										<span className="truncate">
											<span className="font-mono text-[var(--accent-copper)] mr-1.5">
												{lesson.sectionNumber}
											</span>
											{lesson.shortTitle}
										</span>
										{done ? (
											<Check
												className="w-3.5 h-3.5 text-[var(--accent-clover)] shrink-0"
												aria-label="Completed"
											/>
										) : (
											<span className="text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)] shrink-0">
												{lesson.durationMin}m
											</span>
										)}
									</button>
								);
							})}
						</div>

						{/* Quiz & Exam Score Summary */}
						<div className="pt-3 border-t border-[var(--border-clover)] space-y-1.5 text-xs">
							<div className="flex items-center justify-between text-[var(--accent-silver-muted)]">
								<span>Quick Quiz (1.7)</span>
								<span className="font-mono tabular-nums font-medium text-[var(--accent-gold)]">
									{courseState.quickQuizSubmitted
										? `${quickQuizGrade.scorePercent}%`
										: "Not taken"}
								</span>
							</div>
							<div className="flex items-center justify-between text-[var(--accent-silver-muted)]">
								<span>Cert Exam (1.11)</span>
								<span className="font-mono tabular-nums font-medium text-[var(--accent-gold)]">
									{courseState.certExamSubmitted
										? `${certExamGrade.scorePercent}%`
										: "Not taken"}
								</span>
							</div>
						</div>
					</nav>

					{/* Expandable Full 12-Chapter Course Roadmap */}
					<div className="surface-clover-secondary border rounded-2xl p-4">
						<button
							type="button"
							aria-expanded={roadmapOpen}
							onClick={() => setRoadmapOpen((v) => !v)}
							className="w-full flex items-center justify-between text-xs font-semibold text-[var(--accent-silver)] cursor-pointer hover:text-[var(--accent-gold)] transition-colors"
						>
							<span className="inline-flex items-center gap-1.5">
								<BookOpen className="w-3.5 h-3.5 text-[var(--accent-gold)]" />
								Full Course Roadmap (Ch. 0–12)
							</span>
							{roadmapOpen ? (
								<ChevronUp className="w-4 h-4 text-[var(--accent-clover)]" />
							) : (
								<ChevronDown className="w-4 h-4 text-[var(--accent-clover)]" />
							)}
						</button>

						{roadmapOpen && (
							<div className="mt-3 pt-3 border-t border-[var(--border-clover)] space-y-2.5 max-h-80 overflow-y-auto pr-1">
								{COURSE_CHAPTERS_ROADMAP.map((ch) => (
									<div
										key={ch.chapter}
										className={`card-clover-interactive text-xs p-2.5 rounded-xl border ${
											ch.active
												? "bg-[#1A1610] border-[var(--accent-gold-rich)]/55"
												: "bg-[#080807] border-[var(--border-clover)]/60"
										}`}
									>
										<div className="flex items-center justify-between gap-2">
											<span className="font-semibold text-[var(--accent-silver)]">
												{ch.chapter}. {ch.title}
											</span>
											<span className="text-[10px] text-[var(--accent-copper)] shrink-0">
												{ch.part}
											</span>
										</div>
										<p className="text-[11px] text-[var(--accent-silver-muted)] mt-0.5 leading-snug">
											{ch.summary}
										</p>
									</div>
								))}
							</div>
						)}
					</div>
				</aside>

				{/* Right Main Content Stage */}
				<div className="lg:col-span-9 space-y-6">
					{/* Learning Objectives Strip */}
					<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5">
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
							<div className="bg-[#151513] border border-[#2A2925] rounded-2xl p-5 sm:p-6 space-y-4">
								<div>
									<h2 className="text-base font-semibold text-[#F3E2BA]">
										Understanding NLP and Large Language Models
									</h2>
									<p className="text-xs text-[#B4BAC4] mt-1 leading-relaxed">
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
								<div className="xl:col-span-7 bg-[#151513] border border-[#2A2925] rounded-2xl p-5 space-y-4">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div>
											<h3 className="text-sm font-semibold text-[#F3E2BA]">
												Languages &amp; Community Translations
											</h3>
											<p className="text-xs text-[#9CA2AD]">
												{COURSE_TRANSLATIONS.length} languages contributed via
												huggingface/course
											</p>
										</div>
										<div className="flex items-center gap-1 p-1 bg-[#0F0F0D] border border-[#262522] rounded-xl">
											{(["all", "Complete", "Community WIP"] as const).map(
												(st) => (
													<button
														key={st}
														type="button"
														onClick={() => setTranslationFilter(st)}
														className={`px-2.5 py-1 text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
															translationFilter === st
																? "bg-[#22211D] text-[#E5C98B] border border-[#D4AF37]/35"
																: "text-[#A7ADB7] hover:text-[#ECEEF2] border border-transparent"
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
											className="w-full rounded-full border border-[#302F2A] bg-[#0F0F0D] px-3.5 py-2 text-xs text-[#ECEEF2] placeholder:text-[#7E848F] focus:border-[#D4AF37] focus:outline-none"
										/>
									</div>

									<div className="max-h-60 overflow-y-auto border border-[#262522] rounded-xl">
										<table className="w-full text-left text-xs border-collapse">
											<thead className="bg-[#10100E] sticky top-0 border-b border-[#262522] text-[#9CA2AD]">
												<tr>
													<th className="py-2 px-3 font-medium">Language</th>
													<th className="py-2 px-3 font-medium">Status</th>
													<th className="py-2 px-3 font-medium">Contributors</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-[#22211D]">
												{filteredTranslations.map((tr) => (
													<tr key={tr.code}>
														<td className="py-2 px-3 font-medium text-[#ECEEF2] whitespace-nowrap">
															{tr.language}{" "}
															<span className="font-mono text-[#8E95A1]">
																({tr.code})
															</span>
														</td>
														<td className="py-2 px-3 whitespace-nowrap text-[#E5C98B]">
															{tr.status}
														</td>
														<td className="py-2 px-3 font-mono text-[11px] text-[#B4BAC4]">
															{tr.contributors.join(", ")}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</div>

								<div className="xl:col-span-5 bg-[#151513] border border-[#2A2925] rounded-2xl p-5 space-y-4">
									<div className="flex items-center justify-between gap-2">
										<div>
											<h3 className="text-sm font-semibold text-[#F3E2BA]">
												Reuse &amp; BibTeX Citation
											</h3>
											<p className="text-xs text-[#9CA2AD]">
												Free, ad-free, Apache 2.0 licensed
											</p>
										</div>
										<button
											type="button"
											onClick={handleCopyBibtex}
											className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#D4D8DF] border border-[#2E2D28] bg-[#0F0F0D] rounded-xl hover:border-[#D4AF37]/40 hover:text-[#E5C98B] cursor-pointer whitespace-nowrap shrink-0"
										>
											{copiedBibtex ? (
												<>
													<Check className="w-3.5 h-3.5 text-[#E5C98B]" />
													<span className="text-[#E5C98B]">Copied</span>
												</>
											) : (
												<>
													<Copy className="w-3.5 h-3.5" />
													<span>Copy BibTeX</span>
												</>
											)}
										</button>
									</div>

									<pre className="p-3.5 rounded-xl bg-[#0A0A09] border border-[#24231F] text-[#E8EAEE] text-xs font-mono whitespace-pre-wrap break-words leading-relaxed">
										<code>{COURSE_BIBTEX}</code>
									</pre>

									<div className="pt-2 border-t border-[#24231F] space-y-2">
										<p className="text-xs font-semibold text-[#ECEEF2]">
											Ready to jump into hands-on practice?
										</p>
										<div className="flex flex-wrap gap-2">
											<button
												type="button"
												onClick={() => navigateToLesson("ch1-3")}
												className="px-3.5 py-2 text-xs font-semibold btn-metallic-gold rounded-xl cursor-pointer whitespace-nowrap shrink-0"
											>
												Launch pipeline() Playground
											</button>
											<button
												type="button"
												onClick={() => navigateToLesson("ch1-6")}
												className="px-3.5 py-2 text-xs font-medium text-[#D4D8DF] border border-[#2E2D28] bg-[#0F0F0D] hover:border-[#D4AF37]/55 hover:text-[#E5C98B] rounded-xl cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
						<div className="bg-[#151513] border border-[#2A2925] rounded-2xl p-5 sm:p-6 space-y-5">
							<div>
								<h2 className="text-base font-semibold text-[#F3E2BA]">
									Core NLP &amp; LLM Task Explorer
								</h2>
								<p className="text-xs text-[#B4BAC4] mt-1">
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
												className={`card-clover-interactive w-full text-left px-3.5 py-2.5 rounded-xl border text-xs cursor-pointer ${
													active
														? "bg-[#1A1610] border-[var(--accent-gold-rich)]/65 text-[var(--accent-gold)] font-semibold"
														: "surface-clover-secondary text-[var(--accent-silver)]"
												}`}
											>
												{card.name}
											</button>
										);
									})}
								</div>

								<div className="md:col-span-7 surface-clover-secondary border rounded-xl p-5 space-y-4">
									<div className="flex items-center justify-between gap-2">
										<h3 className="text-sm font-semibold text-[#ECEEF2]">
											{activeNlpTask.name}
										</h3>
										<span className="text-xs font-mono text-[#E5C98B]">
											pipeline(&quot;{activeNlpTask.pipelineTask}&quot;)
										</span>
									</div>
									<div className="space-y-2 text-xs">
										<div className="p-3 rounded-xl bg-[#0A0A09] border border-[#24231F]">
											<p className="text-[#8E95A1] mb-0.5">Sample Input</p>
											<p className="font-mono text-[#ECEEF2]">
												{activeNlpTask.exampleInput}
											</p>
										</div>
										<div className="p-3 rounded-xl bg-[#17130D] border border-[#D4AF37]/35">
											<p className="text-[#8E95A1] mb-0.5">Structured Output</p>
											<p className="font-mono text-[#E5C98B] font-medium">
												{activeNlpTask.exampleOutput}
											</p>
										</div>
									</div>
									<p className="text-xs text-[#C8CDD6] leading-relaxed">
										<span className="font-semibold text-[#E5C98B]">
											Why context matters:{" "}
										</span>
										{activeNlpTask.challenge}
									</p>
									<button
										type="button"
										onClick={() => navigateToLesson("ch1-3")}
										className="px-4 py-2 text-xs font-semibold btn-metallic-gold rounded-xl cursor-pointer whitespace-nowrap shrink-0"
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
					<div className="surface-clover-secondary border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
						<div className="flex items-center gap-3">
							<button
								type="button"
								onClick={() =>
									void onToggleLessonComplete(
										activeLesson.id,
										!isLessonComplete,
									)
								}
								className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
									isLessonComplete
										? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55 hover:bg-[#241E15]"
										: "btn-metallic-gold"
								}`}
							>
								<Check className="w-3.5 h-3.5" aria-hidden="true" />
								{isLessonComplete ? "Lesson completed" : "Mark lesson complete"}
							</button>
						</div>

						<div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
							{prevLesson ? (
								<button
									type="button"
									onClick={() => navigateToLesson(prevLesson.id)}
									className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-clover-secondary rounded-xl cursor-pointer whitespace-nowrap shrink-0"
								>
									<ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
									<span>
										{prevLesson.sectionNumber} {prevLesson.shortTitle}
									</span>
								</button>
							) : (
								<span className="text-xs text-[var(--accent-silver-muted)] px-2">
									Start of Chapter 1
								</span>
							)}

							{nextLesson ? (
								<button
									type="button"
									onClick={() => navigateToLesson(nextLesson.id)}
									className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--accent-gold)] bg-[#1A1610] hover:bg-[#241E15] border border-[var(--accent-gold-rich)]/55 rounded-xl cursor-pointer whitespace-nowrap shrink-0 transition-colors"
								>
									<span>
										Next: {nextLesson.sectionNumber} {nextLesson.shortTitle}
									</span>
									<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							) : (
								<button
									type="button"
									onClick={() => navigateToLesson("ch1-1")}
									className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-clover-secondary rounded-xl cursor-pointer whitespace-nowrap shrink-0"
								>
									<span>Back to 1.1 Introduction</span>
								</button>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
