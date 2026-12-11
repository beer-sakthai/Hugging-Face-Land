#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const GITHUB_API_BASE = "https://api.github.com";
const OPT_OUT_LABELS = new Set([
	"no-auto-update",
	"do-not-update",
	"hold",
	"wip",
]);

/**
 * Decides whether an open pull request should have its branch updated from base.
 *
 * @param {object} pr
 * @param {{ includeDrafts?: boolean; onlyPrNumber?: number | null }} [options]
 */
export function evaluatePrForUpdate(pr, options = {}) {
	const includeDrafts = Boolean(options.includeDrafts);
	const onlyPrNumber = options.onlyPrNumber ?? null;

	if (onlyPrNumber !== null && pr.number !== onlyPrNumber) {
		return { shouldUpdate: false, status: "skipped", reason: "Not the selected PR" };
	}

	if (pr.draft && !includeDrafts) {
		return { shouldUpdate: false, status: "skipped", reason: "Draft PR" };
	}

	const labels = Array.isArray(pr.labels)
		? pr.labels.map((label) => String(label?.name ?? "").toLowerCase())
		: [];
	const optOut = labels.find((name) => OPT_OUT_LABELS.has(name));
	if (optOut) {
		return {
			shouldUpdate: false,
			status: "skipped",
			reason: `Opted out via label "${optOut}"`,
		};
	}

	if (!pr.head?.repo?.full_name) {
		return {
			shouldUpdate: false,
			status: "skipped",
			reason: "Source branch repository was deleted",
		};
	}

	const isFork =
		pr.base?.repo?.full_name &&
		pr.head.repo.full_name.toLowerCase() !==
			pr.base.repo.full_name.toLowerCase();

	if (isFork && pr.maintainer_can_modify === false) {
		return {
			shouldUpdate: false,
			status: "skipped",
			reason: "Fork PR does not allow maintainer edits",
		};
	}

	if (pr.mergeable_state === "clean" && pr.base?.sha && pr.head?.sha === pr.base.sha) {
		return {
			shouldUpdate: false,
			status: "up-to-date",
			reason: "Already up to date with base branch",
		};
	}

	return { shouldUpdate: true, status: "pending", reason: "Eligible for update" };
}

function buildHeaders(token) {
	return {
		Accept: "application/vnd.github+json",
		Authorization: `Bearer ${token}`,
		"X-GitHub-Api-Version": "2022-11-28",
		"User-Agent": "auto-update-branch-workflow",
		"Content-Type": "application/json",
	};
}

/**
 * Fetches all open pull requests targeting `baseBranch`, then calls GitHub's
 * official "Update branch" API (`PUT /pulls/{number}/update-branch`) on each
 * eligible PR.
 */
export async function updateOpenPrBranches(config, fetchImpl = fetch) {
	const {
		owner,
		repo,
		baseBranch = "main",
		token,
		includeDrafts = false,
		onlyPrNumber = null,
		dryRun = false,
	} = config;

	if (!owner || !repo) {
		throw new Error("Missing repository owner or name (GITHUB_REPOSITORY).");
	}
	if (!token) {
		throw new Error("Missing GitHub token (GITHUB_TOKEN).");
	}

	const headers = buildHeaders(token);
	const allPrs = [];
	let page = 1;

	while (page <= 10) {
		const url = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls?state=open&base=${encodeURIComponent(baseBranch)}&per_page=100&page=${page}`;
		const res = await fetchImpl(url, { method: "GET", headers });
		if (!res.ok) {
			const detail = await res.text().catch(() => "");
			throw new Error(
				`Failed to list open PRs targeting "${baseBranch}" (HTTP ${res.status}): ${detail}`,
			);
		}
		const batch = await res.json();
		if (!Array.isArray(batch) || batch.length === 0) break;
		allPrs.push(...batch);
		if (batch.length < 100) break;
		page += 1;
	}

	const results = [];

	for (const pr of allPrs) {
		const decision = evaluatePrForUpdate(pr, { includeDrafts, onlyPrNumber });
		if (!decision.shouldUpdate) {
			if (onlyPrNumber === null || pr.number === onlyPrNumber) {
				results.push({
					number: pr.number,
					title: pr.title,
					branch: pr.head?.ref ?? "unknown",
					status: decision.status,
					message: decision.reason,
				});
			}
			continue;
		}

		if (dryRun) {
			results.push({
				number: pr.number,
				title: pr.title,
				branch: pr.head?.ref ?? "unknown",
				status: "dry-run",
				message: `Would update branch with latest "${baseBranch}"`,
			});
			continue;
		}

		const updateUrl = `${GITHUB_API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/pulls/${pr.number}/update-branch`;
		const body = pr.head?.sha
			? JSON.stringify({ expected_head_sha: pr.head.sha })
			: JSON.stringify({});

		const updateRes = await fetchImpl(updateUrl, {
			method: "PUT",
			headers,
			body,
		});

		if (updateRes.ok) {
			results.push({
				number: pr.number,
				title: pr.title,
				branch: pr.head?.ref ?? "unknown",
				status: "updated",
				message: `Updated branch with latest "${baseBranch}"`,
			});
			continue;
		}

		let apiMessage = "";
		try {
			const payload = await updateRes.json();
			apiMessage = String(payload?.message ?? "");
		} catch {
			apiMessage = await updateRes.text().catch(() => "");
		}

		const lower = apiMessage.toLowerCase();
		if (updateRes.status === 422 && lower.includes("already")) {
			results.push({
				number: pr.number,
				title: pr.title,
				branch: pr.head?.ref ?? "unknown",
				status: "up-to-date",
				message: `Already up to date with "${baseBranch}"`,
			});
		} else if (
			updateRes.status === 422 &&
			(lower.includes("conflict") || lower.includes("merge"))
		) {
			results.push({
				number: pr.number,
				title: pr.title,
				branch: pr.head?.ref ?? "unknown",
				status: "conflict",
				message: `Merge conflict — needs manual update (${apiMessage || "HTTP 422"})`,
			});
		} else if (updateRes.status === 403 || updateRes.status === 404) {
			results.push({
				number: pr.number,
				title: pr.title,
				branch: pr.head?.ref ?? "unknown",
				status: "skipped",
				message: `No write access to update branch (${apiMessage || `HTTP ${updateRes.status}`})`,
			});
		} else {
			results.push({
				number: pr.number,
				title: pr.title,
				branch: pr.head?.ref ?? "unknown",
				status: "error",
				message: `Update failed (HTTP ${updateRes.status}): ${apiMessage || "Unknown error"}`,
			});
		}
	}

	return {
		baseBranch,
		totalOpen: allPrs.length,
		results,
	};
}

function writeSummary(report) {
	const summaryPath = process.env.GITHUB_STEP_SUMMARY;
	if (!summaryPath) return;

	const lines = [
		`### Auto Update PR Branches (base: \`${report.baseBranch}\`)`,
		"",
	];

	if (report.results.length === 0) {
		lines.push(`No open pull requests targeting \`${report.baseBranch}\` needed an update.`);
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

	appendFileSync(summaryPath, `${lines.join("\n")}\n`, "utf8");
}

async function main() {
	const fullRepo = process.env.GITHUB_REPOSITORY ?? "";
	const [owner, repo] = fullRepo.split("/");
	const baseBranch = (process.env.BASE_BRANCH ?? "main").trim() || "main";
	const token = process.env.GITHUB_TOKEN ?? "";
	const includeDrafts = process.env.INCLUDE_DRAFTS === "true";
	const dryRun = process.env.DRY_RUN === "true";
	const rawPr = (process.env.ONLY_PR_NUMBER ?? "").trim();
	const onlyPrNumber = rawPr ? Number.parseInt(rawPr, 10) : null;

	if (rawPr && !Number.isInteger(onlyPrNumber)) {
		console.error(`::error::Invalid pr_number input "${rawPr}". Must be a number.`);
		process.exit(1);
	}

	const report = await updateOpenPrBranches({
		owner,
		repo,
		baseBranch,
		token,
		includeDrafts,
		onlyPrNumber,
		dryRun,
	});

	writeSummary(report);

	if (report.results.length === 0) {
		console.log(`No open PRs targeting "${report.baseBranch}" to update.`);
		return;
	}

	let hardErrors = 0;
	for (const item of report.results) {
		console.log(
			`PR #${item.number} (${item.branch}) -> [${item.status}] ${item.message}`,
		);
		if (item.status === "conflict") {
			console.warn(
				`::warning::PR #${item.number} (${item.branch}) has a merge conflict with "${report.baseBranch}" and needs a manual update.`,
			);
		} else if (item.status === "error") {
			hardErrors += 1;
			console.error(`::error::PR #${item.number}: ${item.message}`);
		}
	}

	if (hardErrors > 0) {
		process.exit(1);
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
