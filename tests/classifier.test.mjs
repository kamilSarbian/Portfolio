import assert from "node:assert/strict";
import test from "node:test";

import { buildClassifyParams, parsePresets } from "../src/classifier.js";
import { MAX_UPLOAD_BYTES, getImageFileErrorKey } from "../src/imageUpload.js";

test("manual mode sends smart=false together with the labels", () => {
  const params = buildClassifyParams({
    smartMode: false,
    labels: "cat, dog",
    topK: 2,
    minScore: 0.2,
  });

  assert.equal(params.get("smart"), "false");
  assert.equal(params.get("labels"), "cat, dog");
  assert.equal(params.get("top_k"), "2");
  assert.equal(params.get("min_score"), "0.2");
});

test("smart mode sends smart=true and no manual labels", () => {
  const params = buildClassifyParams({ smartMode: true, labels: "cat", topK: 3, minScore: 0.15 });

  assert.equal(params.get("smart"), "true");
  assert.equal(params.has("labels"), false);
});

test("top_k and min_score are clamped to the API limits", () => {
  const params = buildClassifyParams({ smartMode: true, topK: 9, minScore: -1 });

  assert.equal(params.get("top_k"), "3");
  assert.equal(params.get("min_score"), "0");
});

test("presets are read from the API presets field and exclude the smart taxonomy", () => {
  const presets = parsePresets({
    presets: [
      { id: "smart", name: "Smart (250 labels)", labels: ["a", "b"] },
      { id: "pets", name: "Pets", labels: ["cat", "dog"] },
      { id: "empty", name: "Empty", labels: [] },
    ],
  });

  assert.deepEqual(presets, [{ id: "pets", name: "Pets", labels: "cat, dog" }]);
});

test("malformed or legacy preset payloads produce no presets", () => {
  assert.deepEqual(parsePresets(null), []);
  assert.deepEqual(parsePresets({ examples: [{ id: "pets", labels: "cat" }] }), []);
});

test("only supported images within the upload limit pass client-side checks", () => {
  assert.equal(getImageFileErrorKey({ type: "image/png", size: 1024 }), null);
  assert.equal(getImageFileErrorKey({ type: "image/heic", size: 1024 }), "apiErrors.unsupportedFileType");
  assert.equal(
    getImageFileErrorKey({ type: "image/jpeg", size: MAX_UPLOAD_BYTES + 1 }),
    "apiErrors.fileTooLarge",
  );
  assert.equal(getImageFileErrorKey(null), null);
});
