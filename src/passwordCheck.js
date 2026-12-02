// Browser-side half of the Have I Been Pwned k-anonymity check. The password is
// hashed here; only the first 5 hex characters of its SHA-1 hash are sent to the API,
// and the remaining 35 characters are compared locally against the returned suffixes.

export async function sha1Hex(text, subtle = globalThis.crypto?.subtle) {
  if (!subtle) throw new Error("Web Crypto is not available in this browser context.");
  const digest = await subtle.digest("SHA-1", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

export function splitSha1(hash) {
  return { prefix: hash.slice(0, 5), suffix: hash.slice(5) };
}

// GET /backend/password/range/{prefix} returns { prefix, suffixes: { SUFFIX: count } }.
// Padding entries have a count of 0, so only a positive count means "found".
export function breachCountForSuffix(rangeResponse, suffix) {
  const suffixes = rangeResponse?.suffixes;
  if (!suffixes || typeof suffixes !== "object" || !Object.hasOwn(suffixes, suffix)) return 0;
  const count = Number(suffixes[suffix]);
  return Number.isFinite(count) && count > 0 ? count : 0;
}
