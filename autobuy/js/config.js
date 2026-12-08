/**
 * Auto Buy frontend configuration.
 * Set window.SMMARIA_AUTO_BUY_CONFIG before app.js to override defaults.
 */
const supplied = typeof window !== "undefined" ? (window.SMMARIA_AUTO_BUY_CONFIG || {}) : {};
const trimSlash = value => String(value || "").replace(/\/+$/, "");

export const CONFIG = Object.freeze({
  apiBaseUrl: trimSlash(supplied.apiBaseUrl || window.SMMARIA_API_URL || ""),
  apiPrefix: supplied.apiPrefix || "/api/v1/auto-buy",
  mainApiBaseUrl: trimSlash(supplied.mainApiBaseUrl || window.SMMARIA_API_URL || ""),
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
    pauseCampaign: id => `/campaigns/${encodeURIComponent(id)}/pause`,
    resumeCampaign: id => `/campaigns/${encodeURIComponent(id)}/resume`,
    cancelCampaign: id => `/campaigns/${encodeURIComponent(id)}/cancel`,
    executions: "/executions",
    wallet: "/wallet",
    notifications: "/notifications"
  })
});

export function endpoint(path) {
  if (!CONFIG.apiBaseUrl) throw new Error("Auto Buy API URL is not configured. Set SMMARIA_AUTO_BUY_CONFIG.apiBaseUrl.");
  return `${CONFIG.apiBaseUrl}${CONFIG.apiPrefix}${path.startsWith("/") ? path : `/${path}`}`;
}

export function money(value, currency = CONFIG.currency) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency, maximumFractionDigits: 4 }).format(amount); }
  catch { return `${currency} ${amount.toFixed(2)}`; }
}
