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
	/^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-zA-Z0-9._/@ -]+\))?!?: (.+)$/;

const AUTOMATED_GITHUB_PATTERN = /^(Revert ".+"|Merge .+)$/;
const BOT_AUTHORS = new Set([
	"dependabot[bot]",
	"app/dependabot",
	"renovate[bot]",
	"app/renovate",
	"github-actions[bot]",
]);
const BOT_BUMP_PATTERN =
	/^((chore|build|ci|fix)(\([a-zA-Z0-9._/@ -]+\))?:?\s+)?[Bb]ump\s+.+/;

const MIN_SUBJECT_LENGTH = 3;
const MAX_TITLE_LENGTH = 160;

/**
 * Validates a Pull Request title against Conventional Commits while safely
 * allowing standard GitHub Revert/Merge titles and trusted bot dependency bumps.
 *
 * @param {string} rawTitle
 * @param {{ author?: string }} [options]
 */
export function validatePrTitle(rawTitle, options = {}) {
	const title = String(rawTitle ?? "").trim();
	const author = String(options.author ?? "")
		.trim()
		.toLowerCase();

	if (!title) {
		return {
			valid: false,
			reason: "The pull request title is empty.",
			suggestion:
				"Add a short title starting with a type, like: feat: add section theme colors",
		};
	}

	if (AUTOMATED_GITHUB_PATTERN.test(title)) {
		return {
			valid: true,
			type: "automated",
			scope: null,
			subject: title,
			message: "Valid automated GitHub pull request title.",
		};
	}

	const match = CONVENTIONAL_PATTERN.exec(title);
	if (match) {
		const [, type, rawScope, rawSubject] = match;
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

		if (title.length > MAX_TITLE_LENGTH && !BOT_AUTHORS.has(author)) {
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
			message: `Valid PR title (${type}${scope ? `(${scope})` : ""}).`,
		};
	}

	if (BOT_AUTHORS.has(author) && BOT_BUMP_PATTERN.test(title)) {
		return {
			valid: true,
			type: "chore",
			scope: "deps",
			subject: title,
			message: `Accepted trusted bot dependency update title from ${author}.`,
		};
	}

	// Build a friendly, easy-to-understand diagnostic for common mistakes
	const uppercaseTypeMatch =
		/^([A-Z][a-zA-Z]+)(\([^)]*\))?!?: (.+)$/.exec(title);
	if (uppercaseTypeMatch) {
		const lowerType = uppercaseTypeMatch[1].toLowerCase();
		if (ALLOWED_TYPES.includes(lowerType)) {
			const scopePart = uppercaseTypeMatch[2] ?? "";
			return {
				valid: false,
				reason: `The prefix "${uppercaseTypeMatch[1]}" must be lowercase.`,
				suggestion: `Change it to: ${lowerType}${scopePart}: ${uppercaseTypeMatch[3]}`,
			};
		}
	}

	const missingColonSpaceMatch =
		/^(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert)(\([a-zA-Z0-9._/@ -]+\))?!?(?::([^\s].*)|\s+(.+))$/.exec(
			title,
		);
	if (missingColonSpaceMatch) {
		const [, type, scopePart = "", afterColon, afterSpace] =
			missingColonSpaceMatch;
		const rest = (afterColon ?? afterSpace ?? "").trim();
		return {
			valid: false,
			reason: `Missing ": " (colon followed by a space) after "${type}${scopePart}".`,
			suggestion: `Change it to: ${type}${scopePart}: ${rest}`,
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
	} else {
		lines.push(`- **Problem**: ${result.reason}`);
		lines.push(`- **How to fix**: ${result.suggestion}`);
		lines.push("");
		lines.push("#### Accepted Formats");
		lines.push("- `feat: add new feature`");
		lines.push("- `fix(ui): resolve layout issue`");
		lines.push("- `docs: update README guide`");
		lines.push("- `chore(deps): bump package version`");
	}

	appendFileSync(summaryPath, `${lines.join("\n")}\n`, "utf8");
}

function main() {
	const title = process.env.PR_TITLE ?? "";
	const author = process.env.PR_AUTHOR ?? "";
	const result = validatePrTitle(title, { author });

	writeSummary(title, result);

	if (result.valid) {
		console.log(`PASS: ${result.message}`);
		console.log(`Title: ${title}`);
		process.exit(0);
	}

	console.error(`::error::PR Title Lint failed: ${result.reason}`);
	console.error(`Title received: "${title}"`);
	console.error(`How to fix: ${result.suggestion}`);
	console.error(`Allowed types: ${ALLOWED_TYPES.join(", ")}`);
	process.exit(1);
}

const isDirectRun =
	process.argv[1] &&
	import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
	main();
}
