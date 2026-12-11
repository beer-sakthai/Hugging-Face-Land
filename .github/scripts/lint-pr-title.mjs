#!/usr/bin/env node
import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const ALLOWED_TYPES = [
	"feat",
	"fix",
	"docs",
	"style",
	"refactor",
	"perf",
	"test",
	"build",
	"ci",
	"chore",
	"revert",
];

const CONVENTIONAL_PATTERN =
	/^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-zA-Z0-9._/@ -]+\))?!?: (.+)$/i;

const AUTOMATED_GITHUB_PATTERN = /^(Revert ".+"|Merge .+|Bump .+)$/i;
const PLACEHOLDER_PATTERN = /^(wip|test|fix|update|temp|tmp|todo|\.+|-+)$/i;
const BOT_AUTHORS = new Set([
	"dependabot[bot]",
	"app/dependabot",
	"renovate[bot]",
	"app/renovate",
	"github-actions[bot]",
]);

const MIN_SUBJECT_LENGTH = 3;
const MAX_TITLE_LENGTH = 160;

/**
 * Validates a Pull Request title.
 * - Passes Conventional Commits, automated GitHub/bot PRs, and clear descriptive titles.
 * - Fails empty, placeholder, or overly short titles (or non-conventional titles when strict=true).
 *
 * @param {string} rawTitle
 * @param {{ author?: string; strict?: boolean }} [options]
 */
export function validatePrTitle(rawTitle, options = {}) {
	const title = String(rawTitle ?? "").trim();
	const author = String(options.author ?? "")
		.trim()
		.toLowerCase();
	const strict = Boolean(options.strict);

	if (!title) {
		return {
			valid: false,
			reason: "The pull request title is empty.",
			suggestion:
				"Add a short title starting with a type, like: feat: add section theme colors",
		};
	}

	if (title.length < MIN_SUBJECT_LENGTH || PLACEHOLDER_PATTERN.test(title)) {
		return {
			valid: false,
			reason: `The PR title "${title}" is too short or generic to describe the change.`,
			suggestion:
				"Use a short, clear title such as: feat: add menu theme colors or fix: resolve PR lint error",
		};
	}

	if (BOT_AUTHORS.has(author) || AUTOMATED_GITHUB_PATTERN.test(title)) {
		return {
			valid: true,
			type: "automated",
			scope: null,
			subject: title,
			message: "Accepted automated or bot pull request title.",
		};
	}

	const match = CONVENTIONAL_PATTERN.exec(title);
	if (match) {
		const [, rawType, rawScope, rawSubject] = match;
		const type = rawType.toLowerCase();
		const subject = rawSubject.trim();
		const scope = rawScope ? rawScope.slice(1, -1).trim() : null;

		if (rawScope && !scope) {
			return {
				valid: false,
				reason: "The scope inside parentheses () cannot be empty.",
				suggestion: `Use "${type}: ${subject}" or add a scope like "${type}(ui): ${subject}".`,
			};
		}

		if (subject.length < MIN_SUBJECT_LENGTH) {
			return {
				valid: false,
				reason: `The title description "${subject}" is too short (use at least ${MIN_SUBJECT_LENGTH} characters).`,
				suggestion: `Describe what changed, e.g. "${type}: update navigation colors".`,
			};
		}

		if (title.length > MAX_TITLE_LENGTH) {
			return {
				valid: false,
				reason: `The PR title is ${title.length} characters long (maximum is ${MAX_TITLE_LENGTH}).`,
				suggestion: "Shorten the title and put extra details in the PR description.",
			};
		}

		return {
			valid: true,
			type,
			scope,
			subject,
			message: `Valid Conventional Commit PR title (${type}${scope ? `(${scope})` : ""}).`,
		};
	}

	if (!strict) {
		if (title.length > MAX_TITLE_LENGTH) {
			return {
				valid: false,
				reason: `The PR title is ${title.length} characters long (maximum is ${MAX_TITLE_LENGTH}).`,
				suggestion: "Shorten the title and put extra details in the PR description.",
			};
		}

		return {
			valid: true,
			type: "descriptive",
			scope: null,
			subject: title,
			notice: `Tip: you can also use Conventional Commit format like "feat: ${title}".`,
			message: "Accepted descriptive PR title.",
		};
	}

	return {
		valid: false,
		reason: `PR title must start with a valid type followed by ": " (${ALLOWED_TYPES.join(", ")}).`,
		suggestion: `Examples: "feat: add new feature", "fix(ui): fix button contrast", "chore(deps): bump vite"`,
	};
}

function writeSummary(title, result) {
	const summaryPath = process.env.GITHUB_STEP_SUMMARY;
	if (!summaryPath) return;

	const safeTitle = String(title ?? "").replace(/`/g, "'");
	const lines = [
		"### PR Title Lint",
		"",
		`- **PR Title**: \`${safeTitle || "(empty)"}\``,
		`- **Status**: ${result.valid ? "Passed" : "Failed"}`,
	];

	if (result.valid) {
		lines.push(`- **Details**: ${result.message}`);
		if (result.notice) {
			lines.push(`- **Tip**: ${result.notice}`);
		}
	} else {
		lines.push(`- **Problem**: ${result.reason}`);
		lines.push(`- **How to fix**: ${result.suggestion}`);
	}

	appendFileSync(summaryPath, `${lines.join("\n")}\n`, "utf8");
}

function main() {
	const title = process.env.PR_TITLE ?? "";
	const author = process.env.PR_AUTHOR ?? "";
	const strict = process.env.STRICT_CONVENTIONAL === "true";
	const result = validatePrTitle(title, { author, strict });

	writeSummary(title, result);

	if (result.valid) {
		if (result.notice) {
			console.log(`::notice::${result.notice}`);
		}
		console.log(`PASS: ${result.message}`);
		console.log(`Title: ${title}`);
		process.exit(0);
	}

	console.error(`::error::PR Title Lint failed: ${result.reason}`);
	console.error(`Title received: "${title}"`);
	console.error(`How to fix: ${result.suggestion}`);
	process.exit(1);
}

const isDirectRun =
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
	main();
}
