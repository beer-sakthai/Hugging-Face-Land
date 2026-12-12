#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { updateOpenPrBranches } from "./auto-update-pr-branches.mjs";

const GITHUB_API_BASE = "https://api.github.com";

function buildHeaders(token) {
	return {
		Accept: "application/vnd.github+json",
		Authorization: `Bearer ${token}`,
		"X-GitHub-Api-Version": "2022-11-28",
		"User-Agent": "update-branch-workflow",
		"Content-Type": "application/json",
	};
}

function buildSyncPrTitle(sourceBranch, targetBranch) {
	return `chore(sync): update ${targetBranch} from ${sourceBranch}`;
}

function buildSyncPrBody(sourceBranch, targetBranch, aheadBy, behindBy) {
	const lines = [
		"## Automated Branch Update",
		"",
		`This pull request was automatically opened or updated after new changes were pushed to \`${sourceBranch}\`.`,
		"",
		`- **Source branch**: \`${sourceBranch}\``,
		`- **Target branch**: \`${targetBranch}\``,
		`- **Commits ahead of \`${targetBranch}\`**: \`${aheadBy}\``,
	];
	if (behindBy > 0) {
		lines.push(
			`- **Sync note**: \`${sourceBranch}\` was \`${behindBy}\` commit(s) behind \`${targetBranch}\`; an automatic branch update was requested.`,
		);
	}
	return lines.join("\n");
}

async function readApiMessage(res) {
	try {
		const payload = await res.json();
		return String(payload?.message ?? "");
	} catch {
		return await res.text().catch(() => "");
	}
}

/**
 * Syncs branch updates into `targetBranch` (default: `main`):
 * - When `sourceBranch === targetBranch` (push to `main`): triggers GitHub's
 *   "Update branch" API on all eligible open PRs targeting `targetBranch`.
 * - When `sourceBranch !== targetBranch` (push to a base/integration branch
 *   like `develop`, `staging`, `base`, or `release/*`): compares against
 *   `targetBranch` and opens or updates a Pull Request into `targetBranch`.
 */
export async function syncBranchAndPullRequest(config, fetchImpl = fetch) {
	const {
		owner,
		repo,
		sourceBranch,
		targetBranch = "main",
		token,
		includeDrafts = false,
	} = config;

	if (!owner || !repo) {
		throw new Error("Missing repository owner or name (GITHUB_REPOSITORY).");
	}
	if (!token) {
		throw new Error("Missing GitHub token (GITHUB_TOKEN).");
	}
	if (!sourceBranch) {
		throw new Error("Missing source branch name (SOURCE_BRANCH).");
	}

	// Mode 1: New commits landed directly on main -> update all open PR branches targeting main
	if (sourceBranch === targetBranch) {
		const report = await updateOpenPrBranches(
			{
				owner,
				repo,
				baseBranch: targetBranch,
				token,
				includeDrafts,
			},
			fetchImpl,
		);
		return {
			mode: "update-open-prs",
			sourceBranch,
			targetBranch,
			report,
		};
	}

	// Mode 2: New commits landed on a base/integration branch -> open or update PR into main
	const headers = buildHeaders(token);
	const compareUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/compare/${encodeURIComponent(targetBranch)}...${encodeURIComponent(sourceBranch)}`;
	const compareRes = await fetchImpl(compareUrl, { method: "GET", headers });
	if (!compareRes.ok) {
		const detail = await readApiMessage(compareRes);
		throw new Error(
			`Failed to compare "${targetBranch}...${sourceBranch}" (HTTP ${compareRes.status}): ${detail}`,
		);
	}

	const compare = await compareRes.json();
	const aheadBy = Number(compare?.ahead_by ?? 0);
	const behindBy = Number(compare?.behind_by ?? 0);

	if (aheadBy <= 0) {
		return {
			mode: "sync-pr",
			action: "up-to-date",
			sourceBranch,
			targetBranch,
			aheadBy,
			behindBy,
			message: `Branch "${sourceBranch}" has no new commits ahead of "${targetBranch}".`,
		};
	}

	const headFilter = `${owner}:${sourceBranch}`;
	const listPrsUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?state=open&head=${encodeURIComponent(headFilter)}&base=${encodeURIComponent(targetBranch)}&per_page=10`;
	const listRes = await fetchImpl(listPrsUrl, { method: "GET", headers });
	if (!listRes.ok) {
		const detail = await readApiMessage(listRes);
		throw new Error(
			`Failed to check existing PRs for "${sourceBranch}" -> "${targetBranch}" (HTTP ${listRes.status}): ${detail}`,
		);
	}

	const existingPrs = await listRes.json();
	const existingPr = Array.isArray(existingPrs) ? existingPrs[0] : null;
	const title = buildSyncPrTitle(sourceBranch, targetBranch);
	const body = buildSyncPrBody(sourceBranch, targetBranch, aheadBy, behindBy);

	if (existingPr) {
		const patchUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${existingPr.number}`;
		const patchRes = await fetchImpl(patchUrl, {
			method: "PATCH",
			headers,
			body: JSON.stringify({ title, body }),
		});
		if (!patchRes.ok) {
			const detail = await readApiMessage(patchRes);
			throw new Error(
				`Failed to update PR #${existingPr.number} (HTTP ${patchRes.status}): ${detail}`,
			);
		}

		let branchUpdateStatus = "not-needed";
		if (behindBy > 0) {
			const updateBranchUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${existingPr.number}/update-branch`;
			const putBody = existingPr.head?.sha
				? JSON.stringify({ expected_head_sha: existingPr.head.sha })
				: JSON.stringify({});
			const putRes = await fetchImpl(updateBranchUrl, {
				method: "PUT",
				headers,
				body: putBody,
			});
			if (putRes.ok) {
				branchUpdateStatus = "updated";
			} else {
				const detail = await readApiMessage(putRes);
				const lower = detail.toLowerCase();
				if (putRes.status === 422 && lower.includes("conflict")) {
					branchUpdateStatus = "conflict";
				} else if (putRes.status === 422 && lower.includes("already")) {
					branchUpdateStatus = "up-to-date";
				} else {
					throw new Error(
						`Failed to update branch on PR #${existingPr.number} (HTTP ${putRes.status}): ${detail}`,
					);
				}
			}
		}

		return {
			mode: "sync-pr",
			action: "updated",
			prNumber: existingPr.number,
			prUrl: existingPr.html_url ?? "",
			sourceBranch,
			targetBranch,
			aheadBy,
			behindBy,
			branchUpdateStatus,
			message: `Updated open PR #${existingPr.number} (${sourceBranch} -> ${targetBranch}).`,
		};
	}

	const createUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls`;
	const createRes = await fetchImpl(createUrl, {
		method: "POST",
		headers,
		body: JSON.stringify({
			title,
			head: sourceBranch,
			base: targetBranch,
			body,
			maintainer_can_modify: true,
		}),
	});

	if (!createRes.ok) {
		const detail = await readApiMessage(createRes);
		if (
			createRes.status === 403 &&
			detail.toLowerCase().includes("not permitted to create or approve pull requests")
		) {
			throw new Error(
				'GitHub blocked PR creation. Enable Settings -> Actions -> General -> Workflow permissions -> "Allow GitHub Actions to create and approve pull requests" (or add an AUTO_UPDATE_TOKEN secret).',
			);
		}
		throw new Error(
			`Failed to open PR from "${sourceBranch}" into "${targetBranch}" (HTTP ${createRes.status}): ${detail}`,
		);
	}

	const createdPr = await createRes.json();
	return {
		mode: "sync-pr",
		action: "created",
		prNumber: createdPr.number,
		prUrl: createdPr.html_url ?? "",
		sourceBranch,
		targetBranch,
		aheadBy,
		behindBy,
		branchUpdateStatus: "not-needed",
		message: `Opened PR #${createdPr.number} (${sourceBranch} -> ${targetBranch}).`,
	};
}

function writeSummary(outcome) {
	const summaryPath = process.env.GITHUB_STEP_SUMMARY;
	if (!summaryPath) return;

	const lines = ["### Update Branch & Pull Request Sync", ""];

	if (outcome.mode === "update-open-prs") {
		const { report } = outcome;
		lines.push(
			`- **Trigger**: Push to \`${outcome.targetBranch}\` — checked \`${report.totalOpen}\` open PR(s).`,
		);
		lines.push("");
		if (report.results.length === 0) {
			lines.push(`No open pull requests targeting \`${outcome.targetBranch}\` needed an update.`);
		} else {
			lines.push("| PR | Branch | Status | Details |");
			lines.push("| --- | --- | --- | --- |");
			for (const item of report.results) {
				const safeBranch = String(item.branch).replace(/`/g, "'");
				const safeMsg = String(item.message).replace(/\|/g, "\\|");
				lines.push(
					`| #${item.number} | \`${safeBranch}\` | **${item.status}** | ${safeMsg} |`,
				);
			}
		}
	} else {
		lines.push(`- **Source Branch**: \`${outcome.sourceBranch}\``);
		lines.push(`- **Target Branch**: \`${outcome.targetBranch}\``);
		lines.push(`- **Action**: **${outcome.action}**`);
		if (outcome.prNumber) {
			lines.push(`- **Pull Request**: #${outcome.prNumber}`);
		}
		lines.push(`- **Details**: ${outcome.message}`);
	}

	appendFileSync(summaryPath, `${lines.join("\n")}\n`, "utf8");
}

async function main() {
	const fullRepo = process.env.GITHUB_REPOSITORY ?? "";
	const [owner, repo] = fullRepo.split("/");
	const sourceBranch = (process.env.SOURCE_BRANCH ?? "").trim();
	const targetBranch = (process.env.TARGET_BRANCH ?? "main").trim() || "main";
	const token = process.env.GITHUB_TOKEN ?? "";
	const includeDrafts = process.env.INCLUDE_DRAFTS === "true";

	const outcome = await syncBranchAndPullRequest({
		owner,
		repo,
		sourceBranch,
		targetBranch,
		token,
		includeDrafts,
	});

	writeSummary(outcome);

	if (outcome.mode === "update-open-prs") {
		let hardErrors = 0;
		for (const item of outcome.report.results) {
			console.log(
				`PR #${item.number} (${item.branch}) -> [${item.status}] ${item.message}`,
			);
			if (item.status === "conflict") {
				console.warn(
					`::warning::PR #${item.number} (${item.branch}) has a merge conflict with "${outcome.targetBranch}".`,
				);
			} else if (item.status === "error") {
				hardErrors += 1;
				console.error(`::error::PR #${item.number}: ${item.message}`);
			}
		}
		if (hardErrors > 0) process.exit(1);
		return;
	}

	console.log(`PASS: ${outcome.message}`);
	if (outcome.branchUpdateStatus === "conflict") {
		console.warn(
			`::warning::PR #${outcome.prNumber} has a merge conflict with "${outcome.targetBranch}" and needs a manual rebase/merge.`,
		);
	}
}

const isDirectRun =
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
	main().catch((err) => {
		console.error(`::error::${err instanceof Error ? err.message : String(err)}`);
		process.exit(1);
	});
}
