
import { CONFIG, endpoint } from "./config.js";

let tokenProvider = null;
let unauthorizedHandler = null;

export function configureApi({
  getToken,
  onUnauthorized
} = {}) {
  if (typeof getToken === "function") {
    tokenProvider = getToken;
  }

  if (typeof onUnauthorized === "function") {
    unauthorizedHandler = onUnauthorized;
  }
}

// ======================================================
// HELPERS
// ======================================================

function isFormData(value) {
  return (
    typeof FormData !== "undefined" &&
    value instanceof FormData
  );
}

async function parseResponse(response) {
  const raw = await response.text();

  if (!raw) return null;

  try {
    return JSON.parse(raw);
  } catch {
    return {
      message: raw
    };
  }
}

function createHttpError(response, data) {
  const validationMessages = Array.isArray(data?.errors)
    ? data.errors
        .map(item => item?.message)
        .filter(Boolean)
        .join("; ")
    : "";

  const error = new Error(
    data?.message ||
    data?.error ||
    validationMessages ||
    `Request failed (${response.status})`
  );

  error.status = response.status;
  error.code = data?.code;
  error.data = data;

  return error;
}

function createTimeoutError(externalSignal) {
  const error = new Error(
    externalSignal?.aborted
      ? "Request cancelled."
      : "The request timed out. Please try again."
  );

  error.name = externalSignal?.aborted
    ? "AbortError"
    : "RequestTimeoutError";

  return error;
}

// ======================================================
// REQUEST HANDLER
// ======================================================

async function request(path, options = {}) {
  const controller = new AbortController();

  const timeoutMs = Number(CONFIG.requestTimeoutMs) || 15000;

  const timeout = setTimeout(
    () => controller.abort(),
    timeoutMs
  );

  const externalSignal = options.signal;

  let timedOut = false;

  const abortFromExternal = () => {
    controller.abort();
  };

  if (externalSignal?.aborted) {
    controller.abort();
  } else {
    externalSignal?.addEventListener(
      "abort",
      abortFromExternal,
      { once: true }
    );
  }

  const timeoutHandler = () => {
    timedOut = true;
    controller.abort();
  };

  // Replace the default timer callback with a timeout-aware callback.
  clearTimeout(timeout);

  const requestTimeout = setTimeout(
    timeoutHandler,
    timeoutMs
  );

  try {
    if (controller.signal.aborted) {
      throw createTimeoutError(externalSignal);
    }

    const headers = new Headers(options.headers || {});

    headers.set("Accept", "application/json");

    let body = options.body;

    if (
      body !== undefined &&
      body !== null &&
      !isFormData(body)
    ) {
      headers.set("Content-Type", "application/json");

      if (typeof body !== "string") {
        body = JSON.stringify(body);
      }
    }

    // Obtain the current SMMARIA authentication token.
    const token = tokenProvider
      ? await tokenProvider()
      : null;

    if (controller.signal.aborted) {
      throw createTimeoutError(externalSignal);
    }

    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    const init = {
      ...options,
      body,
      headers,
      signal: controller.signal
    };

    delete init.onUnauthorized;
    delete init.signal;

    init.signal = controller.signal;

    // ------------------------------------------
    // FIRST REQUEST
    // ------------------------------------------

    let response = await fetch(
      endpoint(path),
      init
    );

    // ------------------------------------------
    // ONE-TIME 401 TOKEN REFRESH
    // ------------------------------------------

    if (
      response.status === 401 &&
      unauthorizedHandler
    ) {
      if (controller.signal.aborted) {
        throw createTimeoutError(externalSignal);
      }

      const refreshedToken = await unauthorizedHandler();

      if (controller.signal.aborted) {
        throw createTimeoutError(externalSignal);
      }

      const retryToken =
        refreshedToken ||
        (tokenProvider ? await tokenProvider() : null);

      if (retryToken) {
        headers.set(
          "Authorization",
          `Bearer ${retryToken}`
        );

        // Retry only once. A second 401 is returned as an error.
        response = await fetch(
          endpoint(path),
          init
        );
      }
    }

    if (controller.signal.aborted) {
      throw createTimeoutError(externalSignal);
    }

    const data = await parseResponse(response);

    if (!response.ok) {
      throw createHttpError(response, data);
    }

    // This backend uses named response properties such as:
    // services, campaign, orders, history, balance and notifications.
    // Preserve compatibility with optional { data: ... } wrappers.
    return data?.data ?? data;

  } catch (error) {
    if (
      error?.name === "AbortError" ||
      controller.signal.aborted
    ) {
      if (externalSignal?.aborted) {
        throw createTimeoutError(externalSignal);
      }

      if (timedOut) {
        throw createTimeoutError(null);
      }

      throw error;
    }

    throw error;

  } finally {
    clearTimeout(requestTimeout);

    externalSignal?.removeEventListener(
      "abort",
      abortFromExternal
    );
  }
}

// ======================================================
// PUBLIC API
// ======================================================

export const api = Object.freeze({
  get: (path, options = {}) =>
    request(path, {
      ...options,
      method: "GET"
    }),

  post: (path, body, options = {}) =>
    request(path, {
      ...options,
      method: "POST",
      body
    }),

  patch: (path, body, options = {}) =>
    request(path, {
      ...options,
      method: "PATCH",
      body
    }),

  delete: (path, options = {}) =>
    request(path, {
      ...options,
      method: "DELETE"
    })
});
