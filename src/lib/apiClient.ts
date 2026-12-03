export interface ParsedApiError {
  message: string;
  code: string;
  requestId?: string;
  retryAfterSeconds?: number;
}

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly requestId?: string;
  readonly retryAfterSeconds?: number;
  readonly isNetworkError: boolean;

  constructor(params: {
    message: string;
    status: number;
    code?: string;
    requestId?: string;
    retryAfterSeconds?: number;
    isNetworkError?: boolean;
  }) {
    super(params.message);
    this.name = "ApiRequestError";
    this.status = params.status;
    this.code = params.code ?? (params.isNetworkError ? "NETWORK_ERROR" : "API_ERROR");
    this.requestId = params.requestId;
    this.retryAfterSeconds = params.retryAfterSeconds;
    this.isNetworkError = Boolean(params.isNetworkError);
  }
}

export function extractApiErrorMessage(
  payload: unknown,
  fallback: string
): ParsedApiError {
  if (payload && typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const requestId =
      typeof record.requestId === "string" && record.requestId.trim()
        ? record.requestId.trim()
        : undefined;
    const retryAfterSeconds =
      typeof record.retryAfterSeconds === "number" &&
      Number.isFinite(record.retryAfterSeconds)
        ? record.retryAfterSeconds
        : undefined;

    if (typeof record.error === "string" && record.error.trim()) {
      return {
        message: record.error.trim(),
        code: typeof record.code === "string" ? record.code : "API_ERROR",
        requestId,
        retryAfterSeconds,
      };
    }

    if (record.error && typeof record.error === "object") {
      const nested = record.error as Record<string, unknown>;
      const nestedMessage =
        typeof nested.message === "string" && nested.message.trim()
          ? nested.message.trim()
          : fallback;
      const nestedCode =
        typeof nested.code === "string" && nested.code.trim()
          ? nested.code.trim()
          : "API_ERROR";
      return {
        message: nestedMessage,
        code: nestedCode,
        requestId,
        retryAfterSeconds,
      };
    }

    if (typeof record.message === "string" && record.message.trim()) {
      return {
        message: record.message.trim(),
        code: typeof record.code === "string" ? record.code : "API_ERROR",
        requestId,
        retryAfterSeconds,
      };
    }
  }

  return {
    message: fallback,
    code: "API_ERROR",
  };
}

export function shouldRetryApiError(
  failureCount: number,
  error: unknown,
  maxRetries = 2
): boolean {
  if (failureCount >= maxRetries) {
    return false;
  }

  if (error instanceof ApiRequestError) {
    if (error.isNetworkError) {
      return true;
    }
    if (error.status === 408) {
      return true;
    }
    if (error.status >= 400 && error.status < 500) {
      return false;
    }
    return error.status >= 500;
  }

  return true;
}

export interface ApiRequestOptions extends RequestInit {
  timeoutMs?: number;
}

export async function apiRequestJson<T>(
  url: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { timeoutMs = 15_000, signal: externalSignal, headers, ...rest } = options;

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const mergedHeaders = new Headers(headers);
  if (!mergedHeaders.has("Accept")) {
    mergedHeaders.set("Accept", "application/json");
  }
  if (typeof rest.body === "string" && !mergedHeaders.has("Content-Type")) {
    mergedHeaders.set("Content-Type", "application/json");
  }

  try {
    const response = await fetch(url, {
      ...rest,
      headers: mergedHeaders,
      signal: controller.signal,
    });

    const headerRequestId = response.headers.get("x-request-id") ?? undefined;
    const rawText = await response.text();
    let parsed: unknown = null;
    if (rawText.trim().length > 0) {
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = null;
      }
    }

    if (!response.ok) {
      const extracted = extractApiErrorMessage(
        parsed,
        `Request failed (${response.status})`
      );
      throw new ApiRequestError({
        message: extracted.message,
        code: extracted.code,
        status: response.status,
        requestId: extracted.requestId ?? headerRequestId,
        retryAfterSeconds: extracted.retryAfterSeconds,
      });
    }

    if (parsed === null && rawText.trim().length > 0) {
      throw new ApiRequestError({
        message: "Server returned an unexpected non-JSON response.",
        code: "INVALID_RESPONSE",
        status: response.status,
        requestId: headerRequestId,
      });
    }

    return parsed as T;
  } catch (error) {
    if (error instanceof ApiRequestError) {
      throw error;
    }

    if (timedOut) {
      throw new ApiRequestError({
        message: "Request timed out. Please try again.",
        code: "TIMEOUT",
        status: 408,
        isNetworkError: true,
      });
    }

    throw new ApiRequestError({
      message:
        error instanceof Error && error.message
          ? error.message
          : "Network request failed.",
      code: "NETWORK_ERROR",
      status: 0,
      isNetworkError: true,
    });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}
