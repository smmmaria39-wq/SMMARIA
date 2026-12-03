// Configure these public API base URLs before deployment.
// Never place gateway API keys, signing secrets or webhook secrets in frontend code.
export const CONFIG = Object.freeze({
  MAIN_API_BASE_URL: "https://smmmaria-backend-production-4513.up.railway.app/api/v1",
  PAYMENT_API_BASE_URL: "https://multiple-py-methods-production.up.railway.app",
  AUTH_TOKEN_KEY: "smmmaria_token",
  WALLET_ENDPOINT: "/api/v1/wallet",
  TRANSACTIONS_ENDPOINT: "/api/v1/payments",
  CREATE_PAYMENT_ENDPOINT: "/api/v1/payments/create",
  MIN_DEPOSIT_USD: 1,
  MAX_DEPOSIT_USD: 2000,
  REQUEST_TIMEOUT_MS: 20000
});
