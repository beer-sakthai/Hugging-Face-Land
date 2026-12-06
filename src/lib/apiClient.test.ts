import test from "node:test";
import assert from "node:assert/strict";
import {
	ApiRequestError,
	apiRequestJson,
	extractApiErrorMessage,
	shouldRetryApiError,
} from "./apiClient";

test("extractApiErrorMessage normalizes flat, nested, message-only, and empty API error payloads", () => {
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

	assert.deepEqual(
		extractApiErrorMessage(
			{ message: "Upstream temporarily unavailable", code: "UPSTREAM_503", requestId: "req-msg" },
			"Fallback error",
		),
		{
			message: "Upstream temporarily unavailable",
			code: "UPSTREAM_503",
			requestId: "req-msg",
			retryAfterSeconds: undefined,
		},
	);

	assert.deepEqual(extractApiErrorMessage(null, "Fallback error"), {
		message: "Fallback error",
		code: "API_ERROR",
	});
});

test("shouldRetryApiError skips 4xx client errors and retries transient 408, 5xx, network, and generic errors", () => {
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
	const requestTimeout = new ApiRequestError({
		message: "Gateway timeout",
		status: 408,
		code: "TIMEOUT",
	});
	const networkTimeout = new ApiRequestError({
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
	assert.equal(shouldRetryApiError(0, requestTimeout, 2), true);
	assert.equal(shouldRetryApiError(0, networkTimeout, 2), true);
	assert.equal(shouldRetryApiError(1, serverError, 2), true);
	assert.equal(shouldRetryApiError(2, serverError, 2), false);
	assert.equal(shouldRetryApiError(0, new Error("Unexpected failure"), 2), true);
});

test("apiRequestJson sets default JSON headers and parses successful responses", async (t) => {
	const originalFetch = globalThis.fetch;
	let capturedInit: RequestInit | undefined;

	globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
		capturedInit = init;
		return new Response(JSON.stringify({ ok: true, count: 3 }), {
			status: 200,
			headers: { "Content-Type": "application/json" },
		});
	}) as typeof fetch;

	t.after(() => {
		globalThis.fetch = originalFetch;
	});

	const data = await apiRequestJson<{ ok: boolean; count: number }>("/api/test", {
		method: "POST",
		body: JSON.stringify({ name: "alpha" }),
	});

	assert.deepEqual(data, { ok: true, count: 3 });
	const headers = new Headers(capturedInit?.headers);
	assert.equal(headers.get("Accept"), "application/json");
	assert.equal(headers.get("Content-Type"), "application/json");
});

test("apiRequestJson returns null on empty 204 body and throws INVALID_RESPONSE on non-JSON 200", async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => {
		globalThis.fetch = originalFetch;
	});

	globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;
	const emptyResult = await apiRequestJson<null>("/api/empty");
	assert.equal(emptyResult, null);

	globalThis.fetch = (async () =>
		new Response("<html>Gateway Page</html>", {
			status: 200,
			headers: { "x-request-id": "req-html-1" },
		})) as typeof fetch;

	await assert.rejects(
		() => apiRequestJson("/api/non-json"),
		(err: unknown) => {
			assert.ok(err instanceof ApiRequestError);
			assert.equal(err.code, "INVALID_RESPONSE");
			assert.equal(err.status, 200);
			assert.equal(err.requestId, "req-html-1");
			return true;
		},
	);
});

test("apiRequestJson maps HTTP error envelopes and falls back to x-request-id header", async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => {
		globalThis.fetch = originalFetch;
	});

	globalThis.fetch = (async () =>
		new Response(
			JSON.stringify({
				error: { code: "RATE_LIMITED", message: "Slow down" },
				retryAfterSeconds: 45,
			}),
			{
				status: 429,
				headers: {
					"Content-Type": "application/json",
					"x-request-id": "hdr-req-429",
				},
			},
		)) as typeof fetch;

	await assert.rejects(
		() => apiRequestJson("/api/limited"),
		(err: unknown) => {
			assert.ok(err instanceof ApiRequestError);
			assert.equal(err.status, 429);
			assert.equal(err.code, "RATE_LIMITED");
			assert.equal(err.message, "Slow down");
			assert.equal(err.requestId, "hdr-req-429");
			assert.equal(err.retryAfterSeconds, 45);
			assert.equal(err.isNetworkError, false);
			return true;
		},
	);
});

test("apiRequestJson handles timeout expiration, external AbortSignal, and network rejections", async (t) => {
	const originalFetch = globalThis.fetch;
	t.after(() => {
		globalThis.fetch = originalFetch;
	});

	// 1. Timeout expiration -> 408 TIMEOUT
	globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
		return new Promise<Response>((_resolve, reject) => {
			init?.signal?.addEventListener("abort", () => {
				reject(new DOMException("Aborted", "AbortError"));
			});
		});
	}) as typeof fetch;

	await assert.rejects(
		() => apiRequestJson("/api/slow", { timeoutMs: 25 }),
		(err: unknown) => {
			assert.ok(err instanceof ApiRequestError);
			assert.equal(err.status, 408);
			assert.equal(err.code, "TIMEOUT");
			assert.equal(err.isNetworkError, true);
			return true;
		},
	);

	// 2. Pre-aborted external AbortSignal -> NETWORK_ERROR
	const preAborted = new AbortController();
	preAborted.abort();
	globalThis.fetch = (async (_input: string | URL | Request, init?: RequestInit) => {
		if (init?.signal?.aborted) {
			throw new DOMException("Already aborted", "AbortError");
		}
		return new Response("{}");
	}) as typeof fetch;

	await assert.rejects(
		() => apiRequestJson("/api/aborted", { signal: preAborted.signal }),
		(err: unknown) => {
			assert.ok(err instanceof ApiRequestError);
			assert.equal(err.code, "NETWORK_ERROR");
			assert.equal(err.status, 0);
			assert.equal(err.isNetworkError, true);
			return true;
		},
	);

	// 3. Raw network error rejection
	globalThis.fetch = (async () => {
		throw new TypeError("Failed to fetch");
	}) as typeof fetch;

	await assert.rejects(
		() => apiRequestJson("/api/offline"),
		(err: unknown) => {
			assert.ok(err instanceof ApiRequestError);
			assert.equal(err.code, "NETWORK_ERROR");
			assert.equal(err.message, "Failed to fetch");
			assert.equal(err.isNetworkError, true);
			return true;
		},
	);
});

