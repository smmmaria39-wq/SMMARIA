/**
 * SMMARIA AUTO BUY API CONFIGURATION.
 *
 * Configure the Auto Buy backend origin separately from the main SMMARIA API.
 * Example: https://your-auto-buy-service.up.railway.app
 * Do not include /api/v1/auto-buy in apiBaseUrl.
 */
// Set the deployed Auto Buy backend origin here.
// Keep this separate from the main SMMARIA API URL.
const AUTO_BUY_BACKEND_URL = "https://auto-buy-backend-production.up.railway.app";

const supplied = typeof window !== "undefined"
  ? (window.SMMARIA_AUTO_BUY_CONFIG || {})
  : {};

const trimBaseUrl = value => String(value || "").trim().replace(/\/+$/, "");

const configuredBackendUrl = AUTO_BUY_BACKEND_URL;

export const CONFIG = Object.freeze({
  apiBaseUrl: trimBaseUrl(configuredBackendUrl),
  apiPrefix: String(supplied.apiPrefix || "/api/v1/auto-buy").replace(/\/+$/, ""),
  requestTimeoutMs: Math.max(5000, Number(supplied.requestTimeoutMs || 20000)),
  currency: supplied.currency || "USD",

  minimumIntervalMinutes: 10,
  maximumIntervalMinutes: 60,
  intervalStepMinutes: 5,
  defaultIntervalMinutes: 30,
  previewDebounceMs: 550,

  endpoints: Object.freeze({
    platforms: "/services/platforms",
    services: "/services",
    preview: "/preview",
    campaigns: "/campaigns",
    campaign: id => `/campaigns/${encodeURIComponent(id)}`,
    pauseCampaign: id => `/campaigns/${encodeURIComponent(id)}/pause`,
    resumeCampaign: id => `/campaigns/${encodeURIComponent(id)}/resume`,
    cancelCampaign: id => `/campaigns/${encodeURIComponent(id)}/cancel`,
    orders: "/orders",
    executions: "/executions",
    history: "/history",
    wallet: "/wallet",
    notifications: "/notifications"
  })
});

export function endpoint(path) {
  if (!CONFIG.apiBaseUrl) {
    throw new Error(
      "Auto Buy is not configured. Set AUTO_BUY_BACKEND_URL in autobuy/js/config.js to the deployed backend origin."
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
