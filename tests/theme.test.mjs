import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import {
  THEME_COLORS,
  THEME_STORAGE_KEY,
  nextTheme,
  readStoredTheme,
  resolveTheme,
  writeStoredTheme,
} from "../src/theme.js";

function memoryStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    setItem: (key, value) => values.set(key, String(value)),
  };
}

const throwingStorage = {
  getItem() {
    throw new Error("SecurityError");
  },
  setItem() {
    throw new Error("QuotaExceededError");
  },
};

test("a stored choice wins over the system preference", () => {
  assert.equal(resolveTheme("dark", true), "dark");
  assert.equal(resolveTheme("light", false), "light");
});

test("without a stored choice the system preference decides", () => {
  assert.equal(resolveTheme(null, true), "light");
  assert.equal(resolveTheme(null, false), "dark");
  assert.equal(resolveTheme("sepia", true), "light");
});

test("stored themes are validated and storage errors are ignored", () => {
  assert.equal(readStoredTheme(memoryStorage({ [THEME_STORAGE_KEY]: "light" })), "light");
  assert.equal(readStoredTheme(memoryStorage({ [THEME_STORAGE_KEY]: "blue" })), null);
  assert.equal(readStoredTheme(throwingStorage), null);
  assert.doesNotThrow(() => writeStoredTheme(throwingStorage, "dark"));

  const storage = memoryStorage();
  writeStoredTheme(storage, "light");
  assert.equal(storage.getItem(THEME_STORAGE_KEY), "light");
});

test("the toggle alternates between the two themes", () => {
  assert.equal(nextTheme("dark"), "light");
  assert.equal(nextTheme("light"), "dark");
});

// The inline script in index.html runs before React and must agree with theme.js.
test("index.html applies the same storage key and theme colours before first paint", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const script = /<script id="theme-init">([\s\S]*?)<\/script>/.exec(html)?.[1] ?? "";

  assert.ok(script.includes(`"${THEME_STORAGE_KEY}"`), "inline script must read the same storage key");
  assert.ok(script.includes("prefers-color-scheme: light"));
  assert.ok(html.includes(`content="${THEME_COLORS.dark}"`), "theme-color meta must start with the dark colour");
});
