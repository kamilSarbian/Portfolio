// Messages browsers use when a lazily imported route chunk cannot be fetched,
// typically because a new deployment replaced the hashed asset files.
const CHUNK_LOAD_ERROR_PATTERN =
  /dynamically imported module|importing a module script failed|unable to preload css/i;

export const CHUNK_RELOAD_STORAGE_KEY = "route-chunk-reload-at";
const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

export function isChunkLoadError(error) {
  return CHUNK_LOAD_ERROR_PATTERN.test(String(error?.message ?? ""));
}

/**
 * Decide whether a route error should trigger one automatic page reload.
 * A timestamp in session storage prevents reload loops when the chunk is
 * genuinely unavailable; without storage the reload is skipped.
 */
export function shouldReloadForChunkError(error, storage, now = Date.now()) {
  if (!isChunkLoadError(error) || !storage) return false;

  try {
    const lastReloadAt = Number(storage.getItem(CHUNK_RELOAD_STORAGE_KEY));
    if (now - lastReloadAt < CHUNK_RELOAD_COOLDOWN_MS) return false;
    storage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

export function decodeHashTarget(hash) {
  const raw = hash.startsWith("#") ? hash.slice(1) : hash;
  try {
    return decodeURIComponent(raw);
  } catch {
    // Malformed escapes such as "#%E0" must not crash route rendering.
    return raw;
  }
}
