import { CONFIG, endpoint } from "./config.js";

let tokenProvider = null;
let refreshHandler = null;

export function configureApi({ getToken, onUnauthorized } = {}) {
  if (typeof getToken === "function") tokenProvider = getToken;
  if (typeof onUnauthorized === "function") refreshHandler = onUnauthorized;
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.requestTimeoutMs);
  const token = tokenProvider ? await tokenProvider() : null;
  const headers = new Headers(options.headers || {});
  headers.set("Accept", "application/json");
  if (options.body && !(options.body instanceof FormData)) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);
  const init = { ...options, headers, signal: options.signal || controller.signal };
  if (init.body && typeof init.body !== "string" && !(init.body instanceof FormData)) init.body = JSON.stringify(init.body);
  try {
    const response = await fetch(endpoint(path), init);
    const raw = await response.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { data = { message: raw }; }
    if (response.status === 401 && refreshHandler) await refreshHandler();
    if (!response.ok) {
      const error = new Error(data?.message || data?.error || `Request failed (${response.status})`);
      error.status = response.status; error.data = data; throw error;
    }
    return data?.data ?? data;
  } finally { clearTimeout(timer); }
}

export const api = Object.freeze({
  get: (path, options) => request(path, { ...options, method: "GET" }),
  post: (path, body, options) => request(path, { ...options, method: "POST", body }),
  patch: (path, body, options) => request(path, { ...options, method: "PATCH", body }),
  delete: (path, options) => request(path, { ...options, method: "DELETE" })
});
