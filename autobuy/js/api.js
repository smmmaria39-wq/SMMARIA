import { CONFIG, endpoint } from "./config.js";

let tokenProvider = null;
let unauthorizedHandler = null;

export function configureApi({ getToken, onUnauthorized } = {}) {
  if (typeof getToken === "function") tokenProvider = getToken;
  if (typeof onUnauthorized === "function") unauthorizedHandler = onUnauthorized;
}

function isFormData(value) {
  return typeof FormData !== "undefined" && value instanceof FormData;
}

async function parseResponse(response) {
  const raw = await response.text();
  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw };
  }
}

async function request(path, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), CONFIG.requestTimeoutMs);
  const externalSignal = options.signal;

  const abortFromExternal = () => controller.abort();
  if (externalSignal?.aborted) controller.abort();
  else externalSignal?.addEventListener("abort", abortFromExternal, { once: true });

  try {
    const headers = new Headers(options.headers || {});
    headers.set("Accept", "application/json");

    let body = options.body;
    if (body !== undefined && body !== null && !isFormData(body)) {
      headers.set("Content-Type", "application/json");
      if (typeof body !== "string") body = JSON.stringify(body);
    }

    const token = tokenProvider ? await tokenProvider() : null;
    if (token) headers.set("Authorization", `Bearer ${token}`);

    const init = {
      ...options,
      body,
      headers,
      signal: controller.signal
    };
    delete init.onUnauthorized;

    let response = await fetch(endpoint(path), init);

    // Refresh the Firebase ID token and retry a 401 exactly once.
    if (response.status === 401 && unauthorizedHandler) {
      const refreshedToken = await unauthorizedHandler();
      const retryToken = refreshedToken || (tokenProvider ? await tokenProvider() : null);

      if (retryToken) {
        headers.set("Authorization", `Bearer ${retryToken}`);
        response = await fetch(endpoint(path), init);
      }
    }

    const data = await parseResponse(response);

    if (!response.ok) {
      const message =
        data?.message ||
        data?.error ||
        (Array.isArray(data?.errors) ? data.errors.map(item => item.message).filter(Boolean).join("; ") : "") ||
        `Request failed (${response.status})`;

      const error = new Error(message);
      error.status = response.status;
      error.code = data?.code;
      error.data = data;
      throw error;
    }

    // This backend responds with named properties (services, campaign,
    // orders, history, balance, notifications), not a { data: ... } wrapper.
    return data?.data ?? data;
  } catch (error) {
    if (error?.name === "AbortError") {
      const timeoutError = new Error(
        externalSignal?.aborted ? "Request cancelled." : "The request timed out. Please try again."
      );
      timeoutError.name = "RequestTimeoutError";
      throw timeoutError;
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener("abort", abortFromExternal);
  }
}

export const api = Object.freeze({
  get: (path, options = {}) => request(path, { ...options, method: "GET" }),
  post: (path, body, options = {}) => request(path, { ...options, method: "POST", body }),
  patch: (path, body, options = {}) => request(path, { ...options, method: "PATCH", body }),
  delete: (path, options = {}) => request(path, { ...options, method: "DELETE" })
});
