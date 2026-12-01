import assert from "node:assert/strict";
import test from "node:test";

import { DEVELOPMENT_API_BASE, PRODUCTION_API_BASE, resolveApiBase } from "../src/api.js";

test("development uses same-origin requests proxied to the local API, never production", () => {
  assert.equal(DEVELOPMENT_API_BASE, "");
  assert.equal(resolveApiBase({ DEV: true }), DEVELOPMENT_API_BASE);
  assert.equal(resolveApiBase({ DEV: true, VITE_API_BASE: "   " }), DEVELOPMENT_API_BASE);
  assert.equal(`${resolveApiBase({ DEV: true })}/backend/auth/login`, "/backend/auth/login");
});

test("production builds fall back to the production API", () => {
  assert.equal(resolveApiBase({ DEV: false, PROD: true }), PRODUCTION_API_BASE);
  assert.equal(resolveApiBase(undefined), PRODUCTION_API_BASE);
});

test("an explicit VITE_API_BASE wins in every mode", () => {
  assert.equal(
    resolveApiBase({ DEV: true, VITE_API_BASE: "https://dev-api.example.com" }),
    "https://dev-api.example.com",
  );
  assert.equal(
    resolveApiBase({ DEV: false, VITE_API_BASE: "https://staging.example.com" }),
    "https://staging.example.com",
  );
});

test("trailing slashes are removed so endpoint paths never contain //", () => {
  assert.equal(
    resolveApiBase({ DEV: false, VITE_API_BASE: "https://api.example.com//" }),
    "https://api.example.com",
  );
});
