import assert from "node:assert/strict";
import test from "node:test";

import { breachCountForSuffix, sha1Hex, splitSha1 } from "../src/passwordCheck.js";

// SHA-1 of the public example "password123".
const SAMPLE = "password123";
const SAMPLE_HASH = "CBFDAC6008F9CAB4083784CBD1874F76618D2A97";

test("sha1Hex matches the reference SHA-1 in uppercase hex", async () => {
  assert.equal(await sha1Hex(SAMPLE), SAMPLE_HASH);
});

test("the exact input is hashed, so surrounding spaces change the hash", async () => {
  assert.notEqual(await sha1Hex(` ${SAMPLE} `), SAMPLE_HASH);
});

test("only the 5-character prefix is separated for the API request", () => {
  assert.deepEqual(splitSha1(SAMPLE_HASH), {
    prefix: "CBFDA",
    suffix: "C6008F9CAB4083784CBD1874F76618D2A97",
  });
});

test("a positive count for the suffix means the password was found", () => {
  const response = { prefix: "CBFDA", suffixes: { C6008F9CAB4083784CBD1874F76618D2A97: 42 } };

  assert.equal(breachCountForSuffix(response, "C6008F9CAB4083784CBD1874F76618D2A97"), 42);
});

test("padding entries, missing suffixes, and malformed responses count as not found", () => {
  const padded = { suffixes: { C6008F9CAB4083784CBD1874F76618D2A97: 0 } };

  assert.equal(breachCountForSuffix(padded, "C6008F9CAB4083784CBD1874F76618D2A97"), 0);
  assert.equal(breachCountForSuffix({ suffixes: {} }, "ANY"), 0);
  assert.equal(breachCountForSuffix(null, "ANY"), 0);
  assert.equal(breachCountForSuffix({ suffixes: { constructor: 5 } }, "toString"), 0);
});

test("sha1Hex reports a missing Web Crypto implementation", async () => {
  await assert.rejects(() => sha1Hex(SAMPLE, null), /Web Crypto/);
});
