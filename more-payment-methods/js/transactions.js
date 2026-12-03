import { CONFIG } from "./config.js";
import { authHeaders } from "./auth.js";
export async function getPaymentStatus(paymentId) {
  if (!paymentId) throw new Error("Missing payment reference.");
  const res = await fetch(`${CONFIG.PAYMENT_API_BASE_URL}/api/v1/payments/${encodeURIComponent(paymentId)}/status`, { headers: authHeaders({ Accept: "application/json" }) });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(payload.message || payload.error || "Unable to check payment status.");
  return payload.data || payload;
}
