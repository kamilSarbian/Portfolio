export const MAX_TOP_K = 3;

export function clamp(value, min, max) {
  const number = Number.isFinite(value) ? value : min;
  return Math.max(min, Math.min(max, number));
}

// The API defaults to smart mode, so the mode must always be sent explicitly;
// manual labels are only meaningful when smart mode is off.
export function buildClassifyParams({ smartMode, labels, topK, minScore }) {
  const params = new URLSearchParams();
  params.set("smart", String(Boolean(smartMode)));
  params.set("top_k", String(clamp(topK, 1, MAX_TOP_K)));
  params.set("min_score", String(clamp(minScore, 0, 1)));
  if (!smartMode) params.set("labels", labels ?? "");
  return params;
}

// GET /backend/ml/examples returns { presets: [{ id, name, labels: string[] }] }.
// The "smart" preset is the backend taxonomy behind the smart-mode toggle, so it
// is not offered as a manual label preset.
export function parsePresets(data) {
  if (!Array.isArray(data?.presets)) return [];
  return data.presets
    .filter(
      (preset) =>
        preset?.id !== "smart" && Array.isArray(preset?.labels) && preset.labels.length > 0,
    )
    .map((preset) => ({
      id: String(preset.id),
      name: String(preset.name ?? preset.id),
      labels: preset.labels.join(", "),
    }));
}
