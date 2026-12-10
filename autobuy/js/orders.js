
import { api } from "./api.js";
import { CONFIG, money } from "./config.js";
import { loadExecutions, formatExecutionDate } from "./executions.js";

export async function loadAutoBuyOrders({ executions } = {}) {
  const [orderResponse, executionRecords] = await Promise.all([
    api.get(CONFIG.endpoints.orders),
    executions
      ? Promise.resolve(executions)
      : loadExecutions({ force: true })
  ]);

  const orders = Array.isArray(orderResponse)
    ? orderResponse
    : orderResponse?.orders || [];

  renderOrders(orders, executionRecords);

  return orders;
}

export function renderOrders(
  orders = [],
  executions = [],
  root = document.querySelector("[data-ab-orders]")
) {
  if (!root) return;

  root.replaceChildren();

  const orderByExecution = new Map();

  orders.forEach(order => {
    if (order.executionId) {
      orderByExecution.set(String(order.executionId), order);
    }
  });

  const rows = executions.map(execution => {
    const order = orderByExecution.get(
      String(execution.executionId)
    ) || orders.find(item =>
      item.id === execution.orderId ||
      item.orderId === execution.orderId
    );

    return {
      executionId: execution.executionId,
      orderId: order?.orderId || order?.id || execution.orderId,
      campaignId: execution.campaignId,
      quantity: execution.quantity ?? order?.quantity,
      charge: order?.charge ?? execution.charge ?? execution.amount,
      status: execution.status || order?.status || "Unknown",
      orderStatus: order?.status,
      createdAt: execution.createdAt || order?.createdAt,
      error: execution.error || order?.error || null
    };
  });

  // Preserve older orders that do not have a matching execution record.
  const knownOrderIds = new Set(
    rows.map(row => String(row.orderId || ""))
  );

  orders.forEach(order => {
    const id = String(order.orderId || order.id || "");

    if (!id || knownOrderIds.has(id)) return;

    rows.push({
      executionId: order.executionId,
      orderId: order.orderId || order.id,
      campaignId: order.campaignId,
      quantity: order.quantity,
      charge: order.charge ?? order.amount,
      status: order.status || "Unknown",
      orderStatus: order.status,
      createdAt: order.createdAt,
      error: order.error || null
    });
  });

  rows.sort((a, b) => {
    const first = new Date(a.createdAt || 0).getTime();
    const second = new Date(b.createdAt || 0).getTime();
    return second - first;
  });

  if (!rows.length) {
    const empty = document.createElement("div");
    empty.className = "ab-empty";
    empty.textContent = "No Auto Buy executions have been recorded yet.";
    root.append(empty);
    return;
  }

  const wrap = document.createElement("div");
  wrap.className = "ab-table-wrap";

  const table = document.createElement("table");
  table.className = "ab-table";

  const head = document.createElement("thead");
  const headerRow = document.createElement("tr");

  [
    "Execution ID",
    "Order ID",
    "Campaign",
    "Quantity",
    "Charge",
    "Execution status",
    "Order status",
    "Created"
  ].forEach(label => {
    const th = document.createElement("th");
    th.textContent = label;
    headerRow.append(th);
  });

  head.append(headerRow);

  const body = document.createElement("tbody");

  rows.forEach(item => {
    const row = document.createElement("tr");

    const values = [
      item.executionId,
      item.orderId || "Not submitted",
      item.campaignId,
      item.quantity,
      item.charge != null ? money(item.charge) : "—",
      item.status,
      item.orderStatus || "—",
      formatExecutionDate(item.createdAt)
    ];

    values.forEach((value, index) => {
      const cell = document.createElement("td");
      cell.textContent = value ?? "—";

      if (index === 5) {
        cell.className = `ab-status-cell ${statusClass(item.status)}`;
      }

      row.append(cell);
    });

    if (item.error) {
      const errorRow = document.createElement("tr");
      const errorCell = document.createElement("td");

      errorCell.colSpan = 8;
      errorCell.className = "ab-order-error";
      errorCell.textContent = `Execution information: ${item.error}`;

      errorRow.append(errorCell);
      body.append(row, errorRow);
    } else {
      body.append(row);
    }
  });

  table.append(head, body);
  wrap.append(table);
  root.append(wrap);
}

function statusClass(status) {
  if (["completed", "success"].includes(status)) return "success";

  if (
    [
      "processing",
      "pending",
      "submitting",
      "pending_reconciliation",
      "insufficient_funds"
    ].includes(status)
  ) {
    return "warning";
  }

  if (["failed", "cancelled"].includes(status)) return "danger";

  return "";
}
