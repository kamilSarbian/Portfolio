import assert from "node:assert/strict";
import test from "node:test";

import {
  CHUNK_RELOAD_STORAGE_KEY,
  decodeHashTarget,
  isChunkLoadError,
  shouldReloadForChunkError,
} from "../src/routeErrors.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
  };
}

const chunkError = new TypeError(
  "Failed to fetch dynamically imported module: https://example.com/assets/Projects-abc123.js",
);

test("chunk load failures from Chromium, Firefox and Safari are recognised", () => {
  assert.equal(isChunkLoadError(chunkError), true);
  assert.equal(isChunkLoadError(new TypeError("error loading dynamically imported module")), true);
  assert.equal(isChunkLoadError(new TypeError("Importing a module script failed.")), true);
  assert.equal(isChunkLoadError(new Error("Unable to preload CSS for /assets/index.css")), true);
});

test("ordinary render errors are not treated as stale chunks", () => {
  assert.equal(isChunkLoadError(new TypeError("Cannot read properties of undefined")), false);
  assert.equal(isChunkLoadError(null), false);
});

test("a chunk error reloads once and records when it did", () => {
  const storage = memoryStorage();

  assert.equal(shouldReloadForChunkError(chunkError, storage, 1_000_000), true);
  assert.equal(storage.getItem(CHUNK_RELOAD_STORAGE_KEY), "1000000");
});

test("a second chunk error right after a reload shows the fallback instead of looping", () => {
  const storage = memoryStorage({ [CHUNK_RELOAD_STORAGE_KEY]: "1000000" });

  assert.equal(shouldReloadForChunkError(chunkError, storage, 1_010_000), false);
  assert.equal(shouldReloadForChunkError(chunkError, storage, 1_100_000), true);
});

test("without usable storage no automatic reload happens", () => {
  const throwingStorage = {
    getItem() {
      throw new Error("SecurityError");
    },
    setItem() {
      throw new Error("SecurityError");
    },
  };

  assert.equal(shouldReloadForChunkError(chunkError, null), false);
  assert.equal(shouldReloadForChunkError(chunkError, throwingStorage), false);
  assert.equal(shouldReloadForChunkError(new Error("render bug"), memoryStorage()), false);
});

test("hash targets are decoded, and malformed escapes do not throw", () => {
  assert.equal(decodeHashTarget("#architecture"), "architecture");
  assert.equal(decodeHashTarget("#caf%C3%A9"), "café");
  assert.equal(decodeHashTarget("#%E0%A4%A"), "%E0%A4%A");
});
