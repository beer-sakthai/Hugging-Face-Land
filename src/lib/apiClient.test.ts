import test from "node:test";
import assert from "node:assert/strict";
import {
	ApiRequestError,
	extractApiErrorMessage,
	shouldRetryApiError,
} from "./apiClient";

test("extractApiErrorMessage normalizes flat, nested, and empty API error payloads", () => {
	assert.deepEqual(
		extractApiErrorMessage(
			{
				error: { code: "RATE_LIMITED", message: "Too many requests." },
				requestId: "req-1",
				retryAfterSeconds: 12,
			},
			"Fallback error",
		),
		{
			message: "Too many requests.",
			code: "RATE_LIMITED",
			requestId: "req-1",
			retryAfterSeconds: 12,
		},
	);

	assert.deepEqual(
		extractApiErrorMessage(
			{ error: "Select at least one valid protobuf schema." },
			"Fallback error",
		),
		{
			message: "Select at least one valid protobuf schema.",
			code: "API_ERROR",
			requestId: undefined,
			retryAfterSeconds: undefined,
		},
	);

	assert.deepEqual(extractApiErrorMessage(null, "Fallback error"), {
		message: "Fallback error",
		code: "API_ERROR",
	});
});

test("shouldRetryApiError skips 4xx client errors and retries transient 5xx and network errors", () => {
	const badRequest = new ApiRequestError({
		message: "Invalid input",
		status: 400,
		code: "INVALID_INPUT",
	});
	const notFound = new ApiRequestError({
		message: "Not found",
		status: 404,
		code: "NOT_FOUND",
	});
	const rateLimited = new ApiRequestError({
		message: "Rate limited",
		status: 429,
		code: "RATE_LIMITED",
	});
	const timeout = new ApiRequestError({
		message: "Timed out",
		status: 408,
		code: "TIMEOUT",
		isNetworkError: true,
	});
	const serverError = new ApiRequestError({
		message: "Server down",
		status: 503,
		code: "INTERNAL_ERROR",
	});

	assert.equal(shouldRetryApiError(0, badRequest, 2), false);
	assert.equal(shouldRetryApiError(0, notFound, 2), false);
	assert.equal(shouldRetryApiError(0, rateLimited, 2), false);
	assert.equal(shouldRetryApiError(0, timeout, 2), true);
	assert.equal(shouldRetryApiError(1, serverError, 2), true);
	assert.equal(shouldRetryApiError(2, serverError, 2), false);
});
