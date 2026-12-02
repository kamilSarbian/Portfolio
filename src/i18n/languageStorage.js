export const SUPPORTED_LANGUAGES = Object.freeze(["en", "no", "pl"]);

// The language a visitor picked in the navbar; it always wins.
export const LANGUAGE_STORAGE_KEY = "lang";
// The language suggested by IP geolocation, cached so repeat visits render
// without waiting for /api/locale.
export const GEO_LANGUAGE_STORAGE_KEY = "geo-lang";
export const GEO_LANGUAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function isSupportedLanguage(value) {
  return SUPPORTED_LANGUAGES.includes(value);
}

// Storage access can throw (privacy modes, blocked cookies), so every helper
// treats a failure as "nothing stored".
export function readChosenLanguage(storage) {
  try {
    const value = storage?.getItem(LANGUAGE_STORAGE_KEY);
    return isSupportedLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeChosenLanguage(storage, language) {
  try {
    storage?.setItem(LANGUAGE_STORAGE_KEY, language);
  } catch {
    // The choice still applies for this visit.
  }
}

export function readCachedGeoLanguage(storage, now = Date.now()) {
  try {
    const cached = JSON.parse(storage?.getItem(GEO_LANGUAGE_STORAGE_KEY) ?? "null");
    if (!isSupportedLanguage(cached?.language)) return null;

    const age = now - cached.savedAt;
    return age >= 0 && age < GEO_LANGUAGE_TTL_MS ? cached.language : null;
  } catch {
    return null;
  }
}

export function writeCachedGeoLanguage(storage, language, now = Date.now()) {
  if (!isSupportedLanguage(language)) return;
  try {
    storage?.setItem(GEO_LANGUAGE_STORAGE_KEY, JSON.stringify({ language, savedAt: now }));
  } catch {
    // Without storage the lookup simply runs again on the next visit.
  }
}
