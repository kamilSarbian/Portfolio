import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

// Reads the colour tokens of both themes from theme.css and checks WCAG 2.1
// contrast for every pairing the interface uses.
const css = fs.readFileSync(new URL("../src/styles/theme.css", import.meta.url), "utf8");

function tokens(selector) {
  const start = css.indexOf(`${selector}{`);
  assert.notEqual(start, -1, `missing ${selector} block`);
  const block = css.slice(start, css.indexOf("}", start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)].map((m) => [m[1], m[2]]),
  );
}

const dark = tokens(":root");
const light = { ...dark, ...tokens(':root[data-theme="light"]') };

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = (c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// [foreground, background, minimum ratio]: 4.5 for text, 3 for large text and UI parts.
const PAIRS = [
  ["text", "bg", 4.5],
  ["text", "card", 4.5],
  ["muted", "bg", 4.5],
  ["muted", "card", 4.5],
  ["link", "bg", 4.5],
  ["link", "card", 4.5],
  ["accent", "bg", 4.5],
  ["accent", "card", 4.5],
  ["accent-ink", "accent", 4.5],
  ["accent-ink", "accent-hover", 4.5],
  ["ok", "card", 4.5],
  ["warm", "bg", 3],
];

for (const [name, theme] of [["dark", dark], ["light", light]]) {
  test(`${name} theme meets WCAG AA contrast for text and controls`, () => {
    for (const [fg, bg, min] of PAIRS) {
      assert.ok(theme[fg] && theme[bg], `${name}: missing --${fg} or --${bg}`);
      const ratio = contrast(theme[fg], theme[bg]);
      assert.ok(ratio >= min, `${name}: --${fg} on --${bg} is ${ratio.toFixed(2)}:1, needs ${min}:1`);
    }
  });
}
