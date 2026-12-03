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
import { CourseCloverEmblem } from "./CourseCloverEmblem";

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
	{ id: "vision-3d-diffusion", label: "Vision, 3D & Diffusion" },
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
			<div className="surface-clover-secondary border rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-3 min-w-0 w-full sm:w-auto">
					<button
						type="button"
						onClick={() => openCourse("catalog")}
						className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/45 bg-[#080807] rounded-xl hover:bg-[var(--surface-clover-hover)] hover:border-[var(--accent-gold-rich)]/70 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
					>
						<LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
						<span>All 12 Courses</span>
					</button>
					<div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0 w-full sm:w-auto">
						<label
							htmlFor="hf-course-switcher"
							className="text-xs text-[var(--accent-silver-muted)] whitespace-nowrap shrink-0"
						>
							Switch course:
						</label>
						<select
							id="hf-course-switcher"
							value={activeCourse.id}
							onChange={(e) => openCourse(e.target.value as HfCourseId)}
							className="w-full sm:w-auto min-w-0 max-w-full rounded-xl border border-[var(--border-clover-strong)] bg-[#080807] px-3 py-1.5 text-xs font-medium text-[var(--accent-silver)] cursor-pointer focus:border-[var(--accent-gold-rich)] focus:outline-none truncate"
						>
							{HF_LEARN_COURSES.map((c) => (
								<option key={c.id} value={c.id} className="bg-[#0A0908]">
									{c.title} ({c.trackLabel})
								</option>
							))}
						</select>
					</div>
				</div>

				<div className="flex items-center gap-3 text-xs text-[var(--accent-silver-muted)] font-mono tabular-nums">
					<span>
						Academy:{" "}
						<span className="text-[var(--accent-clover)] font-semibold">
							{overallProgress.completedTrackedUnits}
						</span>{" "}
						/ {overallProgress.totalTrackedUnits} units (
						{overallProgress.percent}%)
					</span>
				</div>
			</div>
		);

		// Existing rich 11-section Chapter 1 LLM Course workbench
		if (activeCourseId === "llm-course") {
			return (
				<div className="space-y-5">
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

		// Dedicated interactive workbench for each of the other 11 Hugging Face Learn courses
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
			<div className="space-y-5">
				{renderCourseSwitcherBar()}

				{/* Course Header */}
				<section className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 overflow-hidden relative">
					<div
						className="absolute top-0 left-0 right-0 h-px metallic-hairline"
						aria-hidden="true"
					/>
					<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
						<div className="flex items-start gap-4">
							<CourseCloverEmblem courseId={activeCourse.id} />
							<div className="space-y-1.5">
								<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--accent-silver-muted)]">
									<span className="font-medium text-[var(--accent-gold)]">
										Hugging Face Learn
									</span>
									<span aria-hidden="true">·</span>
									<span className="text-[var(--accent-copper)] font-medium">
										{activeCourse.trackLabel}
									</span>
									<span aria-hidden="true">·</span>
									<span className="text-[var(--accent-silver)]">
										{activeCourse.level}
									</span>
									{activeCourse.certificate && (
										<>
											<span aria-hidden="true">·</span>
											<span className="text-[var(--accent-clover)] font-medium">
												Certificate Track
											</span>
										</>
									)}
								</div>
								<h1
									className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--accent-gold)]"
									style={{ textWrap: "balance" }}
								>
									{activeCourse.title}
								</h1>
								<p className="text-sm text-[var(--accent-silver-muted)] max-w-3xl leading-relaxed">
									{activeCourse.summary}
								</p>
							</div>
						</div>

						<div className="flex flex-wrap items-center gap-2.5 shrink-0">
							<div className="surface-clover-secondary border rounded-xl px-3.5 py-2 text-xs">
								<p className="text-[var(--accent-silver-muted)]">
									Course Progress
								</p>
								<p
									data-testid="active-course-progress"
									className="font-mono tabular-nums font-semibold text-[var(--accent-clover)]"
								>
									{courseProg.done} / {courseProg.total} units ({coursePercent}
									%)
								</p>
							</div>
							<button
								type="button"
								onClick={() => void onToggleBookmarkCourse(activeCourse.id)}
								className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
									isBookmarked
										? "bg-[#1A1610] border-[var(--accent-gold-rich)]/55 text-[var(--accent-gold)]"
										: "btn-clover-secondary"
								}`}
							>
								<Bookmark
									className={`w-3.5 h-3.5 ${isBookmarked ? "fill-[var(--accent-gold-rich)] text-[var(--accent-gold)]" : ""}`}
									aria-hidden="true"
								/>
								<span>{isBookmarked ? "Saved" : "Save"}</span>
							</button>
							<a
								href={activeCourse.officialUrl}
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

				{/* Two-Zone Course Stage */}
				<div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
					{/* Left Unit Syllabus Rail — Darker Prominent Clover Theme */}
					<aside className="lg:col-span-3 space-y-4 lg:sticky lg:top-6">
						<nav
							aria-label={`${activeCourse.title} syllabus`}
							className="surface-clover-secondary border rounded-2xl p-4 space-y-3"
						>
							<div className="space-y-2 pb-2 border-b border-[var(--border-clover)]">
								<div className="flex items-center justify-between text-xs">
									<span className="font-semibold text-[var(--accent-silver)]">
										Course Units
									</span>
									<span className="font-mono tabular-nums text-[var(--accent-clover)] font-semibold">
										{coursePercent}%
									</span>
								</div>
								<div className="h-1.5 w-full bg-[#060606] border border-[var(--border-clover)]/60 rounded-full overflow-hidden">
									<div
										className="h-full bg-[var(--accent-gold-rich)] rounded-full transition-all duration-200"
										style={{ width: `${coursePercent}%` }}
									/>
								</div>
							</div>

							<div className="space-y-1">
								{activeCourse.units.map((u) => {
									const active = u.id === activeUnit.id;
									const done = learnCatalogState.completedUnitKeys.includes(
										`${activeCourse.id}:${u.id}`,
									);
									return (
										<button
											key={u.id}
											type="button"
											onClick={() => selectUnit(u.id)}
											aria-current={active ? "page" : undefined}
											className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
												active
													? "bg-[#1A1610] text-[var(--accent-gold)] font-semibold border border-[var(--accent-gold-rich)]/55"
													: "text-[var(--accent-silver-muted)] hover:bg-[var(--surface-clover-hover)] hover:text-[var(--accent-silver)] border border-transparent"
											}`}
										>
											<span className="truncate">
												<span className="font-mono text-[var(--accent-copper)] mr-1.5">
													{u.label}
												</span>
												{u.title}
											</span>
											{done ? (
												<Check
													className="w-3.5 h-3.5 text-[var(--accent-clover)] shrink-0"
													aria-label="Completed"
												/>
											) : (
												<span className="text-[11px] font-mono tabular-nums text-[var(--accent-silver-muted)] shrink-0">
													{u.durationMin}m
												</span>
											)}
										</button>
									);
								})}
							</div>

							<div className="pt-3 border-t border-[var(--border-clover)] space-y-1 text-xs">
								<p className="text-[var(--accent-copper)] font-medium">
									Core Stack
								</p>
								<p className="font-mono text-[var(--accent-silver)] leading-relaxed">
									{activeCourse.libraries.join(" · ")}
								</p>
							</div>
						</nav>
					</aside>

					{/* Right Interactive Lab + Active Unit Breakdown */}
					<div className="lg:col-span-9 space-y-6">
						{/* Active Unit Overview Card */}
						<div className="bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 sm:p-6 space-y-4">
							<div className="flex flex-wrap items-baseline justify-between gap-2">
								<h2 className="text-lg font-semibold text-[var(--accent-silver)] flex flex-wrap items-baseline gap-x-2">
									<span className="font-mono text-[var(--accent-gold)]">
										{activeUnit.label}
									</span>
									<span>{activeUnit.title}</span>
								</h2>
								<span className="text-xs font-mono tabular-nums text-[var(--accent-silver-muted)]">
									Est. {activeUnit.durationMin} min
								</span>
							</div>
							<p className="text-sm text-[var(--accent-silver-muted)] leading-relaxed">
								{activeUnit.summary}
							</p>

							<div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
								{activeUnit.keyConcepts.map((concept, idx) => (
									<div
										key={concept}
										className="card-clover-interactive surface-clover-secondary border rounded-xl p-3 text-xs text-[var(--accent-silver)]"
									>
										<span className="font-mono text-[var(--accent-copper)] font-semibold mr-1.5">
											0{idx + 1}.
										</span>
										{concept}
									</div>
								))}
							</div>

							<div className="border border-[var(--border-clover)] rounded-xl overflow-hidden bg-[#060606] text-[var(--accent-silver)]">
								<div className="flex items-center justify-between px-3.5 py-2 border-b border-[var(--border-clover)] bg-[var(--surface-clover-dark)] text-xs text-[var(--accent-silver-muted)]">
									<span className="font-mono text-[var(--accent-copper)]">
										starter · {activeCourse.shortTitle}
									</span>
									<button
										type="button"
										onClick={handleCopySnippet}
										className="inline-flex items-center gap-1 text-[var(--accent-silver)] hover:text-[var(--accent-gold)] cursor-pointer transition-colors"
									>
										{copiedUnitSnippet ? (
											<>
												<Check className="w-3.5 h-3.5 text-[var(--accent-clover)]" />
												<span className="text-[var(--accent-clover)]">
													Copied
												</span>
											</>
										) : (
											<>
												<Copy className="w-3.5 h-3.5" />
												<span>Copy</span>
											</>
										)}
									</button>
								</div>
								<pre className="p-3.5 text-xs font-mono leading-relaxed whitespace-pre-wrap break-words text-[var(--accent-silver)]">
									<code>{activeUnit.codeSnippet}</code>
								</pre>
							</div>
						</div>

						{/* Domain-Specific Interactive Lab */}
						<CourseInteractiveLab courseId={activeCourseId} />

						{/* Unit Completion & Navigation Bar */}
						<div className="surface-clover-secondary border rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
							<button
								type="button"
								onClick={() => void onToggleCatalogUnit(unitKey, !isUnitDone)}
								className={`inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer ${
									isUnitDone
										? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55 hover:bg-[#231D14]"
										: "btn-metallic-gold"
								}`}
							>
								<Check className="w-3.5 h-3.5" aria-hidden="true" />
								{isUnitDone ? "Unit completed" : "Mark unit complete"}
							</button>

							<div className="flex items-center justify-between sm:justify-end gap-2">
								{prevUnit ? (
									<button
										type="button"
										onClick={() => selectUnit(prevUnit.id)}
										className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-clover-secondary rounded-xl cursor-pointer whitespace-nowrap shrink-0"
									>
										<ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
										<span>{prevUnit.label}</span>
									</button>
								) : (
									<span className="text-xs text-[var(--accent-silver-muted)] px-2">
										First unit
									</span>
								)}

								{nextUnit ? (
									<button
										type="button"
										onClick={() => selectUnit(nextUnit.id)}
										className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[var(--accent-gold)] bg-[#1A1610] hover:bg-[#241E15] border border-[var(--accent-gold-rich)]/55 rounded-xl cursor-pointer whitespace-nowrap shrink-0 transition-colors"
									>
										<span>Next: {nextUnit.label}</span>
										<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
									</button>
								) : (
									<button
										type="button"
										onClick={() => openCourse("catalog")}
										className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium btn-clover-secondary rounded-xl cursor-pointer whitespace-nowrap shrink-0"
									>
										<span>Back to All 12 Courses</span>
									</button>
								)}
							</div>
						</div>
					</div>
				</div>
			</div>
		);
	}

	// Default Catalog Directory: All 12 Hugging Face Learn Courses & Cookbook
	return (
		<div className="space-y-6">
			{/* Hero Header */}
			<section className="relative overflow-hidden bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-6 sm:p-8">
				<div
					className="absolute top-0 left-0 right-0 h-px metallic-hairline"
					aria-hidden="true"
				/>
				<div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
					<div className="space-y-2.5 max-w-3xl">
						<div className="flex flex-wrap items-center gap-2 text-xs text-[var(--accent-silver-muted)]">
							<span className="font-semibold text-[var(--accent-gold)]">
								Hugging Face Learn Academy
							</span>
							<span aria-hidden="true" className="text-[var(--accent-silver-muted)]/60">
								·
							</span>
							<span className="font-medium text-[var(--accent-copper)]">
								12 Official Courses &amp; Cookbook
							</span>
							<span aria-hidden="true" className="text-[var(--accent-silver-muted)]/60">
								·
							</span>
							<span className="font-medium text-[var(--accent-clover)]">
								Interactive Labs &amp; Progress Tracking
							</span>
						</div>
						<h1
							className="text-3xl sm:text-4xl font-semibold tracking-tight text-[var(--accent-gold)] leading-[1.12]"
							style={{ textWrap: "balance" }}
						>
							Explore Every Open-Source AI Course on Hugging Face Learn
						</h1>
						<p className="text-sm text-[var(--accent-silver)] leading-relaxed">
							Master Transformers, Agents, Context Engineering, Smol
							post-training, Diffusion, Computer Vision, 3D Gaussian Splatting,
							Audio, LeRobot Robotics, Deep RL, ML for Games, and the
							Open-Source AI Cookbook in one interactive hub.
						</p>
					</div>

					{/* Metallic Triad + Dark Clover KPI Tiles */}
					<div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
						<div className="card-clover-interactive border border-[var(--accent-gold-rich)]/45 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 bg-[var(--surface-clover-dark)]">
							<p className="text-[11px] text-[var(--accent-silver-muted)] whitespace-nowrap">
								Courses
							</p>
							<p
								data-testid="academy-course-count"
								className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--accent-gold)] mt-0.5 whitespace-nowrap"
							>
								{overallProgress.totalCourses}
							</p>
						</div>
						<div className="card-clover-interactive border border-[var(--accent-silver)]/40 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 bg-[var(--surface-clover-elevated)]">
							<p className="text-[11px] text-[var(--accent-silver-muted)] whitespace-nowrap">
								Units Done
							</p>
							<p
								data-testid="academy-units-done"
								className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--accent-silver)] mt-0.5 whitespace-nowrap"
							>
								{overallProgress.completedTrackedUnits}/
								{overallProgress.totalTrackedUnits}
							</p>
						</div>
						<div className="card-clover-interactive border border-[var(--accent-copper)]/45 rounded-xl px-3 sm:px-4 py-2.5 sm:py-3 bg-[var(--surface-clover-dark)]">
							<p className="text-[11px] text-[var(--accent-silver-muted)] whitespace-nowrap">
								Saved
							</p>
							<p className="text-lg sm:text-xl font-bold font-mono tabular-nums text-[var(--accent-copper)] mt-0.5 whitespace-nowrap">
								{learnCatalogState.bookmarkedCourseIds.length}
							</p>
						</div>
					</div>
				</div>
			</section>

			{/* Obsidian & Metallic Track Filter Bar & Search */}
			<div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
				<div
					role="tablist"
					aria-label="Filter courses by track"
					className="flex flex-wrap items-center gap-1 p-1 surface-clover-secondary border rounded-xl"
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
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									active
										? "bg-[#1A1610] text-[var(--accent-gold)] border border-[var(--accent-gold-rich)]/55"
										: "text-[var(--accent-silver-muted)] hover:bg-[var(--surface-clover-hover)] hover:text-[var(--accent-silver)] border border-transparent"
								}`}
							>
								{tf.label}
							</button>
						);
					})}
				</div>

				<div className="relative w-full md:w-80">
					<label htmlFor="academy-search" className="sr-only">
						Search Hugging Face courses or libraries
					</label>
					<Search
						className="w-3.5 h-3.5 text-[var(--accent-gold)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
						aria-hidden="true"
					/>
					<input
						id="academy-search"
						type="text"
						value={searchQuery}
						onChange={(e) => setSearchQuery(e.target.value)}
						placeholder="Search courses or libraries (e.g. lerobot, mcp)..."
						className="w-full rounded-full border border-[var(--border-clover-strong)] bg-[var(--surface-clover-dark)] pl-9 pr-4 py-2 text-xs text-[var(--accent-silver)] placeholder:text-[var(--accent-silver-muted)]/75 focus:border-[var(--accent-gold-rich)] focus:shadow-[0_0_16px_-4px_rgba(217,167,62,0.38)] focus:outline-none transition-all"
					/>
				</div>
			</div>

			{/* 12-Course Responsive Grid — Obsidian & Clover Green Geometric Cards */}
			{filteredCourses.length === 0 ? (
				<div className="surface-clover-secondary border rounded-2xl p-10 text-center space-y-2">
					<p className="text-sm font-semibold text-[var(--accent-silver)]">
						No matching courses found
					</p>
					<p className="text-xs text-[var(--accent-silver-muted)]">
						Try clearing your search query or switching back to All 12 courses.
					</p>
					<button
						type="button"
						onClick={() => {
							setTrackFilter("all");
							setSearchQuery("");
						}}
						className="mt-2 px-4 py-2 text-xs font-semibold btn-metallic-gold rounded-xl cursor-pointer"
					>
						Reset Filters
					</button>
				</div>
			) : (
				<div
					data-testid="academy-course-grid"
					className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
				>
					{filteredCourses.map((course) => {
						const prog = getCourseUnitProgress(course);
						const pct = Math.round((prog.done / prog.total) * 100);
						const saved = learnCatalogState.bookmarkedCourseIds.includes(
							course.id,
						);

						return (
							<article
								key={course.id}
								className="card-clover-interactive bg-[var(--surface-charcoal)] border border-[var(--border-hairline)] rounded-2xl p-5 flex flex-col justify-between gap-4"
							>
								<div className="space-y-3.5">
									<div className="flex items-start justify-between gap-3">
										<div className="flex items-start gap-3 min-w-0">
											<CourseCloverEmblem courseId={course.id} />
											<div className="space-y-1 min-w-0">
												<div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--accent-silver-muted)]">
													<span className="font-medium text-[var(--accent-copper)]">
														{course.trackLabel}
													</span>
													<span aria-hidden="true">·</span>
													<span className="text-[var(--accent-silver)]">
														{course.level}
													</span>
													{course.certificate && (
														<>
															<span aria-hidden="true">·</span>
															<span className="text-[var(--accent-gold)] font-medium">
																Certificate
															</span>
														</>
													)}
												</div>
												<h2 className="text-base font-semibold text-[var(--accent-silver)] leading-snug">
													{course.title}
												</h2>
											</div>
										</div>

										<button
											type="button"
											aria-label={
												saved
													? `Remove ${course.title} bookmark`
													: `Bookmark ${course.title}`
											}
											onClick={() => void onToggleBookmarkCourse(course.id)}
											className="p-1.5 rounded-lg text-[var(--accent-silver-muted)] hover:text-[var(--accent-gold)] hover:bg-[var(--surface-clover-hover)] transition-colors cursor-pointer shrink-0"
										>
											<Bookmark
												className={`w-4 h-4 ${
													saved
														? "fill-[var(--accent-gold-rich)] text-[var(--accent-gold)]"
														: ""
												}`}
											/>
										</button>
									</div>

									<p className="text-xs text-[var(--accent-silver-muted)] leading-relaxed">
										{course.summary}
									</p>

									<div className="text-[11px] text-[var(--accent-silver)]/80 font-mono">
										{course.libraries.join(" · ")}
									</div>
								</div>

								<div className="space-y-3 pt-3.5 border-t border-[var(--border-clover)]/60">
									<div className="space-y-1.5">
										<div className="flex items-center justify-between text-xs">
											<span className="text-[var(--accent-silver-muted)]">
												{course.id === "llm-course"
													? "Ch. 1 Interactive Sections"
													: `${course.units.length} Interactive Units`}
											</span>
											<span className="font-mono tabular-nums text-[var(--accent-silver)]">
												{prog.done} / {prog.total} ({pct}%)
											</span>
										</div>
										<div className="h-1.5 w-full bg-[var(--surface-clover-dark)] border border-[var(--border-clover)]/40 rounded-full overflow-hidden">
											<div
												className="h-full bg-[var(--accent-gold-rich)] rounded-full transition-all duration-200"
												style={{ width: `${pct}%` }}
											/>
										</div>
									</div>

									<div className="flex items-center justify-between gap-2">
										<button
											type="button"
											onClick={() => openCourse(course.id)}
											className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold btn-metallic-gold rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
										>
											<span>Open Workbench</span>
											<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
										</button>

										<a
											href={course.officialUrl}
											target="_blank"
											rel="noreferrer"
											className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium btn-clover-secondary whitespace-nowrap shrink-0"
										>
											<span>HF Learn</span>
											<ExternalLink
												className="w-3.5 h-3.5"
												aria-hidden="true"
											/>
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
