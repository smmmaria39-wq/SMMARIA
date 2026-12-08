import { api } from "./api.js";
import { CONFIG, money } from "./config.js";

export async function loadAutoBuyOrders({ limit = 50 } = {}) {
  const response = await api.get(`${CONFIG.endpoints.executions}?limit=${encodeURIComponent(limit)}`);
  const orders = Array.isArray(response) ? response : response?.executions || response?.orders || [];
  renderOrders(orders);
  return orders;
}
export function renderOrders(orders, root = document.querySelector("[data-ab-orders]")) {
  if (!root) return;
  root.replaceChildren();
  if (!orders.length) { const empty = document.createElement("div"); empty.className = "ab-empty"; empty.textContent = "No Auto Buy orders have been generated yet."; root.append(empty); return; }
  const wrap = document.createElement("div"); wrap.className = "ab-table-wrap";
  const table = document.createElement("table"); table.className = "ab-table";
  const head = document.createElement("thead"); const hr = document.createElement("tr");
  ["Order ID","Campaign","Quantity","Charge","Status","Created"].forEach(label => { const th=document.createElement("th"); th.textContent=label; hr.append(th); }); head.append(hr);
  const body = document.createElement("tbody");
  orders.forEach(order => {
    const row=document.createElement("tr");
    [order.orderId || order.id,order.serviceName || order.campaignId,order.quantity,money(order.charge ?? order.amount),order.status,order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"].forEach(value => { const td=document.createElement("td"); td.textContent=value ?? "—"; row.append(td); });
    body.append(row);
  });
  table.append(head,body); wrap.append(table); root.append(wrap);
}
