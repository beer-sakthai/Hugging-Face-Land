import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";

const SCRIPT_PATH = resolve(
	process.cwd(),
	".github/scripts/update-branch-pr.mjs",
);

interface MockRouteResult {
	status: number;
	body: unknown;
}

function runSyncHarness(
	config: Record<string, unknown>,
	routes: Record<string, MockRouteResult>,
): {
	outcome?: Record<string, unknown>;
	error?: string;
	calls: Array<{ method: string; url: string; body: string }>;
} {
	const harness = `
import { pathToFileURL } from "node:url";
const mod = await import(pathToFileURL(process.env.SCRIPT_PATH).href);
const config = JSON.parse(process.env.TEST_CONFIG);
const routes = JSON.parse(process.env.TEST_ROUTES);
const calls = [];

const mockFetch = async (url, init = {}) => {
  const method = (init.method || "GET").toUpperCase();
  calls.push({ method, url, body: init.body || "" });
  const key = method + " " + url.replace(/^https:\\/\\/api\\.github\\.com/, "");
  const matchedKey = Object.keys(routes).find((k) => key.startsWith(k));
  const spec = matchedKey ? routes[matchedKey] : { status: 404, body: { message: "Not found: " + key } };
  return {
    ok: spec.status >= 200 && spec.status < 300,
    status: spec.status,
    json: async () => spec.body,
    text: async () => JSON.stringify(spec.body),
  };
};

try {
  const outcome = await mod.syncBranchAndPullRequest(
    {
      owner: "beer-sakthai",
      repo: "Hugging-Face-Land",
      token: "test-token",
      ...config,
    },
    mockFetch,
  );
  console.log(JSON.stringify({ outcome, calls }));
} catch (err) {
  console.log(JSON.stringify({ error: err instanceof Error ? err.message : String(err), calls }));
}
`;

	const out = execFileSync(
		process.execPath,
		["--input-type=module", "-e", harness],
		{
			env: {
				...process.env,
				SCRIPT_PATH,
				TEST_CONFIG: JSON.stringify(config),
				TEST_ROUTES: JSON.stringify(routes),
			},
			encoding: "utf8",
		},
	);

	return JSON.parse(out.trim());
}

test("update-branch-pr opens a new PR into main when a base branch has new commits", () => {
	const res = runSyncHarness(
		{ sourceBranch: "develop", targetBranch: "main" },
		{
			"GET /repos/beer-sakthai/Hugging-Face-Land/compare/main...develop": {
				status: 200,
				body: { ahead_by: 3, behind_by: 0 },
			},
			"GET /repos/beer-sakthai/Hugging-Face-Land/pulls?state=open": {
				status: 200,
				body: [],
			},
			"POST /repos/beer-sakthai/Hugging-Face-Land/pulls": {
				status: 201,
				body: { number: 42, html_url: "https://github.com/beer-sakthai/Hugging-Face-Land/pull/42" },
			},
		},
	);

	assert.equal(res.error, undefined);
	assert.equal(res.outcome?.action, "created");
	assert.equal(res.outcome?.prNumber, 42);
	const postCall = res.calls.find((c) => c.method === "POST");
	assert.ok(postCall, "Expected POST /pulls call");
	const payload = JSON.parse(postCall.body);
	assert.equal(payload.head, "develop");
	assert.equal(payload.base, "main");
	assert.equal(payload.title, "chore(sync): update main from develop");
});

test("update-branch-pr updates an existing open PR and syncs its branch when behind main", () => {
	const res = runSyncHarness(
		{ sourceBranch: "staging", targetBranch: "main" },
		{
			"GET /repos/beer-sakthai/Hugging-Face-Land/compare/main...staging": {
				status: 200,
				body: { ahead_by: 2, behind_by: 1 },
			},
			"GET /repos/beer-sakthai/Hugging-Face-Land/pulls?state=open": {
				status: 200,
				body: [
					{
						number: 18,
						html_url: "https://github.com/beer-sakthai/Hugging-Face-Land/pull/18",
						head: { sha: "abc999" },
					},
				],
			},
			"PATCH /repos/beer-sakthai/Hugging-Face-Land/pulls/18": {
				status: 200,
				body: { number: 18 },
			},
			"PUT /repos/beer-sakthai/Hugging-Face-Land/pulls/18/update-branch": {
				status: 202,
				body: { message: "Updating pull request branch." },
			},
		},
	);

	assert.equal(res.error, undefined);
	assert.equal(res.outcome?.action, "updated");
	assert.equal(res.outcome?.prNumber, 18);
	assert.equal(res.outcome?.branchUpdateStatus, "updated");
	assert.ok(res.calls.some((c) => c.method === "PATCH"));
	assert.ok(res.calls.some((c) => c.method === "PUT"));
});

test("update-branch-pr skips creating a PR when the base branch has no commits ahead of main", () => {
	const res = runSyncHarness(
		{ sourceBranch: "develop", targetBranch: "main" },
		{
			"GET /repos/beer-sakthai/Hugging-Face-Land/compare/main...develop": {
				status: 200,
				body: { ahead_by: 0, behind_by: 0 },
			},
		},
	);

	assert.equal(res.error, undefined);
	assert.equal(res.outcome?.action, "up-to-date");
	assert.equal(res.calls.length, 1);
});

test("update-branch-pr updates open PR branches when commits are pushed directly to main", () => {
	const res = runSyncHarness(
		{ sourceBranch: "main", targetBranch: "main" },
		{
			"GET /repos/beer-sakthai/Hugging-Face-Land/pulls?state=open&base=main": {
				status: 200,
				body: [
					{
						number: 7,
						title: "feat: feature branch",
						draft: false,
						maintainer_can_modify: true,
						labels: [],
						head: {
							ref: "feat/demo",
							sha: "sha777",
							repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
						},
						base: {
							ref: "main",
							sha: "sha000",
							repo: { full_name: "beer-sakthai/Hugging-Face-Land" },
						},
					},
				],
			},
			"PUT /repos/beer-sakthai/Hugging-Face-Land/pulls/7/update-branch": {
				status: 202,
				body: { message: "Updating pull request branch." },
			},
		},
	);

	assert.equal(res.error, undefined);
	assert.equal(res.outcome?.mode, "update-open-prs");
	assert.ok(res.calls.some((c) => c.method === "PUT" && c.url.endsWith("/pulls/7/update-branch")));
});

test("update-branch-pr gives a clear actionable error when repo settings block Actions PR creation", () => {
	const res = runSyncHarness(
		{ sourceBranch: "develop", targetBranch: "main" },
		{
			"GET /repos/beer-sakthai/Hugging-Face-Land/compare/main...develop": {
				status: 200,
				body: { ahead_by: 1, behind_by: 0 },
			},
			"GET /repos/beer-sakthai/Hugging-Face-Land/pulls?state=open": {
				status: 200,
				body: [],
			},
			"POST /repos/beer-sakthai/Hugging-Face-Land/pulls": {
				status: 403,
				body: { message: "GitHub Actions is not permitted to create or approve pull requests." },
			},
		},
	);

	assert.match(
		res.error ?? "",
		/Allow GitHub Actions to create and approve pull requests/,
	);
});
