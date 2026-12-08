import { api } from "./api.js";
import { CONFIG, money } from "./config.js";

export async function loadHistory({ type = "all", limit = 100 } = {}) {
  const query = new URLSearchParams({ type, limit: String(limit) });
  const response = await api.get(`${CONFIG.endpoints.executions}?${query}`);
  const items = Array.isArray(response) ? response : response?.items || response?.executions || [];
  renderHistory(items);
  return items;
}
export function renderHistory(items, root = document.querySelector("[data-ab-history]")) {
  if (!root) return;
  root.replaceChildren();
  if (!items.length) { const empty=document.createElement("div"); empty.className="ab-empty"; empty.textContent="Your campaign execution history will appear here."; root.append(empty); return; }
  items.forEach(item => {
    const row=document.createElement("div"); row.className="ab-history-row";
    const main=document.createElement("div");
    const primary=document.createElement("div"); primary.className="ab-history-primary"; primary.textContent=`${item.serviceName || "Auto Buy execution"} · ${item.quantity ?? 0} units`;
    const secondary=document.createElement("div"); secondary.className="ab-history-secondary"; secondary.textContent=`${item.orderId ? `Order #${item.orderId} · ` : ""}${item.createdAt ? new Date(item.createdAt).toLocaleString() : "Date unavailable"} · ${item.status || "Unknown"}`;
    main.append(primary,secondary);
    const amount=document.createElement("div"); amount.className="ab-history-amount"; amount.textContent=money(item.charge ?? item.amount);
    row.append(main,amount); root.append(row);
  });
}
