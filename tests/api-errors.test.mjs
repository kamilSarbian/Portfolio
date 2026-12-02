import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { ApiRequestError } from "../src/api.js";
import {
  API_ERROR_KEYS,
  REQUEST_TIMEOUT_KEY,
  getRequestErrorMessage,
  resolveApiErrorKey,
} from "../src/apiErrors.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const languages = ["en", "pl", "no"];

function readTranslation(language) {
  const filePath = path.join(projectRoot, "src", "i18n", `${language}.json`);
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function valueAtPath(value, keyPath) {
  return keyPath.split(".").reduce((current, key) => current?.[key], value);
}

test("every API error code maps to translated EN, PL, and NO copy", () => {
  for (const language of languages) {
    const translation = readTranslation(language);

    for (const keyPath of [...Object.values(API_ERROR_KEYS), REQUEST_TIMEOUT_KEY]) {
      const value = valueAtPath(translation, keyPath);
      assert.equal(typeof value, "string", `${language}:${keyPath} must be a string`);
      assert.notEqual(value.trim(), "", `${language}:${keyPath} must not be empty`);
    }
  }
});

const t = (key) => key;

test("known error codes resolve without using backend detail", () => {
  const error = new ApiRequestError("http", {
    status: 401,
    data: { error_code: "invalid_credentials", detail: "Sensitive backend detail" },
  });

  assert.equal(getRequestErrorMessage(error, t, "auth.error"), "apiErrors.invalidCredentials");
});

test("unknown or missing error codes use the local fallback", () => {
  assert.equal(resolveApiErrorKey("future_error", "auth.error"), "auth.error");
  assert.equal(resolveApiErrorKey(undefined, "auth.error"), "auth.error");
});

test("inherited object properties are not treated as error codes", () => {
  for (const code of ["toString", "constructor", "__proto__", "hasOwnProperty"]) {
    assert.equal(resolveApiErrorKey(code, "auth.error"), "auth.error");
  }
});

test("timeouts and network failures get client-side copy", () => {
  const timeout = new ApiRequestError("timeout");
  const network = new ApiRequestError("network");

  assert.equal(getRequestErrorMessage(timeout, t, "auth.error"), REQUEST_TIMEOUT_KEY);
  assert.equal(getRequestErrorMessage(network, t, "auth.error"), "auth.error");
  assert.equal(
    getRequestErrorMessage(network, t, "imageEditor.unknownError", "imageEditor.connectionError"),
    "imageEditor.connectionError",
  );
});

test("errors that are not API failures fall back to the local message", () => {
  assert.equal(getRequestErrorMessage(new Error("boom"), t, "pwnedProject.checkFailed"), "pwnedProject.checkFailed");
  assert.equal(
    getRequestErrorMessage(new ApiRequestError("invalid_response", { status: 200 }), t, "auth.error"),
    "auth.error",
  );
});
