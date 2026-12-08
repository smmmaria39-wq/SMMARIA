import { api } from "./api.js";
import { CONFIG } from "./config.js";

let refreshTimer = null;
let countdownTimer = null;
let latestSchedule = [];

export async function loadSchedule() {
  const response = await api.get(`${CONFIG.endpoints.campaigns}?include=schedule`);
  const campaigns = Array.isArray(response) ? response : response?.campaigns || [];
  latestSchedule = campaigns.filter(item => item.status === "active" && item.nextExecutionAt).sort((a,b) => new Date(a.nextExecutionAt)-new Date(b.nextExecutionAt));
  renderSchedule();
  return [...latestSchedule];
}
export function renderSchedule(root = document.querySelector("[data-ab-schedule]")) {
  if (!root) return;
  root.replaceChildren();
  if (!latestSchedule.length) { const empty = document.createElement("div"); empty.className = "ab-empty"; empty.textContent = "No upcoming executions."; root.append(empty); return; }
  latestSchedule.slice(0,12).forEach(item => {
    const line = document.createElement("div"); line.className = "ab-schedule-line";
    const name = document.createElement("strong"); name.textContent = item.serviceName || "Campaign";
    const time = document.createElement("span"); time.className = "ab-muted"; time.textContent = new Date(item.nextExecutionAt).toLocaleString();
    line.append(name,time); root.append(line);
  });
}
export function startSchedulerDisplay(intervalMs = 60000) {
  stopSchedulerDisplay();
  loadSchedule().catch(error => document.dispatchEvent(new CustomEvent("autobuy:error",{detail:error})));
  refreshTimer = setInterval(() => loadSchedule().catch(error => document.dispatchEvent(new CustomEvent("autobuy:error",{detail:error}))), intervalMs);
  countdownTimer = setInterval(() => {
    document.querySelectorAll("[data-ab-countdown]").forEach(node => {
      const target = new Date(node.dataset.abCountdown).getTime();
      const seconds = Math.max(0, Math.floor((target - Date.now()) / 1000));
      node.textContent = seconds ? `${Math.floor(seconds/3600)}h ${Math.floor(seconds%3600/60)}m ${seconds%60}s` : "Due / processing";
    });
  },1000);
}
export function stopSchedulerDisplay() { clearInterval(refreshTimer); clearInterval(countdownTimer); refreshTimer = countdownTimer = null; }
