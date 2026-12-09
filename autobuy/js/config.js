/**
 * SMMARIA AUTO BUY - FRONTEND API CONFIGURATION
 *
 * Set this to the deployed Auto Buy backend BASE URL only.
 * Do not append /api/v1/auto-buy; apiPrefix adds it automatically.
 */
const AUTO_BUY_BACKEND_URL = "https://auto-buy-backend-production.up.railway.app";

const supplied = typeof window !== "undefined"
  ? (window.SMMARIA_AUTO_BUY_CONFIG || {})
  : {};

const trimTrailingSlashes = value => String(value || "").trim().replace(/\/+$/, "");

const configuredBackendUrl =
  supplied.apiBaseUrl ||
  (typeof window !== "undefined" ? window.SMMARIA_AUTO_BUY_API_URL : "") ||
  AUTO_BUY_BACKEND_URL;

export const CONFIG = Object.freeze({
  apiBaseUrl: trimTrailingSlashes(configuredBackendUrl),
  apiPrefix: supplied.apiPrefix || "/api/v1/auto-buy",
  requestTimeoutMs: Number(supplied.requestTimeoutMs || 20000),
  currency: supplied.currency || "USD",

  minimumIntervalMinutes: 10,
  maximumIntervalMinutes: 60,
  intervalStepMinutes: 5,
  defaultIntervalMinutes: 30,
  previewDebounceMs: 550,

  endpoints: Object.freeze({
    services: "/services",
    platforms: "/services/platforms",
    preview: "/preview",
    campaigns: "/campaigns",
    campaign: id => `/campaigns/${encodeURIComponent(id)}`,
    pauseCampaign: id => `/campaigns/${encodeURIComponent(id)}/pause`,
    resumeCampaign: id => `/campaigns/${encodeURIComponent(id)}/resume`,
    cancelCampaign: id => `/campaigns/${encodeURIComponent(id)}/cancel`,
    orders: "/orders",
    history: "/history",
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

  const normalizedPath = String(path || "");
  return `${CONFIG.apiBaseUrl}${CONFIG.apiPrefix}${normalizedPath.startsWith("/")
    ? normalizedPath
    : `/${normalizedPath}`}`;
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
