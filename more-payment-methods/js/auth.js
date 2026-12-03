import { CONFIG } from "./config.js";
export function getAuthToken() { return localStorage.getItem(CONFIG.AUTH_TOKEN_KEY); }
export function requireAuthentication() {
  if (getAuthToken()) return true;
  const returnTo = encodeURIComponent(location.pathname + location.search);
  location.href = `login.html?redirect=${returnTo}`;
  return false;
}
export function authHeaders(extra = {}) {
  const token = getAuthToken();
  return { ...extra, ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}
