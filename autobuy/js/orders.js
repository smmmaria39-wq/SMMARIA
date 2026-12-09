import { api } from "./api.js";
import { CONFIG, money } from "./config.js";

export async function loadAutoBuyOrders() {
  const response = await api.get(CONFIG.endpoints.orders);
  const orders = Array.isArray(response)
    ? response
    : response?.orders || [];

  renderOrders(orders);
  return orders;
}

export function renderOrders(orders, root = document.querySelector("[data-ab-orders]")) {
  if (!root) return;

  root.replaceChildren();

  if (!orders.length) {
    const empty = document.createElement("div");
    empty.className = "ab-empty";
    empty.textContent = "No Auto Buy orders have been generated yet.";
    root.append(empty);
    return;
  }

  const wrap = document.createElement("div");
  wrap.className = "ab-table-wrap";

  const table = document.createElement("table");
  table.className = "ab-table";

  const head = document.createElement("thead");
  const headerRow = document.createElement("tr");

  ["Order ID", "Campaign", "Quantity", "Charge", "Status", "Created"].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    headerRow.append(th);
  });

  head.append(headerRow);

  const body = document.createElement("tbody");

  orders.forEach(order => {
    const row = document.createElement("tr");
    const values = [
      order.orderId || order.id,
      order.campaignId,
      order.quantity,
      money(order.charge ?? order.amount),
      order.status,
      order.createdAt ? new Date(order.createdAt).toLocaleString() : "—"
    ];

    values.forEach(value => {
      const cell = document.createElement("td");
      cell.textContent = value ?? "—";
      row.append(cell);
    });

    body.append(row);
  });

  table.append(head, body);
  wrap.append(table);
  root.append(wrap);
}
