import assert from "node:assert/strict";
import test from "node:test";

import {
  API,
  ApiRequestError,
  DEVELOPMENT_CLOSE_API_BASE,
  PRODUCTION_CLOSE_API_BASE,
  apiRequest,
  resolveCloseApiBase,
} from "../src/api.js";
import {
  formatOre,
  formatOsloTime,
  getOutcome,
  getRetrySeconds,
  previewExport,
} from "../src/closeDemo.js";
import viteConfig from "../vite.config.js";

test("development goes through the proxy and production calls the Close API directly", () => {
  assert.equal(resolveCloseApiBase({ DEV: true }), DEVELOPMENT_CLOSE_API_BASE);
  assert.equal(resolveCloseApiBase({ DEV: false, PROD: true }), PRODUCTION_CLOSE_API_BASE);
  assert.equal(resolveCloseApiBase(undefined), PRODUCTION_CLOSE_API_BASE);
  assert.equal(API.close.sendOrder, "https://close.kamilsarbian.dev/api/demo/send-order");
});

test("VITE_API_BASE does not redirect the Close demo to another service", () => {
  const env = { DEV: true, VITE_API_BASE: "https://dev-api.example.com" };
  assert.equal(resolveCloseApiBase(env), DEVELOPMENT_CLOSE_API_BASE);
});

test("the dev proxy strips its prefix before forwarding to the Close API", () => {
  const proxy = viteConfig.server.proxy[DEVELOPMENT_CLOSE_API_BASE];
  assert.equal(proxy.target, PRODUCTION_CLOSE_API_BASE);
  assert.equal(proxy.rewrite("/close-api/api/demo/status"), "/api/demo/status");
});

test("every action recognises its expected response", () => {
  const cases = [
    ["sendOrder", { webhook_status: 201, webhook_body: { status: "recorded" } }, "recorded"],
    ["resend", { webhook_status: 200, webhook_body: { status: "duplicate_ignored" } }, "duplicate"],
    [
      "sendBadSignature",
      { webhook_status: 401, webhook_body: { error_code: "invalid_signature" } },
      "rejected",
    ],
    ["closeToday", { close_status: 201 }, "closed"],
    ["closeToday", { close_status: 200 }, "alreadyClosed"],
    ["export", { file_name: "a.xml", xml: "<auditfile/>" }, "exported"],
  ];
  for (const [action, data, outcome] of cases) assert.equal(getOutcome(action, data), outcome);
});

test("a wrong signature that is accepted is never shown as a success", () => {
  assert.equal(getOutcome("sendBadSignature", { webhook_status: 201 }), "unexpected");
  assert.equal(getOutcome("sendOrder", { webhook_status: 401 }), "unexpected");
  assert.equal(getOutcome("export", { file_name: "a.xml", xml: "" }), "unexpected");
  assert.equal(getOutcome("closeToday", null), "unexpected");
});

test("the retry delay comes from Retry-After, or from the body when CORS hides the header", async () => {
  const body = { error_code: "rate_limit_exceeded", message: "Too many requests. Try again in 42 seconds." };
  const request = (headers) =>
    apiRequest("/x", {
      fetchImpl: async () => new Response(JSON.stringify(body), { status: 429, headers }),
    }).catch((error) => error);

  assert.equal(getRetrySeconds(await request({ "Retry-After": "17" })), 17);
  assert.equal(getRetrySeconds(await request({})), 42);
});

test("without a usable delay there are no retry seconds", () => {
  assert.equal(getRetrySeconds(new ApiRequestError("http", { status: 429 })), null);
  assert.equal(getRetrySeconds(new ApiRequestError("network")), null);
  assert.equal(
    getRetrySeconds(new ApiRequestError("http", { status: 409, data: { message: "in 5 seconds" } })),
    null,
  );
});

test("the response panel shortens the XML without touching the original", () => {
  const data = { file_name: "a.xml", xsd_validation: "valid", xml: "x".repeat(1000) };
  const preview = previewExport(data, 10);
  assert.equal(preview.xml, `${"x".repeat(10)}…`);
  assert.equal(preview.xsd_validation, "valid");
  assert.equal(data.xml.length, 1000);
  assert.deepEqual(previewExport({ webhook_status: 201 }), { webhook_status: 201 });
});

test("amounts are converted from øre and times are shown in Norwegian time", () => {
  assert.match(formatOre(112100, "en"), /NOK\s1,121\.00/);
  assert.match(formatOsloTime("2026-12-22T03:00:00+00:00", "en"), /22 Dec.*04:00/);
  assert.equal(formatOsloTime(null, "en"), "");
  assert.equal(formatOsloTime("not a date", "en"), "");
});
