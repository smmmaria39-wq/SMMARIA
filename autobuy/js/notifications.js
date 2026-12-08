import { api } from "./api.js";
import { CONFIG } from "./config.js";

export async function loadNotifications({ unreadOnly = false } = {}) {
  const response = await api.get(`${CONFIG.endpoints.notifications}?unreadOnly=${unreadOnly}`);
  const items = Array.isArray(response) ? response : response?.notifications || [];
  renderNotifications(items);
  return items;
}
export function renderNotifications(items, root = document.querySelector("[data-ab-notifications]")) {
  if (!root) return;
  root.replaceChildren();
  if (!items.length) { const empty=document.createElement("div"); empty.className="ab-empty"; empty.textContent="You're all caught up."; root.append(empty); return; }
  items.forEach(item => {
    const node=document.createElement("div"); node.className="ab-history-row";
    const text=document.createElement("div");
    const title=document.createElement("div"); title.className="ab-history-primary"; title.textContent=item.title || "Auto Buy update";
    const body=document.createElement("div"); body.className="ab-history-secondary"; body.textContent=item.message || "";
    text.append(title,body);
    const date=document.createElement("span"); date.className="ab-muted"; date.textContent=item.createdAt ? new Date(item.createdAt).toLocaleDateString() : "";
    node.append(text,date); root.append(node);
  });
}
export function notifyLocal(title, message) {
  document.dispatchEvent(new CustomEvent("autobuy:notification", { detail: { title, message } }));
  if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body: message });
}
export async function requestNotificationPermission() {
  if (!("Notification" in window)) return "unsupported";
  return Notification.requestPermission();
}
