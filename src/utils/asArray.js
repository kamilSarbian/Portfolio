// Translation objects come from JSON; a missing or malformed list renders as empty.
export function asArray(value) {
  return Array.isArray(value) ? value : [];
}
