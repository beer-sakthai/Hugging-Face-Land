import test from "node:test";
import assert from "node:assert/strict";
import {
	COOKBOOK_RECIPES,
	HF_LEARN_COURSES,
	computeContextWindowBudget,
	computeDiffusionSchedule,
	computeGameFrameBudget,
	computeOverallAcademyProgress,
	computeRlLearningCurve,
	computeVitPatchMetrics,
	filterCoursesByTrackAndQuery,
} from "./hfLearnCatalog";

test("HF_LEARN_COURSES contains all 12 official Hugging Face Learn courses with exact URLs", () => {
	assert.equal(HF_LEARN_COURSES.length, 12);
	const urls = new Set(HF_LEARN_COURSES.map((c) => c.officialUrl));
	const expectedUrls = [
		"https://huggingface.co/learn/llm-course/chapter1/1",
		"https://huggingface.co/learn/ml-for-3d-course/unit0/introduction",
		"https://huggingface.co/learn/diffusion-course/unit0/1",
		"https://huggingface.co/learn/ml-games-course/unit0/introduction",
		"https://huggingface.co/learn/cookbook/index",
		"https://huggingface.co/learn/audio-course/chapter0/introduction",
		"https://huggingface.co/learn/computer-vision-course/unit0/welcome/welcome",
		"https://huggingface.co/learn/deep-rl-course/unit0/introduction",
		"https://huggingface.co/learn/agents-course/unit0/introduction",
		"https://huggingface.co/learn/smol-course/unit0/1",
		"https://huggingface.co/learn/robotics-course/unit0/1",
		"https://huggingface.co/learn/context-course/unit0/introduction",
	];
	for (const url of expectedUrls) {
		assert.ok(urls.has(url), `Missing official URL: ${url}`);
	}
	assert.ok(COOKBOOK_RECIPES.length >= 6);
});

test("filterCoursesByTrackAndQuery filters accurately across tracks and libraries", () => {
	const audioRobotics = filterCoursesByTrackAndQuery("audio-robotics", "");
	assert.equal(audioRobotics.length, 2);
	assert.ok(audioRobotics.some((c) => c.id === "audio-course"));
	assert.ok(audioRobotics.some((c) => c.id === "robotics-course"));

	const lerobotMatches = filterCoursesByTrackAndQuery("all", "lerobot");
	assert.equal(lerobotMatches.length, 1);
	assert.equal(lerobotMatches[0].id, "robotics-course");
});

test("Diffusion, Deep RL, Context Window, ViT, and Game Frame simulators compute valid math", () => {
	const diff = computeDiffusionSchedule("DPM++ 2M", 25, 7.5);
	assert.equal(diff.trajectory.length, 13);
	assert.equal(diff.trajectory[0].noiseLevel, 1);
	assert.equal(diff.trajectory[12].noiseLevel, 0);

	const ppo = computeRlLearningCurve("PPO", 0.99, 0.05);
	const highEps = computeRlLearningCurve("PPO", 0.99, 0.55);
	assert.equal(ppo.solvedThresholdMet, true);
	assert.ok(ppo.finalReward > highEps.finalReward);

	const isolated = computeContextWindowBudget({
		skillsLoaded: 2,
		mcpServers: 2,
		subagentIsolation: true,
		hooksEnabled: true,
	});
	const unisolated = computeContextWindowBudget({
		skillsLoaded: 2,
		mcpServers: 2,
		subagentIsolation: false,
		hooksEnabled: true,
	});
	assert.ok(isolated.usedTokens < unisolated.usedTokens);
	assert.equal(isolated.status, "Optimal");

	const vit224 = computeVitPatchMetrics(224, 16);
	assert.equal(vit224.gridDim, 14);
	assert.equal(vit224.patchTokens, 197);

	assert.equal(computeGameFrameBudget("sentis-embedding").fits60FpsInline, true);
	assert.equal(computeGameFrameBudget("cloud-llm").fits60FpsInline, false);
});

test("computeOverallAcademyProgress aggregates LLM Chapter 1 lessons and all other course units", () => {
	const prog = computeOverallAcademyProgress(
		["diffusion-course:u0", "context-course:u1", "context-course:u2"],
		4,
	);
	assert.equal(prog.totalCourses, 12);
	assert.equal(prog.completedTrackedUnits, 7);
	assert.ok(prog.percent > 0 && prog.percent <= 100);
});
