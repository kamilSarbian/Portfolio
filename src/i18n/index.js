import i18n from "i18next";
import { initReactI18next } from "react-i18next";

import {
  isSupportedLanguage,
  readCachedGeoLanguage,
  readChosenLanguage,
  writeCachedGeoLanguage,
  writeChosenLanguage,
} from "./languageStorage";

const DEFAULT_LANGUAGE = "en";
const GEO_TIMEOUT_MS = 2000;

// Each language is its own chunk: a visitor downloads only the one they read,
// and another one only when they switch to it.
const TRANSLATIONS = {
  en: () => import("./en.json"),
  pl: () => import("./pl.json"),
  no: () => import("./no.json"),
};

async function loadTranslation(language) {
  const module = await TRANSLATIONS[language]();
  return module.default;
}

async function ensureLanguage(language) {
  if (!i18n.hasResourceBundle(language, "translation")) {
    i18n.addResourceBundle(language, "translation", await loadTranslation(language));
  }
}

// Switches the interface language, loading its translations first.
export async function changeLanguage(language) {
  if (!isSupportedLanguage(language)) return;
  await ensureLanguage(language);
  await i18n.changeLanguage(language);
}

function getLocalStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function toHtmlLang(lng) {
  const base = (lng || "en").slice(0, 2);
  if (base === "pl") return "pl";
  if (base === "no" || base === "nb") return "nb";
  return "en";
}

async function getGeoLanguage() {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), GEO_TIMEOUT_MS);

  try {
    const response = await fetch("/api/locale", {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Locale endpoint returned ${response.status}.`);
    }

    const data = await response.json();
    return isSupportedLanguage(data?.language) ? data.language : null;
  } catch (error) {
    console.info("IP-based language detection unavailable; using English.", error);
    return null;
  } finally {
    window.clearTimeout(timeout);
  }
}

async function getInitialLanguage(storage) {
  const stored = readChosenLanguage(storage) ?? readCachedGeoLanguage(storage);
  if (stored) return stored;

  const detected = await getGeoLanguage();
  // Only a successful lookup is cached; a failure is retried on the next visit.
  if (detected) writeCachedGeoLanguage(storage, detected);
  return detected ?? DEFAULT_LANGUAGE;
}

export async function initializeI18n() {
  if (i18n.isInitialized) return i18n;

  const storage = getLocalStorage();
  const initialLang = await getInitialLanguage(storage);

  await i18n
    .use(initReactI18next)
    .init({
      // Translation parity is checked in CI, so the active language needs no
      // fallback bundle; English is not downloaded for Polish or Norwegian readers.
      resources: { [initialLang]: { translation: await loadTranslation(initialLang) } },
      lng: initialLang,
      fallbackLng: DEFAULT_LANGUAGE,
      interpolation: { escapeValue: false },
    });

  document.documentElement.lang = toHtmlLang(initialLang);

  i18n.on("languageChanged", (lng) => {
    writeChosenLanguage(storage, lng);
    document.documentElement.lang = toHtmlLang(lng);
  });

  return i18n;
}

export default i18n;
