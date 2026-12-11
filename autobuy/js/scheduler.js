
import { api } from "./api.js";
import { CONFIG } from "./config.js";

let refreshTimer = null;
let countdownTimer = null;
let latestSchedule = [];

const REFRESH_INTERVAL = 15000;
const COUNTDOWN_INTERVAL = 1000;

function getTimestamp(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value > 0 && value < 100000000000
      ? value * 1000
      : value;
  }

  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const numeric = Number(value);
    return numeric > 0 && numeric < 100000000000
      ? numeric * 1000
      : numeric;
  }

  const parsed = new Date(value).getTime();

  return Number.isFinite(parsed) ? parsed : null;
}

function formatExecutionTime(timestamp) {
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit"
  }).format(new Date(timestamp));
}

function formatCountdown(timestamp) {
  const difference = timestamp - Date.now();

  if (difference <= 0) {
    return "Due now — waiting for execution";
  }

  const totalSeconds = Math.floor(difference / 1000);

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];

  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0 || days > 0) {
    parts.push(`${minutes}m`);
  }

  parts.push(`${seconds}s`);

  return `Runs in ${parts.join(" ")}`;
}

export async function loadSchedule() {
  const response = await api.get(
    `${CONFIG.endpoints.campaigns}?include=schedule`
  );

  const campaigns = Array.isArray(response)
    ? response
    : response?.campaigns || [];

  latestSchedule = campaigns
    .filter(item => {
      return (
        item.status === "active" &&
        getTimestamp(item.nextExecutionAt) !== null
      );
    })
    .sort((a, b) => {
      return (
        getTimestamp(a.nextExecutionAt) -
        getTimestamp(b.nextExecutionAt)
      );
    });

  renderSchedule();

  return [...latestSchedule];
}

export function renderSchedule(
  root = document.querySelector("[data-ab-schedule]")
) {
  if (!root) return;

  root.replaceChildren();

  if (!latestSchedule.length) {
    const empty = document.createElement("div");
    empty.className = "ab-empty";
    empty.textContent = "No upcoming executions.";
    root.append(empty);
    return;
  }

  latestSchedule.slice(0, 12).forEach(item => {
    const timestamp = getTimestamp(item.nextExecutionAt);

    if (timestamp === null) return;

    const line = document.createElement("div");
    line.className = "ab-schedule-line";

    const identity = document.createElement("div");
    identity.className = "ab-schedule-identity";

    const name = document.createElement("strong");
    name.textContent = item.serviceName || "Campaign";

    const executionTime = document.createElement("span");
    executionTime.className = "ab-muted";
    executionTime.textContent = formatExecutionTime(timestamp);

    const countdown = document.createElement("span");
    countdown.className = "ab-schedule-countdown";
    countdown.dataset.abCountdown = String(timestamp);
    countdown.textContent = formatCountdown(timestamp);

    identity.append(name, executionTime);
    line.append(identity, countdown);

    root.append(line);
  });
}

export function updateScheduleCountdowns() {
  document.querySelectorAll("[data-ab-countdown]").forEach(node => {
    const timestamp = getTimestamp(node.dataset.abCountdown);

    if (timestamp === null) {
      node.textContent = "Schedule unavailable";
      return;
    }

    node.textContent = formatCountdown(timestamp);
  });
}

export function startSchedulerDisplay() {
  stopSchedulerDisplay();

  loadSchedule().catch(error => {
    document.dispatchEvent(
      new CustomEvent("autobuy:error", {
        detail: error
      })
    );
  });

  // Refresh the actual backend schedule every 15 seconds.
  refreshTimer = setInterval(() => {
    loadSchedule().catch(error => {
      document.dispatchEvent(
        new CustomEvent("autobuy:error", {
          detail: error
        })
      );
    });
  }, REFRESH_INTERVAL);

  // Update the visible countdown every second.
  countdownTimer = setInterval(
    updateScheduleCountdowns,
    COUNTDOWN_INTERVAL
  );
}

export function stopSchedulerDisplay() {
  if (refreshTimer) clearInterval(refreshTimer);
  if (countdownTimer) clearInterval(countdownTimer);

  refreshTimer = null;
  countdownTimer = null;
}
