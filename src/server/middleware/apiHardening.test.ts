import http from "node:http";
import zlib from "node:zlib";
import test from "node:test";
import assert from "node:assert/strict";
import express, { type Request, type Response } from "express";
import {
	apiErrorHandler,
	apiNotFoundHandler,
	createResponseCompressionMiddleware,
	createSlidingWindowRateLimiter,
	requestContextAndSecurityHeaders,
	resolveRequestId,
	selectPreferredEncoding,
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

test("selectPreferredEncoding negotiates brotli, gzip, and q=0 exclusions accurately", () => {
	assert.equal(selectPreferredEncoding("gzip, deflate, br"), "br");
	assert.equal(selectPreferredEncoding("gzip, deflate"), "gzip");
	assert.equal(selectPreferredEncoding("br;q=0, gzip"), "gzip");
	assert.equal(selectPreferredEncoding("gzip;q=0, br;q=0"), null);
	assert.equal(selectPreferredEncoding(undefined), null);
});

test("createResponseCompressionMiddleware compresses large JSON while bypassing SSE and tiny responses", async (t) => {
	const app = express();
	app.use(createResponseCompressionMiddleware({ minBytes: 256 }));
	app.get("/large-json", (_req, res) => {
		res.json({
			items: Array.from({ length: 40 }, (_, i) => ({
				id: `item-${i}`,
				description: "Repeated telemetry payload to verify compression ratio",
			})),
		});
	});
	app.get("/tiny-json", (_req, res) => {
		res.json({ ok: true });
	});
	app.get("/sse", (_req, res) => {
		res.setHeader("Content-Type", "text/event-stream");
		res.send(`data: ${"x".repeat(600)}\n\n`);
	});

	const server = http.createServer(app);
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
	t.after(async () => {
		await new Promise<void>((resolve) => server.close(() => resolve()));
	});
	const addr = server.address();
	const port = typeof addr === "object" && addr ? addr.port : 0;

	const rawGet = (routePath: string, acceptEncoding: string) =>
		new Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }>(
			(resolve, reject) => {
				const req = http.get(
					{
						host: "127.0.0.1",
						port,
						path: routePath,
						headers: { "Accept-Encoding": acceptEncoding },
					},
					(res) => {
						const chunks: Buffer[] = [];
						res.on("data", (chunk: Buffer) => chunks.push(chunk));
						res.on("end", () =>
							resolve({
								status: res.statusCode ?? 0,
								headers: res.headers,
								body: Buffer.concat(chunks),
							}),
						);
					},
				);
				req.on("error", reject);
			},
		);

	// Large JSON with gzip
	const gzipped = await rawGet("/large-json", "gzip");
	assert.equal(gzipped.status, 200);
	assert.equal(gzipped.headers["content-encoding"], "gzip");
	assert.match(String(gzipped.headers["vary"] ?? ""), /Accept-Encoding/i);
	const decodedGzip = JSON.parse(zlib.gunzipSync(gzipped.body).toString("utf8")) as {
		items: unknown[];
	};
	assert.equal(decodedGzip.items.length, 40);

	// Large JSON with br
	const brotli = await rawGet("/large-json", "gzip, br");
	assert.equal(brotli.status, 200);
	assert.equal(brotli.headers["content-encoding"], "br");
	const decodedBr = JSON.parse(
		zlib.brotliDecompressSync(brotli.body).toString("utf8"),
	) as { items: unknown[] };
	assert.equal(decodedBr.items.length, 40);

	// Tiny JSON stays uncompressed
	const tiny = await rawGet("/tiny-json", "gzip, br");
	assert.equal(tiny.status, 200);
	assert.equal(tiny.headers["content-encoding"], undefined);

	// SSE stream is NEVER compressed
	const sse = await rawGet("/sse", "gzip, br");
	assert.equal(sse.status, 200);
	assert.equal(sse.headers["content-encoding"], undefined);
	assert.match(sse.body.toString("utf8"), /^data: x+/);
});
