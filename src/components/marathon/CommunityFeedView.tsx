import { useEffect, useRef, useState } from "react";
import { ArrowRight, MessageSquare, Search, ThumbsUp, X } from "lucide-react";
import {
	COMMUNITY_CATEGORIES,
	filterCommunityPosts,
	type CommunityCategory,
	type CommunityPost,
	type MarathonSection,
} from "../../lib/marathonEngine";
import { MARATHON_MEDIA } from "./mediaAssets";
import { ResilientMedia } from "./ResilientMedia";

interface CommunityFeedViewProps {
	posts: CommunityPost[];
	partnerCount: number;
	raceCount: number;
	planCount: number;
	composerOpen: boolean;
	onSetComposerOpen: (open: boolean) => void;
	onCreatePost: (payload: {
		author: string;
		city: string;
		goalLabel: string;
		category: CommunityCategory;
		title: string;
		body: string;
	}) => Promise<void>;
	onToggleKudos: (postId: string) => Promise<void>;
	onAddReply: (
		postId: string,
		payload: { author: string; city: string; body: string },
	) => Promise<void>;
	onNavigate: (section: MarathonSection) => void;
}

export function CommunityFeedView({
	posts,
	partnerCount,
	raceCount,
	planCount,
	composerOpen,
	onSetComposerOpen,
	onCreatePost,
	onToggleKudos,
	onAddReply,
	onNavigate,
}: CommunityFeedViewProps) {
	const [selectedCategory, setSelectedCategory] = useState<
		CommunityCategory | "All"
	>("All");
	const [searchQuery, setSearchQuery] = useState("");
	const [expandedPostIds, setExpandedPostIds] = useState<Record<string, boolean>>({
		"post-1": true,
	});

	// Composer state
	const [author, setAuthor] = useState("");
	const [city, setCity] = useState("");
	const [goalLabel, setGoalLabel] = useState("");
	const [category, setCategory] = useState<CommunityCategory>("Pacing & Tempo");
	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	// Per-post reply inputs
	const [replyDrafts, setReplyDrafts] = useState<
		Record<string, { author: string; body: string; error?: string }>
	>({});
	const titleInputRef = useRef<HTMLInputElement | null>(null);

	useEffect(() => {
		if (composerOpen) {
			titleInputRef.current?.focus();
		}
	}, [composerOpen]);

	const visiblePosts = filterCommunityPosts(posts, selectedCategory, searchQuery);

	const handleComposerSubmit = async (event: React.FormEvent) => {
		event.preventDefault();
		if (author.trim().length < 2) {
			setFormError("Please enter your name (at least 2 characters).");
			return;
		}
		if (title.trim().length < 4) {
			setFormError("Please enter a thread title (at least 4 characters).");
			return;
		}
		if (body.trim().length < 10) {
			setFormError("Please share at least 10 characters of context or advice.");
			return;
		}
		setFormError(null);
		setSubmitting(true);
		try {
			await onCreatePost({
				author: author.trim(),
				city: city.trim(),
				goalLabel: goalLabel.trim(),
				category,
				title: title.trim(),
				body: body.trim(),
			});
			setTitle("");
			setBody("");
			setGoalLabel("");
			setSelectedCategory("All");
			onSetComposerOpen(false);
		} catch (err) {
			setFormError(
				err instanceof Error ? err.message : "Could not publish thread.",
			);
		} finally {
			setSubmitting(false);
		}
	};

	const handleReplySubmit = async (
		postId: string,
		event: React.FormEvent,
	) => {
		event.preventDefault();
		const draft = replyDrafts[postId] ?? { author: "", body: "" };
		if (draft.author.trim().length < 2 || draft.body.trim().length < 3) {
			setReplyDrafts((prev) => ({
				...prev,
				[postId]: {
					...draft,
					error: "Enter your name and a brief reply to post.",
				},
			}));
			return;
		}
		await onAddReply(postId, {
			author: draft.author.trim(),
			city: city.trim() || "PaceLine Member",
			body: draft.body.trim(),
		});
		setReplyDrafts((prev) => ({
			...prev,
			[postId]: { author: draft.author, body: "", error: undefined },
		}));
	};

	return (
		<div className="space-y-10">
			{/* Editorial Hero Split (2-column items-stretch) */}
			<section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
				<div className="lg:col-span-6 flex flex-col justify-between bg-white border border-[#E2E7EE] rounded-2xl p-7 sm:p-9">
					<div className="space-y-4">
						<p className="text-xs font-medium text-[#D9381E]">
							Marathon Community · Training &amp; Race Discovery
						</p>
						<h1 className="text-[clamp(2.1rem,3.6vw,3.15rem)] leading-[1.08] font-semibold tracking-tight text-[#11161D]">
							Train smarter, run together, toe the line ready.
						</h1>
						<p className="text-base text-[#4E5A68] max-w-[54ch] leading-relaxed">
							Share race reports and fueling lessons, match with pace-compatible
							long-run partners, dial in your marathon training zones, and scout
							certified courses near your home hub.
						</p>
					</div>

					<div className="pt-8 flex flex-wrap items-center gap-3">
						<button
							type="button"
							onClick={() => onNavigate("races")}
							className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#D9381E] hover:bg-[#B82C16] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
						>
							<span>Find Races Near Me</span>
							<ArrowRight className="w-4 h-4" aria-hidden="true" />
						</button>
						<button
							type="button"
							onClick={() => onNavigate("partners")}
							className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white hover:bg-[#EFF2F6] text-[#11161D] border border-[#CBD3DE] text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
						>
							Find Running Partners
						</button>
					</div>
				</div>

				<div className="lg:col-span-6">
					<ResilientMedia
						src={MARATHON_MEDIA.heroPack}
						alt="Marathon runners crossing a city bridge at sunrise during a morning race"
						caption="Autumn & spring builds · First 26.2 to Sub-3:00 BQ"
						className="rounded-2xl border border-[#E2E7EE] aspect-[16/9] lg:aspect-auto lg:h-full min-h-[240px]"
					/>
				</div>
			</section>

			{/* Full-width 4-column Club Metrics Strip */}
			<section
				aria-label="Club summary"
				className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E2E7EE] rounded-2xl divide-y lg:divide-y-0 lg:divide-x divide-[#E2E7EE]"
			>
				<div className="p-5 sm:p-6">
					<p className="text-xs text-[#6C7886]">Community Threads</p>
					<p className="mt-1 font-mono text-2xl font-semibold text-[#11161D] tabular-nums">
						{posts.length}
					</p>
					<p className="mt-1 text-xs text-[#4E5A68]">
						Race reports, fueling &amp; gear notes
					</p>
				</div>
				<div className="p-5 sm:p-6">
					<p className="text-xs text-[#6C7886]">Training Partners</p>
					<p className="mt-1 font-mono text-2xl font-semibold text-[#11161D] tabular-nums">
						{partnerCount}
					</p>
					<p className="mt-1 text-xs text-[#4E5A68]">
						Matched by target marathon pace
					</p>
				</div>
				<div className="p-5 sm:p-6">
					<p className="text-xs text-[#6C7886]">Upcoming Races</p>
					<p className="mt-1 font-mono text-2xl font-semibold text-[#11161D] tabular-nums">
						{raceCount}
					</p>
					<p className="mt-1 text-xs text-[#4E5A68]">
						With course elevation &amp; BQ data
					</p>
				</div>
				<div className="p-5 sm:p-6">
					<p className="text-xs text-[#6C7886]">16-Week Plans</p>
					<p className="mt-1 font-mono text-2xl font-semibold text-[#11161D] tabular-nums">
						{planCount}
					</p>
					<p className="mt-1 text-xs text-[#4E5A68]">
						Structured base, peak &amp; taper blocks
					</p>
				</div>
			</section>

			{/* Community Discussions Section */}
			<section className="space-y-6" aria-labelledby="community-feed-heading">
				<div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
					<div>
						<h2
							id="community-feed-heading"
							className="text-2xl font-semibold tracking-tight text-[#11161D]"
						>
							Runner Community Feed
						</h2>
						<p className="text-sm text-[#4E5A68] mt-1">
							Ask pacing questions, trade gel recipes, and debrief your weekend long run.
						</p>
					</div>
					<button
						type="button"
						onClick={() => onSetComposerOpen(!composerOpen)}
						className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#11161D] bg-[#11161D] hover:bg-[#232B36] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
					>
						{composerOpen ? "Close Composer" : "New Discussion Thread"}
					</button>
				</div>

				{/* Thread Composer */}
				{composerOpen && (
					<form
						onSubmit={handleComposerSubmit}
						className="bg-white border border-[#CBD3DE] rounded-2xl p-6 space-y-4"
						aria-label="Start a community thread"
					>
						<div className="flex items-center justify-between gap-4">
							<h3 className="text-base font-semibold text-[#11161D]">
								Start a Community Thread
							</h3>
							<button
								type="button"
								aria-label="Close thread composer"
								onClick={() => onSetComposerOpen(false)}
								className="p-1.5 rounded-lg text-[#6C7886] hover:text-[#11161D] hover:bg-[#EFF2F6] cursor-pointer"
							>
								<X className="w-4 h-4" />
							</button>
						</div>

						{formError && (
							<div
								role="alert"
								className="px-4 py-2.5 rounded-lg bg-[#FDF1EE] border border-[#D9381E]/30 text-sm text-[#9B220F]"
							>
								{formError}
							</div>
						)}

						<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
							<div>
								<label
									htmlFor="post-author"
									className="block text-xs font-medium text-[#4E5A68] mb-1.5"
								>
									Your Name
								</label>
								<input
									id="post-author"
									type="text"
									value={author}
									onChange={(e) => setAuthor(e.target.value)}
									placeholder="e.g. Alex Rivera"
									className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
								/>
							</div>
							<div>
								<label
									htmlFor="post-city"
									className="block text-xs font-medium text-[#4E5A68] mb-1.5"
								>
									City / Running Hub
								</label>
								<input
									id="post-city"
									type="text"
									value={city}
									onChange={(e) => setCity(e.target.value)}
									placeholder="e.g. Boston, MA"
									className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
								/>
							</div>
							<div>
								<label
									htmlFor="post-goal"
									className="block text-xs font-medium text-[#4E5A68] mb-1.5"
								>
									Goal / Current Block (Optional)
								</label>
								<input
									id="post-goal"
									type="text"
									value={goalLabel}
									onChange={(e) => setGoalLabel(e.target.value)}
									placeholder="e.g. Sub-3:30 · Chicago"
									className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
								/>
							</div>
						</div>

						<div className="grid grid-cols-1 md:grid-cols-3 gap-4">
							<div className="md:col-span-2">
								<label
									htmlFor="post-title"
									className="block text-xs font-medium text-[#4E5A68] mb-1.5"
								>
									Thread Title
								</label>
								<input
									ref={titleInputRef}
									id="post-title"
									type="text"
									value={title}
									onChange={(e) => setTitle(e.target.value)}
									placeholder="What worked in your last long run or race?"
									className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
								/>
							</div>
							<div>
								<label
									htmlFor="post-category"
									className="block text-xs font-medium text-[#4E5A68] mb-1.5"
								>
									Topic
								</label>
								<select
									id="post-category"
									value={category}
									onChange={(e) =>
										setCategory(e.target.value as CommunityCategory)
									}
									className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
								>
									{COMMUNITY_CATEGORIES.map((cat) => (
										<option key={cat} value={cat}>
											{cat}
										</option>
									))}
								</select>
							</div>
						</div>

						<div>
							<label
								htmlFor="post-body"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Details &amp; Splits
							</label>
							<textarea
								id="post-body"
								rows={3}
								value={body}
								onChange={(e) => setBody(e.target.value)}
								placeholder="Share pacing splits, fueling timing, gear notes, or questions for the group..."
								className="w-full px-3.5 py-2.5 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>

						<div className="flex items-center justify-end gap-3 pt-1">
							<button
								type="button"
								onClick={() => onSetComposerOpen(false)}
								className="px-4 py-2 text-sm font-medium text-[#4E5A68] hover:text-[#11161D] cursor-pointer"
							>
								Cancel
							</button>
							<button
								type="submit"
								disabled={submitting}
								className="px-5 py-2 text-sm font-semibold text-white bg-[#D9381E] hover:bg-[#B82C16] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
							>
								{submitting ? "Publishing..." : "Publish Thread"}
							</button>
						</div>
					</form>
				)}

				{/* Filter & Search Bar */}
				<div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
					<div
						role="group"
						aria-label="Filter discussions by category"
						className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F6] rounded-xl"
					>
						{(["All", ...COMMUNITY_CATEGORIES] as const).map((cat) => {
							const active = selectedCategory === cat;
							return (
								<button
									key={cat}
									type="button"
									onClick={() => setSelectedCategory(cat)}
									className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										active
											? "bg-white text-[#11161D] shadow-xs font-semibold"
											: "text-[#4E5A68] hover:text-[#11161D]"
									}`}
								>
									{cat}
								</button>
							);
						})}
					</div>

					<div className="relative w-full lg:w-72">
						<Search
							className="w-4 h-4 text-[#6C7886] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
							aria-hidden="true"
						/>
						<input
							type="search"
							aria-label="Search community discussions"
							value={searchQuery}
							onChange={(e) => setSearchQuery(e.target.value)}
							placeholder="Search topics, fueling, splits..."
							className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-[#E2E7EE] rounded-lg text-[#11161D] placeholder:text-[#6C7886] focus:outline-none focus:border-[#D9381E]"
						/>
					</div>
				</div>

				{/* Thread List */}
				{visiblePosts.length === 0 ? (
					<div className="bg-white border border-[#E2E7EE] rounded-2xl p-10 text-center space-y-3">
						<p className="text-base font-semibold text-[#11161D]">
							No discussions match this filter yet.
						</p>
						<p className="text-sm text-[#4E5A68]">
							Clear your search or start a new thread to get the conversation going.
						</p>
						<button
							type="button"
							onClick={() => {
								setSelectedCategory("All");
								setSearchQuery("");
							}}
							className="px-4 py-2 text-sm font-semibold text-[#11161D] border border-[#CBD3DE] rounded-lg hover:bg-[#EFF2F6] cursor-pointer"
						>
							Reset Filters
						</button>
					</div>
				) : (
					<div className="bg-white border border-[#E2E7EE] rounded-2xl divide-y divide-[#E2E7EE]">
						{visiblePosts.map((post) => {
							const isExpanded = Boolean(expandedPostIds[post.id]);
							const draft = replyDrafts[post.id] ?? { author: "", body: "" };
							return (
								<article key={post.id} className="p-6 sm:p-7 space-y-3.5">
									{/* Clean unboxed inline metadata — zero pills */}
									<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#6C7886]">
										<span className="font-semibold text-[#11161D]">
											{post.author}
										</span>
										<span aria-hidden="true">·</span>
										<span>{post.city}</span>
										<span aria-hidden="true">·</span>
										<span className="font-medium text-[#D9381E]">
											{post.category}
										</span>
										<span aria-hidden="true">·</span>
										<span className="font-mono tabular-nums">
											{post.goalLabel}
										</span>
										<span aria-hidden="true">·</span>
										<span>{post.createdAt}</span>
									</div>

									<h3 className="text-lg font-semibold text-[#11161D] leading-snug">
										{post.title}
									</h3>

									<p className="text-sm sm:text-[15px] text-[#35404E] leading-relaxed max-w-[74ch]">
										{post.body}
									</p>

									<div className="pt-1 flex flex-wrap items-center gap-4">
										<button
											type="button"
											aria-pressed={post.kudosGiven}
											aria-label={`Give kudos to "${post.title}" (${post.kudos})`}
											onClick={() => void onToggleKudos(post.id)}
											className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
												post.kudosGiven
													? "bg-[#FDF1EE] text-[#D9381E] border border-[#D9381E]/35"
													: "bg-[#F7F8FA] text-[#4E5A68] border border-[#E2E7EE] hover:text-[#11161D] hover:border-[#CBD3DE]"
											}`}
										>
											<ThumbsUp className="w-3.5 h-3.5" aria-hidden="true" />
											<span className="font-mono tabular-nums">
												{post.kudos}
											</span>
											<span>Kudos</span>
										</button>

										<button
											type="button"
											aria-expanded={isExpanded}
											onClick={() =>
												setExpandedPostIds((prev) => ({
													...prev,
													[post.id]: !prev[post.id],
												}))
											}
											className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4E5A68] hover:text-[#11161D] py-1.5 whitespace-nowrap cursor-pointer"
										>
											<MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
											<span className="font-mono tabular-nums">
												{post.replies.length}
											</span>
											<span>
												{post.replies.length === 1 ? "Reply" : "Replies"}
											</span>
										</button>
									</div>

									{isExpanded && (
										<div className="mt-4 pt-4 border-t border-[#EFF2F6] space-y-4">
											{post.replies.length > 0 && (
												<ul className="space-y-3">
													{post.replies.map((reply) => (
														<li
															key={reply.id}
															className="bg-[#F7F8FA] rounded-xl px-4 py-3 space-y-1"
														>
															<div className="flex flex-wrap items-center gap-x-2 text-xs text-[#6C7886]">
																<span className="font-semibold text-[#11161D]">
																	{reply.author}
																</span>
																<span aria-hidden="true">·</span>
																<span>{reply.city}</span>
																<span aria-hidden="true">·</span>
																<span>{reply.createdAt}</span>
															</div>
															<p className="text-sm text-[#35404E] leading-relaxed">
																{reply.body}
															</p>
														</li>
													))}
												</ul>
											)}

											<form
												onSubmit={(e) => void handleReplySubmit(post.id, e)}
												className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center"
											>
												<input
													type="text"
													aria-label={`Your name for reply to ${post.title}`}
													value={draft.author}
													onChange={(e) =>
														setReplyDrafts((prev) => ({
															...prev,
															[post.id]: {
																...draft,
																author: e.target.value,
																error: undefined,
															},
														}))
													}
													placeholder="Your name"
													className="sm:w-40 px-3 py-2 text-xs bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
												/>
												<input
													type="text"
													aria-label={`Write a reply to ${post.title}`}
													value={draft.body}
													onChange={(e) =>
														setReplyDrafts((prev) => ({
															...prev,
															[post.id]: {
																...draft,
																body: e.target.value,
																error: undefined,
															},
														}))
													}
													placeholder="Add your advice or follow-up question..."
													className="flex-1 px-3 py-2 text-xs bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
												/>
												<button
													type="submit"
													className="px-4 py-2 text-xs font-semibold text-white bg-[#11161D] hover:bg-[#232B36] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
												>
													Post Reply
												</button>
											</form>
											{draft.error && (
												<p className="text-xs text-[#D9381E]" role="alert">
													{draft.error}
												</p>
											)}
										</div>
									)}
								</article>
							);
						})}
					</div>
				)}
			</section>
		</div>
	);
}
