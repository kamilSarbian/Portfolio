export const THEMES = Object.freeze(["dark", "light"]);
export const THEME_STORAGE_KEY = "theme";
export const THEME_COLORS = Object.freeze({ dark: "#0d1a1d", light: "#f5f8f8" });

export function isTheme(value) {
  return THEMES.includes(value);
}

// A theme the visitor picked wins; otherwise the operating system decides.
export function resolveTheme(storedTheme, prefersLight) {
  if (isTheme(storedTheme)) return storedTheme;
  return prefersLight ? "light" : "dark";
}

export function readStoredTheme(storage) {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null;
  }
}

export function writeStoredTheme(storage, theme) {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The choice still applies for this visit.
  }
}

export function nextTheme(theme) {
  return theme === "light" ? "dark" : "light";
}
