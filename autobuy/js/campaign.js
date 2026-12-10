
import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { requireAuthenticatedUser } from "./auth.js";
import { getServiceById } from "./services.js";
import { calculateCampaign, renderCalculation } from "./calculator.js";
import { normalizePlatformId } from "./platforms.js";

// =====================================================
// CAMPAIGN STATE
// =====================================================

let targetValidation = null;
let targetValidationUrl = "";
let campaignCache = [];

// =====================================================
// HELPERS
// =====================================================

function normalizeTargetUrl(value) {
  const input = String(value || "").trim();

  if (!input) return "";

  try {
    const url = new URL(input);

    if (!["http:", "https:"].includes(url.protocol)) {
      return input;
    }

    return url.href;
  } catch {
    return input;
  }
}

function normalizeCampaign(campaign = {}) {
  const id = String(
    campaign.campaignId ??
    campaign.id ??
    ""
  );

  return {
    ...campaign,
    id,
    campaignId: id
  };
}

function getCanonicalPlatform(platformId) {
  return normalizePlatformId(platformId || "");
}

function getCampaignMessageElement(form) {
  return form?.querySelector("[data-ab-form-message]");
}

function showCampaignMessage(form, message, type = "error") {
  const element = getCampaignMessageElement(form);

  if (!element) return;

  element.className = `ab-message ${type}`;
  element.textContent = message;
}

// =====================================================
// TARGET VALIDATION
// =====================================================

/**
 * Called by link-preview.js after a target link has
 * successfully passed validation.
 *
 * sourceUrl is the original URL entered by the user.
 */
export function setValidatedTarget(result, sourceUrl = "") {
  if (!result || result.valid !== true) {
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
    result.resolvedUrl ||
    ""
  );
}

/**
 * Clears the previously validated target.
 */
export function clearValidatedTarget() {
  targetValidation = null;
  targetValidationUrl = "";
}

// =====================================================
// READ CAMPAIGN FORM
// =====================================================

export function readCampaignForm(form) {
  const data = new FormData(form);

  const rawStartAt = String(
    data.get("startAt") || ""
  ).trim();

  const rawDailyBudget = String(
    data.get("dailyBudget") || ""
  ).trim();

  const rawTotalBudget = String(
    data.get("totalBudget") || ""
  ).trim();

  const payload = {
    platformId: String(
      data.get("platformId") || ""
    ).trim(),

    serviceId: String(
      data.get("serviceId") || ""
    ).trim(),

    targetUrl: normalizeTargetUrl(
      data.get("targetUrl")
    ),

    totalQuantity: Number(
      data.get("totalQuantity")
    ),

    batchQuantity: Number(
      data.get("batchQuantity")
    ),

    intervalMinutes: Number(
      data.get("intervalMinutes")
    ),

    durationDays: Number(
      data.get("durationDays") || 30
    ),

    targetConfirmed:
      data.get("targetConfirmed") === "on"
  };

  if (rawStartAt) {
    const timestamp = new Date(rawStartAt).getTime();

    if (
      Number.isFinite(timestamp) &&
      timestamp > 0
    ) {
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

// =====================================================
// CAMPAIGN VALIDATION
// =====================================================

export function validateCampaignPayload(payload) {
  const service = getServiceById(payload.serviceId);

  if (!service || !service.active) {
    return {
      valid: false,
      reason: "Select an active service from the catalogue."
    };
  }

  // ---------------------------------------------------
  // Check that the target was validated.
  // ---------------------------------------------------

  const submittedUrl = normalizeTargetUrl(
    payload.targetUrl
  );

  const validatedUrl = normalizeTargetUrl(
    targetValidationUrl ||
    targetValidation?.originalUrl ||
    targetValidation?.url ||
    targetValidation?.targetUrl ||
    ""
  );

  if (!targetValidation?.valid) {
    return {
      valid: false,
      reason: "Validate the target link again before creating the campaign."
    };
  }

  if (
    !submittedUrl ||
    !validatedUrl ||
    submittedUrl !== validatedUrl
  ) {
    return {
      valid: false,
      reason: "The target link has changed. Please validate it again."
    };
  }

  // ---------------------------------------------------
  // FIX: Compare normalized platform IDs.
  // ---------------------------------------------------

  const validatedPlatform = getCanonicalPlatform(
    targetValidation.platformId ||
    targetValidation.platform ||
    ""
  );

  const selectedPlatform = getCanonicalPlatform(
    payload.platformId
  );

  if (
    validatedPlatform &&
    selectedPlatform &&
    validatedPlatform !== selectedPlatform
  ) {
    return {
      valid: false,
      reason: "The selected platform does not match the validated target link. Please check your platform selection."
    };
  }

  // ---------------------------------------------------
  // Confirm target preview.
  // ---------------------------------------------------

  if (!payload.targetConfirmed) {
    return {
      valid: false,
      reason: "Confirm that the preview shows the correct target."
    };
  }

  // ---------------------------------------------------
  // Validate total quantity.
  // ---------------------------------------------------

  if (
    !Number.isInteger(payload.totalQuantity) ||
    payload.totalQuantity < Number(service.min)
  ) {
    return {
      valid: false,
      reason: `Total campaign quantity must be at least ${service.min}.`
    };
  }

  // ---------------------------------------------------
  // Validate batch quantity.
  // ---------------------------------------------------

  if (
    !Number.isInteger(payload.batchQuantity) ||
    payload.batchQuantity < Number(service.min) ||
    payload.batchQuantity > Number(service.max)
  ) {
    return {
      valid: false,
      reason: `Each batch must be between ${service.min} and ${service.max}.`
    };
  }

  // ---------------------------------------------------
  // Validate interval and duration.
  // ---------------------------------------------------

  if (
    !Number.isFinite(payload.intervalMinutes) ||
    payload.intervalMinutes <= 0
  ) {
    return {
      valid: false,
      reason: "Enter a valid execution interval."
    };
  }

  if (
    !Number.isFinite(payload.durationDays) ||
    payload.durationDays <= 0
  ) {
    return {
      valid: false,
      reason: "Enter a valid campaign duration."
    };
  }

  // ---------------------------------------------------
  // Calculate campaign estimate.
  // ---------------------------------------------------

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

// =====================================================
// CREATE CAMPAIGN
// =====================================================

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

    targetUrl: normalizeTargetUrl(
      payload.targetUrl
    ),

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

  const campaignData =
    response?.campaign || response;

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
    ...campaignCache.filter(
      item => item.id !== campaign.id
    )
  ];

  document.dispatchEvent(
    new CustomEvent("autobuy:campaign-created", {
      detail: campaign
    })
  );

  return campaign;
}

// =====================================================
// LOAD CAMPAIGNS
// =====================================================

export async function loadCampaigns({ force = false } = {}) {
  await requireAuthenticatedUser();

  if (!force && campaignCache.length) {
    renderCampaigns(campaignCache);
    return [...campaignCache];
  }

  const response = await api.get(
    CONFIG.endpoints.campaigns
  );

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

// =====================================================
// PAUSE / RESUME / CANCEL CAMPAIGNS
// =====================================================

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

  const route = routes[action];

  if (typeof route !== "function") {
    throw new Error(
      `The ${action} campaign endpoint is not configured correctly.`
    );
  }

  const response = await api.post(
    route(id),
    {}
  );

  const updated = normalizeCampaign(
    response?.campaign || response
  );

  if (updated.id) {
    campaignCache = campaignCache.map(item =>
      item.id === updated.id
        ? updated
        : item
    );
  }

  await loadCampaigns({ force: true });

  return updated;
}

// =====================================================
// CAMPAIGN STATUS
// =====================================================

function statusClass(status) {
  const value = String(status || "").toLowerCase();

  if (
    ["active", "completed"].includes(value)
  ) {
    return "success";
  }

  if (
    [
      "paused",
      "pending",
      "insufficient_funds"
    ].includes(value)
  ) {
    return "warning";
  }

  if (
    [
      "failed",
      "cancelled",
      "canceled"
    ].includes(value)
  ) {
    return "danger";
  }

  return "";
}

// =====================================================
// RENDER CAMPAIGNS
// =====================================================

export function renderCampaigns(
  campaigns,
  root = document.querySelector(
    "[data-ab-campaign-list]"
  )
) {
  if (!root) return;

  root.replaceChildren();

  if (!Array.isArray(campaigns) || !campaigns.length) {
    const empty = document.createElement("div");

    empty.className = "ab-empty";
    empty.textContent =
      "You have no Auto Buy campaigns yet.";

    root.append(empty);
    return;
  }

  campaigns.forEach(rawCampaign => {
    const campaign = normalizeCampaign(rawCampaign);

    const card = document.createElement("article");
    card.className = "ab-campaign-card";

    // Header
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

    detail.textContent = [
      campaign.platformName || campaign.platformId || "",
      campaign.targetUrl || ""
    ].filter(Boolean).join(" · ");

    identity.append(name, detail);

    const status = document.createElement("span");
    status.className =
      `ab-status ${statusClass(campaign.status)}`;

    status.textContent =
      campaign.status || "Unknown";

    head.append(identity, status);

    // Progress
    const completed = Number(
      campaign.completedQuantity || 0
    );

    const total = Number(
      campaign.totalQuantity || 0
    );

    const remaining = Number(
      campaign.remainingQuantity ??
      Math.max(0, total - completed)
    );

    const progress = document.createElement("div");
    progress.className = "ab-progress";

    const bar = document.createElement("span");

    const percentage = total > 0
      ? Math.min(100, Math.max(0, completed / total * 100))
      : 0;

    bar.style.width = `${percentage}%`;

    progress.append(bar);

    // Metrics
    const metrics = document.createElement("div");
    metrics.className = "ab-campaign-metrics";

    const metricItems = [
      {
        label: "Completed",
        value: completed
      },
      {
        label: "Remaining",
        value: remaining
      },
      {
        label: "Next run",
        value: campaign.nextExecutionAt
          ? new Date(
              campaign.nextExecutionAt
            ).toLocaleString()
          : "—"
      }
    ];

    metricItems.forEach(item => {
      const box = document.createElement("div");
      box.className = "ab-campaign-metric";

      const strong = document.createElement("strong");
      strong.textContent = String(item.value);

      const span = document.createElement("span");
      span.textContent = item.label;

      box.append(strong, span);
      metrics.append(box);
    });

    // Actions
    const actions = document.createElement("div");
    actions.className = "ab-campaign-actions";

    const campaignStatus = String(
      campaign.status || ""
    ).toLowerCase();

    let allowedActions = [];

    if (campaignStatus === "active") {
      allowedActions = ["pause", "cancel"];
    } else if (
      [
        "paused",
        "insufficient_funds"
      ].includes(campaignStatus)
    ) {
      allowedActions = ["resume", "cancel"];
    }

    allowedActions.forEach(action => {
      const button = document.createElement("button");

      button.type = "button";

      button.className = action === "cancel"
        ? "ab-btn ab-btn-danger"
        : "ab-btn ab-btn-secondary";

      button.textContent =
        action.charAt(0).toUpperCase() +
        action.slice(1);

      button.dataset.abAction = action;
      button.dataset.campaignId = campaign.id;

      actions.append(button);
    });

    card.append(
      head,
      progress,
      metrics,
      actions
    );

    root.append(card);
  });
}

// =====================================================
// BIND CAMPAIGN FORM
// =====================================================

export function bindCampaignForm(
  form = document.querySelector(
    "[data-ab-campaign-form]"
  )
) {
  if (!form) return;

  // Prevent duplicate event listeners.
  if (form.dataset.abCampaignBound === "true") {
    return;
  }

  form.dataset.abCampaignBound = "true";

  const submitButton = form.querySelector(
    '[type="submit"]'
  );

  // ---------------------------------------------------
  // Update calculation when form values change.
  // ---------------------------------------------------

  const updateEstimate = () => {
    const payload = readCampaignForm(form);

    const service = getServiceById(
      payload.serviceId
    );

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

  // ---------------------------------------------------
  // Submit campaign.
  // ---------------------------------------------------

  form.addEventListener("submit", async event => {
    event.preventDefault();

    try {
      if (submitButton) {
        submitButton.disabled = true;
      }

      showCampaignMessage(
        form,
        "Creating your campaign...",
        "info"
      );

      const payload = readCampaignForm(form);

      const campaign = await createCampaign(payload);

      showCampaignMessage(
        form,
        `Campaign ${campaign.id} created successfully.`,
        "success"
      );

      form.reset();

      clearValidatedTarget();

      updateEstimate();

      await loadCampaigns({
        force: true
      });

    } catch (error) {
      showCampaignMessage(
        form,
        error?.message ||
          "Unable to create your campaign. Please try again.",
        "error"
      );

    } finally {
      if (submitButton) {
        submitButton.disabled = false;
      }
    }
  });

  updateEstimate();
}

// =====================================================
// BIND CAMPAIGN ACTION BUTTONS
// =====================================================

export function bindCampaignActions(
  root = document.querySelector(
    "[data-ab-campaign-list]"
  )
) {
  if (!root) return;

  if (root.dataset.abActionsBound === "true") {
    return;
  }

  root.dataset.abActionsBound = "true";

  root.addEventListener("click", async event => {
    const button = event.target.closest(
      "[data-ab-action]"
    );

    if (!button || !root.contains(button)) {
      return;
    }

    const action = button.dataset.abAction;
    const campaignId = button.dataset.campaignId;

    if (!campaignId || !action) return;

    const originalText = button.textContent;

    try {
      button.disabled = true;
      button.textContent = "Please wait...";

      await updateCampaignAction(
        campaignId,
        action
      );

    } catch (error) {
      button.disabled = false;
      button.textContent = originalText;

      console.error(
        `Campaign ${action} failed:`,
        error
      );

      alert(
        error?.message ||
        `Unable to ${action} this campaign.`
      );
    }
  });
}

// =====================================================
// INITIALIZE CAMPAIGN MODULE
// =====================================================

export function initializeCampaigns() {
  const form = document.querySelector(
    "[data-ab-campaign-form]"
  );

  const list = document.querySelector(
    "[data-ab-campaign-list]"
  );

  if (form) {
    bindCampaignForm(form);
  }

  if (list) {
    bindCampaignActions(list);
  }
}
