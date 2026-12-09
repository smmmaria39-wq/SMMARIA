
/**
 * SMMARIA AUTO BUY - FRONTEND CONFIGURATION
 *
 * Enter your deployed backend URL below.
 */

const AUTO_BUY_BACKEND_URL = "https://YOUR-AUTO-BUY-BACKEND-URL";

const supplied = typeof window !== "undefined"
  ? (window.SMMARIA_AUTO_BUY_CONFIG || {})
  : {};

const trimSlash = value =>
  String(value || "").replace(/\/+$/, "");

const configuredBackendUrl =
  supplied.apiBaseUrl ||
  (typeof window !== "undefined" ? window.SMMARIA_API_URL : "") ||
  AUTO_BUY_BACKEND_URL;

export const CONFIG = Object.freeze({
  // Auto Buy backend URL
  apiBaseUrl: trimSlash(configuredBackendUrl),

  // API route prefix
  apiPrefix: supplied.apiPrefix || "/api/v1/auto-buy",

  // Optional main SMMARIA API
  mainApiBaseUrl: trimSlash(
    supplied.mainApiBaseUrl ||
    (typeof window !== "undefined" ? window.SMMARIA_API_URL : "") ||
    ""
  ),

  requestTimeoutMs: Number(supplied.requestTimeoutMs || 20000),

  currency: supplied.currency || "USD",

  minimumIntervalMinutes: 10,
  maximumIntervalMinutes: 60,
  intervalStepMinutes: 5,
  defaultIntervalMinutes: 30,

  previewDebounceMs: 550,
  previewProviders: supplied.previewProviders || {},

  endpoints: Object.freeze({
    me: "/auth/me",
    services: "/services",
    validateLink: "/links/validate",
    previewLink: "/links/preview",

    campaigns: "/campaigns",
    campaign: id => `/campaigns/${encodeURIComponent(id)}`,

    pauseCampaign: id =>
      `/campaigns/${encodeURIComponent(id)}/pause`,

    resumeCampaign: id =>
      `/campaigns/${encodeURIComponent(id)}/resume`,

    cancelCampaign: id =>
      `/campaigns/${encodeURIComponent(id)}/cancel`,

    executions: "/executions",
    wallet: "/wallet",
    notifications: "/notifications"
  })
});

export function endpoint(path) {
  if (
    !CONFIG.apiBaseUrl ||
    CONFIG.apiBaseUrl.includes("YOUR-AUTO-BUY-BACKEND-URL")
  ) {
    throw new Error(
      "Set AUTO_BUY_BACKEND_URL in config.js to your deployed Auto Buy backend URL."
    );
  }

  return `${CONFIG.apiBaseUrl}${CONFIG.apiPrefix}${path.startsWith("/")
    ? path
    : `/${path}`}`;
}

export function money(value, currency = CONFIG.currency) {
  const amount = Number(value);

  if (!Number.isFinite(amount)) return "—";

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency,
      maximumFractionDigits: 4
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}
