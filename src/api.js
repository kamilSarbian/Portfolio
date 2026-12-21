export const PRODUCTION_API_BASE = "https://api.kamilsarbian.dev";

// Development uses same-origin requests that the Vite dev server proxies to the
// local backend (see vite.config.js). Local work must never fall back to the
// production API, where demo actions would create real users and send real email.
export const DEVELOPMENT_API_BASE = "";

export function resolveApiBase(env) {
  const configured = typeof env?.VITE_API_BASE === "string" ? env.VITE_API_BASE.trim() : "";
  const fallback = env?.DEV ? DEVELOPMENT_API_BASE : PRODUCTION_API_BASE;
  return (configured || fallback).replace(/\/+$/, "");
}

// Nordic Hearth Close is a separate service. Its API answers cross-origin
// requests only from the production site, so development goes through the
// /close-api proxy in vite.config.js.
export const PRODUCTION_CLOSE_API_BASE = "https://close.kamilsarbian.dev";
export const DEVELOPMENT_CLOSE_API_BASE = "/close-api";

export function resolveCloseApiBase(env) {
  return env?.DEV ? DEVELOPMENT_CLOSE_API_BASE : PRODUCTION_CLOSE_API_BASE;
}

const API_BASE = resolveApiBase(import.meta.env);
const CLOSE_API_BASE = resolveCloseApiBase(import.meta.env);

export const API = {
  auth: {
    login: `${API_BASE}/backend/auth/login`,
    register: `${API_BASE}/backend/auth/register`,
  },

  users: {
    profile: `${API_BASE}/backend/users/profile`,
    list: `${API_BASE}/backend/users`,
  },

  password: {
    range: `${API_BASE}/backend/password/range`,
  },

  contact: {
    send: `${API_BASE}/backend/contact/send`,
  },

  image: {
    process: `${API_BASE}/backend/image/process`,
  },

  ml: {
    classify: `${API_BASE}/backend/ml/classify`,
    info: `${API_BASE}/backend/ml/info`,
    examples: `${API_BASE}/backend/ml/examples`,
  },

  close: {
    status: `${CLOSE_API_BASE}/api/demo/status`,
    sendOrder: `${CLOSE_API_BASE}/api/demo/send-order`,
    resend: `${CLOSE_API_BASE}/api/demo/resend`,
    sendBadSignature: `${CLOSE_API_BASE}/api/demo/send-bad-signature`,
    closeToday: `${CLOSE_API_BASE}/api/demo/close-today`,
    export: `${CLOSE_API_BASE}/api/demo/export`,
  },
};

export const DEFAULT_TIMEOUT_MS = 15_000;

/**
 * Failure of an apiRequest call. `kind` tells callers what happened:
 * "http" (non-2xx response, body in `data`), "network" (no response),
 * "timeout", "aborted" (the caller's signal fired) or "invalid_response"
 * (a successful response whose body was not the expected JSON).
 * `retryAfter` is the Retry-After header, or null when it is missing or hidden by CORS.
 */
export class ApiRequestError extends Error {
  constructor(kind, { status = 0, data = null, retryAfter = null, cause } = {}) {
    super(status ? `API request failed: ${kind} ${status}` : `API request failed: ${kind}`, {
      cause,
    });
    this.name = "ApiRequestError";
    this.kind = kind;
    this.status = status;
    this.data = data;
    this.retryAfter = retryAfter;
  }
}

async function readJsonBody(response) {
  const text = await response.text();
  if (!text) return null;
  return JSON.parse(text);
}

/**
 * Fetch wrapper shared by the demos: JSON or raw bodies, an optional bearer
 * token, a timeout and caller cancellation. Resolves with the parsed JSON body
 * (or a Blob for responseType "blob") and rejects only with ApiRequestError.
 */
export async function apiRequest(url, options = {}) {
  const {
    method = "GET",
    json,
    body,
    headers,
    token,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    responseType = "json",
    fetchImpl = globalThis.fetch,
  } = options;

  const requestHeaders = new Headers(headers);
  let requestBody = body;
  if (json !== undefined) {
    requestHeaders.set("Content-Type", "application/json");
    requestBody = JSON.stringify(json);
  }
  if (token) requestHeaders.set("Authorization", `Bearer ${token}`);

  // One controller carries both the timeout and the caller's signal, without
  // relying on AbortSignal.any, which older Safari versions lack.
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const forwardAbort = () => controller.abort();
  if (signal?.aborted) forwardAbort();
  else signal?.addEventListener("abort", forwardAbort, { once: true });

  try {
    const response = await fetchImpl(url, {
      method,
      headers: requestHeaders,
      body: requestBody,
      signal: controller.signal,
    });

    if (!response.ok) {
      const data = await readJsonBody(response).catch(() => null);
      throw new ApiRequestError("http", {
        status: response.status,
        data,
        retryAfter: response.headers.get("Retry-After"),
      });
    }

    if (responseType === "blob") return await response.blob();

    try {
      return await readJsonBody(response);
    } catch (cause) {
      if (cause instanceof SyntaxError) {
        throw new ApiRequestError("invalid_response", { status: response.status, cause });
      }
      throw cause;
    }
  } catch (error) {
    if (signal?.aborted) throw new ApiRequestError("aborted", { cause: error });
    if (error instanceof ApiRequestError) throw error;
    if (timedOut) throw new ApiRequestError("timeout", { cause: error });
    throw new ApiRequestError("network", { cause: error });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", forwardAbort);
  }
}
