import crypto from "crypto";
import zlib from "node:zlib";
import type { ErrorRequestHandler, Request, RequestHandler, Response } from "express";

const SAFE_REQUEST_ID_PATTERN = /^[a-zA-Z0-9._-]{4,64}$/;

const COMPRESSIBLE_CONTENT_TYPE =
	/^(text\/(?!event-stream)|application\/(json|javascript|xml|xhtml\+xml|x-javascript)|image\/svg\+xml)/i;

export type SupportedCompressionEncoding = "br" | "gzip" | null;

export function selectPreferredEncoding(
	acceptEncodingHeader: unknown,
): SupportedCompressionEncoding {
	if (typeof acceptEncodingHeader !== "string" || !acceptEncodingHeader.trim()) {
		return null;
	}
	const normalized = acceptEncodingHeader.toLowerCase();
	if (/\bbr\b/.test(normalized) && !/\bbr\s*;\s*q=0(?:\.0+)?\b/.test(normalized)) {
		return "br";
	}
	if (/\bgzip\b/.test(normalized) && !/\bgzip\s*;\s*q=0(?:\.0+)?\b/.test(normalized)) {
		return "gzip";
	}
	return null;
}

export function createResponseCompressionMiddleware(options?: {
	minBytes?: number;
}): RequestHandler {
	const minBytes = Math.max(256, options?.minBytes ?? 1024);

	return (req: Request, res: Response, next) => {
		if (req.method === "HEAD") {
			next();
			return;
		}

		const encoding = selectPreferredEncoding(req.headers["accept-encoding"]);
		if (!encoding) {
			next();
			return;
		}

		const originalSend = res.send.bind(res);
		const originalJson = res.json.bind(res);

		const compressAndSend = (body: unknown): Response => {
			if (res.headersSent) {
				return originalSend(body);
			}
			const statusCode = res.statusCode;
			if (statusCode === 204 || statusCode === 304) {
				return originalSend(body);
			}
			if (res.getHeader("content-encoding")) {
				return originalSend(body);
			}

			const contentType = String(res.getHeader("content-type") ?? "");
			if (!COMPRESSIBLE_CONTENT_TYPE.test(contentType)) {
				return originalSend(body);
			}

			let rawBuffer: Buffer;
			if (Buffer.isBuffer(body)) {
				rawBuffer = body;
			} else if (typeof body === "string") {
				rawBuffer = Buffer.from(body, "utf8");
			} else {
				return originalSend(body);
			}

			if (rawBuffer.byteLength < minBytes) {
				return originalSend(body);
			}

			try {
				const compressed =
					encoding === "br"
						? zlib.brotliCompressSync(rawBuffer, {
								params: {
									[zlib.constants.BROTLI_PARAM_QUALITY]: 4,
								},
							})
						: zlib.gzipSync(rawBuffer, { level: 6 });

				// Only send compressed payload if it actually saves bytes
				if (compressed.byteLength >= rawBuffer.byteLength) {
					return originalSend(body);
				}

				const existingVary = String(res.getHeader("vary") ?? "");
				if (!existingVary.toLowerCase().includes("accept-encoding")) {
					res.setHeader(
						"Vary",
						existingVary ? `${existingVary}, Accept-Encoding` : "Accept-Encoding",
					);
				}
				res.setHeader("Content-Encoding", encoding);
				res.setHeader("Content-Length", String(compressed.byteLength));
				return originalSend(compressed);
			} catch {
				return originalSend(body);
			}
		};

		res.json = ((payload: unknown) => {
			if (!res.getHeader("content-type")) {
				res.setHeader("Content-Type", "application/json; charset=utf-8");
			}
			try {
				const serialized = JSON.stringify(payload);
				return compressAndSend(serialized);
			} catch {
				return originalJson(payload);
			}
		}) as Response["json"];

		res.send = ((body?: unknown) => {
			if (typeof body === "string" || Buffer.isBuffer(body)) {
				return compressAndSend(body);
			}
			return originalSend(body);
		}) as Response["send"];

		next();
	};
}

export function resolveRequestId(headerValue: unknown): string {
  if (typeof headerValue === "string") {
    const trimmed = headerValue.trim();
    if (SAFE_REQUEST_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return crypto.randomUUID();
}

export const requestContextAndSecurityHeaders: RequestHandler = (req, res, next) => {
  const requestId = resolveRequestId(req.headers["x-request-id"]);
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  // Safe security headers compatible with AI Studio iframe embedding (intentionally omit X-Frame-Options).
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("X-DNS-Prefetch-Control", "off");

  next();
};

export interface SlidingWindowRateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  now?: () => number;
  maxTrackedClients?: number;
}

export function createSlidingWindowRateLimiter(
  options: SlidingWindowRateLimiterOptions
): RequestHandler {
  const {
    windowMs,
    maxRequests,
    keyPrefix,
    now = () => Date.now(),
    maxTrackedClients = 2000,
  } = options;

  const buckets = new Map<string, number[]>();

  function evictStaleBuckets(currentMs: number): void {
    const cutoff = currentMs - windowMs;
    for (const [key, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((ts) => ts > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, fresh);
      }
    }
  }

  return (req: Request, res: Response, next) => {
    const currentMs = now();
    const cutoff = currentMs - windowMs;
    const rawIp = req.ip || req.socket?.remoteAddress || "local";
    const clientKey = `${keyPrefix}:${rawIp}`;

    if (buckets.size >= maxTrackedClients && !buckets.has(clientKey)) {
      evictStaleBuckets(currentMs);
      if (buckets.size >= maxTrackedClients) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) {
          buckets.delete(oldestKey);
        }
      }
    }

    const existing = buckets.get(clientKey) ?? [];
    const activeWindow = existing.filter((ts) => ts > cutoff);

    res.setHeader("X-RateLimit-Limit", String(maxRequests));

    if (activeWindow.length >= maxRequests) {
      const oldestTimestamp = activeWindow[0] ?? currentMs;
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldestTimestamp + windowMs - currentMs) / 1000)
      );
      res.setHeader("X-RateLimit-Remaining", "0");
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.status(429).json({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please wait a moment and try again.",
        },
        retryAfterSeconds,
        requestId: res.locals.requestId,
      });
      return;
    }

    activeWindow.push(currentMs);
    buckets.set(clientKey, activeWindow);
    res.setHeader(
      "X-RateLimit-Remaining",
      String(Math.max(0, maxRequests - activeWindow.length))
    );
    next();
  };
}

export const apiNotFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: {
      code: "NOT_FOUND",
      message: `API endpoint not found: ${req.method} /api${req.path}`,
    },
    requestId: res.locals.requestId,
  });
};

export const apiErrorHandler: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }

  const requestId = res.locals.requestId;
  const errRecord =
    err && typeof err === "object"
      ? (err as { status?: number; statusCode?: number; type?: string })
      : {};

  if (
    err instanceof SyntaxError &&
    (errRecord.status === 400 || errRecord.statusCode === 400) &&
    "body" in err
  ) {
    res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "Request body must be valid JSON.",
      },
      requestId,
    });
    return;
  }

  if (errRecord.type === "entity.too.large" || errRecord.status === 413) {
    res.status(413).json({
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message: "Request payload exceeds the allowed size limit.",
      },
      requestId,
    });
    return;
  }

  console.error(
    `[apiErrorHandler] Unhandled error (requestId=${String(requestId ?? "none")}):`,
    err instanceof Error ? err.message : String(err)
  );

  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "An unexpected server error occurred.",
    },
    requestId,
  });
};
