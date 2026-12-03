import { CONFIG } from "./config.js";
import { authHeaders } from "./auth.js";
// This calls your independent backend, not InfinitePay directly. Gateway secrets stay server-side.
export async function createInfinitePayPayment({ method, amount }) {
  const res = await fetch(CONFIG.PAYMENT_API_BASE_URL + CONFIG.CREATE_PAYMENT_ENDPOINT, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json", Accept: "application/json" }),
    body: JSON.stringify({ method: method.id, amount: Number(amount), currency: "USD" })
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.message || payload.error || "Could not create payment.");
  return payload.data || payload;
}
