import assert from "node:assert/strict";
import test from "node:test";

import {
  GEO_LANGUAGE_STORAGE_KEY,
  GEO_LANGUAGE_TTL_MS,
  LANGUAGE_STORAGE_KEY,
  readCachedGeoLanguage,
  readChosenLanguage,
  writeCachedGeoLanguage,
  writeChosenLanguage,
} from "../src/i18n/languageStorage.js";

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

test("a supported navbar choice is read back, anything else is ignored", () => {
  assert.equal(readChosenLanguage(memoryStorage({ [LANGUAGE_STORAGE_KEY]: "no" })), "no");
  assert.equal(readChosenLanguage(memoryStorage({ [LANGUAGE_STORAGE_KEY]: "de" })), null);
  assert.equal(readChosenLanguage(memoryStorage()), null);
});

test("the geolocated language is cached until the TTL expires", () => {
  const storage = memoryStorage();
  writeCachedGeoLanguage(storage, "pl", 1_000);

  assert.equal(readCachedGeoLanguage(storage, 1_000 + GEO_LANGUAGE_TTL_MS - 1), "pl");
  assert.equal(readCachedGeoLanguage(storage, 1_000 + GEO_LANGUAGE_TTL_MS), null);
  assert.equal(readCachedGeoLanguage(storage, 999), null);
});

test("unsupported or corrupted geo cache entries are ignored", () => {
  const storage = memoryStorage();
  writeCachedGeoLanguage(storage, "de", 1_000);
  assert.equal(storage.getItem(GEO_LANGUAGE_STORAGE_KEY), null);

  const corrupted = memoryStorage({ [GEO_LANGUAGE_STORAGE_KEY]: "{not json" });
  assert.equal(readCachedGeoLanguage(corrupted, 1_000), null);

  const missingTimestamp = memoryStorage({
    [GEO_LANGUAGE_STORAGE_KEY]: JSON.stringify({ language: "pl" }),
  });
  assert.equal(readCachedGeoLanguage(missingTimestamp, 1_000), null);
});

test("unavailable storage never breaks language detection", () => {
  assert.equal(readChosenLanguage(throwingStorage), null);
  assert.equal(readCachedGeoLanguage(throwingStorage), null);
  assert.doesNotThrow(() => writeChosenLanguage(throwingStorage, "en"));
  assert.doesNotThrow(() => writeCachedGeoLanguage(throwingStorage, "en"));
  assert.equal(readChosenLanguage(null), null);
});
