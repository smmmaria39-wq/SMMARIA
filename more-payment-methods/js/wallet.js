import { CONFIG } from "./config.js";
import { authHeaders, getAuthToken } from "./auth.js";

async function getJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: authHeaders({ Accept: "application/json" }), signal: controller.signal });
    if (res.status === 401) { localStorage.removeItem(CONFIG.AUTH_TOKEN_KEY); location.href = "login.html"; throw new Error("Session expired. Sign in again."); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || data.error || `Request failed (${res.status})`);
    return data;
  } finally { clearTimeout(timer); }
}
const money = n => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(n) || 0);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

export async function loadWallet() {
  if (!getAuthToken()) throw new Error("Not signed in.");
  const [walletData, txData] = await Promise.all([
    getJson(CONFIG.MAIN_API_BASE_URL + CONFIG.WALLET_ENDPOINT),
    getJson(CONFIG.MAIN_API_BASE_URL + CONFIG.TRANSACTIONS_ENDPOINT).catch(() => null)
  ]);
  const wallet = walletData?.data?.wallet || walletData?.wallet || walletData?.data || walletData || {};
  const user = wallet.user || wallet.profile || walletData.user || {};
  const name = user.name || user.fullName || user.username || "SMMARIA User";
  document.getElementById("userName").textContent = name;
  document.getElementById("userEmail").textContent = user.email || "";
  document.getElementById("userAvatar").textContent = name.trim().charAt(0).toUpperCase();
  document.getElementById("walletBalance").textContent = money(wallet.balance ?? wallet.walletBalance ?? 0);
  const list = txData?.data?.payments || txData?.data?.transactions || txData?.payments || txData?.transactions || (Array.isArray(txData?.data) ? txData.data : []);
  renderTransactions(list);
  return wallet;
}
function renderTransactions(items) {
  const el = document.getElementById("transactionList");
  if (!items?.length) { el.innerHTML = '<p class="empty">No recent transactions found.</p>'; return; }
  el.innerHTML = items.slice(0, 8).map(item => {
    const status = String(item.status || "pending").toLowerCase();
    const rawDate = item.createdAt || item.timestamp || item.date;
    const date = rawDate ? new Date(typeof rawDate === "number" && rawDate < 1e12 ? rawDate * 1000 : rawDate).toLocaleString() : "Date unavailable";
    return `<div class="transaction"><div><b>${esc(item.description || item.method || item.gateway || item.type || "Wallet transaction")}</b><small>${esc(date)}</small></div><div class="tx-right"><b>${money(item.amount ?? item.totalCreditUSD)}</b><small class="status-${esc(status)}">${esc(status)}</small></div></div>`;
  }).join("");
}
export function showWalletError(error) {
  document.getElementById("walletBalance").textContent = "Unavailable";
  document.getElementById("transactionList").innerHTML = `<p class="empty error">${esc(error.message || "Unable to load wallet.")}</p>`;
}
