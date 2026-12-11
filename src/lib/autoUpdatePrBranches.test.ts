import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const SCRIPT_PATH = resolve(
	process.cwd(),
	".github/scripts/auto-update-pr-branches.mjs",
);

interface MockPr {
	number: number;
	title: string;
	draft: boolean;
	maintainer_can_modify: boolean;
	labels: Array<{ name: string }>;
	head: { ref: string; sha: string; repo: { full_name: string } | null };
	base: { ref: string; sha: string; repo: { full_name: string } };
}

function runUpdaterHarness(
	prs: MockPr[],
	putResponses: Record<number, { status: number; body: Record<string, unknown> }>,
	extraOptions: Record<string, unknown> = {},
): {
	totalOpen: number;
	results: Array<{
		number: number;
		branch: string;
		status: string;
		message: string;
	}>;
	putCalls: Array<{ url: string; body: string }>;
} {
	const harnessCode = `
import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.env.SCRIPT_PATH).href);
const prs = JSON.parse(process.env.MOCK_PRS);
const putResponses = JSON.parse(process.env.MOCK_PUT_RESPONSES);
const extraOptions = JSON.parse(process.env.EXTRA_OPTIONS);
const putCalls = [];

const mockFetch = async (url, init = {}) => {
  if ((init.method || "GET") === "GET") {
    return {
      ok: true,
      status: 200,
      json: async () => prs,
      text: async () => JSON.stringify(prs),
    };
  }
  putCalls.push({ url, body: init.body || "" });
  const match = /\\/pulls\\/(\\d+)\\/update-branch$/.exec(url);
  const prNum = match ? Number(match[1]) : 0;
  const spec = putResponses[prNum] || { status: 202, body: { message: "Updating pull request branch." } };
  return {
    ok: spec.status >= 200 && spec.status < 300,
    status: spec.status,
    json: async () => spec.body,
    text: async () => JSON.stringify(spec.body),
  };
};

const report = await mod.updateOpenPrBranches(
  {
    owner: "beer-sakthai",
    repo: "Hugging-Face-Land",
    baseBranch: "main",
    token: "test-token",
    ...extraOptions,
  },
  mockFetch,
);
console.log(JSON.stringify({ ...report, putCalls }));
`;

	const output = execFileSync(
		process.execPath,
		["--input-type=module", "-e", harnessCode],
		{
			env: {
				...process.env,
				SCRIPT_PATH,
				MOCK_PRS: JSON.stringify(prs),
				MOCK_PUT_RESPONSES: JSON.stringify(putResponses),
				EXTRA_OPTIONS: JSON.stringify(extraOptions),
			},
			encoding: "utf8",
		},
	);

	return JSON.parse(output.trim());
}

test("auto-update-pr-branches updates eligible PRs and skips drafts, opt-out labels, and locked forks", () => {
	const mockPrs: MockPr[] = [
		{
			number: 10,
			title: "feat: add menu colors",
			draft: false,
			maintainer_can_modify: true,
			labels: [],
			head: {
				ref: "feat/menu-colors",
				sha: "aaa111",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
		{
			number: 11,
			title: "feat: wip draft",
			draft: true,
			maintainer_can_modify: true,
			labels: [],
			head: {
				ref: "feat/wip",
				sha: "bbb222",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
		{
			number: 12,
			title: "chore: pinned branch",
			draft: false,
			maintainer_can_modify: true,
			labels: [{ name: "no-auto-update" }],
			head: {
				ref: "chore/pinned",
				sha: "ccc333",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
		{
			number: 13,
			title: "fix: external fork without maintainer edits",
			draft: false,
			maintainer_can_modify: false,
			labels: [],
			head: {
				ref: "fix/fork",
				sha: "ddd444",
				repo: { full_name: "someone-else/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
	];

	const report = runUpdaterHarness(mockPrs, {
		10: { status: 202, body: { message: "Updating pull request branch." } },
	});

	assert.equal(report.totalOpen, 4);
	assert.equal(report.putCalls.length, 1);
	assert.match(report.putCalls[0].url, /\/pulls\/10\/update-branch$/);
	assert.equal(report.putCalls[0].body, JSON.stringify({ expected_head_sha: "aaa111" }));

	const byNumber = new Map(report.results.map((item) => [item.number, item]));
	assert.equal(byNumber.get(10)?.status, "updated");
	assert.equal(byNumber.get(11)?.status, "skipped");
	assert.match(byNumber.get(11)?.message ?? "", /Draft PR/);
	assert.equal(byNumber.get(12)?.status, "skipped");
	assert.match(byNumber.get(12)?.message ?? "", /no-auto-update/);
	assert.equal(byNumber.get(13)?.status, "skipped");
	assert.match(byNumber.get(13)?.message ?? "", /Fork PR/);
});

test("auto-update-pr-branches handles merge conflicts gracefully and still updates remaining PRs", () => {
	const mockPrs: MockPr[] = [
		{
			number: 20,
			title: "fix: conflicting PR",
			draft: false,
			maintainer_can_modify: true,
			labels: [],
			head: {
				ref: "fix/conflict",
				sha: "eee555",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
		{
			number: 21,
			title: "feat: clean PR",
			draft: false,
			maintainer_can_modify: true,
			labels: [],
			head: {
				ref: "feat/clean",
				sha: "fff666",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
	];

	const report = runUpdaterHarness(mockPrs, {
		20: { status: 422, body: { message: "merge conflict between base and head" } },
		21: { status: 202, body: { message: "Updating pull request branch." } },
	});

	assert.equal(report.putCalls.length, 2);
	const byNumber = new Map(report.results.map((item) => [item.number, item]));
	assert.equal(byNumber.get(20)?.status, "conflict");
	assert.equal(byNumber.get(21)?.status, "updated");
});

test("auto-update-pr-branches supports includeDrafts and single PR targeting", () => {
	const mockPrs: MockPr[] = [
		{
			number: 30,
			title: "feat: targeted draft",
			draft: true,
			maintainer_can_modify: true,
			labels: [],
			head: {
				ref: "feat/draft-30",
				sha: "300aaa",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
		{
			number: 31,
			title: "feat: other PR",
			draft: false,
			maintainer_can_modify: true,
			labels: [],
			head: {
				ref: "feat/other-31",
				sha: "310bbb",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
			base: {
				ref: "main",
				sha: "base000",
				repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
			},
		},
	];

	const report = runUpdaterHarness(
		mockPrs,
		{ 30: { status: 202, body: { message: "Updating pull request branch." } } },
		{ includeDrafts: true, onlyPrNumber: 30 },
	);

	assert.equal(report.putCalls.length, 1);
	assert.equal(report.results.length, 1);
	assert.equal(report.results[0].number, 30);
	assert.equal(report.results[0].status, "updated");
});
