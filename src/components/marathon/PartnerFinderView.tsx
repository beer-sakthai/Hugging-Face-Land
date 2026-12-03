import { useState } from "react";
import { Check, MapPin, Search, UserPlus, X } from "lucide-react";
import {
	filterPartners,
	type PaceBracket,
	type RunningPartner,
	type RunWorkoutType,
} from "../../lib/marathonEngine";
import { MARATHON_MEDIA } from "./mediaAssets";
import { ResilientMedia } from "./ResilientMedia";

interface PartnerFinderViewProps {
	partners: RunningPartner[];
	onToggleConnect: (partnerId: string) => Promise<void>;
	onCreatePartner: (payload: {
		name: string;
		city: string;
		neighborhood: string;
		targetRace: string;
		goalMinutesTotal: number;
		weeklyMiles: number;
		preferredWorkouts: RunWorkoutType[];
		availability: string;
		bio: string;
	}) => Promise<void>;
}

const PACE_BRACKETS: Array<{ id: PaceBracket; label: string }> = [
	{ id: "all", label: "All Paces" },
	{ id: "sub-300", label: "Sub-3:00" },
	{ id: "300-330", label: "3:00–3:30" },
	{ id: "330-400", label: "3:30–4:00" },
	{ id: "400-plus", label: "4:00+" },
];

const WORKOUT_TYPES: Array<RunWorkoutType | "All"> = [
	"All",
	"Long Run",
	"Track Intervals",
	"Tempo",
	"Easy Shakeout",
];

const ALL_WORKOUT_OPTIONS: RunWorkoutType[] = [
	"Long Run",
	"Track Intervals",
	"Tempo",
	"Easy Shakeout",
];

export function PartnerFinderView({
	partners,
	onToggleConnect,
	onCreatePartner,
}: PartnerFinderViewProps) {
	const [paceBracket, setPaceBracket] = useState<PaceBracket>("all");
	const [workout, setWorkout] = useState<RunWorkoutType | "All">("All");
	const [query, setQuery] = useState("");
	const [showListingForm, setShowListingForm] = useState(false);

	// New partner listing state
	const [name, setName] = useState("");
	const [city, setCity] = useState("");
	const [neighborhood, setNeighborhood] = useState("");
	const [targetRace, setTargetRace] = useState("");
	const [goalHours, setGoalHours] = useState("3");
	const [goalMinutes, setGoalMinutes] = useState("30");
	const [weeklyMiles, setWeeklyMiles] = useState("45");
	const [selectedWorkouts, setSelectedWorkouts] = useState<RunWorkoutType[]>([
		"Long Run",
		"Tempo",
	]);
	const [availability, setAvailability] = useState("");
	const [bio, setBio] = useState("");
	const [formError, setFormError] = useState<string | null>(null);
	const [submitting, setSubmitting] = useState(false);

	const filtered = filterPartners(partners, { paceBracket, workout, query });
	const connectedCount = partners.filter((p) => p.connected).length;

	const toggleWorkoutOption = (option: RunWorkoutType) => {
		setSelectedWorkouts((prev) =>
			prev.includes(option)
				? prev.filter((item) => item !== option)
				: [...prev, option],
		);
	};

	const handleSubmitListing = async (event: React.FormEvent) => {
		event.preventDefault();
		const h = Number(goalHours);
		const m = Number(goalMinutes);
		const totalMins = h * 60 + m;
		if (name.trim().length < 2 || city.trim().length < 2) {
			setFormError("Please enter your name and city.");
			return;
		}
		if (!Number.isFinite(totalMins) || totalMins < 120 || totalMins > 420) {
			setFormError("Please enter a valid marathon goal time between 2:00 and 7:00.");
			return;
		}
		if (bio.trim().length < 10) {
			setFormError("Add a short bio (10+ characters) describing your typical runs.");
			return;
		}
		setFormError(null);
		setSubmitting(true);
		try {
			await onCreatePartner({
				name: name.trim(),
				city: city.trim(),
				neighborhood: neighborhood.trim(),
				targetRace: targetRace.trim(),
				goalMinutesTotal: totalMins,
				weeklyMiles: Number(weeklyMiles) || 40,
				preferredWorkouts:
					selectedWorkouts.length > 0 ? selectedWorkouts : ["Long Run"],
				availability: availability.trim(),
				bio: bio.trim(),
			});
			setName("");
			setCity("");
			setNeighborhood("");
			setTargetRace("");
			setAvailability("");
			setBio("");
			setShowListingForm(false);
		} catch (err) {
			setFormError(
				err instanceof Error ? err.message : "Could not save partner listing.",
			);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div className="space-y-8">
			{/* Top Editorial Intro Split */}
			<section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
				<div className="lg:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
					<div className="space-y-3">
						<p className="text-xs font-medium text-[#D9381E]">
							Running Partners · Local Pace Groups
						</p>
						<h1 className="text-[clamp(1.85rem,3vw,2.65rem)] leading-tight font-semibold tracking-tight text-[#11161D]">
							Find marathon partners who run your pace and schedule.
						</h1>
						<p className="text-sm sm:text-base text-[#4E5A68] max-w-[58ch] leading-relaxed">
							20-mile Sunday builds and Tuesday track repeats go by faster with
							consistent company. Filter runners by goal finish time, workout
							style, or neighborhood trail, then send a training invite.
						</p>
					</div>

					<div className="pt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#EFF2F6] mt-6">
						<div className="flex items-center gap-4 text-xs text-[#4E5A68]">
							<span>
								<strong className="font-mono text-sm text-[#11161D] tabular-nums">
									{partners.length}
								</strong>{" "}
								active profiles
							</span>
							<span aria-hidden="true">·</span>
							<span>
								<strong className="font-mono text-sm text-[#15803D] tabular-nums">
									{connectedCount}
								</strong>{" "}
								requests sent
							</span>
						</div>
						<button
							type="button"
							onClick={() => setShowListingForm((prev) => !prev)}
							className="px-4 py-2 rounded-lg bg-[#D9381E] hover:bg-[#B82C16] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
						>
							{showListingForm ? "Close Listing Form" : "Post Your Availability"}
						</button>
					</div>
				</div>

				<div className="lg:col-span-5">
					<ResilientMedia
						src={MARATHON_MEDIA.partnersTrail}
						alt="Two marathon training partners pacing side by side on a riverfront trail"
						caption="Weekend progression runs & midweek tempo crews"
						className="rounded-2xl border border-[#E2E7EE] aspect-[4/3] lg:aspect-auto lg:h-full min-h-[220px]"
					/>
				</div>
			</section>

			{/* Post Partner Profile Form */}
			{showListingForm && (
				<form
					onSubmit={handleSubmitListing}
					className="bg-white border border-[#CBD3DE] rounded-2xl p-6 space-y-5"
					aria-label="Post running partner availability"
				>
					<div className="flex items-center justify-between gap-4">
						<h2 className="text-base font-semibold text-[#11161D]">
							Post Your Training Partner Profile
						</h2>
						<button
							type="button"
							aria-label="Close partner profile form"
							onClick={() => setShowListingForm(false)}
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

					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
						<div>
							<label
								htmlFor="partner-name"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Full Name
							</label>
							<input
								id="partner-name"
								type="text"
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="e.g. Morgan Ellis"
								className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="partner-city"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								City
							</label>
							<input
								id="partner-city"
								type="text"
								value={city}
								onChange={(e) => setCity(e.target.value)}
								placeholder="e.g. Boston, MA"
								className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="partner-trail"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Home Trail / Park
							</label>
							<input
								id="partner-trail"
								type="text"
								value={neighborhood}
								onChange={(e) => setNeighborhood(e.target.value)}
								placeholder="e.g. Charles River"
								className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="partner-race"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Target Marathon
							</label>
							<input
								id="partner-race"
								type="text"
								value={targetRace}
								onChange={(e) => setTargetRace(e.target.value)}
								placeholder="e.g. Chicago Marathon"
								className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
					</div>

					<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
						<div>
							<label
								htmlFor="partner-goal-hours"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Goal Hours
							</label>
							<input
								id="partner-goal-hours"
								type="number"
								min={2}
								max={6}
								value={goalHours}
								onChange={(e) => setGoalHours(e.target.value)}
								className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="partner-goal-mins"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Goal Minutes
							</label>
							<input
								id="partner-goal-mins"
								type="number"
								min={0}
								max={59}
								value={goalMinutes}
								onChange={(e) => setGoalMinutes(e.target.value)}
								className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="partner-mpw"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Weekly Mileage (mi)
							</label>
							<input
								id="partner-mpw"
								type="number"
								min={10}
								max={110}
								value={weeklyMiles}
								onChange={(e) => setWeeklyMiles(e.target.value)}
								className="w-full px-3.5 py-2 text-sm font-mono tabular-nums bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
						<div>
							<label
								htmlFor="partner-availability"
								className="block text-xs font-medium text-[#4E5A68] mb-1.5"
							>
								Typical Run Times
							</label>
							<input
								id="partner-availability"
								type="text"
								value={availability}
								onChange={(e) => setAvailability(e.target.value)}
								placeholder="e.g. Sat 6:30 AM · Wed 6 PM"
								className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
					</div>

					<fieldset className="space-y-2">
						<legend className="text-xs font-medium text-[#4E5A68]">
							Preferred Workouts
						</legend>
						<div className="flex flex-wrap gap-3">
							{ALL_WORKOUT_OPTIONS.map((option) => (
								<label
									key={option}
									className="inline-flex items-center gap-2 text-sm text-[#11161D] cursor-pointer"
								>
									<input
										type="checkbox"
										checked={selectedWorkouts.includes(option)}
										onChange={() => toggleWorkoutOption(option)}
										className="w-4 h-4 accent-[#D9381E]"
									/>
									<span>{option}</span>
								</label>
							))}
						</div>
					</fieldset>

					<div>
						<label
							htmlFor="partner-bio"
							className="block text-xs font-medium text-[#4E5A68] mb-1.5"
						>
							Training Notes &amp; Pace Style
						</label>
						<textarea
							id="partner-bio"
							rows={2}
							value={bio}
							onChange={(e) => setBio(e.target.value)}
							placeholder="Share your long-run routes, pacing habits, and what kind of training partner you are looking for."
							className="w-full px-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
						/>
					</div>

					<div className="flex items-center justify-end gap-3">
						<button
							type="button"
							onClick={() => setShowListingForm(false)}
							className="px-4 py-2 text-sm font-medium text-[#4E5A68] hover:text-[#11161D] cursor-pointer"
						>
							Cancel
						</button>
						<button
							type="submit"
							disabled={submitting}
							className="px-5 py-2 rounded-lg bg-[#D9381E] hover:bg-[#B82C16] disabled:opacity-60 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
						>
							{submitting ? "Posting..." : "Publish Partner Profile"}
						</button>
					</div>
				</form>
			)}

			{/* Filters Row */}
			<section
				aria-label="Filter running partners"
				className="bg-white border border-[#E2E7EE] rounded-2xl p-4 sm:p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4"
			>
				<div className="flex flex-wrap items-center gap-3">
					<div
						role="group"
						aria-label="Filter by marathon goal pace"
						className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F6] rounded-xl"
					>
						{PACE_BRACKETS.map((b) => (
							<button
								key={b.id}
								type="button"
								onClick={() => setPaceBracket(b.id)}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									paceBracket === b.id
										? "bg-white text-[#11161D] shadow-xs font-semibold"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								{b.label}
							</button>
						))}
					</div>

					<div
						role="group"
						aria-label="Filter by workout type"
						className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F6] rounded-xl"
					>
						{WORKOUT_TYPES.map((w) => (
							<button
								key={w}
								type="button"
								onClick={() => setWorkout(w)}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									workout === w
										? "bg-white text-[#11161D] shadow-xs font-semibold"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								{w}
							</button>
						))}
					</div>
				</div>

				<div className="relative w-full xl:w-64">
					<Search
						className="w-4 h-4 text-[#6C7886] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
						aria-hidden="true"
					/>
					<input
						type="search"
						aria-label="Search partners by city, trail, or race"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="City, trail, or race..."
						className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#E2E7EE] rounded-lg text-[#11161D] placeholder:text-[#6C7886] focus:outline-none focus:border-[#D9381E] focus:bg-white"
					/>
				</div>
			</section>

			{/* Partner Directory Grid */}
			{filtered.length === 0 ? (
				<div className="bg-white border border-[#E2E7EE] rounded-2xl p-10 text-center space-y-3">
					<p className="text-base font-semibold text-[#11161D]">
						No running partners match those pace or workout filters.
					</p>
					<p className="text-sm text-[#4E5A68]">
						Widen your pace range or post your own availability so nearby runners can reach out.
					</p>
					<button
						type="button"
						onClick={() => {
							setPaceBracket("all");
							setWorkout("All");
							setQuery("");
						}}
						className="px-4 py-2 text-sm font-semibold text-[#11161D] border border-[#CBD3DE] rounded-lg hover:bg-[#EFF2F6] cursor-pointer"
					>
						Show All Partners
					</button>
				</div>
			) : (
				<div className="grid grid-cols-1 md:grid-cols-2 gap-5">
					{filtered.map((partner) => (
						<article
							key={partner.id}
							className="bg-white border border-[#E2E7EE] hover:border-[#CBD3DE] rounded-2xl p-6 flex flex-col justify-between gap-5 transition-colors"
						>
							<div className="space-y-4">
								<div className="flex items-start justify-between gap-4">
									<div className="flex items-center gap-3.5 min-w-0">
										<div
											aria-hidden="true"
											className="w-11 h-11 rounded-full bg-[#11161D] text-white font-semibold text-sm flex items-center justify-center shrink-0"
										>
											{partner.initials}
										</div>
										<div className="min-w-0">
											<h2 className="text-base font-semibold text-[#11161D] truncate">
												{partner.name}
											</h2>
											<p className="text-xs text-[#6C7886] flex items-center gap-1 truncate">
												<MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
												<span className="truncate">
													{partner.city} · {partner.neighborhood}
												</span>
											</p>
										</div>
									</div>

									<div className="text-right shrink-0">
										<p className="text-[11px] text-[#6C7886]">Goal Time</p>
										<p className="font-mono text-base font-semibold text-[#11161D] tabular-nums">
											{partner.goalTime}
										</p>
									</div>
								</div>

								{/* Clean unboxed stats row */}
								<div className="grid grid-cols-3 gap-3 py-3 border-y border-[#EFF2F6]">
									<div>
										<p className="text-[11px] text-[#6C7886]">Target Pace</p>
										<p className="font-mono text-sm font-semibold text-[#11161D] tabular-nums">
											{partner.pacePerMile}
										</p>
										<p className="font-mono text-[11px] text-[#6C7886] tabular-nums">
											{partner.pacePerKm}
										</p>
									</div>
									<div>
										<p className="text-[11px] text-[#6C7886]">Volume</p>
										<p className="font-mono text-sm font-semibold text-[#11161D] tabular-nums">
											{partner.weeklyMiles} mi/wk
										</p>
										<p className="text-[11px] text-[#6C7886] truncate">
											{partner.targetRace}
										</p>
									</div>
									<div>
										<p className="text-[11px] text-[#6C7886]">Schedule</p>
										<p className="text-xs font-medium text-[#11161D] leading-snug mt-0.5">
											{partner.availability}
										</p>
									</div>
								</div>

								<p className="text-sm text-[#35404E] leading-relaxed">
									{partner.bio}
								</p>

								<p className="text-xs text-[#6C7886]">
									Workouts:{" "}
									<span className="text-[#11161D] font-medium">
										{partner.preferredWorkouts.join(" · ")}
									</span>
								</p>
							</div>

							<div className="pt-2 flex items-center justify-between gap-3">
								<span className="text-xs text-[#4E5A68]">
									{partner.connected
										? "Invite sent · waiting on confirmation"
										: "Open for group long runs"}
								</span>
								<button
									type="button"
									aria-pressed={partner.connected}
									onClick={() => void onToggleConnect(partner.id)}
									className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
										partner.connected
											? "bg-[#EFF9F2] text-[#15803D] border border-[#15803D]/35 hover:bg-[#E1F4E7]"
											: "bg-[#11161D] text-white hover:bg-[#D9381E]"
									}`}
								>
									{partner.connected ? (
										<>
											<Check className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Request Sent</span>
										</>
									) : (
										<>
											<UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
											<span>Request Partner</span>
										</>
									)}
								</button>
							</div>
						</article>
					))}
				</div>
			)}
		</div>
	);
}
