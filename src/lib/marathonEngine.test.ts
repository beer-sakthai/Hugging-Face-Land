import test from "node:test";
import assert from "node:assert/strict";
import {
	calculateFuelingPlan,
	calculatePaceZones,
	computePlanProgress,
	CURATED_RACES,
	filterAndSortRaces,
	filterCommunityPosts,
	filterPartners,
	formatPace,
	formatSecondsToClock,
	haversineDistanceMiles,
	INITIAL_COMMUNITY_POSTS,
	INITIAL_RUNNING_PARTNERS,
	TRAINING_PLANS,
} from "./marathonEngine";

test("calculatePaceZones computes accurate 3:30:00 marathon pace and splits", () => {
	const res = calculatePaceZones(3, 30, 0);
	assert.equal(res.goalFormatted, "3:30:00");
	assert.equal(res.pacePerMileLabel, "8:01");
	assert.equal(res.pacePerKmLabel, "4:59");
	const half = res.splits.find((s) => s.label.startsWith("Half"));
	assert.ok(half);
	assert.equal(half.elapsedFormatted, "1:45:00");
	assert.equal(res.zones.length, 5);
	const easy = res.zones.find((z) => z.id === "easy");
	const threshold = res.zones.find((z) => z.id === "threshold");
	assert.ok(easy && threshold);
	assert.ok(easy.minPerMileSec > res.pacePerMileSec);
	assert.ok(threshold.maxPerMileSec < res.pacePerMileSec);
});

test("calculatePaceZones handles 3:15:00 finish goal", () => {
	const res = calculatePaceZones(3, 15, 0);
	assert.equal(res.goalFormatted, "3:15:00");
	assert.equal(res.pacePerMileLabel, "7:26");
	assert.equal(formatSecondsToClock(7265), "2:01:05");
	assert.equal(formatPace(446), "7:26");
});

test("calculateFuelingPlan scales gels and hydration with duration and carb target", () => {
	const plan = calculateFuelingPlan(3.5 * 3600, 68, 70);
	assert.equal(plan.totalCarbsGrams, 245);
	assert.equal(plan.gelsNeeded, 10);
	assert.ok(plan.gelIntervalMinutes >= 18 && plan.gelIntervalMinutes <= 35);
	assert.ok(plan.fluidMlPerHour >= 450 && plan.fluidMlPerHour <= 850);
	assert.equal(plan.milestones.length, 4);
});

test("haversineDistanceMiles returns accurate Boston-to-NYC distance", () => {
	const same = haversineDistanceMiles(42.3601, -71.0589, 42.3601, -71.0589);
	assert.equal(same, 0);
	const bostonToNyc = haversineDistanceMiles(42.3601, -71.0589, 40.7128, -74.006);
	assert.ok(bostonToNyc > 180 && bostonToNyc < 200);
});

test("filterAndSortRaces sorts nearest to Boston and respects BQ & radius filters", () => {
	const boston = { lat: 42.3601, lng: -71.0589 };
	const nearBoston = filterAndSortRaces(CURATED_RACES, boston, {
		maxRadiusMiles: 250,
		distance: "Full 26.2",
		bqOnly: true,
		query: "",
		sortBy: "nearest",
	});
	assert.ok(nearBoston.length >= 3);
	assert.equal(nearBoston[0].id, "race-boston");
	assert.ok(nearBoston[0].distanceMiles <= 5);
	assert.ok(nearBoston.every((r) => r.bqCertified && r.distance === "Full 26.2"));
	assert.ok(nearBoston[0].distanceMiles <= nearBoston[1].distanceMiles);
});

test("filterPartners filters by pace bracket and preferred workout", () => {
	const sub3 = filterPartners(INITIAL_RUNNING_PARTNERS, {
		paceBracket: "sub-300",
		workout: "Track Intervals",
		query: "",
	});
	assert.ok(sub3.length >= 2);
	assert.ok(sub3.every((p) => p.goalMinutesTotal < 180));
	assert.ok(sub3.every((p) => p.preferredWorkouts.includes("Track Intervals")));
});

test("filterCommunityPosts filters by category and search text", () => {
	const fueling = filterCommunityPosts(
		INITIAL_COMMUNITY_POSTS,
		"Fueling & Hydration",
		"carbs",
	);
	assert.equal(fueling.length, 1);
	assert.equal(fueling[0].id, "post-2");
});

test("computePlanProgress computes accurate completion percentage and mileage", () => {
	const firstPlan = TRAINING_PLANS[0];
	const progress = computePlanProgress(firstPlan, [1, 2, 3, 4]);
	assert.equal(progress.completedCount, 4);
	assert.equal(progress.totalWeeks, 16);
	assert.equal(progress.percentComplete, 25);
	assert.equal(progress.completedMiles, 22 + 24 + 26 + 22);
});
