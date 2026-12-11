import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const SCRIPT_PATH = resolve(process.cwd(), ".github/scripts/lint-pr-title.mjs");

function runPrTitleLint(
	title: string,
	author = "contributor",
): { status: number; stdout: string; stderr: string } {
	try {
		const stdout = execFileSync(process.execPath, [SCRIPT_PATH], {
			env: {
				...process.env,
				PR_TITLE: title,
				PR_AUTHOR: author,
				GITHUB_STEP_SUMMARY: "",
			},
			encoding: "utf8",
			stdio: ["ignore", "pipe", "pipe"],
		});
		return { status: 0, stdout, stderr: "" };
	} catch (err) {
		const error = err as {
			status?: number;
			stdout?: string;
			stderr?: string;
		};
		return {
			status: error.status ?? 1,
			stdout: String(error.stdout ?? ""),
			stderr: String(error.stderr ?? ""),
		};
	}
}

test("PR title lint accepts standard Conventional Commits titles", () => {
	const validTitles = [
		"feat: add per-section bar menu theme colors",
		"feat(ui): add light and dark contrast tokens",
		"fix(api/auth): handle expired session cookie cleanly",
		"chore(deps): bump vite from 7.0.0 to 7.1.0",
		"chore(deps-dev): Bump eslint from 9.39.1 to 9.39.2",
		"ci(deps): bump actions/checkout from 6 to 7",
		"feat!: drop legacy REST v1 fallback",
		"docs: explain PR title format in simple language",
		"refactor(theme): extract section theme palettes",
	];

	for (const title of validTitles) {
		const result = runPrTitleLint(title);
		assert.equal(
			result.status,
			0,
			`Expected "${title}" to pass, got stderr: ${result.stderr}`,
		);
		assert.match(result.stdout, /PASS:/);
	}
});

test("PR title lint accepts GitHub automated Revert, Merge, and Dependabot titles", () => {
	const cases: Array<[string, string]> = [
		['Revert "feat(ui): add per-section bar menu theme colors"', "octocat"],
		["Merge branch 'main' into release/v2", "octocat"],
		["chore(deps): bump the npm-development-minor-and-patch group with 4 updates", "dependabot[bot]"],
		["chore(deps) bump eslint from 9.39.1 to 9.39.2", "dependabot[bot]"],
		["Bump actions/checkout from 6 to 7", "dependabot[bot]"],
		[
			"chore(deps): bump the bun-development-minor-and-patch group across 1 directory with 12 updates including @typescript-eslint/eslint-plugin and eslint-plugin-react-hooks",
			"dependabot[bot]",
		],
	];

	for (const [title, author] of cases) {
		const result = runPrTitleLint(title, author);
		assert.equal(
			result.status,
			0,
			`Expected "${title}" by ${author} to pass, got stderr: ${result.stderr}`,
		);
	}
});

test("PR title lint rejects invalid titles with clear plain-English guidance", () => {
	const missingColon = runPrTitleLint("chore(deps) update packages");
	assert.equal(missingColon.status, 1);
	assert.match(missingColon.stderr, /Missing ": "/);
	assert.match(missingColon.stderr, /chore\(deps\): update packages/);

	const uppercaseType = runPrTitleLint("Feat: add new page");
	assert.equal(uppercaseType.status, 1);
	assert.match(uppercaseType.stderr, /must be lowercase/);
	assert.match(uppercaseType.stderr, /feat: add new page/);

	const noPrefix = runPrTitleLint("Update README and tests");
	assert.equal(noPrefix.status, 1);
	assert.match(noPrefix.stderr, /PR title must start with a valid type/);

	const emptyTitle = runPrTitleLint("   ");
	assert.equal(emptyTitle.status, 1);
	assert.match(emptyTitle.stderr, /title is empty/);

	const emptyScope = runPrTitleLint("fix(): empty scope");
	assert.equal(emptyScope.status, 1);

	const tooShort = runPrTitleLint("fix: ok");
	assert.equal(tooShort.status, 1);
	assert.match(tooShort.stderr, /too short/);
});

test("PR title lint safely handles shell metacharacters without command injection", () => {
	const trickyTitle = 'fix(ci): handle `$(echo pwned)` && "quoted" $HOME safely';
	const result = runPrTitleLint(trickyTitle);
	assert.equal(result.status, 0);
	assert.ok(!result.stdout.includes("pwned\n"));
});
