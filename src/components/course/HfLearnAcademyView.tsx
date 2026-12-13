import { useMemo, useState } from "react";
import {
	ArrowLeft,
	ArrowRight,
	Bookmark,
	Check,
	Copy,
	ExternalLink,
	LayoutGrid,
	Search,
} from "lucide-react";
import {
	HF_LEARN_COURSES,
	computeOverallAcademyProgress,
	filterCoursesByTrackAndQuery,
	type HfCourseDefinition,
	type HfCourseId,
	type HfCourseTrack,
	type HfLearnCatalogState,
} from "../../lib/hfLearnCatalog";
import type {
	CourseLessonId,
	LlmCourseStatePayload,
	PipelineTaskId,
} from "../../lib/llmCourseEngine";
import { LlmCourseView } from "./LlmCourseView";
import { CourseInteractiveLab } from "./CourseInteractiveLabs";

interface HfLearnAcademyViewProps {
	activeCourseId: HfCourseId | "catalog";
	onSelectCourse: (courseId: HfCourseId | "catalog") => void;
	activeLlmLessonId: CourseLessonId;
	onSelectLlmLesson: (id: CourseLessonId) => void;
	llmCourseState: LlmCourseStatePayload;
	onToggleLlmLessonComplete: (
		lessonId: CourseLessonId,
		completed: boolean,
	) => Promise<void>;
	onSubmitLlmAssessment: (
		assessment: "quick-quiz" | "cert-exam",
		answers: Record<string, number>,
		submitted: boolean,
	) => Promise<void>;
	onToggleLlmBiasCheck: (id: string, checked: boolean) => Promise<void>;
	onRecordLlmPipelineRun: (payload: {
		task: PipelineTaskId;
		modelId: string;
		inputPreview: string;
		topResult: string;
		latencyMs: number;
	}) => Promise<void>;
	learnCatalogState: HfLearnCatalogState;
	onToggleCatalogUnit: (unitKey: string, completed: boolean) => Promise<void>;
	onToggleBookmarkCourse: (courseId: HfCourseId) => Promise<void>;
}

const TRACK_FILTERS: Array<{ id: HfCourseTrack; label: string }> = [
	{ id: "all", label: "All 12" },
	{ id: "llms-agents", label: "LLMs & Agents" },
	{ id: "vision-3d-diffusion", label: "Vision & 3D" },
	{ id: "audio-robotics", label: "Audio & Robotics" },
	{ id: "rl-games", label: "RL & Games" },
	{ id: "cookbook", label: "Cookbook" },
];

export function HfLearnAcademyView({
	activeCourseId,
	onSelectCourse,
	activeLlmLessonId,
	onSelectLlmLesson,
	llmCourseState,
	onToggleLlmLessonComplete,
	onSubmitLlmAssessment,
	onToggleLlmBiasCheck,
	onRecordLlmPipelineRun,
	learnCatalogState,
	onToggleCatalogUnit,
	onToggleBookmarkCourse,
}: HfLearnAcademyViewProps) {
	const [trackFilter, setTrackFilter] = useState<HfCourseTrack>("all");
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedUnitsByCourse, setSelectedUnitsByCourse] = useState<
		Record<string, string>
	>({});
	const [copiedUnitSnippet, setCopiedUnitSnippet] = useState(false);

	const overallProgress = useMemo(
		() =>
			computeOverallAcademyProgress(
				learnCatalogState.completedUnitKeys,
				llmCourseState.completedLessonIds.length,
			),
		[
			learnCatalogState.completedUnitKeys,
			llmCourseState.completedLessonIds.length,
		],
	);

	const filteredCourses = useMemo(
		() => filterCoursesByTrackAndQuery(trackFilter, searchQuery),
		[trackFilter, searchQuery],
	);

	const getCourseUnitProgress = (course: HfCourseDefinition) => {
		if (course.id === "llm-course") {
			return {
				done: llmCourseState.completedLessonIds.length,
				total: 11,
			};
		}
		const done = course.units.filter((u) =>
			learnCatalogState.completedUnitKeys.includes(`${course.id}:${u.id}`),
		).length;
		return { done, total: course.units.length };
	};

	const openCourse = (id: HfCourseId | "catalog") => {
		onSelectCourse(id);
		window.scrollTo({ top: 0, behavior: "smooth" });
	};

	// Course Switcher Ribbon shown when viewing any individual course
	if (activeCourseId !== "catalog") {
		const activeCourse =
			HF_LEARN_COURSES.find((c) => c.id === activeCourseId) ??
			HF_LEARN_COURSES[0];

		const renderCourseSwitcherBar = () => (
			<div className="border border-[var(--border-clover)] bg-[var(--surface-charcoal)] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-3 min-w-0 w-full sm:w-auto">
					<button
						type="button"
						onClick={() => openCourse("catalog")}
						className="inline-flex items-center gap-2 px-3 py-1.5 text-xs uppercase tracking-[0.12em] font-medium text-[var(--accent-gold)] border border-[var(--border-clover-strong)] bg-[var(--surface-control)] hover:bg-[var(--cta-bg)] hover:text-[var(--cta-ink)] cursor-pointer whitespace-nowrap shrink-0 transition-colors"
					>
						<LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
						<span>Episode Index</span>
					</button>
					<div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 w-full sm:w-auto">
						<label
							htmlFor="hf-course-switcher"
							className="text-[11px] uppercase tracking-[0.12em] text-[var(--accent-silver-muted)] whitespace-nowrap shrink-0"
						>
							Series
						</label>
						<select
							id="hf-course-switcher"
							value={activeCourse.id}
							onChange={(e) => openCourse(e.target.value as HfCourseId)}
							className="w-full sm:w-auto min-w-0 max-w-full border border-[var(--border-clover)] bg-[var(--surface-control)] px-3 py-1.5 text-xs font-medium text-[var(--accent-silver)] cursor-pointer focus:border-[var(--accent-gold)] focus:outline-none truncate"
						>
							{HF_LEARN_COURSES.map((c) => (
								<option
									key={c.id}
									value={c.id}
									className="bg-[var(--surface-popover)] text-[var(--accent-silver)]"
								>
									{c.title} ({c.trackLabel})
								</option>
							))}
						</select>
					</div>
				</div>

				<div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.12em] text-[var(--accent-silver-muted)] font-mono tabular-nums">
					<span>
						Progress{" "}
						<span className="text-[var(--accent-gold)] font-semibold">
							{overallProgress.completedTrackedUnits}
						</span>
						/{overallProgress.totalTrackedUnits} ({overallProgress.percent}%)
					</span>
				</div>
			</div>
		);

		// Existing rich 11-episode Chapter 1 LLM Course workbench
		if (activeCourseId === "llm-course") {
			return (
				<div className="space-y-6">
					{renderCourseSwitcherBar()}
					<LlmCourseView
						activeLessonId={activeLlmLessonId}
						onSelectLesson={onSelectLlmLesson}
						courseState={llmCourseState}
						onToggleLessonComplete={onToggleLlmLessonComplete}
						onSubmitAssessment={onSubmitLlmAssessment}
						onToggleBiasCheck={onToggleLlmBiasCheck}
						onRecordPipelineRun={onRecordLlmPipelineRun}
					/>
				</div>
			);
		}

		// Minimalist Luxury Episode List Grid + Active Episode Workbench for all other 11 Series
		const currentUnitId =
			selectedUnitsByCourse[activeCourse.id] ?? activeCourse.units[0].id;
		const activeUnitIndex = Math.max(
			0,
			activeCourse.units.findIndex((u) => u.id === currentUnitId),
		);
		const activeUnit = activeCourse.units[activeUnitIndex];
		const prevUnit =
			activeUnitIndex > 0 ? activeCourse.units[activeUnitIndex - 1] : null;
		const nextUnit =
			activeUnitIndex < activeCourse.units.length - 1
				? activeCourse.units[activeUnitIndex + 1]
				: null;

		const unitKey = `${activeCourse.id}:${activeUnit.id}`;
		const isUnitDone = learnCatalogState.completedUnitKeys.includes(unitKey);
		const courseProg = getCourseUnitProgress(activeCourse);
		const coursePercent = Math.round((courseProg.done / courseProg.total) * 100);
		const isBookmarked = learnCatalogState.bookmarkedCourseIds.includes(
			activeCourse.id,
		);

		const selectUnit = (unitId: string) => {
			setSelectedUnitsByCourse((prev) => ({
				...prev,
				[activeCourse.id]: unitId,
			}));
		};

		const handleCopySnippet = () => {
			void navigator.clipboard?.writeText(activeUnit.codeSnippet);
			setCopiedUnitSnippet(true);
			setTimeout(() => setCopiedUnitSnippet(false), 1800);
		};

		return (
			<div className="space-y-8">
				{renderCourseSwitcherBar()}

				{/* Editorial Monochrome Series Header */}
				<section className="bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-6 sm:p-8 relative">
					<div
						className="absolute top-0 left-0 right-0 h-px metallic-hairline"
						aria-hidden="true"
					/>
					<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
						<div className="space-y-3 max-w-3xl">
							<div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.16em] text-[var(--accent-silver-muted)]">
								<span className="text-[var(--accent-gold)] font-medium">
									{activeCourse.trackLabel}
								</span>
								<span aria-hidden="true">/</span>
								<span>{activeCourse.level}</span>
								{activeCourse.certificate && (
									<>
										<span aria-hidden="true">/</span>
										<span>Certificate</span>
									</>
								)}
							</div>
							<h1
								className="font-editorial text-3xl sm:text-4xl font-normal tracking-tight text-[var(--accent-gold)] leading-[1.1]"
								style={{ textWrap: "balance" }}
							>
								{activeCourse.title}
							</h1>
							<p className="text-sm text-[var(--accent-silver-muted)] max-w-2xl leading-relaxed">
								{activeCourse.summary}
							</p>
						</div>

						<div className="flex flex-wrap items-center gap-3 shrink-0">
							<button
								type="button"
								onClick={() => void onToggleBookmarkCourse(activeCourse.id)}
								className={`inline-flex items-center gap-2 px-4 py-2 text-xs uppercase tracking-[0.12em] font-medium border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
									isBookmarked
										? "bg-[var(--cta-bg)] border-[var(--cta-bg)] text-[var(--cta-ink)]"
										: "btn-clover-secondary"
								}`}
							>
								<Bookmark
									className={`w-3.5 h-3.5 ${isBookmarked ? "fill-current" : ""}`}
									aria-hidden="true"
								/>
								<span>{isBookmarked ? "Saved" : "Save"}</span>
							</button>
							<a
								href={activeCourse.officialUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex items-center gap-2 px-4 py-2 text-xs uppercase tracking-[0.12em] font-medium btn-clover-secondary whitespace-nowrap shrink-0"
							>
								<span>HF Learn</span>
								<ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
							</a>
						</div>
					</div>
				</section>

				{/* Minimalist Episode List Grid */}
				<section aria-label={`${activeCourse.title} episode list`} className="space-y-4">
					<div className="flex flex-wrap items-baseline justify-between gap-3 pb-2 border-b border-[var(--border-clover)]">
						<div className="flex items-baseline gap-3">
							<h2 className="text-xs uppercase tracking-[0.18em] font-semibold text-[var(--accent-gold)]">
								Episode List
							</h2>
							<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
								{activeCourse.units.length} Episodes
							</span>
						</div>
						<div className="flex items-center gap-3">
							<span
								data-testid="active-course-progress"
								className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]"
							>
								{courseProg.done} / {courseProg.total} ({coursePercent}%)
							</span>
							<div className="w-24 h-px bg-[var(--border-clover)] overflow-hidden">
								<div
									className="h-full bg-[var(--accent-gold)] transition-all duration-300"
									style={{ width: `${coursePercent}%` }}
								/>
							</div>
						</div>
					</div>

					<nav
						data-testid="episode-list-grid"
						aria-label={`${activeCourse.title} episodes`}
						className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 border-t border-l border-[var(--border-clover)] bg-[var(--surface-obsidian)]"
					>
						{activeCourse.units.map((u, idx) => {
							const active = u.id === activeUnit.id;
							const done = learnCatalogState.completedUnitKeys.includes(
								`${activeCourse.id}:${u.id}`,
							);
							const epNum = String(idx + 1).padStart(2, "0");
							return (
								<button
									key={u.id}
									type="button"
									onClick={() => selectUnit(u.id)}
									aria-current={active ? "page" : undefined}
									className={`group text-left p-5 border-r border-b border-[var(--border-clover)] transition-colors flex flex-col justify-between gap-5 cursor-pointer min-h-[124px] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-gold)] ${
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
											EP {epNum} · {u.label}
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
												{u.durationMin}m
											</span>
										)}
									</div>
									<p className="font-editorial text-base leading-snug font-medium">
										{u.title}
									</p>
								</button>
							);
						})}
					</nav>
				</section>

				{/* Active Episode Stage */}
				<div className="space-y-6">
					<div className="bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-6 sm:p-8 space-y-6">
						<div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[var(--border-clover)]">
							<h2 className="font-editorial text-2xl font-normal text-[var(--accent-gold)] flex flex-wrap items-baseline gap-x-3">
								<span className="font-mono text-xs uppercase tracking-[0.16em] text-[var(--accent-silver-muted)]">
									{activeUnit.label}
								</span>
								<span>{activeUnit.title}</span>
							</h2>
							<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
								{activeUnit.durationMin} MIN · {activeCourse.libraries.join(" / ")}
							</span>
						</div>

						<p className="text-sm text-[var(--accent-silver)] leading-relaxed max-w-4xl">
							{activeUnit.summary}
						</p>

						<div className="grid grid-cols-1 md:grid-cols-3 gap-px bg-[var(--border-clover)] border border-[var(--border-clover)]">
							{activeUnit.keyConcepts.map((concept, idx) => (
								<div
									key={concept}
									className="bg-[var(--surface-clover-dark)] p-4 text-xs text-[var(--accent-silver)] leading-relaxed"
								>
									<span className="block font-mono text-[10px] tracking-[0.16em] text-[var(--accent-silver-muted)] mb-1.5">
										0{idx + 1}
									</span>
									{concept}
								</div>
							))}
						</div>

						<div className="border border-[var(--border-clover)] bg-[var(--surface-control)] text-[var(--accent-silver)]">
							<div className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)] text-[11px] uppercase tracking-[0.14em] text-[var(--accent-silver-muted)]">
								<span className="font-mono">
									Starter · {activeCourse.shortTitle}
								</span>
								<button
									type="button"
									onClick={handleCopySnippet}
									className="inline-flex items-center gap-1.5 text-[var(--accent-silver)] hover:text-[var(--accent-gold)] cursor-pointer transition-colors"
								>
									{copiedUnitSnippet ? (
										<>
											<Check className="w-3.5 h-3.5" />
											<span>Copied</span>
										</>
									) : (
										<>
											<Copy className="w-3.5 h-3.5" />
											<span>Copy</span>
										</>
									)}
								</button>
							</div>
							<pre className="p-4 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words text-[var(--accent-silver)]">
								<code>{activeUnit.codeSnippet}</code>
							</pre>
						</div>
					</div>

					{/* Domain-Specific Interactive Lab */}
					<CourseInteractiveLab courseId={activeCourseId} />

					{/* Episode Completion & Navigation Bar */}
					<div className="border border-[var(--border-clover)] bg-[var(--surface-charcoal)] p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
						<button
							type="button"
							onClick={() => void onToggleCatalogUnit(unitKey, !isUnitDone)}
							className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs uppercase tracking-[0.12em] font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
								isUnitDone
									? "btn-clover-secondary border-[var(--border-clover-strong)]"
									: "btn-metallic-gold"
							}`}
						>
							<Check className="w-3.5 h-3.5" aria-hidden="true" />
							{isUnitDone ? "Episode Completed" : "Mark Complete"}
						</button>

						<div className="flex items-center justify-between sm:justify-end gap-2">
							{prevUnit ? (
								<button
									type="button"
									onClick={() => selectUnit(prevUnit.id)}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-[0.1em] font-medium btn-clover-secondary cursor-pointer whitespace-nowrap shrink-0"
								>
									<ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
									<span>{prevUnit.label}</span>
								</button>
							) : (
								<span className="text-[11px] uppercase tracking-[0.12em] text-[var(--accent-silver-muted)] px-2">
									First Episode
								</span>
							)}

							{nextUnit ? (
								<button
									type="button"
									onClick={() => selectUnit(nextUnit.id)}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-[0.1em] font-semibold btn-metallic-gold cursor-pointer whitespace-nowrap shrink-0"
								>
									<span>Next · {nextUnit.label}</span>
									<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
								</button>
							) : (
								<button
									type="button"
									onClick={() => openCourse("catalog")}
									className="inline-flex items-center gap-1.5 px-4 py-2 text-xs uppercase tracking-[0.1em] font-medium btn-clover-secondary cursor-pointer whitespace-nowrap shrink-0"
								>
									<span>All Series</span>
								</button>
							)}
						</div>
					</div>
				</div>
			</div>
		);
	}

	// Default Minimalist Luxury Directory: Episode Series Grid
	return (
		<div className="space-y-8">
			{/* Editorial Monochrome Header */}
			<section className="relative bg-[var(--surface-charcoal)] border border-[var(--border-clover)] p-6 sm:p-10">
				<div
					className="absolute top-0 left-0 right-0 h-px metallic-hairline"
					aria-hidden="true"
				/>
				<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
					<div className="space-y-3 max-w-2xl">
						<p className="text-[11px] uppercase tracking-[0.2em] text-[var(--accent-silver-muted)]">
							Episode List · Curated Open-Source AI Series
						</p>
						<h1
							className="font-editorial text-3xl sm:text-5xl font-normal tracking-tight text-[var(--accent-gold)] leading-[1.08]"
							style={{ textWrap: "balance" }}
						>
							Minimalist Episode Directory
						</h1>
						<p className="text-sm text-[var(--accent-silver-muted)] leading-relaxed max-w-xl">
							Explore twelve structured series across language models, agents,
							vision, audio, robotics, and reinforcement learning—presented in
							monochrome clarity.
						</p>
					</div>

					{/* Minimal Hairline Stat Rail */}
					<div className="grid grid-cols-3 gap-px bg-[var(--border-clover)] border border-[var(--border-clover)] shrink-0">
						<div className="px-5 py-3.5 bg-[var(--surface-clover-dark)]">
							<p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-silver-muted)] whitespace-nowrap">
								Series
							</p>
							<p
								data-testid="academy-course-count"
								className="text-xl font-normal font-mono tabular-nums text-[var(--accent-gold)] mt-1 whitespace-nowrap"
							>
								{String(overallProgress.totalCourses).padStart(2, "0")}
							</p>
						</div>
						<div className="px-5 py-3.5 bg-[var(--surface-clover-dark)]">
							<p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-silver-muted)] whitespace-nowrap">
								Completed
							</p>
							<p
								data-testid="academy-units-done"
								className="text-xl font-normal font-mono tabular-nums text-[var(--accent-gold)] mt-1 whitespace-nowrap"
							>
								{overallProgress.completedTrackedUnits}/
								{overallProgress.totalTrackedUnits}
							</p>
						</div>
						<div className="px-5 py-3.5 bg-[var(--surface-clover-dark)]">
							<p className="text-[10px] uppercase tracking-[0.16em] text-[var(--accent-silver-muted)] whitespace-nowrap">
								Saved
							</p>
							<p className="text-xl font-normal font-mono tabular-nums text-[var(--accent-gold)] mt-1 whitespace-nowrap">
								{String(learnCatalogState.bookmarkedCourseIds.length).padStart(
									2,
									"0",
								)}
							</p>
						</div>
					</div>
				</div>
			</section>

			{/* Minimalist Filter Bar & Hairline Search */}
			<div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 pb-3 border-b border-[var(--border-clover)]">
				<div
					role="tablist"
					aria-label="Filter episodes by track"
					className="flex flex-wrap items-center gap-1"
				>
					{TRACK_FILTERS.map((tf) => {
						const active = trackFilter === tf.id;
						return (
							<button
								key={tf.id}
								type="button"
								role="tab"
								aria-selected={active}
								onClick={() => setTrackFilter(tf.id)}
								className={`px-3.5 py-1.5 text-[11px] uppercase tracking-[0.12em] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
									active
										? "bg-[var(--cta-bg)] text-[var(--cta-ink)] border-[var(--cta-bg)]"
										: "border-transparent text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:border-[var(--border-clover)]"
								}`}
							>
								{tf.label}
							</button>
						);
					})}
				</div>

				<div className="relative w-full md:w-72">
					<label htmlFor="academy-search" className="sr-only">
						Search episodes or topics
					</label>
					<Search
						className="w-3.5 h-3.5 text-[var(--accent-silver-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
						aria-hidden="true"
					/>
					<input
						id="academy-search"
						type="text"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Filter series..."
						className="w-full border border-[var(--border-clover)] bg-[var(--surface-control)] pl-9 pr-3 py-2 text-xs text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)]/75 focus:border-[var(--accent-gold)] focus:outline-none transition-colors"
					/>
				</div>
			</div>

			{/* Minimalist Luxury Editorial Grid */}
			{filteredCourses.length === 0 ? (
				<div className="border border-[var(--border-clover)] bg-[var(--surface-charcoal)] p-12 text-center space-y-3">
					<p className="font-editorial text-lg text-[var(--accent-gold)]">
						No matching series found
					</p>
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Clear your filter to view all twelve curated series.
					</p>
					<button
						type="button"
						onClick={() => {
							setTrackFilter("all");
							setSearchQuery("");
						}}
						className="mt-2 px-5 py-2 text-xs uppercase tracking-[0.12em] font-semibold btn-metallic-gold cursor-pointer"
					>
						Reset Filters
					</button>
				</div>
			) : (
				<div
					data-testid="academy-course-grid"
					className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 border-t border-l border-[var(--border-clover)] bg-[var(--surface-obsidian)]"
				>
					{filteredCourses.map((course, idx) => {
						const prog = getCourseUnitProgress(course);
						const pct = Math.round((prog.done / prog.total) * 100);
						const saved = learnCatalogState.bookmarkedCourseIds.includes(
							course.id,
						);
						const seriesNumber = String(idx + 1).padStart(2, "0");

						return (
							<article
								key={course.id}
								className="group bg-[var(--surface-charcoal)] hover:bg-[var(--surface-clover-elevated)] border-r border-b border-[var(--border-clover)] transition-colors p-6 sm:p-7 flex flex-col justify-between gap-7"
							>
								<div className="space-y-4">
									<div className="flex items-center justify-between gap-3">
										<div className="flex items-center gap-2.5 text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--accent-silver-muted)]">
											<span className="text-[var(--accent-gold)] font-semibold">
												{seriesNumber}
											</span>
											<span aria-hidden="true">/</span>
											<span className="truncate">{course.trackLabel}</span>
										</div>

										<button
											type="button"
											aria-label={
												saved
													? `Remove ${course.title} bookmark`
													: `Bookmark ${course.title}`
											}
											onClick={() => void onToggleBookmarkCourse(course.id)}
											className="p-1 text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] transition-colors cursor-pointer shrink-0"
										>
											<Bookmark
												className={`w-3.5 h-3.5 ${
													saved
														? "fill-[var(--accent-gold)] text-[var(--accent-gold)]"
														: ""
												}`}
											/>
										</button>
									</div>

									<div className="space-y-2">
										<h2 className="font-editorial text-xl font-normal text-[var(--accent-gold)] leading-snug">
											{course.title}
										</h2>
										<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed line-clamp-2">
											{course.summary}
										</p>
									</div>
								</div>

								<div className="space-y-4 pt-4 border-t border-[var(--border-silver)]">
									<div className="space-y-2">
										<div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)]">
											<span>
												{prog.total}{" "}
												{course.id === "llm-course" ? "Episodes" : "Units"} ·{" "}
												{course.level}
											</span>
											<span className="text-[var(--accent-gold)]">
												{prog.done}/{prog.total}
											</span>
										</div>
										<div className="h-px w-full bg-[var(--border-clover)] overflow-hidden">
											<div
												className="h-full bg-[var(--accent-gold)] transition-all duration-300"
												style={{ width: `${pct}%` }}
											/>
										</div>
									</div>

									<div className="flex items-center justify-between gap-3">
										<button
											type="button"
											onClick={() => openCourse(course.id)}
											className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] font-semibold text-[var(--accent-gold)] hover:opacity-75 transition-opacity cursor-pointer"
										>
											<span>Open Episodes</span>
											<ArrowRight
												className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5"
												aria-hidden="true"
											/>
										</button>

										<a
											href={course.officialUrl}
											target="_blank"
											rel="noreferrer"
											className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.12em] text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] transition-colors"
										>
											<span>HF</span>
											<ExternalLink className="w-3 h-3" aria-hidden="true" />
										</a>
									</div>
								</div>
							</article>
						);
					})}
				</div>
			)}
		</div>
	);
}
