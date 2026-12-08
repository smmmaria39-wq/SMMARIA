import { api } from "./api.js";
import { CONFIG, money } from "./config.js";
import { requireAuthenticatedUser } from "./auth.js";
import { getServiceById, validateServiceQuantity } from "./services.js";
import { calculateCampaign, renderCalculation } from "./calculator.js";

let targetValidation = null;
let campaignCache = [];

export function setValidatedTarget(result) { targetValidation = result?.valid ? result : null; }

export function readCampaignForm(form) {
  const data = new FormData(form);
  return {
    platformId: String(data.get("platformId") || ""),
    serviceId: String(data.get("serviceId") || ""),
    targetUrl: String(data.get("targetUrl") || "").trim(),
    totalQuantity: Number(data.get("totalQuantity")),
    batchQuantity: Number(data.get("batchQuantity")),
    intervalMinutes: Number(data.get("intervalMinutes")),
    durationDays: Number(data.get("durationDays") || 30),
    startAt: data.get("startAt") || null,
    dailyBudget: data.get("dailyBudget") === "" ? null : Number(data.get("dailyBudget")),
    totalBudget: data.get("totalBudget") === "" ? null : Number(data.get("totalBudget")),
    targetConfirmed: data.get("targetConfirmed") === "on"
  };
}

export function validateCampaignPayload(payload) {
  const service = getServiceById(payload.serviceId);
  if (!service) return { valid: false, reason: "Select an active service from the catalogue." };
  if (!targetValidation || targetValidation.url !== payload.targetUrl || !targetValidation.valid) return { valid: false, reason: "Validate and confirm the target link before creating the campaign." };
  if (!payload.targetConfirmed) return { valid: false, reason: "Confirm that the preview shows the correct target." };
  if (!Number.isInteger(payload.totalQuantity) || payload.totalQuantity <= 0) return { valid: false, reason: "Total campaign quantity must be a positive whole number." };
  if (!Number.isInteger(payload.batchQuantity) || payload.batchQuantity < service.min || payload.batchQuantity > service.max) return { valid: false, reason: `Each batch must be between ${service.min} and ${service.max}.` };
  const estimate = calculateCampaign({ ...payload, service });
  if (!estimate.valid) return estimate;
  if (!estimate.fitsDuration) return { valid: false, reason: "The selected number of executions cannot fit within this duration at the selected interval." };
  return { valid: true, service, estimate };
}

export async function createCampaign(payload) {
  await requireAuthenticatedUser();
  const validation = validateCampaignPayload(payload);
  if (!validation.valid) throw new Error(validation.reason);
  const response = await api.post(CONFIG.endpoints.campaigns, {
    ...payload,
    serviceName: validation.service.name,
    expectedTotalCost: validation.estimate.totalCost,
    targetType: targetValidation.targetType,
    targetConfirmedAt: new Date().toISOString()
  });
  const campaign = response?.campaign || response;
  if (!campaign?.id) throw new Error("The server did not return a campaign ID.");
  campaignCache = [campaign, ...campaignCache.filter(item => item.id !== campaign.id)];
  document.dispatchEvent(new CustomEvent("autobuy:campaign-created", { detail: campaign }));
  return campaign;
}

export async function loadCampaigns({ force = false } = {}) {
  await requireAuthenticatedUser();
  if (!force && campaignCache.length) return [...campaignCache];
  const response = await api.get(CONFIG.endpoints.campaigns);
  campaignCache = Array.isArray(response) ? response : response?.campaigns || [];
  renderCampaigns(campaignCache);
  return [...campaignCache];
}

export async function updateCampaignAction(id, action) {
  await requireAuthenticatedUser();
  const routes = { pause: CONFIG.endpoints.pauseCampaign, resume: CONFIG.endpoints.resumeCampaign, cancel: CONFIG.endpoints.cancelCampaign };
  if (!routes[action]) throw new Error("Unsupported campaign action.");
  const result = await api.post(routes[action](id), {});
  campaignCache = campaignCache.map(item => item.id === id ? (result?.campaign || result) : item);
  await loadCampaigns({ force: true });
  return result;
}

export function renderCampaigns(campaigns, root = document.querySelector("[data-ab-campaign-list]")) {
  if (!root) return;
  root.replaceChildren();
  if (!campaigns.length) { const empty = document.createElement("div"); empty.className = "ab-empty"; empty.textContent = "You have no Auto Buy campaigns yet."; root.append(empty); return; }
  campaigns.forEach(campaign => {
    const card = document.createElement("article"); card.className = "ab-campaign-card";
    const head = document.createElement("div"); head.className = "ab-campaign-head";
    const identity = document.createElement("div");
    const name = document.createElement("div"); name.className = "ab-campaign-name"; name.textContent = campaign.name || campaign.serviceName || "Auto Buy campaign";
    const detail = document.createElement("div"); detail.className = "ab-campaign-detail"; detail.textContent = `${campaign.platformId || ""} · ${campaign.targetUrl || ""}`;
    identity.append(name,detail);
    const status = document.createElement("span"); status.className = `ab-status ${statusClass(campaign.status)}`; status.textContent = campaign.status || "Unknown";
    head.append(identity,status);
    const completed = Number(campaign.completedQuantity || 0), total = Number(campaign.totalQuantity || 0);
    const progress = document.createElement("div"); progress.className = "ab-progress";
    const bar = document.createElement("span"); bar.style.width = `${total ? Math.min(100, completed / total * 100) : 0}%`; progress.append(bar);
    const metrics = document.createElement("div"); metrics.className = "ab-campaign-metrics";
    [["Completed",completed],["Remaining",Math.max(0,total-completed)],["Next run",campaign.nextExecutionAt ? new Date(campaign.nextExecutionAt).toLocaleString() : "—"]].forEach(([label,value]) => { const box = document.createElement("div"); box.className = "ab-campaign-metric"; const strong = document.createElement("strong"); strong.textContent = value; const span = document.createElement("span"); span.textContent = label; box.append(strong,span); metrics.append(box); });
    const actions = document.createElement("div"); actions.className = "ab-campaign-actions";
    const allowed = campaign.status === "active" ? ["pause","cancel"] : campaign.status === "paused" ? ["resume","cancel"] : [];
    allowed.forEach(action => { const btn = document.createElement("button"); btn.type = "button"; btn.className = action === "cancel" ? "ab-btn ab-btn-danger" : "ab-btn ab-btn-secondary"; btn.textContent = action[0].toUpperCase()+action.slice(1); btn.dataset.abAction = action; btn.dataset.campaignId = campaign.id; actions.append(btn); });
    card.append(head,progress,metrics,actions); root.append(card);
  });
}
function statusClass(status) { return ["active","completed"].includes(status) ? "success" : ["paused","pending"].includes(status) ? "warning" : ["failed","cancelled"].includes(status) ? "danger" : ""; }

export function bindCampaignForm(form = document.querySelector("[data-ab-campaign-form]")) {
  if (!form) return;
  const updateEstimate = () => {
    const payload = readCampaignForm(form);
    const service = getServiceById(payload.serviceId);
    const result = calculateCampaign({ ...payload, service });
    renderCalculation(form.querySelector("[data-ab-calculation]"), result);
  };
  form.addEventListener("input", updateEstimate);
  form.addEventListener("change", updateEstimate);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const button = form.querySelector('[type="submit"]');
    const message = form.querySelector("[data-ab-form-message]");
    try {
      if (button) button.disabled = true;
      const campaign = await createCampaign(readCampaignForm(form));
      if (message) { message.className = "ab-message success"; message.textContent = `Campaign ${campaign.id} created successfully.`; }
      form.reset(); targetValidation = null;
      await loadCampaigns({ force: true });
    } catch (error) {
      if (message) { message.className = "ab-message error"; message.textContent = error.message; }
    } finally { if (button) button.disabled = false; }
  });
}
