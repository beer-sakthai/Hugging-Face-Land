import { useMemo, useState } from "react";
import {
	Area,
	AreaChart,
	CartesianGrid,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import {
	Award,
	BookmarkCheck,
	BookmarkPlus,
	LocateFixed,
	MapPin,
	Search,
} from "lucide-react";
import {
	CURATED_RACES,
	filterAndSortRaces,
	RUNNING_HUBS,
	type RaceDistance,
	type RaceWithProximity,
} from "../../lib/marathonEngine";
import { MARATHON_MEDIA } from "./mediaAssets";
import { ResilientMedia } from "./ResilientMedia";

interface NearbyRacesViewProps {
	rsvpRaceIds: string[];
	onToggleRsvp: (raceId: string) => Promise<void>;
}

const RADIUS_OPTIONS: Array<{ label: string; value: number | null }> = [
	{ label: "50 mi", value: 50 },
	{ label: "250 mi", value: 250 },
	{ label: "500 mi", value: 500 },
	{ label: "1,500 mi", value: 1500 },
	{ label: "Worldwide", value: null },
];

const DISTANCE_FILTERS: Array<RaceDistance | "All"> = [
	"All",
	"Full 26.2",
	"Half 13.1",
	"10K",
	"Trail",
];

export function NearbyRacesView({
	rsvpRaceIds,
	onToggleRsvp,
}: NearbyRacesViewProps) {
	const [origin, setOrigin] = useState<{
		label: string;
		lat: number;
		lng: number;
	}>({
		label: RUNNING_HUBS[0].label,
		lat: RUNNING_HUBS[0].lat,
		lng: RUNNING_HUBS[0].lng,
	});
	const [geoMessage, setGeoMessage] = useState<string | null>(null);
	const [locating, setLocating] = useState(false);

	const [maxRadiusMiles, setMaxRadiusMiles] = useState<number | null>(500);
	const [distanceFilter, setDistanceFilter] = useState<RaceDistance | "All">(
		"All",
	);
	const [bqOnly, setBqOnly] = useState(false);
	const [sortBy, setSortBy] = useState<"nearest" | "soonest" | "flattest">(
		"nearest",
	);
	const [query, setQuery] = useState("");
	const [selectedRaceId, setSelectedRaceId] = useState<string>("race-boston");

	const rsvpSet = useMemo(() => new Set(rsvpRaceIds), [rsvpRaceIds]);

	const matchedRaces = useMemo(
		() =>
			filterAndSortRaces(CURATED_RACES, origin, {
				maxRadiusMiles,
				distance: distanceFilter,
				bqOnly,
				query,
				sortBy,
			}),
		[origin, maxRadiusMiles, distanceFilter, bqOnly, query, sortBy],
	);

	const selectedRace: RaceWithProximity | null = useMemo(() => {
		if (matchedRaces.length === 0) return null;
		return (
			matchedRaces.find((r) => r.id === selectedRaceId) ?? matchedRaces[0]
		);
	}, [matchedRaces, selectedRaceId]);

	const handleUseMyLocation = () => {
		if (!("geolocation" in navigator)) {
			setGeoMessage(
				"Browser geolocation is unavailable here — select any running hub below to calculate distances.",
			);
			return;
		}
		setLocating(true);
		setGeoMessage(null);
		navigator.geolocation.getCurrentPosition(
			(pos) => {
				setOrigin({
					label: `Current Location (${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)})`,
					lat: pos.coords.latitude,
					lng: pos.coords.longitude,
				});
				setMaxRadiusMiles(1500);
				setLocating(false);
				setGeoMessage("Centered race distances on your current coordinates.");
			},
			() => {
				setLocating(false);
				setGeoMessage(
					"Location permission was not granted. Choose any city hub below to explore nearby races.",
				);
			},
			{ timeout: 5000 },
		);
	};

	const radarMaxDistance = useMemo(() => {
		if (maxRadiusMiles !== null) return maxRadiusMiles;
		const farthest = matchedRaces.reduce(
			(max, r) => Math.max(max, r.distanceMiles),
			100,
		);
		return Math.max(250, farthest);
	}, [maxRadiusMiles, matchedRaces]);

	return (
		<div className="space-y-8">
			{/* Top Editorial Intro Split */}
			<section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
				<div className="lg:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-7 sm:p-8 flex flex-col justify-between">
					<div className="space-y-3">
						<p className="text-xs font-medium text-[#D9381E]">
							Race Finder · Proximity &amp; Course Elevation Scouting
						</p>
						<h1 className="text-[clamp(1.85rem,3vw,2.65rem)] leading-tight font-semibold tracking-tight text-[#11161D]">
							Discover certified marathons and tune-up races near you.
						</h1>
						<p className="text-sm sm:text-base text-[#4E5A68] max-w-[58ch] leading-relaxed">
							Center on your live location or a running hub to sort races by
							exact distance, compare Boston Qualifier eligibility, and inspect
							mile-by-mile elevation profiles before you register.
						</p>
					</div>

					<div className="pt-6 mt-6 border-t border-[#EFF2F6] flex flex-wrap items-center justify-between gap-3">
						<div className="flex items-center gap-4 text-xs text-[#4E5A68]">
							<span>
								Origin:{" "}
								<strong className="text-[#11161D]">{origin.label}</strong>
							</span>
							<span aria-hidden="true">·</span>
							<span>
								<strong className="font-mono text-sm text-[#15803D] tabular-nums">
									{rsvpRaceIds.length}
								</strong>{" "}
								saved to calendar
							</span>
						</div>

						<button
							type="button"
							onClick={handleUseMyLocation}
							disabled={locating}
							className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D9381E] hover:bg-[#B82C16] disabled:opacity-60 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
						>
							<LocateFixed className="w-4 h-4" aria-hidden="true" />
							<span>{locating ? "Locating..." : "Use My Location"}</span>
						</button>
					</div>

					{geoMessage && (
						<p className="mt-3 text-xs text-[#4E5A68]" role="status">
							{geoMessage}
						</p>
					)}
				</div>

				<div className="lg:col-span-5">
					<ResilientMedia
						src={MARATHON_MEDIA.raceStart}
						alt="Marathon runners striding down a tree-lined city avenue lined with spectators"
						caption="Certified USATF & international courses · Flat PR loops to rolling classics"
						className="rounded-2xl border border-[#E2E7EE] aspect-[4/3] lg:aspect-auto lg:h-full min-h-[220px]"
					/>
				</div>
			</section>

			{/* Hub Selector & Filters */}
			<section
				aria-label="Location and race filters"
				className="bg-white border border-[#E2E7EE] rounded-2xl p-5 space-y-4"
			>
				<div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
					<div className="md:col-span-3">
						<label
							htmlFor="race-hub-select"
							className="block text-xs font-medium text-[#4E5A68] mb-1.5"
						>
							Center Hub
						</label>
						<select
							id="race-hub-select"
							value={
								RUNNING_HUBS.find((h) => h.label === origin.label)?.id ??
								"custom"
							}
							onChange={(e) => {
								const found = RUNNING_HUBS.find(
									(h) => h.id === e.target.value,
								);
								if (found) {
									setOrigin({
										label: found.label,
										lat: found.lat,
										lng: found.lng,
									});
									setGeoMessage(null);
								}
							}}
							className="w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
						>
							{!RUNNING_HUBS.some((h) => h.label === origin.label) && (
								<option value="custom">{origin.label}</option>
							)}
							{RUNNING_HUBS.map((hub) => (
								<option key={hub.id} value={hub.id}>
									{hub.label}
								</option>
							))}
						</select>
					</div>

					<div className="md:col-span-3">
						<label
							htmlFor="race-sort-select"
							className="block text-xs font-medium text-[#4E5A68] mb-1.5"
						>
							Sort Races By
						</label>
						<select
							id="race-sort-select"
							value={sortBy}
							onChange={(e) =>
								setSortBy(
									e.target.value as "nearest" | "soonest" | "flattest",
								)
							}
							className="w-full px-3 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
						>
							<option value="nearest">Nearest Distance</option>
							<option value="soonest">Soonest Race Date</option>
							<option value="flattest">Flattest Elevation Gain</option>
						</select>
					</div>

					<div className="md:col-span-4">
						<label
							htmlFor="race-search"
							className="block text-xs font-medium text-[#4E5A68] mb-1.5"
						>
							Search Race or City
						</label>
						<div className="relative">
							<Search
								className="w-4 h-4 text-[#6C7886] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
								aria-hidden="true"
							/>
							<input
								id="race-search"
								type="search"
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder="Boston, Chicago, downhill, trail..."
								className="w-full pl-9 pr-3.5 py-2 text-sm bg-[#F7F8FA] border border-[#CBD3DE] rounded-lg text-[#11161D] focus:outline-none focus:border-[#D9381E] focus:bg-white"
							/>
						</div>
					</div>

					<div className="md:col-span-2 flex items-center md:justify-end h-10">
						<label className="inline-flex items-center gap-2 text-xs font-semibold text-[#11161D] cursor-pointer whitespace-nowrap">
							<input
								type="checkbox"
								checked={bqOnly}
								onChange={(e) => setBqOnly(e.target.checked)}
								className="w-4 h-4 accent-[#D9381E]"
							/>
							<span>BQ Certified Only</span>
						</label>
					</div>
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#EFF2F6]">
					<div
						role="group"
						aria-label="Filter by search radius"
						className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F6] rounded-xl"
					>
						{RADIUS_OPTIONS.map((opt) => (
							<button
								key={opt.label}
								type="button"
								onClick={() => setMaxRadiusMiles(opt.value)}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									maxRadiusMiles === opt.value
										? "bg-white text-[#11161D] shadow-xs font-semibold"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								{opt.label}
							</button>
						))}
					</div>

					<div
						role="group"
						aria-label="Filter by race distance"
						className="flex flex-wrap items-center gap-1 p-1 bg-[#EFF2F6] rounded-xl"
					>
						{DISTANCE_FILTERS.map((dist) => (
							<button
								key={dist}
								type="button"
								onClick={() => setDistanceFilter(dist)}
								className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									distanceFilter === dist
										? "bg-white text-[#11161D] shadow-xs font-semibold"
										: "text-[#4E5A68] hover:text-[#11161D]"
								}`}
							>
								{dist}
							</button>
						))}
					</div>
				</div>
			</section>

			{/* Interactive Proximity Radar + Selected Course Elevation Profile */}
			{selectedRace && (
				<section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
					{/* Proximity Compass SVG */}
					<div className="lg:col-span-5 bg-white border border-[#E2E7EE] rounded-2xl p-6 flex flex-col justify-between">
						<div className="flex items-center justify-between gap-2 mb-3">
							<div>
								<h2 className="text-base font-semibold text-[#11161D]">
									Proximity Radar
								</h2>
								<p className="text-xs text-[#6C7886]">
									True bearing &amp; distance from {origin.label}
								</p>
							</div>
							<span className="font-mono text-xs text-[#4E5A68] tabular-nums">
								{matchedRaces.length} in range
							</span>
						</div>

						<div className="flex items-center justify-center py-2">
							<svg
								viewBox="0 0 320 320"
								className="w-full max-w-[300px] h-auto"
								role="img"
								aria-label={`Proximity map showing ${matchedRaces.length} races relative to ${origin.label}`}
							>
								{/* Concentric distance rings */}
								{[128, 86, 44].map((radius) => (
									<circle
										key={radius}
										cx="160"
										cy="160"
										r={radius}
										fill="none"
										stroke="#E2E7EE"
										strokeDasharray={radius === 128 ? undefined : "3 3"}
									/>
								))}
								{/* Cardinal crosshairs */}
								<line x1="160" y1="24" x2="160" y2="296" stroke="#EFF2F6" />
								<line x1="24" y1="160" x2="296" y2="160" stroke="#EFF2F6" />
								<text
									x="160"
									y="18"
									textAnchor="middle"
									fill="#6C7886"
									fontSize="10"
									fontFamily="JetBrains Mono, monospace"
								>
									N
								</text>
								<text
									x="160"
									y="312"
									textAnchor="middle"
									fill="#6C7886"
									fontSize="10"
									fontFamily="JetBrains Mono, monospace"
								>
									S
								</text>
								<text
									x="306"
									y="163"
									textAnchor="middle"
									fill="#6C7886"
									fontSize="10"
									fontFamily="JetBrains Mono, monospace"
								>
									E
								</text>
								<text
									x="14"
									y="163"
									textAnchor="middle"
									fill="#6C7886"
									fontSize="10"
									fontFamily="JetBrains Mono, monospace"
								>
									W
								</text>

								{/* Ring distance label */}
								<text
									x="166"
									y="42"
									fill="#6C7886"
									fontSize="9"
									fontFamily="JetBrains Mono, monospace"
								>
									{radarMaxDistance} mi
								</text>

								{/* Origin marker */}
								<circle cx="160" cy="160" r="5" fill="#11161D" />

								{/* Race plot pins */}
								{matchedRaces.map((race) => {
									const ratio = Math.min(
										1,
										race.distanceMiles / Math.max(1, radarMaxDistance),
									);
									const r = race.distanceMiles <= 10 ? 12 : 18 + ratio * 108;
									const rad = ((race.bearingDeg - 90) * Math.PI) / 180;
									const x = 160 + r * Math.cos(rad);
									const y = 160 + r * Math.sin(rad);
									const isSelected = race.id === selectedRace.id;
									return (
										<g
											key={race.id}
											onClick={() => setSelectedRaceId(race.id)}
											className="cursor-pointer"
										>
											{isSelected && (
												<circle
													cx={x}
													cy={y}
													r="11"
													fill="#D9381E"
													fillOpacity="0.18"
												/>
											)}
											<circle
												cx={x}
												cy={y}
												r={isSelected ? 6.5 : 5}
												fill={isSelected ? "#D9381E" : "#35404E"}
												stroke="#FFFFFF"
												strokeWidth="1.75"
											/>
											<title>
												{`${race.name} — ${race.distanceMiles} mi away`}
											</title>
										</g>
									);
								})}
							</svg>
						</div>

						<p className="text-xs text-[#4E5A68] text-center">
							Selected:{" "}
							<strong className="text-[#11161D]">{selectedRace.name}</strong>{" "}
							<span className="font-mono text-[#D9381E] tabular-nums">
								({selectedRace.distanceMiles} mi)
							</span>
						</p>
					</div>

					{/* Selected Race Elevation Profile */}
					<div className="lg:col-span-7 bg-white border border-[#E2E7EE] rounded-2xl p-6 flex flex-col justify-between gap-5">
						<div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
							<div className="space-y-1">
								<p className="text-xs text-[#6C7886]">
									<span className="font-medium text-[#D9381E]">
										{selectedRace.distance}
									</span>{" "}
									· {selectedRace.dateLabel} ·{" "}
									<span className="font-mono font-semibold text-[#11161D] tabular-nums">
										{selectedRace.distanceMiles} mi away
									</span>
								</p>
								<h2 className="text-xl font-semibold text-[#11161D]">
									{selectedRace.name}
								</h2>
								<p className="text-xs text-[#4E5A68]">
									{selectedRace.city}, {selectedRace.region} ·{" "}
									{selectedRace.courseProfileLabel} ·{" "}
									<span className="font-mono tabular-nums">
										+{selectedRace.elevationGainFt} ft gain
									</span>{" "}
									· {selectedRace.fieldSize}
								</p>
							</div>

							<button
								type="button"
								aria-pressed={rsvpSet.has(selectedRace.id)}
								onClick={() => void onToggleRsvp(selectedRace.id)}
								className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
									rsvpSet.has(selectedRace.id)
										? "bg-[#EFF9F2] text-[#15803D] border border-[#15803D]/35 hover:bg-[#E1F4E7]"
										: "bg-[#11161D] text-white hover:bg-[#D9381E]"
								}`}
							>
								{rsvpSet.has(selectedRace.id) ? (
									<>
										<BookmarkCheck className="w-4 h-4" aria-hidden="true" />
										<span>Saved to Calendar</span>
									</>
								) : (
									<>
										<BookmarkPlus className="w-4 h-4" aria-hidden="true" />
										<span>Save Race</span>
									</>
								)}
							</button>
						</div>

						<p className="text-sm text-[#35404E] leading-relaxed">
							{selectedRace.highlights}
						</p>

						<div className="w-full h-52">
							<ResponsiveContainer width="100%" height="100%">
								<AreaChart
									data={selectedRace.elevationProfile}
									margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
								>
									<defs>
										<linearGradient
											id="courseElevationGrad"
											x1="0"
											y1="0"
											x2="0"
											y2="1"
										>
											<stop
												offset="5%"
												stopColor="#D9381E"
												stopOpacity={0.28}
											/>
											<stop
												offset="95%"
												stopColor="#D9381E"
												stopOpacity={0.02}
											/>
										</linearGradient>
									</defs>
									<CartesianGrid
										strokeDasharray="3 3"
										stroke="#E2E7EE"
										vertical={false}
									/>
									<XAxis
										dataKey="mile"
										tickFormatter={(val) => `Mi ${val}`}
										tick={{ fill: "#6C7886", fontSize: 11 }}
										axisLine={{ stroke: "#E2E7EE" }}
										tickLine={false}
									/>
									<YAxis
										domain={["dataMin - 25", "dataMax + 25"]}
										tickFormatter={(val) => `${Math.round(Number(val))}ft`}
										tick={{ fill: "#6C7886", fontSize: 11 }}
										axisLine={false}
										tickLine={false}
										width={56}
									/>
									<Tooltip
										formatter={(value: unknown) => [`${value} ft`, "Elevation"]}
										labelFormatter={(label) => `Mile ${label}`}
										contentStyle={{
											backgroundColor: "#FFFFFF",
											border: "1px solid #CBD3DE",
											borderRadius: "8px",
											fontSize: "12px",
										}}
									/>
									<Area
										type="monotone"
										dataKey="elevationFt"
										stroke="#D9381E"
										strokeWidth={2}
										fill="url(#courseElevationGrad)"
									/>
								</AreaChart>
							</ResponsiveContainer>
						</div>

						<div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6C7886] pt-2 border-t border-[#EFF2F6]">
							<span className="inline-flex items-center gap-1.5">
								{selectedRace.bqCertified ? (
									<>
										<Award
											className="w-3.5 h-3.5 text-[#15803D]"
											aria-hidden="true"
										/>
										<span className="font-semibold text-[#15803D]">
											USATF / Boston Qualifier Certified
										</span>
									</>
								) : (
									<span>Tune-up &amp; regional distance event</span>
								)}
							</span>
							<span>
								Registration:{" "}
								<strong className="text-[#11161D]">
									{selectedRace.registrationStatus}
								</strong>
							</span>
						</div>
					</div>
				</section>
			)}

			{/* Nearby Race Directory List */}
			<section aria-labelledby="race-list-heading" className="space-y-4">
				<div className="flex items-center justify-between gap-4">
					<h2
						id="race-list-heading"
						className="text-xl font-semibold text-[#11161D]"
					>
						Races Near {origin.label}
					</h2>
					<span className="font-mono text-xs text-[#6C7886] tabular-nums">
						Showing {matchedRaces.length} of {CURATED_RACES.length} races
					</span>
				</div>

				{matchedRaces.length === 0 ? (
					<div className="bg-white border border-[#E2E7EE] rounded-2xl p-10 text-center space-y-3">
						<p className="text-base font-semibold text-[#11161D]">
							No races found within {maxRadiusMiles} miles of {origin.label}.
						</p>
						<p className="text-sm text-[#4E5A68]">
							Expand your radius to 1,500 miles or Worldwide to discover major marathons.
						</p>
						<button
							type="button"
							onClick={() => {
								setMaxRadiusMiles(null);
								setDistanceFilter("All");
								setBqOnly(false);
								setQuery("");
							}}
							className="px-4 py-2 text-sm font-semibold text-[#11161D] border border-[#CBD3DE] rounded-lg hover:bg-[#EFF2F6] cursor-pointer"
						>
							Show Worldwide Calendar
						</button>
					</div>
				) : (
					<div className="bg-white border border-[#E2E7EE] rounded-2xl divide-y divide-[#E2E7EE]">
						{matchedRaces.map((race) => {
							const isSelected = selectedRace?.id === race.id;
							const isSaved = rsvpSet.has(race.id);
							return (
								<div
									key={race.id}
									className={`p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
										isSelected ? "bg-[#FDF8F7]" : "hover:bg-[#F7F8FA]"
									}`}
								>
									<div className="space-y-1.5 min-w-0">
										<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#6C7886]">
											<span className="font-mono font-semibold text-[#D9381E] tabular-nums">
												{race.distanceMiles === 0
													? "In your city"
													: `${race.distanceMiles} mi away`}
											</span>
											<span aria-hidden="true">·</span>
											<span className="font-semibold text-[#11161D]">
												{race.distance}
											</span>
											<span aria-hidden="true">·</span>
											<span>{race.dateLabel}</span>
											{race.bqCertified && (
												<>
													<span aria-hidden="true">·</span>
													<span className="font-semibold text-[#15803D]">
														BQ Certified
													</span>
												</>
											)}
										</div>

										<h3 className="text-base font-semibold text-[#11161D]">
											{race.name}
										</h3>

										<p className="text-xs text-[#4E5A68] flex flex-wrap items-center gap-x-2 gap-y-1">
											<span className="inline-flex items-center gap-1">
												<MapPin className="w-3.5 h-3.5 text-[#6C7886]" aria-hidden="true" />
												{race.city}, {race.region}, {race.country}
											</span>
											<span aria-hidden="true">·</span>
											<span className="font-mono tabular-nums">
												+{race.elevationGainFt} ft ({race.courseProfileLabel})
											</span>
											<span aria-hidden="true">·</span>
											<span>{race.registrationStatus}</span>
										</p>
									</div>

									<div className="flex items-center gap-2.5 shrink-0">
										<button
											type="button"
											onClick={() => setSelectedRaceId(race.id)}
											className={`px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
												isSelected
													? "border-[#D9381E] text-[#D9381E] bg-white"
													: "border-[#CBD3DE] text-[#11161D] bg-white hover:bg-[#EFF2F6]"
											}`}
										>
											{isSelected ? "Viewing Profile" : "Course Profile"}
										</button>

										<button
											type="button"
											aria-pressed={isSaved}
											onClick={() => void onToggleRsvp(race.id)}
											className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
												isSaved
													? "bg-[#EFF9F2] text-[#15803D] border border-[#15803D]/35 hover:bg-[#E1F4E7]"
													: "bg-[#11161D] text-white hover:bg-[#D9381E]"
											}`}
										>
											{isSaved ? (
												<>
													<BookmarkCheck className="w-3.5 h-3.5" aria-hidden="true" />
													<span>Saved</span>
												</>
											) : (
												<>
													<BookmarkPlus className="w-3.5 h-3.5" aria-hidden="true" />
													<span>Save Race</span>
												</>
											)}
										</button>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</section>
		</div>
	);
}
