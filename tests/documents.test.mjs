import assert from "node:assert/strict";
import test from "node:test";

import { findBlockedDocuments } from "../scripts/check-documents.mjs";

test("documents are blocked in public/ and anywhere else in the public repository", () => {
  const blocked = findBlockedDocuments([
    "public/Kamil_Sarbian_CV.pdf",
    "docs/certificate.docx",
    "notes/letter.odt",
  ]);

  assert.deepEqual(blocked, [
    "public/Kamil_Sarbian_CV.pdf",
    "docs/certificate.docx",
    "notes/letter.odt",
  ]);
});

test("extension matching is case-insensitive and normalizes Windows paths", () => {
  assert.deepEqual(findBlockedDocuments(["public\\Scan.PDF"]), ["public/Scan.PDF"]);
});

test("images, code, and data files are not blocked", () => {
  assert.deepEqual(
    findBlockedDocuments([
      "public/og/portfolio-og.png",
      "public/avatar-80.webp",
      "src/App.jsx",
      "qa/bundle-baseline.json",
    ]),
    [],
  );
});

test("reviewed exceptions in the allowlist pass", () => {
  const allowlist = new Set(["docs/public-whitepaper.pdf"]);

  assert.deepEqual(
    findBlockedDocuments(["docs/public-whitepaper.pdf", "public/cv.pdf"], allowlist),
    ["public/cv.pdf"],
  );
});
