import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

// House style for the site copy: write two sentences or join clauses with a
// conjunction instead of using a semicolon.
for (const language of ["en", "pl", "no"]) {
  test(`${language} copy uses no semicolons`, () => {
    const translation = JSON.parse(
      fs.readFileSync(new URL(`../src/i18n/${language}.json`, import.meta.url), "utf8"),
    );
    const offenders = [];
    const walk = (value, path) => {
      if (typeof value === "string") {
        if (value.includes(";")) offenders.push(path);
      } else if (value && typeof value === "object") {
        for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key);
      }
    };
    walk(translation, "");
    assert.deepEqual(offenders, [], `${language}: semicolons in ${offenders.join(", ")}`);
  });
}
