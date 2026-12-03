import test from "node:test";
import assert from "node:assert/strict";
import type { Request, Response } from "express";
import {
	apiErrorHandler,
	apiNotFoundHandler,
	createSlidingWindowRateLimiter,
	requestContextAndSecurityHeaders,
	resolveRequestId,
} from "./apiHardening";

function createMockRes() {
	const headers = new Map<string, string>();
	let statusCode = 200;
	let jsonBody: unknown = null;

	const res = {
		headersSent: false,
		locals: {} as Record<string, unknown>,
		setHeader(name: string, value: string) {
			headers.set(name.toLowerCase(), value);
		},
		status(code: number) {
			statusCode = code;
			return res;
		},
		json(body: unknown) {
			jsonBody = body;
			return res;
		},
	};

	return {
		res: res as unknown as Response,
		getHeaders: () => headers,
		getStatus: () => statusCode,
		getBody: () => jsonBody,
	};
}

test("requestContextAndSecurityHeaders sets tracing and safe headers without X-Frame-Options", () => {
	const mock = createMockRes();
	const req = { headers: { "x-request-id": "trace-abc-123" } } as unknown as Request;
	let calledNext = false;

	requestContextAndSecurityHeaders(req, mock.res, () => {
		calledNext = true;
	});

	assert.equal(calledNext, true);
	assert.equal(mock.getHeaders().get("x-request-id"), "trace-abc-123");
	assert.equal(mock.getHeaders().get("x-content-type-options"), "nosniff");
	assert.equal(mock.getHeaders().get("referrer-policy"), "strict-origin-when-cross-origin");
	assert.equal(mock.getHeaders().has("x-frame-options"), false);

	// Unsafe header characters get replaced with a fresh UUID
	const sanitized = resolveRequestId("<script>alert(1)</script>");
	assert.notEqual(sanitized, "<script>alert(1)</script>");
	assert.ok(sanitized.length >= 16);
});

test("createSlidingWindowRateLimiter enforces limit and resets after window expires", () => {
	let clock = 1_000_000;
	const limiter = createSlidingWindowRateLimiter({
		windowMs: 10_000,
		maxRequests: 2,
		keyPrefix: "test",
		now: () => clock,
	});

	const req = { ip: "127.0.0.1", socket: { remoteAddress: "127.0.0.1" } } as unknown as Request;

	// Request 1: allowed
	const r1 = createMockRes();
	let nextCount = 0;
	limiter(req, r1.res, () => {
		nextCount++;
	});
	assert.equal(nextCount, 1);
	assert.equal(r1.getHeaders().get("x-ratelimit-remaining"), "1");

	// Request 2: allowed
	const r2 = createMockRes();
	limiter(req, r2.res, () => {
		nextCount++;
	});
	assert.equal(nextCount, 2);
	assert.equal(r2.getHeaders().get("x-ratelimit-remaining"), "0");

	// Request 3 within window: 429 blocked
	const r3 = createMockRes();
	r3.res.locals.requestId = "req-rate-3";
	limiter(req, r3.res, () => {
		nextCount++;
	});
	assert.equal(nextCount, 2);
	assert.equal(r3.getStatus(), 429);
	assert.ok(Number(r3.getHeaders().get("retry-after")) >= 1);
	const blockedBody = r3.getBody() as { error: { code: string } };
	assert.equal(blockedBody.error.code, "RATE_LIMITED");

	// Advance clock past window -> allowed again
	clock += 11_000;
	const r4 = createMockRes();
	limiter(req, r4.res, () => {
		nextCount++;
	});
	assert.equal(nextCount, 3);
});

test("apiNotFoundHandler returns structured 404 JSON envelope", () => {
	const mock = createMockRes();
	mock.res.locals.requestId = "req-404";
	const req = { method: "GET", path: "/missing-route" } as unknown as Request;

	apiNotFoundHandler(req, mock.res, () => {});
	assert.equal(mock.getStatus(), 404);
	assert.deepEqual(mock.getBody(), {
		error: {
			code: "NOT_FOUND",
			message: "API endpoint not found: GET /api/missing-route",
		},
		requestId: "req-404",
	});
});

test("apiErrorHandler maps malformed JSON to 400 and sanitizes unexpected 500 errors", () => {
	const req = {} as Request;

	const badJsonErr = Object.assign(new SyntaxError("Unexpected token }"), {
		status: 400,
		body: "{bad",
	});
	const mock400 = createMockRes();
	mock400.res.locals.requestId = "req-400";
	apiErrorHandler(badJsonErr, req, mock400.res, () => {});
	assert.equal(mock400.getStatus(), 400);
	assert.equal((mock400.getBody() as { error: { code: string } }).error.code, "INVALID_JSON");

	const internalErr = new Error("SELECT * FROM secret_table failed");
	const mock500 = createMockRes();
	mock500.res.locals.requestId = "req-500";
	apiErrorHandler(internalErr, req, mock500.res, () => {});
	assert.equal(mock500.getStatus(), 500);
	const body500 = mock500.getBody() as { error: { code: string; message: string } };
	assert.equal(body500.error.code, "INTERNAL_ERROR");
	assert.equal(body500.error.message.includes("secret_table"), false);
});
