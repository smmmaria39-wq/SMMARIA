import { api } from "./api.js";
import { CONFIG, money } from "./config.js";

export async function loadHistory({ limit = 100 } = {}) {
  // The current backend returns the user's complete history and does not
  // define pagination/query parameters on this route.
  const response = await api.get(CONFIG.endpoints.history);

  const items = Array.isArray(response)
    ? response
    : response?.history || [];

  renderHistory(items);
  return items;
}

export function renderHistory(items, root = document.querySelector("[data-ab-history]")) {
  if (!root) return;

  root.replaceChildren();

  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "ab-empty";
    empty.textContent = "Your campaign execution history will appear here.";
    root.append(empty);
    return;
  }

  items.forEach(item => {
    const row = document.createElement("div");
    row.className = "ab-history-row";

    const main = document.createElement("div");
    const primary = document.createElement("div");
    primary.className = "ab-history-primary";

    const eventLabel = item.type === "campaign_created"
      ? "Campaign created"
      : item.type === "batch_submitted"
        ? "Auto Buy execution"
        : String(item.type || "Auto Buy activity").replaceAll("_", " ");

    primary.textContent = item.quantity != null
      ? `${item.serviceName || eventLabel} · ${item.quantity} units`
      : (item.serviceName || eventLabel);

    const secondary = document.createElement("div");
    secondary.className = "ab-history-secondary";

    const date = item.createdAt
      ? new Date(item.createdAt).toLocaleString()
      : "Date unavailable";

    secondary.textContent =
      `${item.orderId ? `Order #${item.orderId} · ` : ""}${date} · ${item.status || eventLabel}`;

    main.append(primary, secondary);

    const amount = document.createElement("div");
    amount.className = "ab-history-amount";
    amount.textContent = item.charge != null || item.amount != null
      ? money(item.charge ?? item.amount)
      : "";

    row.append(main, amount);
    root.append(row);
  });
}
