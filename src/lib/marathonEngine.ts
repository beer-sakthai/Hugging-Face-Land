export type MarathonSection = "community" | "partners" | "training" | "races";

export type CommunityCategory =
	| "Race Reports"
	| "Fueling & Hydration"
	| "Pacing & Tempo"
	| "Injury & Recovery"
	| "Gear";

export interface CommunityReply {
	id: string;
	author: string;
	city: string;
	createdAt: string;
	body: string;
}

export interface CommunityPost {
	id: string;
	author: string;
	city: string;
	goalLabel: string;
	category: CommunityCategory;
	title: string;
	body: string;
	createdAt: string;
	kudos: number;
	kudosGiven: boolean;
	replies: CommunityReply[];
}

export type RunWorkoutType =
	| "Long Run"
	| "Track Intervals"
	| "Tempo"
	| "Easy Shakeout";

export type PaceBracket =
	| "all"
	| "sub-300"
	| "300-330"
	| "330-400"
	| "400-plus";

export interface RunningPartner {
	id: string;
	name: string;
	initials: string;
	city: string;
	neighborhood: string;
	targetRace: string;
	goalTime: string;
	goalMinutesTotal: number;
	pacePerMile: string;
	pacePerKm: string;
	weeklyMiles: number;
	preferredWorkouts: RunWorkoutType[];
	availability: string;
	bio: string;
	connected: boolean;
}

export type TrainingPlanId =
	| "first-marathon"
	| "sub-400"
	| "sub-330"
	| "sub-300-bq";

export interface TrainingWeek {
	week: number;
	phase: "Base" | "Build" | "Peak" | "Taper";
	totalMiles: number;
	keyMidweek: string;
	tempoSession: string;
	longRun: string;
	coachNote: string;
}

export interface TrainingPlan {
	id: TrainingPlanId;
	name: string;
	audience: string;
	peakMileage: number;
	daysPerWeek: number;
	summary: string;
	weeks: TrainingWeek[];
}

export interface CoachingArticle {
	id: string;
	topic: string;
	readMinutes: number;
	title: string;
	summary: string;
	keyTakeaways: string[];
	protocol: string;
}

export type RaceDistance = "Full 26.2" | "Half 13.1" | "10K" | "Trail";

export interface CoursePoint {
	mile: number;
	elevationFt: number;
}

export interface RaceEvent {
	id: string;
	name: string;
	city: string;
	region: string;
	country: string;
	lat: number;
	lng: number;
	dateIso: string;
	dateLabel: string;
	distance: RaceDistance;
	elevationGainFt: number;
	courseProfileLabel: "Flat & Fast" | "Net Downhill" | "Rolling" | "Hilly";
	bqCertified: boolean;
	fieldSize: string;
	registrationStatus: "Open" | "Waitlist" | "Lottery Open";
	surface: "Road" | "Trail";
	highlights: string;
	elevationProfile: CoursePoint[];
}

export interface RaceWithProximity extends RaceEvent {
	distanceMiles: number;
	bearingDeg: number;
}

export interface RunningHub {
	id: string;
	label: string;
	city: string;
	lat: number;
	lng: number;
}

export interface MarathonStatePayload {
	posts: CommunityPost[];
	partners: RunningPartner[];
	completedWeeksByPlan: Record<TrainingPlanId, number[]>;
	rsvpRaceIds: string[];
}

export interface PaceZone {
	id: string;
	name: string;
	purpose: string;
	percentEffort: string;
	minPerMileSec: number;
	maxPerMileSec: number;
	minPerKmSec: number;
	maxPerKmSec: number;
}

export interface PaceCalculationResult {
	goalTotalSeconds: number;
	goalFormatted: string;
	pacePerMileSec: number;
	pacePerKmSec: number;
	pacePerMileLabel: string;
	pacePerKmLabel: string;
	splits: Array<{
		label: string;
		distanceMiles: number;
		elapsedFormatted: string;
	}>;
	zones: PaceZone[];
}

export interface FuelingPlanResult {
	raceHours: number;
	carbsPerHourGrams: number;
	totalCarbsGrams: number;
	gelsNeeded: number;
	gelIntervalMinutes: number;
	fluidMlPerHour: number;
	sodiumMgPerHour: number;
	milestones: Array<{
		mile: string;
		timing: string;
		action: string;
	}>;
}

export const MARATHON_MILES = 26.2188;
export const MARATHON_KM = 42.195;

export const COMMUNITY_CATEGORIES: CommunityCategory[] = [
	"Race Reports",
	"Fueling & Hydration",
	"Pacing & Tempo",
	"Injury & Recovery",
	"Gear",
];

export const RUNNING_HUBS: RunningHub[] = [
	{ id: "boston", label: "Boston, MA", city: "Boston", lat: 42.3601, lng: -71.0589 },
	{ id: "nyc", label: "New York, NY", city: "New York", lat: 40.7128, lng: -74.006 },
	{ id: "chicago", label: "Chicago, IL", city: "Chicago", lat: 41.8781, lng: -87.6298 },
	{ id: "sf", label: "San Francisco, CA", city: "San Francisco", lat: 37.7749, lng: -122.4194 },
	{ id: "seattle", label: "Seattle, WA", city: "Seattle", lat: 47.6062, lng: -122.3321 },
	{ id: "austin", label: "Austin, TX", city: "Austin", lat: 30.2672, lng: -97.7431 },
	{ id: "denver", label: "Denver, CO", city: "Denver", lat: 39.7392, lng: -104.9903 },
	{ id: "dc", label: "Washington, DC", city: "Washington", lat: 38.9072, lng: -77.0369 },
	{ id: "london", label: "London, UK", city: "London", lat: 51.5072, lng: -0.1276 },
	{ id: "berlin", label: "Berlin, DE", city: "Berlin", lat: 52.52, lng: 13.405 },
];

export const INITIAL_COMMUNITY_POSTS: CommunityPost[] = [
	{
		id: "post-1",
		author: "Hannah Lindqvist",
		city: "Boston, MA",
		goalLabel: "3:18 Marathon",
		category: "Race Reports",
		title: "Negative split by 2:14 on a windy morning — what finally clicked at Mile 20",
		body: "Held back 8 seconds per mile through Heartbreak and the first half even though my legs felt fresh. Taking 75g carbs/hr starting at minute 25 instead of waiting until Mile 8 completely erased the late-race fade I hit last autumn.",
		createdAt: "2h ago",
		kudos: 34,
		kudosGiven: false,
		replies: [
			{
				id: "rep-101",
				author: "Marcus Okafor",
				city: "Chicago, IL",
				createdAt: "1h ago",
				body: "Starting fueling at minute 25 is a game changer. Did you mix isotonic gels with course electrolyte cups or carry a handheld?",
			},
			{
				id: "rep-102",
				author: "Hannah Lindqvist",
				city: "Boston, MA",
				createdAt: "42m ago",
				body: "Carried six 25g hydrogel packets in half-tight pockets and took plain water at every second aid station.",
			},
		],
	},
	{
		id: "post-2",
		author: "Devon Patel",
		city: "San Francisco, CA",
		goalLabel: "First 26.2 · Sub-4:00",
		category: "Fueling & Hydration",
		title: "Gut-training progression from 45g to 75g carbs/hr during 18-mile long runs",
		body: "I used to get side stitches after my third gel. Over the past five Sundays I bumped intake by 10g per hour every two weeks using a 1:0.8 glucose-to-fructose blend and practicing at marathon effort during the final 4 miles.",
		createdAt: "5h ago",
		kudos: 22,
		kudosGiven: false,
		replies: [
			{
				id: "rep-103",
				author: "Claire Beaumont",
				city: "Seattle, WA",
				createdAt: "3h ago",
				body: "Practicing gels specifically during MP finish miles matters so much — stomach emptying changes once heart rate drifts into Zone 3.",
			},
		],
	},
	{
		id: "post-3",
		author: "Tomasz Zielinski",
		city: "Chicago, IL",
		goalLabel: "2:56 BQ",
		category: "Pacing & Tempo",
		title: "Best peak-week workout: 2 x 5 miles at Marathon Pace inside an 18-mile run",
		body: "Ran this along the Lakefront Trail with a 1-mile float recovery between reps. Much better confidence builder than racing a full 20-miler too fast and leaving your marathon in training.",
		createdAt: "9h ago",
		kudos: 41,
		kudosGiven: false,
		replies: [
			{
				id: "rep-104",
				author: "Elena Ramirez",
				city: "Austin, TX",
				createdAt: "6h ago",
				body: "How fast do you run the float mile between the 5-mile blocks? Keeping it around MP + 45 sec?",
			},
		],
	},
	{
		id: "post-4",
		author: "Keiko Watanabe",
		city: "Seattle, WA",
		goalLabel: "3:42 Marathon",
		category: "Injury & Recovery",
		title: "Two-day-a-week heavy calf raises solved my recurring Mile-16 soleus tightness",
		body: "After dealing with nagging lower-calf stiffness every build above 45 mpw, my sports PT switched me from high-rep bodyweight hops to 3x8 seated and straight-leg weighted calf raises on easy-run afternoons.",
		createdAt: "1d ago",
		kudos: 29,
		kudosGiven: false,
		replies: [],
	},
	{
		id: "post-5",
		author: "Jordan Brooks",
		city: "New York, NY",
		goalLabel: "3:28 Marathon",
		category: "Gear",
		title: "300-mile shoe rotation check: super-trainer vs plated racer for marathon-pace blocks",
		body: "Saving the carbon racer for just two dress-rehearsal workouts and race day kept my ankles noticeably fresher during peak 55-mile weeks. Curious how many miles everyone puts on race shoes beforehand.",
		createdAt: "1d ago",
		kudos: 18,
		kudosGiven: false,
		replies: [
			{
				id: "rep-105",
				author: "Samir Haddad",
				city: "Denver, CO",
				createdAt: "20h ago",
				body: "Usually 20–30 miles total: one 10K tempo and one 14-mile long run with MP miles to make sure there is zero heel rub.",
			},
		],
	},
];

export const INITIAL_RUNNING_PARTNERS: RunningPartner[] = [
	{
		id: "partner-1",
		name: "Maya Chen",
		initials: "MC",
		city: "Boston, MA",
		neighborhood: "Charles River Esplanade",
		targetRace: "Boston Marathon",
		goalTime: "3:15:00",
		goalMinutesTotal: 195,
		pacePerMile: "7:26 /mi",
		pacePerKm: "4:37 /km",
		weeklyMiles: 56,
		preferredWorkouts: ["Long Run", "Tempo"],
		availability: "Sat 6:30 AM · Wed 6:00 AM",
		bio: "Building toward a negative split in April. Love steady 16–20 mile river loops with the final 4 miles locked at marathon pace.",
		connected: false,
	},
	{
		id: "partner-2",
		name: "David Morales",
		initials: "DM",
		city: "New York, NY",
		neighborhood: "Central Park Reservoir",
		targetRace: "New York City Marathon",
		goalTime: "3:45:00",
		goalMinutesTotal: 225,
		pacePerMile: "8:35 /mi",
		pacePerKm: "5:20 /km",
		weeklyMiles: 44,
		preferredWorkouts: ["Long Run", "Easy Shakeout"],
		availability: "Sun 7:00 AM · Tue 6:30 PM",
		bio: "Consistent 8:30–8:45 long runs around the park and Hudson River Greenway. Always up for post-run coffee and pacing company.",
		connected: false,
	},
	{
		id: "partner-3",
		name: "Amina Al-Mansoor",
		initials: "AA",
		city: "Chicago, IL",
		neighborhood: "Lakefront Trail North",
		targetRace: "Chicago Marathon",
		goalTime: "2:55:00",
		goalMinutesTotal: 175,
		pacePerMile: "6:40 /mi",
		pacePerKm: "4:09 /km",
		weeklyMiles: 68,
		preferredWorkouts: ["Track Intervals", "Tempo", "Long Run"],
		availability: "Tue 6:00 AM · Sat 6:15 AM",
		bio: "Looking for 2–3 reliable teammates to share wind-breaking duties on Lakefront 10-mile tempos and Tuesday 1K repeats.",
		connected: false,
	},
	{
		id: "partner-4",
		name: "Liam O'Sullivan",
		initials: "LO",
		city: "San Francisco, CA",
		neighborhood: "Golden Gate Park & Presidio",
		targetRace: "California International Marathon",
		goalTime: "3:25:00",
		goalMinutesTotal: 205,
		pacePerMile: "7:49 /mi",
		pacePerKm: "4:52 /km",
		weeklyMiles: 50,
		preferredWorkouts: ["Long Run", "Tempo"],
		availability: "Sat 7:00 AM · Thu 6:15 AM",
		bio: "Prepping for CIM rolling hills. Running Polo Fields loops and Marin Headlands fire roads for aerobic strength.",
		connected: false,
	},
	{
		id: "partner-5",
		name: "Rachel Novak",
		initials: "RN",
		city: "Seattle, WA",
		neighborhood: "Green Lake & Burke-Gilman",
		targetRace: "Seattle Marathon",
		goalTime: "4:10:00",
		goalMinutesTotal: 250,
		pacePerMile: "9:32 /mi",
		pacePerKm: "5:56 /km",
		weeklyMiles: 36,
		preferredWorkouts: ["Long Run", "Easy Shakeout"],
		availability: "Sun 7:30 AM · Wed 5:45 PM",
		bio: "Training for my second full marathon and aiming to finish strong with zero walk breaks. Rain-or-shine Green Lake crew.",
		connected: false,
	},
	{
		id: "partner-6",
		name: "Carlos Vega",
		initials: "CV",
		city: "Austin, TX",
		neighborhood: "Lady Bird Lake Trail",
		targetRace: "Austin Marathon",
		goalTime: "3:08:00",
		goalMinutesTotal: 188,
		pacePerMile: "7:10 /mi",
		pacePerKm: "4:27 /km",
		weeklyMiles: 58,
		preferredWorkouts: ["Track Intervals", "Long Run"],
		availability: "Sat 5:45 AM · Tue 6:00 AM",
		bio: "Early-morning heat beater. Doing 10-mile loops on the gravel trail before sunrise and 800m repeats at Yellow Jacket Track.",
		connected: false,
	},
	{
		id: "partner-7",
		name: "Priya Nair",
		initials: "PN",
		city: "Denver, CO",
		neighborhood: "Wash Park & Cherry Creek",
		targetRace: "Colfax Marathon",
		goalTime: "3:55:00",
		goalMinutesTotal: 235,
		pacePerMile: "8:58 /mi",
		pacePerKm: "5:34 /km",
		weeklyMiles: 40,
		preferredWorkouts: ["Long Run", "Tempo", "Easy Shakeout"],
		availability: "Sat 7:00 AM · Thu 6:00 PM",
		bio: "Chasing my first sub-4:00 at altitude. Strict conversational pace on easy days so weekend progression runs feel crisp.",
		connected: false,
	},
	{
		id: "partner-8",
		name: "Oliver Grant",
		initials: "OG",
		city: "London, UK",
		neighborhood: "Battersea Park & Thames Path",
		targetRace: "London Marathon",
		goalTime: "2:58:00",
		goalMinutesTotal: 178,
		pacePerMile: "6:47 /mi",
		pacePerKm: "4:13 /km",
		weeklyMiles: 64,
		preferredWorkouts: ["Track Intervals", "Tempo"],
		availability: "Wed 6:30 AM · Sun 7:30 AM",
		bio: "Chasing a sub-3 London Good For Age mark. Battersea flat loops for threshold work and Richmond Park trails on Sundays.",
		connected: false,
	},
];

export const TRAINING_PLANS: TrainingPlan[] = [
	{
		id: "first-marathon",
		name: "First Marathon — Finish Strong",
		audience: "First-time marathoners targeting a healthy, confident 26.2 finish",
		peakMileage: 40,
		daysPerWeek: 4,
		summary:
			"Prioritizes aerobic durability, gradual Sunday long-run progression up to 20 miles, and practiced race-day fueling without burnout.",
		weeks: [
			{ week: 1, phase: "Base", totalMiles: 22, keyMidweek: "4 mi Easy + 4x20s Strides", tempoSession: "5 mi Aerobic Steady", longRun: "9 mi Conversational", coachNote: "Keep every mile at full-sentence conversational effort." },
			{ week: 2, phase: "Base", totalMiles: 24, keyMidweek: "4 mi Easy", tempoSession: "5 mi with 2 mi steady", longRun: "10 mi Easy", coachNote: "Focus on consistent cadence (170–180 spm) and relaxed shoulders." },
			{ week: 3, phase: "Base", totalMiles: 26, keyMidweek: "5 mi Easy + Strides", tempoSession: "5 mi Easy", longRun: "12 mi Easy", coachNote: "Introduce 1 energy gel at minute 40 to begin gut adaptation." },
			{ week: 4, phase: "Base", totalMiles: 22, keyMidweek: "4 mi Recovery", tempoSession: "4 mi Easy", longRun: "9 mi Cutback", coachNote: "Recovery week: let tendons and connective tissue absorb base mileage." },
			{ week: 5, phase: "Build", totalMiles: 28, keyMidweek: "5 mi Easy", tempoSession: "6 mi w/ 2 mi at Goal MP", longRun: "13 mi Easy", coachNote: "Dial in what Goal Marathon Pace actually feels like when fresh." },
			{ week: 6, phase: "Build", totalMiles: 31, keyMidweek: "5 mi Easy + Hills", tempoSession: "6 mi Steady", longRun: "15 mi Easy", coachNote: "Take fluids every 25 minutes on runs over 90 minutes." },
			{ week: 7, phase: "Build", totalMiles: 33, keyMidweek: "6 mi Easy", tempoSession: "7 mi w/ 3 mi at Goal MP", longRun: "16 mi Easy", coachNote: "Test your race-day socks, shorts, and anti-chafe routine." },
			{ week: 8, phase: "Build", totalMiles: 26, keyMidweek: "4 mi Recovery", tempoSession: "5 mi Easy", longRun: "12 mi Cutback", coachNote: "Mid-block consolidation week. Prioritize 8+ hours of sleep." },
			{ week: 9, phase: "Build", totalMiles: 35, keyMidweek: "6 mi Easy", tempoSession: "7 mi w/ 3 mi Tempo", longRun: "17 mi w/ last 2 mi MP", coachNote: "Practice locking into rhythm on slightly tired legs." },
			{ week: 10, phase: "Peak", totalMiles: 37, keyMidweek: "6 mi Easy + Strides", tempoSession: "8 mi w/ 4 mi Goal MP", longRun: "18 mi (Fuel every 30m)", coachNote: "Full nutrition dress rehearsal: 60g carbs/hr target." },
			{ week: 11, phase: "Peak", totalMiles: 34, keyMidweek: "5 mi Easy", tempoSession: "7 mi Steady", longRun: "15 mi Cutback", coachNote: "Brief freshen-up before the single longest run of the cycle." },
			{ week: 12, phase: "Peak", totalMiles: 40, keyMidweek: "6 mi Easy", tempoSession: "8 mi w/ 4 mi Goal MP", longRun: "20 mi Peak Long Run", coachNote: "Do not race the 20-miler; finish knowing you had 2 more miles in reserve." },
			{ week: 13, phase: "Peak", totalMiles: 36, keyMidweek: "6 mi Easy", tempoSession: "7 mi w/ 4 mi Goal MP", longRun: "16 mi Final Long Run", coachNote: "Lock in your race-morning breakfast timing." },
			{ week: 14, phase: "Taper", totalMiles: 28, keyMidweek: "5 mi Easy + Strides", tempoSession: "6 mi w/ 3 mi Goal MP", longRun: "12 mi Relaxed", coachNote: "Taper begins: cut volume 25%, keep brief touches of marathon pace." },
			{ week: 15, phase: "Taper", totalMiles: 20, keyMidweek: "4 mi Easy", tempoSession: "5 mi w/ 2 mi Goal MP", longRun: "8 mi Easy", coachNote: "Legs may feel strangely heavy — normal taper glycogen storage." },
			{ week: 16, phase: "Taper", totalMiles: 36, keyMidweek: "3 mi Easy + 4 Strides", tempoSession: "2 mi Shakeout (Day -1)", longRun: "26.2 mi RACE DAY", coachNote: "Start conservatively through Mile 10; execute your fueling clock." },
		],
	},
	{
		id: "sub-400",
		name: "Sub-4:00 Builder (9:09/mi)",
		audience: "Runners with 1+ half marathon looking to break the 4-hour barrier",
		peakMileage: 48,
		daysPerWeek: 5,
		summary:
			"Combines weekly lactate-threshold tempos and structured marathon-pace long-run finishes to build sustainable 9:05–9:09/mi economy.",
		weeks: [
			{ week: 1, phase: "Base", totalMiles: 30, keyMidweek: "6 mi Easy + 6 Strides", tempoSession: "6 mi w/ 2 mi Threshold", longRun: "11 mi Easy", coachNote: "Keep easy mileage strictly slower than 10:00/mi." },
			{ week: 2, phase: "Base", totalMiles: 33, keyMidweek: "6 mi Easy", tempoSession: "7 mi w/ 3 mi at 9:05/mi", longRun: "12 mi Easy", coachNote: "Check posture late in midweek runs as fatigue builds." },
			{ week: 3, phase: "Base", totalMiles: 36, keyMidweek: "6x800m @ 5K effort", tempoSession: "7 mi Steady", longRun: "14 mi Easy", coachNote: "Controlled track intervals — never sprint the first two reps." },
			{ week: 4, phase: "Base", totalMiles: 29, keyMidweek: "5 mi Easy", tempoSession: "6 mi Easy", longRun: "11 mi Cutback", coachNote: "Absorb the first block and check shoe midsole wear." },
			{ week: 5, phase: "Build", totalMiles: 38, keyMidweek: "7 mi Easy", tempoSession: "8 mi w/ 3 mi Threshold", longRun: "15 mi w/ 3 mi MP", coachNote: "Transition cleanly into 9:05/mi for the final 3 miles." },
			{ week: 6, phase: "Build", totalMiles: 41, keyMidweek: "5x1000m @ 10K effort", tempoSession: "8 mi Steady", longRun: "16 mi Easy", coachNote: "Practice taking hydration on the move without stopping." },
			{ week: 7, phase: "Build", totalMiles: 43, keyMidweek: "7 mi Easy", tempoSession: "9 mi w/ 4 mi Threshold", longRun: "17 mi w/ 4 mi MP", coachNote: "Target 65g carbs/hr throughout the 17-mile run." },
			{ week: 8, phase: "Build", totalMiles: 34, keyMidweek: "5 mi Recovery", tempoSession: "7 mi Easy", longRun: "13 mi Cutback", coachNote: "Optional Half Marathon tune-up race (target ~1:52–1:54)." },
			{ week: 9, phase: "Build", totalMiles: 44, keyMidweek: "6x1000m @ Threshold", tempoSession: "9 mi Steady", longRun: "18 mi Easy", coachNote: "Keep effort smooth on hills; run by effort, not split." },
			{ week: 10, phase: "Peak", totalMiles: 46, keyMidweek: "7 mi Easy + Strides", tempoSession: "9 mi w/ 5 mi MP", longRun: "19 mi w/ 6 mi MP", coachNote: "Key confidence session: lock in 9:05/mi from Mile 13 to 19." },
			{ week: 11, phase: "Peak", totalMiles: 38, keyMidweek: "6 mi Easy", tempoSession: "8 mi Easy", longRun: "14 mi Cutback", coachNote: "Deload before peak 20-mile week." },
			{ week: 12, phase: "Peak", totalMiles: 48, keyMidweek: "8 mi Easy", tempoSession: "10 mi w/ 4 mi Threshold", longRun: "20 mi w/ 5 mi MP", coachNote: "Peak volume week. Prioritize protein and carb recovery within 45 min." },
			{ week: 13, phase: "Peak", totalMiles: 42, keyMidweek: "6x800m @ 10K effort", tempoSession: "8 mi w/ 4 mi MP", longRun: "16 mi Steady", coachNote: "Last substantial weekend stimulus." },
			{ week: 14, phase: "Taper", totalMiles: 34, keyMidweek: "6 mi Easy + Strides", tempoSession: "7 mi w/ 3 mi MP", longRun: "12 mi Easy", coachNote: "Drop total volume 25–30%, maintain leg turnover." },
			{ week: 15, phase: "Taper", totalMiles: 24, keyMidweek: "4 mi Easy", tempoSession: "6 mi w/ 2 mi MP", longRun: "9 mi Easy", coachNote: "Avoid testing any new shoes, gels, or heavy strength lifts." },
			{ week: 16, phase: "Taper", totalMiles: 38, keyMidweek: "4 mi w/ 1 mi MP", tempoSession: "2 mi Shakeout", longRun: "26.2 mi RACE DAY", coachNote: "Pass Half in 1:59:30–2:00:00 and hunt a negative split home." },
		],
	},
	{
		id: "sub-330",
		name: "Sub-3:30 Performance (8:00/mi)",
		audience: "Experienced marathoners targeting 7:55–8:00/mi race execution",
		peakMileage: 56,
		daysPerWeek: 5,
		summary:
			"Features midweek medium-long runs (10–13 mi), sustained lactate threshold cruise intervals, and marathon-pace long-run blocks.",
		weeks: [
			{ week: 1, phase: "Base", totalMiles: 38, keyMidweek: "8 mi Easy + Strides", tempoSession: "8 mi w/ 3 mi @ 7:30", longRun: "13 mi Easy", coachNote: "Establish rhythmic breathing on midweek medium-long miles." },
			{ week: 2, phase: "Base", totalMiles: 41, keyMidweek: "9 mi Aerobic", tempoSession: "8 mi w/ 4 mi @ 8:00", longRun: "14 mi Easy", coachNote: "Build aerobic volume while keeping easy runs near 8:55–9:15/mi." },
			{ week: 3, phase: "Base", totalMiles: 44, keyMidweek: "5x1200m @ 7:05/mi", tempoSession: "10 mi Medium-Long", longRun: "15 mi Steady", coachNote: "90-second jog recoveries between 1200s." },
			{ week: 4, phase: "Base", totalMiles: 36, keyMidweek: "6 mi Easy", tempoSession: "8 mi Easy", longRun: "12 mi Cutback", coachNote: "Recovery week before threshold volume increases." },
			{ week: 5, phase: "Build", totalMiles: 46, keyMidweek: "10 mi Medium-Long", tempoSession: "9 mi w/ 4 mi Threshold", longRun: "16 mi w/ 5 mi MP", coachNote: "Practice fueling 70g carbs/hr during the MP block." },
			{ week: 6, phase: "Build", totalMiles: 49, keyMidweek: "6x1000m @ 6:55/mi", tempoSession: "11 mi Medium-Long", longRun: "17 mi Steady", coachNote: "Maintain tall hips on the last two 1K repeats." },
			{ week: 7, phase: "Build", totalMiles: 52, keyMidweek: "11 mi Medium-Long", tempoSession: "9 mi w/ 5 mi Threshold", longRun: "18 mi w/ 6 mi MP", coachNote: "Even splits at 7:58/mi — resist racing faster than 7:50." },
			{ week: 8, phase: "Build", totalMiles: 42, keyMidweek: "7 mi Easy", tempoSession: "8 mi Easy", longRun: "13.1 mi Tune-Up Half", coachNote: "Target 1:37–1:39 Half Marathon to validate 3:30 fitness." },
			{ week: 9, phase: "Build", totalMiles: 52, keyMidweek: "4x2 mi @ 7:30/mi", tempoSession: "11 mi Medium-Long", longRun: "18 mi Easy", coachNote: "Cruise intervals teach lactate clearance at strong aerobic speed." },
			{ week: 10, phase: "Peak", totalMiles: 54, keyMidweek: "12 mi Medium-Long", tempoSession: "10 mi w/ 6 mi MP", longRun: "20 mi w/ 8 mi MP", coachNote: "Signature workout: 2x4 mi @ 7:58/mi inside 20 miles." },
			{ week: 11, phase: "Peak", totalMiles: 45, keyMidweek: "8 mi Easy", tempoSession: "9 mi Easy", longRun: "15 mi Cutback", coachNote: "Freshen up legs before peak 56-mile week." },
			{ week: 12, phase: "Peak", totalMiles: 56, keyMidweek: "12 mi Medium-Long", tempoSession: "10 mi w/ 5 mi Threshold", longRun: "20 mi Progression", coachNote: "Final 6 miles descend from 8:15 down to 7:52/mi." },
			{ week: 13, phase: "Peak", totalMiles: 50, keyMidweek: "6x1000m @ 7:05/mi", tempoSession: "10 mi w/ 5 mi MP", longRun: "17 mi Steady", coachNote: "Wear race shoes for the 10-mile MP workout to confirm fit." },
			{ week: 14, phase: "Taper", totalMiles: 40, keyMidweek: "8 mi Easy + Strides", tempoSession: "8 mi w/ 3 mi MP", longRun: "13 mi Easy", coachNote: "Preserve sharpness while shedding cumulative fatigue." },
			{ week: 15, phase: "Taper", totalMiles: 28, keyMidweek: "6 mi Easy", tempoSession: "6 mi w/ 2 mi MP", longRun: "10 mi Easy", coachNote: "Begin increasing carbohydrate share of meals 3 days before race." },
			{ week: 16, phase: "Taper", totalMiles: 41, keyMidweek: "5 mi w/ 2 mi MP", tempoSession: "3 mi Shakeout", longRun: "26.2 mi RACE DAY", coachNote: "Controlled 1:44:45 first half, calm cadence through Mile 22." },
		],
	},
	{
		id: "sub-300-bq",
		name: "Sub-3:00 Boston Qualifier (6:51/mi)",
		audience: "Competitive runners chasing a sub-3:00 or BQ buffer",
		peakMileage: 70,
		daysPerWeek: 6,
		summary:
			"High-aerobic 6-day architecture pairing 14-mile midweek runs, 10K/Threshold combo sessions, and 22-mile marathon-specific long runs.",
		weeks: [
			{ week: 1, phase: "Base", totalMiles: 50, keyMidweek: "11 mi Medium-Long", tempoSession: "9 mi w/ 4 mi @ 6:28", longRun: "16 mi Steady", coachNote: "Aerobic consistency wins sub-3: keep recovery days truly easy (7:55+)." },
			{ week: 2, phase: "Base", totalMiles: 54, keyMidweek: "12 mi Medium-Long", tempoSession: "10 mi w/ 5 mi MP", longRun: "17 mi Easy", coachNote: "Dial in 6:50/mi rhythm on flat terrain." },
			{ week: 3, phase: "Base", totalMiles: 58, keyMidweek: "6x1600m @ 6:20/mi", tempoSession: "12 mi Medium-Long", longRun: "18 mi Steady", coachNote: "2-minute float jogs between mile repeats." },
			{ week: 4, phase: "Base", totalMiles: 48, keyMidweek: "9 mi Easy", tempoSession: "9 mi Steady", longRun: "15 mi Cutback", coachNote: "Planned absorption week before 60+ mile build." },
			{ week: 5, phase: "Build", totalMiles: 60, keyMidweek: "13 mi Medium-Long", tempoSession: "10 mi w/ 5 mi Threshold", longRun: "19 mi w/ 8 mi MP", coachNote: "Practice 80g carbs/hr fueling on the move at 6:50/mi." },
			{ week: 6, phase: "Build", totalMiles: 63, keyMidweek: "8x1000m @ 6:05/mi", tempoSession: "13 mi Medium-Long", longRun: "20 mi Steady", coachNote: "Smooth VO2max turnover without tying up." },
			{ week: 7, phase: "Build", totalMiles: 66, keyMidweek: "14 mi Medium-Long", tempoSession: "11 mi w/ 6 mi Threshold", longRun: "20 mi w/ 10 mi MP", coachNote: "Split MP into 2x5 mi with a 1-mile aerobic float." },
			{ week: 8, phase: "Build", totalMiles: 54, keyMidweek: "9 mi Easy", tempoSession: "8 mi Easy", longRun: "13.1 mi Tune-Up Half", coachNote: "Target 1:23–1:25 Half Marathon to confirm strong sub-3 margin." },
			{ week: 9, phase: "Build", totalMiles: 66, keyMidweek: "3x3 mi @ 6:28/mi", tempoSession: "14 mi Medium-Long", longRun: "21 mi Steady", coachNote: "High-end aerobic power week — fuel well before and after." },
			{ week: 10, phase: "Peak", totalMiles: 68, keyMidweek: "14 mi Medium-Long", tempoSession: "12 mi w/ 8 mi MP", longRun: "22 mi w/ 10 mi MP", coachNote: "Peak marathon-specific long run. Stay relaxed through Mile 20." },
			{ week: 11, phase: "Peak", totalMiles: 56, keyMidweek: "10 mi Easy", tempoSession: "10 mi Steady", longRun: "16 mi Cutback", coachNote: "Protect Achilles and hamstrings with mobility & sleep." },
			{ week: 12, phase: "Peak", totalMiles: 70, keyMidweek: "15 mi Medium-Long", tempoSession: "11 mi w/ 6 mi Threshold", longRun: "22 mi Progression", coachNote: "Highest volume week of the build." },
			{ week: 13, phase: "Peak", totalMiles: 62, keyMidweek: "5x1600m @ 6:18/mi", tempoSession: "12 mi w/ 6 mi MP", longRun: "18 mi Steady", coachNote: "Final sharp simulation in race kit and shoes." },
			{ week: 14, phase: "Taper", totalMiles: 48, keyMidweek: "10 mi Medium-Long", tempoSession: "9 mi w/ 4 mi MP", longRun: "14 mi Easy", coachNote: "Begin 3-week taper; keep intensity, cut volume 25–30%." },
			{ week: 15, phase: "Taper", totalMiles: 36, keyMidweek: "7 mi Easy + Strides", tempoSession: "7 mi w/ 3 mi MP", longRun: "11 mi Easy", coachNote: "Carb-load protocol: 8–10g/kg/day across the final 48 hours." },
			{ week: 16, phase: "Taper", totalMiles: 46, keyMidweek: "6 mi w/ 2 mi MP", tempoSession: "3 mi Shakeout", longRun: "26.2 mi RACE DAY", coachNote: "Run 1:29:15–1:29:30 at Half; stay tucked out of headwinds." },
		],
	},
];

export const COACHING_ARTICLES: CoachingArticle[] = [
	{
		id: "art-negative-split",
		topic: "Pacing Strategy",
		readMinutes: 5,
		title: "Why Banking Time Early Costs Double After Mile 20",
		summary:
			"Running 10 seconds per mile faster than goal pace in the first 10K spikes glycogen burn by up to 18%, triggering early muscle glycogen depletion before the final 10K.",
		keyTakeaways: [
			"Run Miles 1–3 at Goal Pace + 5 to 8 seconds while adrenaline is highest.",
			"Settle into exact Goal Pace from Mile 4 through Mile 20, adjusting effort on climbs and headwinds.",
			"Treat Mile 20 as the halfway point of mental effort — if legs feel strong at Mile 22, drop 3–5 sec/mi.",
		],
		protocol: "Key Drill: 16-mile long run with Miles 1–10 easy and Miles 11–16 locked strictly at Goal Pace (never faster by more than 3 sec/mi).",
	},
	{
		id: "art-fueling",
		topic: "Nutrition & Fueling",
		readMinutes: 6,
		title: "The 60–90g/hr Carbohydrate Blueprint for Avoiding the Wall",
		summary:
			"Endogenous muscle glycogen covers roughly 90–110 minutes of marathon effort. Modern dual-transport (glucose + fructose) fueling lets marathoners absorb 60–90g/hr cleanly.",
		keyTakeaways: [
			"Take your first gel at 25–30 minutes — before you feel hungry or fatigued.",
			"Pair every concentrated gel with 100–150 ml of plain water to speed gastric emptying.",
			"Train your gut during at least 4 long runs with the exact brand and cadence you will race with.",
		],
		protocol: "48-Hour Carb Load: Shift to 8–10g carbohydrate per kg body weight with lower fiber (rice, bagels, oats, sports drink) on Thursday and Friday before a Sunday race.",
	},
	{
		id: "art-taper",
		topic: "Race Readiness",
		readMinutes: 4,
		title: "Executing a Crisp 3-Week Taper Without Losing Leg Snap",
		summary:
			"A well-structured taper reduces cumulative fatigue by 40% while improving running economy by 2–3%. The secret is cutting mileage progressively while retaining brief race-pace stimulus.",
		keyTakeaways: [
			"Week -3: Reduce weekly volume by 20%. Week -2: Reduce by 40%. Race Week: Keep runs short (20–35 min).",
			"Include 4–6 relaxed 20-second strides twice during race week so your legs stay springy.",
			"Expect minor 'taper phantom aches' — your muscles are storing ~3g of water per gram of glycogen.",
		],
		protocol: "Race-Week Dress Rehearsal: 5 miles on Wednesday including 2 miles at exact Goal Pace in race shoes to calm pre-race nerves.",
	},
	{
		id: "art-strength",
		topic: "Durability & Strength",
		readMinutes: 5,
		title: "Two 25-Minute Strength Sessions That Protect High-Mileage Legs",
		summary:
			"Heavy, low-rep single-leg and calf strength work improves tendon stiffness and late-race posture far better than exhausting high-rep circuits.",
		keyTakeaways: [
			"Schedule strength on hard-run afternoons (keep easy days genuinely easy).",
			"Anchor every session with split squats, single-leg RDLs, and heavy seated + standing calf raises.",
			"Drop heavy lower-body lifting 10–12 days before marathon race day.",
		],
		protocol: "Core Circuit (2x/week): 3x6 Bulgarian Split Squats, 3x8 Single-Leg Romanian Deadlifts, 3x10 Weighted Seated Calf Raises, 2x45s Copenhagen Planks.",
	},
];

export const CURATED_RACES: RaceEvent[] = [
	{
		id: "race-boston",
		name: "Boston Marathon",
		city: "Boston",
		region: "MA",
		country: "USA",
		lat: 42.3493,
		lng: -71.0785,
		dateIso: "2027-04-19",
		dateLabel: "Apr 19, 2027",
		distance: "Full 26.2",
		elevationGainFt: 815,
		courseProfileLabel: "Rolling",
		bqCertified: true,
		fieldSize: "30,000 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Point-to-point from Hopkinton to Boylston Street featuring the Newton Hills and Heartbreak Hill at Mile 20.5.",
		elevationProfile: [
			{ mile: 0, elevationFt: 490 },
			{ mile: 4, elevationFt: 250 },
			{ mile: 8, elevationFt: 190 },
			{ mile: 12, elevationFt: 165 },
			{ mile: 16, elevationFt: 60 },
			{ mile: 20.5, elevationFt: 235 },
			{ mile: 24, elevationFt: 55 },
			{ mile: 26.2, elevationFt: 20 },
		],
	},
	{
		id: "race-baystate",
		name: "Baystate Marathon",
		city: "Lowell",
		region: "MA",
		country: "USA",
		lat: 42.6334,
		lng: -71.3162,
		dateIso: "2027-10-17",
		dateLabel: "Oct 17, 2027",
		distance: "Full 26.2",
		elevationGainFt: 265,
		courseProfileLabel: "Flat & Fast",
		bqCertified: true,
		fieldSize: "2,200 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Double-loop Merrimack River course famous across New England for high Boston Qualifier conversion rates.",
		elevationProfile: [
			{ mile: 0, elevationFt: 110 },
			{ mile: 5, elevationFt: 125 },
			{ mile: 10, elevationFt: 118 },
			{ mile: 13.1, elevationFt: 112 },
			{ mile: 18, elevationFt: 128 },
			{ mile: 22, elevationFt: 115 },
			{ mile: 26.2, elevationFt: 110 },
		],
	},
	{
		id: "race-nyc",
		name: "New York City Marathon",
		city: "New York",
		region: "NY",
		country: "USA",
		lat: 40.7711,
		lng: -73.9742,
		dateIso: "2027-11-07",
		dateLabel: "Nov 7, 2027",
		distance: "Full 26.2",
		elevationGainFt: 890,
		courseProfileLabel: "Rolling",
		bqCertified: true,
		fieldSize: "52,000 runners",
		registrationStatus: "Lottery Open",
		surface: "Road",
		highlights: "Five-borough tour across five major bridges culminating in Central Park's rolling finale.",
		elevationProfile: [
			{ mile: 0, elevationFt: 120 },
			{ mile: 1, elevationFt: 260 },
			{ mile: 8, elevationFt: 55 },
			{ mile: 15.5, elevationFt: 195 },
			{ mile: 20, elevationFt: 45 },
			{ mile: 23.5, elevationFt: 125 },
			{ mile: 26.2, elevationFt: 90 },
		],
	},
	{
		id: "race-philly",
		name: "Philadelphia Marathon",
		city: "Philadelphia",
		region: "PA",
		country: "USA",
		lat: 39.9656,
		lng: -75.1809,
		dateIso: "2027-11-21",
		dateLabel: "Nov 21, 2027",
		distance: "Full 26.2",
		elevationGainFt: 495,
		courseProfileLabel: "Flat & Fast",
		bqCertified: true,
		fieldSize: "14,000 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Crisp November temperatures, historic Old City opening miles, and a pancake-flat Schuylkill River out-and-back finish.",
		elevationProfile: [
			{ mile: 0, elevationFt: 55 },
			{ mile: 6, elevationFt: 40 },
			{ mile: 10, elevationFt: 145 },
			{ mile: 14, elevationFt: 65 },
			{ mile: 20, elevationFt: 50 },
			{ mile: 26.2, elevationFt: 55 },
		],
	},
	{
		id: "race-mcm",
		name: "Marine Corps Marathon",
		city: "Arlington / Washington",
		region: "DC",
		country: "USA",
		lat: 38.8904,
		lng: -77.0697,
		dateIso: "2027-10-31",
		dateLabel: "Oct 31, 2027",
		distance: "Full 26.2",
		elevationGainFt: 640,
		courseProfileLabel: "Rolling",
		bqCertified: true,
		fieldSize: "30,000 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Iconic monument-lined course across the Potomac with unbeatable organization and spectator energy.",
		elevationProfile: [
			{ mile: 0, elevationFt: 85 },
			{ mile: 3, elevationFt: 210 },
			{ mile: 10, elevationFt: 35 },
			{ mile: 16, elevationFt: 25 },
			{ mile: 21, elevationFt: 50 },
			{ mile: 26.2, elevationFt: 115 },
		],
	},
	{
		id: "race-chicago",
		name: "Chicago Marathon",
		city: "Chicago",
		region: "IL",
		country: "USA",
		lat: 41.8757,
		lng: -87.6189,
		dateIso: "2027-10-10",
		dateLabel: "Oct 10, 2027",
		distance: "Full 26.2",
		elevationGainFt: 243,
		courseProfileLabel: "Flat & Fast",
		bqCertified: true,
		fieldSize: "48,000 runners",
		registrationStatus: "Lottery Open",
		surface: "Road",
		highlights: "World-record flat loop through 29 vibrant Chicago neighborhoods starting and finishing in Grant Park.",
		elevationProfile: [
			{ mile: 0, elevationFt: 595 },
			{ mile: 6, elevationFt: 598 },
			{ mile: 13.1, elevationFt: 602 },
			{ mile: 20, elevationFt: 594 },
			{ mile: 25.8, elevationFt: 618 },
			{ mile: 26.2, elevationFt: 595 },
		],
	},
	{
		id: "race-chicago-half",
		name: "Lakefront Autumn Half Marathon",
		city: "Chicago",
		region: "IL",
		country: "USA",
		lat: 41.9212,
		lng: -87.6326,
		dateIso: "2027-09-12",
		dateLabel: "Sep 12, 2027",
		distance: "Half 13.1",
		elevationGainFt: 92,
		courseProfileLabel: "Flat & Fast",
		bqCertified: false,
		fieldSize: "6,500 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Ideal 4-weeks-out marathon tune-up race on fast shoreline pavement with official pace groups.",
		elevationProfile: [
			{ mile: 0, elevationFt: 588 },
			{ mile: 4, elevationFt: 592 },
			{ mile: 8, elevationFt: 590 },
			{ mile: 13.1, elevationFt: 588 },
		],
	},
	{
		id: "race-cim",
		name: "California International Marathon",
		city: "Sacramento",
		region: "CA",
		country: "USA",
		lat: 38.5767,
		lng: -121.4934,
		dateIso: "2027-12-05",
		dateLabel: "Dec 5, 2027",
		distance: "Full 26.2",
		elevationGainFt: 510,
		courseProfileLabel: "Net Downhill",
		bqCertified: true,
		fieldSize: "9,500 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Net-downhill point-to-point from Folsom Dam to the State Capitol — one of the premier BQ courses in North America.",
		elevationProfile: [
			{ mile: 0, elevationFt: 366 },
			{ mile: 6, elevationFt: 285 },
			{ mile: 12, elevationFt: 220 },
			{ mile: 18, elevationFt: 115 },
			{ mile: 22, elevationFt: 55 },
			{ mile: 26.2, elevationFt: 26 },
		],
	},
	{
		id: "race-sf-half",
		name: "Golden Gate Bridge Half Marathon",
		city: "San Francisco",
		region: "CA",
		country: "USA",
		lat: 37.8065,
		lng: -122.4658,
		dateIso: "2027-07-25",
		dateLabel: "Jul 25, 2027",
		distance: "Half 13.1",
		elevationGainFt: 620,
		courseProfileLabel: "Rolling",
		bqCertified: false,
		fieldSize: "11,000 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Cool coastal summer temperatures, an out-and-back Golden Gate Bridge crossing, and Presidio bay views.",
		elevationProfile: [
			{ mile: 0, elevationFt: 15 },
			{ mile: 4, elevationFt: 245 },
			{ mile: 7, elevationFt: 265 },
			{ mile: 10, elevationFt: 110 },
			{ mile: 13.1, elevationFt: 20 },
		],
	},
	{
		id: "race-marin-trail",
		name: "Marin Headlands 25K Trail Classic",
		city: "Sausalito",
		region: "CA",
		country: "USA",
		lat: 37.8324,
		lng: -122.5021,
		dateIso: "2027-05-15",
		dateLabel: "May 15, 2027",
		distance: "Trail",
		elevationGainFt: 2150,
		courseProfileLabel: "Hilly",
		bqCertified: false,
		fieldSize: "850 runners",
		registrationStatus: "Open",
		surface: "Trail",
		highlights: "Wide coastal fire roads and panoramic Pacific ridges — a favorite spring aerobic-strength race for marathoners.",
		elevationProfile: [
			{ mile: 0, elevationFt: 80 },
			{ mile: 4, elevationFt: 910 },
			{ mile: 8, elevationFt: 420 },
			{ mile: 12, elevationFt: 880 },
			{ mile: 15.5, elevationFt: 80 },
		],
	},
	{
		id: "race-seattle",
		name: "Seattle Marathon & Half",
		city: "Seattle",
		region: "WA",
		country: "USA",
		lat: 47.6205,
		lng: -122.3493,
		dateIso: "2027-11-28",
		dateLabel: "Nov 28, 2027",
		distance: "Full 26.2",
		elevationGainFt: 1180,
		courseProfileLabel: "Hilly",
		bqCertified: true,
		fieldSize: "8,000 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Classic Pacific Northwest course hugging Lake Washington with crisp autumn air and lush evergreen corridors.",
		elevationProfile: [
			{ mile: 0, elevationFt: 120 },
			{ mile: 6, elevationFt: 265 },
			{ mile: 12, elevationFt: 45 },
			{ mile: 18, elevationFt: 55 },
			{ mile: 23, elevationFt: 310 },
			{ mile: 26.2, elevationFt: 120 },
		],
	},
	{
		id: "race-austin",
		name: "Austin Marathon",
		city: "Austin",
		region: "TX",
		country: "USA",
		lat: 30.265,
		lng: -97.7437,
		dateIso: "2027-02-14",
		dateLabel: "Feb 14, 2027",
		distance: "Full 26.2",
		elevationGainFt: 1120,
		courseProfileLabel: "Rolling",
		bqCertified: true,
		fieldSize: "16,000 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Live bands along South Congress and a roaring downhill sprint onto Congress Avenue toward the Capitol.",
		elevationProfile: [
			{ mile: 0, elevationFt: 485 },
			{ mile: 6, elevationFt: 695 },
			{ mile: 13.1, elevationFt: 515 },
			{ mile: 19, elevationFt: 645 },
			{ mile: 24, elevationFt: 575 },
			{ mile: 26.2, elevationFt: 505 },
		],
	},
	{
		id: "race-denver",
		name: "Colfax Marathon",
		city: "Denver",
		region: "CO",
		country: "USA",
		lat: 39.7478,
		lng: -104.9504,
		dateIso: "2027-05-16",
		dateLabel: "May 16, 2027",
		distance: "Full 26.2",
		elevationGainFt: 615,
		courseProfileLabel: "Rolling",
		bqCertified: true,
		fieldSize: "12,000 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Mile-high marathon running through City Park, Mile High Stadium, and along seven miles of rivers and lakes.",
		elevationProfile: [
			{ mile: 0, elevationFt: 5280 },
			{ mile: 7, elevationFt: 5340 },
			{ mile: 13.1, elevationFt: 5410 },
			{ mile: 20, elevationFt: 5240 },
			{ mile: 26.2, elevationFt: 5280 },
		],
	},
	{
		id: "race-berlin",
		name: "Berlin Marathon",
		city: "Berlin",
		region: "BE",
		country: "Germany",
		lat: 52.5163,
		lng: 13.3777,
		dateIso: "2027-09-26",
		dateLabel: "Sep 26, 2027",
		distance: "Full 26.2",
		elevationGainFt: 240,
		courseProfileLabel: "Flat & Fast",
		bqCertified: true,
		fieldSize: "48,000 runners",
		registrationStatus: "Waitlist",
		surface: "Road",
		highlights: "Wide boulevards, fast sweeping turns, and the unforgettable final 400m through the Brandenburg Gate.",
		elevationProfile: [
			{ mile: 0, elevationFt: 112 },
			{ mile: 6, elevationFt: 118 },
			{ mile: 13.1, elevationFt: 124 },
			{ mile: 20, elevationFt: 132 },
			{ mile: 26.2, elevationFt: 112 },
		],
	},
	{
		id: "race-london-10k",
		name: "Battersea Park Spring 10K",
		city: "London",
		region: "LDN",
		country: "UK",
		lat: 51.4791,
		lng: -0.1565,
		dateIso: "2027-03-28",
		dateLabel: "Mar 28, 2027",
		distance: "10K",
		elevationGainFt: 35,
		courseProfileLabel: "Flat & Fast",
		bqCertified: false,
		fieldSize: "3,200 runners",
		registrationStatus: "Open",
		surface: "Road",
		highlights: "Ultra-fast pancake-flat loops widely used as a spring marathon fitness benchmark.",
		elevationProfile: [
			{ mile: 0, elevationFt: 22 },
			{ mile: 2, elevationFt: 25 },
			{ mile: 4, elevationFt: 24 },
			{ mile: 6.2, elevationFt: 22 },
		],
	},
];

export const INITIAL_MARATHON_STATE: MarathonStatePayload = {
	posts: INITIAL_COMMUNITY_POSTS,
	partners: INITIAL_RUNNING_PARTNERS,
	completedWeeksByPlan: {
		"first-marathon": [1, 2, 3],
		"sub-400": [1, 2],
		"sub-330": [1, 2, 3, 4],
		"sub-300-bq": [1],
	},
	rsvpRaceIds: ["race-boston", "race-cim"],
};

export function formatSecondsToClock(totalSeconds: number): string {
	const safe = Math.max(0, Math.round(totalSeconds));
	const hours = Math.floor(safe / 3600);
	const minutes = Math.floor((safe % 3600) / 60);
	const seconds = safe % 60;
	if (hours > 0) {
		return `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
	}
	return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function formatPace(secondsPerUnit: number): string {
	const safe = Math.max(1, Math.round(secondsPerUnit));
	const minutes = Math.floor(safe / 60);
	const seconds = safe % 60;
	return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function calculatePaceZones(
	goalHours: number,
	goalMinutes: number,
	goalSeconds = 0,
): PaceCalculationResult {
	const clampedHours = Math.min(7, Math.max(2, Math.floor(goalHours)));
	const clampedMinutes = Math.min(59, Math.max(0, Math.floor(goalMinutes)));
	const clampedSeconds = Math.min(59, Math.max(0, Math.floor(goalSeconds)));
	const rawTotal = clampedHours * 3600 + clampedMinutes * 60 + clampedSeconds;
	const goalTotalSeconds = Math.max(2 * 3600, Math.min(7 * 3600, rawTotal));

	const pacePerMileSec = goalTotalSeconds / MARATHON_MILES;
	const pacePerKmSec = goalTotalSeconds / MARATHON_KM;

	const splits = [
		{ label: "5K", distanceMiles: 3.10686 },
		{ label: "10K", distanceMiles: 6.21371 },
		{ label: "Half (13.1 mi)", distanceMiles: MARATHON_MILES / 2 },
		{ label: "20 Mile Check", distanceMiles: 20 },
		{ label: "Finish (26.2 mi)", distanceMiles: MARATHON_MILES },
	].map((split) => ({
		...split,
		elapsedFormatted: formatSecondsToClock(split.distanceMiles * pacePerMileSec),
	}));

	// Physiologically anchored multipliers relative to Goal Marathon Pace (MP)
	const zones: PaceZone[] = [
		{
			id: "easy",
			name: "Easy & Aerobic Base",
			purpose: "Capillary density, mitochondrial growth, and recovery between workouts",
			percentEffort: "65–75% MHR",
			minPerMileSec: pacePerMileSec * 1.12,
			maxPerMileSec: pacePerMileSec * 1.22,
			minPerKmSec: pacePerKmSec * 1.12,
			maxPerKmSec: pacePerKmSec * 1.22,
		},
		{
			id: "marathon",
			name: "Goal Marathon Pace",
			purpose: "Race-specific economy, fueling tolerance, and pacing discipline",
			percentEffort: "79–84% MHR",
			minPerMileSec: pacePerMileSec * 0.99,
			maxPerMileSec: pacePerMileSec * 1.01,
			minPerKmSec: pacePerKmSec * 0.99,
			maxPerKmSec: pacePerKmSec * 1.01,
		},
		{
			id: "threshold",
			name: "Lactate Threshold (Tempo)",
			purpose: "Raises sustainable cruise speed before lactate accumulates",
			percentEffort: "86–90% MHR",
			minPerMileSec: pacePerMileSec * 0.92,
			maxPerMileSec: pacePerMileSec * 0.95,
			minPerKmSec: pacePerKmSec * 0.92,
			maxPerKmSec: pacePerKmSec * 0.95,
		},
		{
			id: "interval",
			name: "VO2max Intervals",
			purpose: "Expands maximal aerobic ceiling via 800m–1600m track repeats",
			percentEffort: "92–96% MHR",
			minPerMileSec: pacePerMileSec * 0.85,
			maxPerMileSec: pacePerMileSec * 0.89,
			minPerKmSec: pacePerKmSec * 0.85,
			maxPerKmSec: pacePerKmSec * 0.89,
		},
		{
			id: "strides",
			name: "Strides & Turnover",
			purpose: "Neuromuscular coordination and economical form without fatigue",
			percentEffort: "95%+ Controlled",
			minPerMileSec: pacePerMileSec * 0.78,
			maxPerMileSec: pacePerMileSec * 0.83,
			minPerKmSec: pacePerKmSec * 0.78,
			maxPerKmSec: pacePerKmSec * 0.83,
		},
	];

	return {
		goalTotalSeconds,
		goalFormatted: formatSecondsToClock(goalTotalSeconds),
		pacePerMileSec,
		pacePerKmSec,
		pacePerMileLabel: formatPace(pacePerMileSec),
		pacePerKmLabel: formatPace(pacePerKmSec),
		splits,
		zones,
	};
}

export function calculateFuelingPlan(
	goalTotalSeconds: number,
	bodyWeightKg: number,
	carbsPerHourGrams: number,
): FuelingPlanResult {
	const safeHours = Math.max(2, Math.min(7, goalTotalSeconds / 3600));
	const safeWeight = Math.max(45, Math.min(120, bodyWeightKg));
	const safeCarbs = Math.max(45, Math.min(95, carbsPerHourGrams));

	const totalCarbsGrams = Math.round(safeHours * safeCarbs);
	const gelGrams = 25;
	const gelsNeeded = Math.max(4, Math.ceil(totalCarbsGrams / gelGrams));
	const gelIntervalMinutes = Math.max(18, Math.round((safeHours * 60) / (gelsNeeded + 0.5)));
	const fluidMlPerHour = Math.round(Math.max(450, Math.min(850, safeWeight * 8.2)));
	const sodiumMgPerHour = Math.round(Math.max(450, Math.min(900, fluidMlPerHour * 0.95)));

	const milestones = [
		{
			mile: "Pre-Start (-15 min)",
			timing: "Start Corral",
			action: "1 gel (25g carbs) + 150 ml water to top off liver glycogen.",
		},
		{
			mile: "Miles 3–13",
			timing: `Every ${gelIntervalMinutes} min`,
			action: `Take 1 gel (25g) with plain water at aid stations (${safeCarbs}g/hr target).`,
		},
		{
			mile: "Miles 14–21",
			timing: `Every ${gelIntervalMinutes} min`,
			action: `Maintain exact gel clock + add electrolyte cup (${sodiumMgPerHour} mg Na/hr).`,
		},
		{
			mile: "Miles 22–26.2",
			timing: "Final Push",
			action: "Final caffeinated gel at Mile 21–22; small sips of water to the finish.",
		},
	];

	return {
		raceHours: Number(safeHours.toFixed(2)),
		carbsPerHourGrams: safeCarbs,
		totalCarbsGrams,
		gelsNeeded,
		gelIntervalMinutes,
		fluidMlPerHour,
		sodiumMgPerHour,
		milestones,
	};
}

export function haversineDistanceMiles(
	lat1: number,
	lng1: number,
	lat2: number,
	lng2: number,
): number {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const R = 3958.7613; // Mean Earth radius in statute miles
	const dLat = toRad(lat2 - lat1);
	const dLng = toRad(lng2 - lng1);
	const a =
		Math.sin(dLat / 2) * Math.sin(dLat / 2) +
		Math.cos(toRad(lat1)) *
			Math.cos(toRad(lat2)) *
			Math.sin(dLng / 2) *
			Math.sin(dLng / 2);
	const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
	return R * c;
}

export function calculateBearingDegrees(
	lat1: number,
	lng1: number,
	lat2: number,
	lng2: number,
): number {
	const toRad = (deg: number) => (deg * Math.PI) / 180;
	const toDeg = (rad: number) => (rad * 180) / Math.PI;
	const phi1 = toRad(lat1);
	const phi2 = toRad(lat2);
	const deltaLambda = toRad(lng2 - lng1);
	const y = Math.sin(deltaLambda) * Math.cos(phi2);
	const x =
		Math.cos(phi1) * Math.sin(phi2) -
		Math.sin(phi1) * Math.cos(phi2) * Math.cos(deltaLambda);
	const theta = Math.atan2(y, x);
	return (toDeg(theta) + 360) % 360;
}

export interface RaceFilterOptions {
	maxRadiusMiles: number | null; // null = worldwide
	distance: RaceDistance | "All";
	bqOnly: boolean;
	query: string;
	sortBy: "nearest" | "soonest" | "flattest";
}

export function filterAndSortRaces(
	races: RaceEvent[],
	origin: { lat: number; lng: number },
	filters: RaceFilterOptions,
): RaceWithProximity[] {
	const q = filters.query.trim().toLowerCase();
	const withDistance: RaceWithProximity[] = races.map((race) => ({
		...race,
		distanceMiles: Math.round(
			haversineDistanceMiles(origin.lat, origin.lng, race.lat, race.lng),
		),
		bearingDeg: calculateBearingDegrees(origin.lat, origin.lng, race.lat, race.lng),
	}));

	const filtered = withDistance.filter((race) => {
		if (
			filters.maxRadiusMiles !== null &&
			race.distanceMiles > filters.maxRadiusMiles
		) {
			return false;
		}
		if (filters.distance !== "All" && race.distance !== filters.distance) {
			return false;
		}
		if (filters.bqOnly && !race.bqCertified) {
			return false;
		}
		if (q) {
			const hay = `${race.name} ${race.city} ${race.region} ${race.country} ${race.highlights}`.toLowerCase();
			if (!hay.includes(q)) return false;
		}
		return true;
	});

	return filtered.sort((a, b) => {
		if (filters.sortBy === "soonest") {
			return a.dateIso.localeCompare(b.dateIso);
		}
		if (filters.sortBy === "flattest") {
			return a.elevationGainFt - b.elevationGainFt;
		}
		return a.distanceMiles - b.distanceMiles;
	});
}

export function matchesPaceBracket(
	goalMinutesTotal: number,
	bracket: PaceBracket,
): boolean {
	if (bracket === "all") return true;
	if (bracket === "sub-300") return goalMinutesTotal < 180;
	if (bracket === "300-330") return goalMinutesTotal >= 180 && goalMinutesTotal <= 210;
	if (bracket === "330-400") return goalMinutesTotal > 210 && goalMinutesTotal <= 240;
	return goalMinutesTotal > 240;
}

export function filterPartners(
	partners: RunningPartner[],
	options: {
		paceBracket: PaceBracket;
		workout: RunWorkoutType | "All";
		query: string;
	},
): RunningPartner[] {
	const q = options.query.trim().toLowerCase();
	return partners.filter((partner) => {
		if (!matchesPaceBracket(partner.goalMinutesTotal, options.paceBracket)) {
			return false;
		}
		if (
			options.workout !== "All" &&
			!partner.preferredWorkouts.includes(options.workout)
		) {
			return false;
		}
		if (q) {
			const hay = `${partner.name} ${partner.city} ${partner.neighborhood} ${partner.targetRace} ${partner.bio}`.toLowerCase();
			if (!hay.includes(q)) return false;
		}
		return true;
	});
}

export function filterCommunityPosts(
	posts: CommunityPost[],
	category: CommunityCategory | "All",
	query: string,
): CommunityPost[] {
	const q = query.trim().toLowerCase();
	return posts.filter((post) => {
		if (category !== "All" && post.category !== category) {
			return false;
		}
		if (q) {
			const hay = `${post.title} ${post.body} ${post.author} ${post.city} ${post.goalLabel}`.toLowerCase();
			if (!hay.includes(q)) return false;
		}
		return true;
	});
}

export function computePlanProgress(
	plan: TrainingPlan,
	completedWeeks: number[],
): {
	completedCount: number;
	totalWeeks: number;
	percentComplete: number;
	completedMiles: number;
	totalPlanMiles: number;
} {
	const completedSet = new Set(completedWeeks);
	let completedCount = 0;
	let completedMiles = 0;
	let totalPlanMiles = 0;
	for (const w of plan.weeks) {
		totalPlanMiles += w.totalMiles;
		if (completedSet.has(w.week)) {
			completedCount += 1;
			completedMiles += w.totalMiles;
		}
	}
	const totalWeeks = plan.weeks.length;
	const percentComplete =
		totalWeeks > 0 ? Math.round((completedCount / totalWeeks) * 100) : 0;
	return {
		completedCount,
		totalWeeks,
		percentComplete,
		completedMiles,
		totalPlanMiles,
	};
}
