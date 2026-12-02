import assert from "node:assert/strict";
import test from "node:test";

import { ApiRequestError, apiRequest } from "../src/api.js";

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// A fetch stand-in that never answers until its signal aborts, like a stalled server.
function hangingFetch(_url, init) {
  return new Promise((_resolve, reject) => {
    init.signal.addEventListener("abort", () =>
      reject(new DOMException("The operation was aborted.", "AbortError")),
    );
  });
}

async function rejection(promise) {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  assert.fail("expected the request to fail");
}

test("JSON bodies and bearer tokens are sent, and the JSON response is returned", async () => {
  let captured;
  const fetchImpl = async (url, init) => {
    captured = { url, init };
    return jsonResponse({ ok: true }, 201);
  };

  const data = await apiRequest("/backend/auth/register", {
    method: "POST",
    json: { email: "demo@example.com" },
    token: "abc",
    fetchImpl,
  });

  assert.deepEqual(data, { ok: true });
  assert.equal(captured.url, "/backend/auth/register");
  assert.equal(captured.init.method, "POST");
  assert.equal(captured.init.body, '{"email":"demo@example.com"}');
  assert.equal(captured.init.headers.get("Content-Type"), "application/json");
  assert.equal(captured.init.headers.get("Authorization"), "Bearer abc");
});

test("requests without a token or JSON body send neither header", async () => {
  let headers;
  const fetchImpl = async (_url, init) => {
    headers = init.headers;
    return jsonResponse({});
  };

  await apiRequest("/backend/ml/info", { fetchImpl });

  assert.equal(headers.has("Authorization"), false);
  assert.equal(headers.has("Content-Type"), false);
});

test("non-2xx responses reject with the status and the error contract body", async () => {
  const fetchImpl = async () =>
    jsonResponse({ error_code: "invalid_credentials", detail: "Invalid credentials" }, 401);

  const error = await rejection(apiRequest("/backend/auth/login", { fetchImpl }));

  assert.ok(error instanceof ApiRequestError);
  assert.equal(error.kind, "http");
  assert.equal(error.status, 401);
  assert.equal(error.data.error_code, "invalid_credentials");
});

test("an error response without a JSON body keeps the status and null data", async () => {
  const fetchImpl = async () => new Response("<html>Bad gateway</html>", { status: 502 });

  const error = await rejection(apiRequest("/backend/ml/info", { fetchImpl }));

  assert.equal(error.kind, "http");
  assert.equal(error.status, 502);
  assert.equal(error.data, null);
});

test("an empty success body resolves to null", async () => {
  const fetchImpl = async () => new Response(null, { status: 204 });

  assert.equal(await apiRequest("/backend/anything", { fetchImpl }), null);
});

test("a success body that is not JSON is reported as an invalid response", async () => {
  const fetchImpl = async () => new Response("<!doctype html>", { status: 200 });

  const error = await rejection(apiRequest("/backend/ml/info", { fetchImpl }));

  assert.equal(error.kind, "invalid_response");
  assert.equal(error.status, 200);
});

test("blob responses are returned as a Blob", async () => {
  const fetchImpl = async () =>
    new Response(new Uint8Array([137, 80, 78, 71]), { headers: { "Content-Type": "image/png" } });

  const blob = await apiRequest("/backend/image/process", { responseType: "blob", fetchImpl });

  assert.ok(blob instanceof Blob);
  assert.equal(blob.size, 4);
  assert.equal(blob.type, "image/png");
});

test("a failed connection is reported as a network error", async () => {
  const fetchImpl = async () => {
    throw new TypeError("Failed to fetch");
  };

  const error = await rejection(apiRequest("/backend/ml/info", { fetchImpl }));

  assert.equal(error.kind, "network");
  assert.ok(error.cause instanceof TypeError);
});

test("a stalled request is aborted after the timeout", async () => {
  const error = await rejection(
    apiRequest("/backend/ml/classify", { timeoutMs: 10, fetchImpl: hangingFetch }),
  );

  assert.equal(error.kind, "timeout");
});

test("the caller's signal cancels an in-flight request", async () => {
  const controller = new AbortController();
  const pending = apiRequest("/backend/image/process", {
    signal: controller.signal,
    fetchImpl: hangingFetch,
  });

  controller.abort();
  const error = await rejection(pending);

  assert.equal(error.kind, "aborted");
});

test("an already aborted signal never reaches the network as a live request", async () => {
  const controller = new AbortController();
  controller.abort();
  let sawAbortedSignal = false;
  const fetchImpl = async (_url, init) => {
    sawAbortedSignal = init.signal.aborted;
    throw new DOMException("The operation was aborted.", "AbortError");
  };

  const error = await rejection(apiRequest("/backend/ml/info", { signal: controller.signal, fetchImpl }));

  assert.equal(sawAbortedSignal, true);
  assert.equal(error.kind, "aborted");
});
