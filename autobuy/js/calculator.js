import { CONFIG, money } from "./config.js";
import { estimateServiceCost, validateServiceQuantity } from "./services.js";

export function calculateCampaign({ service, totalQuantity, batchQuantity, intervalMinutes, durationDays, dailyBudget, totalBudget } = {}) {
  const total = Number(totalQuantity), batch = Number(batchQuantity), interval = Number(intervalMinutes), days = Number(durationDays);
  const quantityCheck = validateServiceQuantity(service, batch);
  if (!Number.isInteger(total) || total <= 0) return { valid: false, reason: "Enter a valid total quantity." };
  if (!quantityCheck.valid) return quantityCheck;
  if (batch > total) return { valid: false, reason: "Each execution cannot exceed the campaign's remaining total quantity." };
  if (!Number.isInteger(interval) || interval < CONFIG.minimumIntervalMinutes || interval > CONFIG.maximumIntervalMinutes || interval % CONFIG.intervalStepMinutes !== 0) {
    return { valid: false, reason: "Choose an interval between 10 and 60 minutes in 5-minute steps." };
  }
  if (!Number.isInteger(days) || days < 1 || days > 31) return { valid: false, reason: "Campaign duration must be between 1 and 31 days." };
  const executions = Math.ceil(total / batch);
  const perBatchCost = estimateServiceCost(service, batch);
  const totalCost = estimateServiceCost(service, total);
  const lastBatchQuantity = total - batch * (executions - 1);
  const maximumExecutionsInDuration = Math.floor(days * 24 * 60 / interval) + 1;
  const fitsDuration = executions <= maximumExecutionsInDuration;
  const dailyEstimate = totalCost / days;
  if (Number.isFinite(totalBudget) && totalBudget >= 0 && totalCost > totalBudget) return { valid: false, reason: "Estimated campaign cost exceeds the maximum campaign budget." };
  if (Number.isFinite(dailyBudget) && dailyBudget >= 0 && dailyEstimate > dailyBudget) return { valid: false, reason: "Estimated average daily cost exceeds the daily spending limit." };
  return {
    valid: true, totalQuantity: total, batchQuantity: batch, intervalMinutes: interval, durationDays: days,
    executions, lastBatchQuantity, perBatchCost, totalCost, dailyEstimate, fitsDuration,
    estimatedSpanMinutes: Math.max(0, executions - 1) * interval,
    formattedTotalCost: totalCost == null ? "Unavailable" : money(totalCost),
    formattedBatchCost: perBatchCost == null ? "Unavailable" : money(perBatchCost)
  };
}

export function renderCalculation(root, result) {
  if (!root) return;
  root.replaceChildren();
  if (!result?.valid) {
    const message = document.createElement("div"); message.className = "ab-message error"; message.textContent = result?.reason || "Complete campaign details to calculate the estimate."; root.append(message); return;
  }
  const values = [
    ["Planned executions", result.executions], ["Final batch", result.lastBatchQuantity],
    ["Estimated total", result.formattedTotalCost], ["Per full batch", result.formattedBatchCost],
    ["Average daily spend", money(result.dailyEstimate)], ["Fits selected duration", result.fitsDuration ? "Yes" : "No"]
  ];
  const grid = document.createElement("div"); grid.className = "ab-calculation";
  values.forEach(([label, value]) => { const item = document.createElement("div"); const span = document.createElement("span"); span.textContent = label; const strong = document.createElement("strong"); strong.textContent = value; item.append(span,strong); grid.append(item); });
  root.append(grid);
}
