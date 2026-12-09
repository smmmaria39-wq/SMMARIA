
import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { requireAuthenticatedUser } from "./auth.js";
import { getServiceById } from "./services.js";
import { calculateCampaign, renderCalculation } from "./calculator.js";

// ======================================================
// 1. STATE
// ======================================================

let targetValidation = null;
let targetValidationUrl = "";
let campaignCache = [];

// ======================================================
// 2. HELPERS
// ======================================================

function normalizeTargetUrl(value) {
  const raw = String(value || "").trim();

  if (!raw) return "";

  try {
    const url = new URL(raw);

    // Normalize the URL consistently.
    url.hash = "";

    return url.href;
  } catch {
    return raw;
  }
}

function normalizeCampaign(campaign = {}) {
  const id = String(campaign.campaignId ?? campaign.id ?? "");

  return {
    ...campaign,
    id,
    campaignId: id
  };
}

// ======================================================
// 3. TARGET VALIDATION STATE
// ======================================================

/**
 * Store the successful link validation.
 *
 * sourceUrl is the exact URL entered by the user
 * when the validation was performed.
 *
 * This is important for shortened TikTok URLs because
 * the resolved URL may differ from the entered URL.
 */

export function setValidatedTarget(result, sourceUrl = "") {
  if (!result?.valid) {
    targetValidation = null;
    targetValidationUrl = "";
    return;
  }

  targetValidation = result;

  targetValidationUrl = normalizeTargetUrl(
    sourceUrl ||
    result.originalUrl ||
    result.targetUrl ||
    result.url ||
    ""
  );
}

// ======================================================
// 4. READ CAMPAIGN FORM
// ======================================================

export function readCampaignForm(form) {
  const data = new FormData(form);

  const rawStartAt = String(data.get("startAt") || "").trim();
  const rawDailyBudget = String(data.get("dailyBudget") || "").trim();
  const rawTotalBudget = String(data.get("totalBudget") || "").trim();

  const payload = {
    platformId: String(data.get("platformId") || ""),
    serviceId: String(data.get("serviceId") || ""),

    targetUrl: normalizeTargetUrl(data.get("targetUrl")),

    totalQuantity: Number(data.get("totalQuantity")),
    batchQuantity: Number(data.get("batchQuantity")),
    intervalMinutes: Number(data.get("intervalMinutes")),
    durationDays: Number(data.get("durationDays") || 30),

    targetConfirmed: data.get("targetConfirmed") === "on"
  };

  if (rawStartAt) {
    const timestamp = new Date(rawStartAt).getTime();

    if (Number.isFinite(timestamp) && timestamp > 0) {
      payload.startAt = timestamp;
    }
  }

  if (rawDailyBudget) {
    payload.dailyBudget = Number(rawDailyBudget);
  }

  if (rawTotalBudget) {
    payload.totalBudget = Number(rawTotalBudget);
  }

  return payload;
}

// ======================================================
// 5. VALIDATE CAMPAIGN PAYLOAD
// ======================================================

export function validateCampaignPayload(payload) {
  const service = getServiceById(payload.serviceId);

  if (!service || !service.active) {
    return {
      valid: false,
      reason: "Select an active service from the catalogue."
    };
  }

  // --------------------------------------------------
  // Check previously validated target URL.
  // --------------------------------------------------

  const canonicalUrl = normalizeTargetUrl(payload.targetUrl);

  if (
    !targetValidation?.valid ||
    !targetValidationUrl ||
    targetValidationUrl !== canonicalUrl
  ) {
    return {
      valid: false,
      reason: "Your target link has not been validated or has changed. Please validate it again."
    };
  }

  // Make sure the validated platform matches the selected platform.
  if (
    targetValidation.platformId &&
    String(targetValidation.platformId).toLowerCase() !==
      String(payload.platformId).toLowerCase()
  ) {
    return {
      valid: false,
      reason: "The selected platform has changed. Please validate the target link again."
    };
  }

  // --------------------------------------------------
  // Target confirmation.
  // --------------------------------------------------

  if (!payload.targetConfirmed) {
    return {
      valid: false,
      reason: "Confirm that the preview shows the correct target."
    };
  }

  // --------------------------------------------------
  // Quantity validation.
  // --------------------------------------------------

  if (
    !Number.isInteger(payload.totalQuantity) ||
    payload.totalQuantity < service.min
  ) {
    return {
      valid: false,
      reason: `Total campaign quantity must be at least ${service.min}.`
    };
  }

  if (
    !Number.isInteger(payload.batchQuantity) ||
    payload.batchQuantity < service.min ||
    payload.batchQuantity > service.max
  ) {
    return {
      valid: false,
      reason: `Each batch must be between ${service.min} and ${service.max}.`
    };
  }

  // --------------------------------------------------
  // Campaign calculation.
  // --------------------------------------------------

  const estimate = calculateCampaign({
    ...payload,
    service
  });

  if (!estimate.valid) {
    return estimate;
  }

  if (!estimate.fitsDuration) {
    return {
      valid: false,
      reason: "The selected executions cannot fit within this duration at the selected interval."
    };
  }

  return {
    valid: true,
    service,
    estimate
  };
}

// ======================================================
// 6. CREATE CAMPAIGN
// ======================================================

export async function createCampaign(payload) {
  await requireAuthenticatedUser();

  const validation = validateCampaignPayload(payload);

  if (!validation.valid) {
    throw new Error(validation.reason);
  }

  // Send only fields accepted by the backend schema.
  const requestBody = {
    platformId: payload.platformId,
    serviceId: payload.serviceId,

    targetUrl: normalizeTargetUrl(payload.targetUrl),

    totalQuantity: payload.totalQuantity,
    batchQuantity: payload.batchQuantity,
    intervalMinutes: payload.intervalMinutes,
    durationDays: payload.durationDays,

    targetConfirmed: true
  };

  if (Number.isFinite(payload.startAt)) {
    requestBody.startAt = payload.startAt;
  }

  if (
    Number.isFinite(payload.dailyBudget) &&
    payload.dailyBudget > 0
  ) {
    requestBody.dailyBudget = payload.dailyBudget;
  }

  if (
    Number.isFinite(payload.totalBudget) &&
    payload.totalBudget > 0
  ) {
    requestBody.totalBudget = payload.totalBudget;
  }

  const response = await api.post(
    CONFIG.endpoints.campaigns,
    requestBody
  );

  const campaignData = response?.campaign || response;

  if (
    !campaignData ||
    !(campaignData.campaignId || campaignData.id)
  ) {
    throw new Error(
      "The backend did not return a valid campaign record."
    );
  }

  const campaign = normalizeCampaign(campaignData);

  campaignCache = [
    campaign,
    ...campaignCache.filter(item => item.id !== campaign.id)
  ];

  document.dispatchEvent(
    new CustomEvent("autobuy:campaign-created", {
      detail: campaign
    })
  );

  return campaign;
}

// ======================================================
// 7. LOAD CAMPAIGNS
// ======================================================

export async function loadCampaigns({ force = false } = {}) {
  await requireAuthenticatedUser();

  if (!force && campaignCache.length) {
    return [...campaignCache];
  }

  const response = await api.get(CONFIG.endpoints.campaigns);

  const list = Array.isArray(response)
    ? response
    : response?.campaigns;

  if (!Array.isArray(list)) {
    throw new Error(
      "The backend returned an invalid campaign list."
    );
  }

  campaignCache = list
    .map(normalizeCampaign)
    .filter(item => item.id);

  renderCampaigns(campaignCache);

  return [...campaignCache];
}

// ======================================================
// 8. UPDATE CAMPAIGN ACTION
// ======================================================

export async function updateCampaignAction(id, action) {
  await requireAuthenticatedUser();

  const routes = {
    pause: CONFIG.endpoints.pauseCampaign,
    resume: CONFIG.endpoints.resumeCampaign,
    cancel: CONFIG.endpoints.cancelCampaign
  };

  if (!routes[action]) {
    throw new Error("Unsupported campaign action.");
  }

  const response = await api.post(
    routes[action](id),
    {}
  );

  const updated = normalizeCampaign(
    response?.campaign || response
  );

  if (updated.id) {
    campaignCache = campaignCache.map(item =>
      item.id === updated.id ? updated : item
    );
  }

  await loadCampaigns({ force: true });

  return updated;
}

// ======================================================
// 9. RENDER CAMPAIGNS
// ======================================================

export function renderCampaigns(
  campaigns,
  root = document.querySelector("[data-ab-campaign-list]")
) {
  if (!root) return;

  root.replaceChildren();

  if (!campaigns.length) {
    const empty = document.createElement("div");

    empty.className = "ab-empty";
    empty.textContent = "You have no Auto Buy campaigns yet.";

    root.append(empty);

    return;
  }

  campaigns.forEach(rawCampaign => {
    const campaign = normalizeCampaign(rawCampaign);

    const card = document.createElement("article");
    card.className = "ab-campaign-card";

    // --------------------------------------------------
    // Campaign heading.
    // --------------------------------------------------

    const head = document.createElement("div");
    head.className = "ab-campaign-head";

    const identity = document.createElement("div");

    const name = document.createElement("div");
    name.className = "ab-campaign-name";

    name.textContent =
      campaign.name ||
      campaign.serviceName ||
      "Auto Buy campaign";

    const detail = document.createElement("div");
    detail.className = "ab-campaign-detail";

    detail.textContent =
      `${campaign.platformId || ""} · ${campaign.targetUrl || ""}`;

    identity.append(name, detail);

    const status = document.createElement("span");

    status.className = `ab-status ${statusClass(campaign.status)}`;
    status.textContent = campaign.status || "Unknown";

    head.append(identity, status);

    // --------------------------------------------------
    // Progress.
    // --------------------------------------------------

    const completed = Number(campaign.completedQuantity || 0);
    const total = Number(campaign.totalQuantity || 0);

    const progress = document.createElement("div");
    progress.className = "ab-progress";

    const bar = document.createElement("span");

    bar.style.width =
      `${total ? Math.min(100, completed / total * 100) : 0}%`;

    progress.append(bar);

    // --------------------------------------------------
    // Metrics.
    // --------------------------------------------------

    const metrics = document.createElement("div");
    metrics.className = "ab-campaign-metrics";

    const metricItems = [
      ["Completed", completed],
      [
        "Remaining",
        Number(
          campaign.remainingQuantity ??
          Math.max(0, total - completed)
        )
      ],
      [
        "Next run",
        campaign.nextExecutionAt
          ? new Date(campaign.nextExecutionAt).toLocaleString()
          : "—"
      ]
    ];

    metricItems.forEach(([label, value]) => {
      const box = document.createElement("div");
      box.className = "ab-campaign-metric";

      const strong = document.createElement("strong");
      strong.textContent = String(value);

      const span = document.createElement("span");
      span.textContent = label;

      box.append(strong, span);
      metrics.append(box);
    });

    // --------------------------------------------------
    // Campaign actions.
    // --------------------------------------------------

    const actions = document.createElement("div");
    actions.className = "ab-campaign-actions";

    const allowed = campaign.status === "active"
      ? ["pause", "cancel"]
      : ["paused", "insufficient_funds"].includes(campaign.status)
        ? ["resume", "cancel"]
        : [];

    allowed.forEach(action => {
      const button = document.createElement("button");

      button.type = "button";

      button.className = action === "cancel"
        ? "ab-btn ab-btn-danger"
        : "ab-btn ab-btn-secondary";

      button.textContent =
        action[0].toUpperCase() + action.slice(1);

      button.dataset.abAction = action;
      button.dataset.campaignId = campaign.id;

      actions.append(button);
    });

    card.append(head, progress, metrics, actions);

    root.append(card);
  });
}

// ======================================================
// 10. CAMPAIGN STATUS CLASS
// ======================================================

function statusClass(status) {
  if (["active", "completed"].includes(status)) {
    return "success";
  }

  if (
    ["paused", "pending", "insufficient_funds"].includes(status)
  ) {
    return "warning";
  }

  if (["failed", "cancelled"].includes(status)) {
    return "danger";
  }

  return "";
}

// ======================================================
// 11. BIND CAMPAIGN FORM
// ======================================================

export function bindCampaignForm(
  form = document.querySelector("[data-ab-campaign-form]")
) {
  if (!form) return;

  // --------------------------------------------------
  // Update campaign estimate.
  // --------------------------------------------------

  const updateEstimate = () => {
    const payload = readCampaignForm(form);

    const service = getServiceById(payload.serviceId);

    const result = calculateCampaign({
      ...payload,
      service
    });

    renderCalculation(
      form.querySelector("[data-ab-calculation]"),
      result
    );
  };

  form.addEventListener("input", updateEstimate);
  form.addEventListener("change", updateEstimate);

  // --------------------------------------------------
  // Submit campaign.
  // --------------------------------------------------

  form.addEventListener("submit", async event => {
    event.preventDefault();

    const button = form.querySelector('[type="submit"]');

    const message = form.querySelector(
      "[data-ab-form-message]"
    );

    try {
      if (button) {
        button.disabled = true;
      }

      const payload = readCampaignForm(form);

      const campaign = await createCampaign(payload);

      if (message) {
        message.className = "ab-message success";

        message.textContent =
          `Campaign ${campaign.id} created successfully.`;
      }

      // Clear the form and validation state after success.
      form.reset();

      setValidatedTarget(null);

      updateEstimate();

      await loadCampaigns({ force: true });

    } catch (error) {
      if (message) {
        message.className = "ab-message error";

        message.textContent =
          error?.message || "Could not create the campaign.";
      }

    } finally {
      if (button) {
        button.disabled = false;
      }
    }
  });
}
