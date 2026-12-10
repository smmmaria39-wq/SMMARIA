
import { api } from "./api.js";
import { CONFIG } from "./config.js";

let executionCache = [];

export async function loadExecutions({ force = false } = {}) {
  if (!force && executionCache.length) {
    return [...executionCache];
  }

  const response = await api.get(CONFIG.endpoints.executions);

  const executions = Array.isArray(response)
    ? response
    : response?.executions || [];

  executionCache = executions;

  return [...executionCache];
}

export function getExecutions() {
  return [...executionCache];
}

export function getCampaignExecutions(campaignId) {
  return executionCache.filter(
    item => String(item.campaignId) === String(campaignId)
  );
}

export function formatExecutionDate(value) {
  if (!value) return "Date unavailable";

  let timestamp;

  if (typeof value === "number") {
    timestamp = value;
  } else if (
    typeof value === "string" &&
    /^\d+$/.test(value.trim())
  ) {
    timestamp = Number(value);
  } else {
    timestamp = new Date(value).getTime();
  }

  if (!Number.isFinite(timestamp)) return "Date unavailable";

  return new Date(timestamp).toLocaleString();
}

export function executionStatusClass(status) {
  if (["completed", "success"].includes(status)) {
    return "success";
  }

  if (
    [
      "processing",
      "submitting",
      "pending",
      "pending_reconciliation",
      "insufficient_funds"
    ].includes(status)
  ) {
    return "warning";
  }

  if (["failed", "cancelled"].includes(status)) {
    return "danger";
  }

  return "";
}
