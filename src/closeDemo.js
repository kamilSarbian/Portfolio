// Pure helpers of the Nordic Hearth Close demo, kept apart from the component
// so they can be tested without a browser.

// The API host sleeps when idle and may need about a minute to start.
export const CLOSE_TIMEOUT_MS = 90_000;
// Show the "server is waking up" note only when a request is clearly slow.
export const WAKING_NOTICE_MS = 4_000;

const OUTCOMES = {
  sendOrder: (data) => data?.webhook_status === 201 && "recorded",
  resend: (data) =>
    data?.webhook_status === 200 &&
    data.webhook_body?.status === "duplicate_ignored" &&
    "duplicate",
  sendBadSignature: (data) =>
    data?.webhook_status === 401 &&
    data.webhook_body?.error_code === "invalid_signature" &&
    "rejected",
  closeToday: (data) =>
    (data?.close_status === 201 && "closed") || (data?.close_status === 200 && "alreadyClosed"),
  export: (data) =>
    typeof data?.xml === "string" && data.xml !== "" && Boolean(data.file_name) && "exported",
};

/** The expected outcome a response shows, or "unexpected" for anything else. */
export function getOutcome(action, data) {
  return OUTCOMES[action]?.(data) || "unexpected";
}

/** HTTP status the webhook or the close returned inside the demo response. */
export function getInnerStatus(data) {
  return data?.webhook_status ?? data?.close_status ?? null;
}

/**
 * Seconds to wait after a 429. The production API does not expose Retry-After
 * to cross-origin scripts, so the number in the error body is the fallback.
 */
export function getRetrySeconds(error) {
  if (error?.status !== 429) return null;
  const header = /^\d+$/.exec(error.retryAfter ?? "");
  const message = /(\d+) seconds?\b/.exec(error.data?.message ?? "");
  const seconds = Number(header?.[0] ?? message?.[1]);
  return seconds > 0 ? seconds : null;
}

/** The export response with the long XML cut, for the response panel only. */
export function previewExport(data, maxLength = 600) {
  if (typeof data?.xml !== "string" || data.xml.length <= maxLength) return data;
  return { ...data, xml: `${data.xml.slice(0, maxLength)}…` };
}

const LOCALES = { en: "en-GB", pl: "pl-PL", no: "nb-NO", nb: "nb-NO" };

function toLocale(language) {
  return LOCALES[(language || "en").slice(0, 2)] ?? LOCALES.en;
}

/** Amounts arrive as integers in øre. */
export function formatOre(ore, language) {
  return new Intl.NumberFormat(toLocale(language), {
    style: "currency",
    currency: "NOK",
    currencyDisplay: "code",
  }).format(ore / 100);
}

/** Demo times are shown in Norwegian time, the clock the business day follows. */
export function formatOsloTime(isoTime, language) {
  const date = new Date(isoTime ?? Number.NaN);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(toLocale(language), {
    timeZone: "Europe/Oslo",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(date);
}
