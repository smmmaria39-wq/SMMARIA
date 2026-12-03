
// Main SMMARIA API base already includes /api/v1.
// Keep payment creation on the separately deployed payment backend.
export const CONFIG = Object.freeze({
  MAIN_API_BASE_URL: "https://smmmaria-backend-production-4513.up.railway.app/api/v1",
  PAYMENT_API_BASE_URL: "https://multiple-py-methods-production.up.railway.app",
  AUTH_TOKEN_KEY: "smmmaria_token",

  // These paths are relative to MAIN_API_BASE_URL.
  PROFILE_ENDPOINT: "/auth/me",
  WALLET_ENDPOINT: "/wallet",
  TRANSACTIONS_ENDPOINT: "/payments",

  // This path belongs to PAYMENT_API_BASE_URL.
  CREATE_PAYMENT_ENDPOINT: "/api/v1/payments/create",

  MIN_DEPOSIT_USD: 1,
  MAX_DEPOSIT_USD: 2000,
  REQUEST_TIMEOUT_MS: 20000
});
