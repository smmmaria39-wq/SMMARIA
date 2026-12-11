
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
let executionCache = [];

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
// DATE AND EXECUTION HELPERS
// =====================================================

function normalizeTimestamp(value) {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  let timestamp = Number(value);

  if (Number.isFinite(timestamp)) {
    // Support Unix seconds and milliseconds.
    if (
      timestamp > 0 &&
      timestamp < 100000000000
    ) {
      timestamp *= 1000;
    }

    return timestamp > 0 ? timestamp : null;
  }

  timestamp = new Date(value).getTime();

  return Number.isFinite(timestamp)
    ? timestamp
    : null;
}

function formatExecutionDate(value) {
  const timestamp = normalizeTimestamp(value);

  if (!timestamp) {
    return "Date unavailable";
  }

  return new Date(timestamp).toLocaleString();
}

function formatExecutionCountdown(value) {
  const timestamp = normalizeTimestamp(value);
  if (!timestamp) return "Schedule unavailable";

  const difference = timestamp - Date.now();
  if (difference <= 0) return "Due now — waiting for execution";

  const totalSeconds = Math.floor(difference / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];

  if (days) parts.push(`${days}d`);
  if (hours || days) parts.push(`${hours}h`);
  if (minutes || hours || days) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);

  return `Runs in ${parts.join(" ")}`;
}

function isExpiredCancelledCampaign(campaign, now = Date.now()) {
  const status = String(campaign.status || "").toLowerCase();
  if (status !== "cancelled" && status !== "canceled") return false;

  const cancelledAt = normalizeTimestamp(
    campaign.cancelledAt ?? campaign.updatedAt ?? campaign.createdAt
  );

  // If an old record has no usable timestamp, leave it visible rather than
  // accidentally hiding it without being able to establish its age.
  return cancelledAt !== null && now - cancelledAt >= 7 * 24 * 60 * 60 * 1000;
}

function executionStatusClass(status) {
  const value = String(status || "").toLowerCase();

  if (
    [
      "completed",
      "success",
      "successful"
    ].includes(value)
  ) {
    return "success";
  }

  if (
    [
      "pending",
      "processing",
      "reserved",
      "submitted",
      "queued",
      "reconciling"
    ].includes(value)
  ) {
    return "warning";
  }

  if (
    [
      "failed",
      "cancelled",
      "canceled",
      "refunded",
      "insufficient_funds"
    ].includes(value)
  ) {
    return "danger";
  }

  return "";
}

function getExecutionCampaignId(execution) {
  return String(
    execution?.campaignId ??
    execution?.campaignID ??
    execution?.campaign_id ??
    ""
  );
}

function getExecutionQuantity(execution) {
  return (
    execution?.quantity ??
    execution?.batchQuantity ??
    execution?.requestedQuantity ??
    execution?.totalQuantity ??
    "—"
  );
}

function getExecutionDate(execution) {
  return (
    execution?.createdAt ??
    execution?.executedAt ??
    execution?.scheduledAt ??
    execution?.updatedAt ??
    execution?.timestamp ??
    null
  );
}

function getExecutionOrderId(execution) {
  return (
    execution?.orderId ??
    execution?.supplierOrderId ??
    execution?.externalOrderId ??
    null
  );
}

// =====================================================
// TARGET VALIDATION
// =====================================================

/**
 * Called by link-preview.js after a target link has
 * successfully passed validation.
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

  // Verify that the target was validated.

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

  // Verify the selected platform.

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

  // Confirm target preview.

  if (!payload.targetConfirmed) {
    return {
      valid: false,
      reason: "Confirm that the preview shows the correct target."
    };
  }

  // Validate total quantity.

  if (
    !Number.isInteger(payload.totalQuantity) ||
    payload.totalQuantity < Number(service.min)
  ) {
    return {
      valid: false,
      reason: `Total campaign quantity must be at least ${service.min}.`
    };
  }

  // Validate batch quantity.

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

  // Validate interval and duration.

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

  // Calculate campaign estimate.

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
// LOAD CAMPAIGN EXECUTIONS
// =====================================================

export async function loadCampaignExecutions() {
  const endpoint = CONFIG.endpoints.executions;

  if (!endpoint) {
    throw new Error(
      "The Auto Buy executions endpoint is not configured."
    );
  }

  const response = await api.get(endpoint);

  const list = Array.isArray(response)
    ? response
    : response?.executions ??
      response?.data?.executions ??
      response?.data;

  if (!Array.isArray(list)) {
    throw new Error(
      "The backend returned an invalid execution list."
    );
  }

  executionCache = list.filter(
    item => item && typeof item === "object"
  );

  return [...executionCache];
}

// =====================================================
// RENDER CAMPAIGN EXECUTIONS
// =====================================================

export function renderCampaignExecutions(
  campaignId,
  container
) {
  if (!container) return;

  const executions = executionCache
    .filter(execution =>
      getExecutionCampaignId(execution) === String(campaignId)
    )
    .sort((a, b) => {
      return (
        (normalizeTimestamp(getExecutionDate(b)) || 0) -
        (normalizeTimestamp(getExecutionDate(a)) || 0)
      );
    });

  container.replaceChildren();

  const heading = document.createElement("div");
  heading.className = "ab-executions-heading";
  heading.textContent =
    `Execution history (${executions.length})`;

  container.append(heading);

  if (!executions.length) {
    const empty = document.createElement("div");

    empty.className = "ab-empty";
    empty.textContent =
      "No executions recorded for this campaign yet.";

    container.append(empty);
    return;
  }

  const list = document.createElement("div");
  list.className = "ab-campaign-executions";

  executions.forEach(execution => {
    const item = document.createElement("div");
    item.className = "ab-campaign-execution";

    const details = document.createElement("div");
    details.className = "ab-campaign-execution-details";

    const quantity = document.createElement("strong");
    quantity.textContent =
      `Quantity: ${getExecutionQuantity(execution)}`;

    const date = document.createElement("span");
    date.textContent =
      formatExecutionDate(getExecutionDate(execution));

    details.append(quantity, date);

    const status = document.createElement("span");

    status.className =
      `ab-status ${executionStatusClass(execution.status)}`;

    status.textContent = String(
      execution.status || "Unknown"
    ).replaceAll("_", " ");

    item.append(details, status);

    const orderId = getExecutionOrderId(execution);

    if (orderId) {
      const order = document.createElement("small");

      order.textContent = `Order ID: ${orderId}`;

      item.append(order);
    }

    list.append(item);
  });

  container.append(list);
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
    .filter(item => item.id && !isExpiredCancelledCampaign(item));

  // Execution loading is separate so a temporary
  // execution endpoint failure does not hide campaigns.

  try {
    await loadCampaignExecutions();
  } catch (error) {
    console.error(
      "Unable to load Auto Buy executions:",
      error
    );

    executionCache = [];
  }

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

  await loadCampaigns({
    force: true
  });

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

  if (
    !Array.isArray(campaigns) ||
    !campaigns.length
  ) {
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

    // -----------------------------------------------
    // HEADER
    // -----------------------------------------------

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
      campaign.platformName ||
      campaign.platformId ||
      "",
      campaign.targetUrl || ""
    ].filter(Boolean).join(" · ");

    identity.append(name, detail);

    const status = document.createElement("span");

    status.className =
      `ab-status ${statusClass(campaign.status)}`;

    status.textContent =
      campaign.status || "Unknown";

    head.append(identity, status);

    // -----------------------------------------------
    // PROGRESS
    // -----------------------------------------------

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
      ? Math.min(
          100,
          Math.max(0, completed / total * 100)
        )
      : 0;

    bar.style.width = `${percentage}%`;

    progress.append(bar);

    // -----------------------------------------------
    // METRICS
    // -----------------------------------------------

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
        label: "Next execution",
        value: campaign.nextExecutionAt
          ? formatExecutionDate(campaign.nextExecutionAt)
          : (campaign.activeExecutionId
              ? "Execution in progress"
              : (String(campaign.status).toLowerCase() === "active"
                  ? "Waiting for schedule"
                  : "—"))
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

      if (item.label === "Next execution" && campaign.nextExecutionAt) {
        const countdown = document.createElement("small");
        countdown.className = "ab-campaign-countdown ab-muted";
        countdown.dataset.abCountdown = String(
          normalizeTimestamp(campaign.nextExecutionAt)
        );
        countdown.textContent = formatExecutionCountdown(
          campaign.nextExecutionAt
        );
        box.append(countdown);
      }

      metrics.append(box);
    });

    // -----------------------------------------------
    // EXECUTION HISTORY
    // -----------------------------------------------

    const executionSection = document.createElement("div");

    executionSection.className =
      "ab-campaign-execution-section";

    renderCampaignExecutions(
      campaign.id,
      executionSection
    );

    // -----------------------------------------------
    // ACTIONS
    // -----------------------------------------------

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

    // -----------------------------------------------
    // BUILD CARD
    // -----------------------------------------------

    card.append(
      head,
      progress,
      metrics,
      executionSection,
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

  if (form.dataset.abCampaignBound === "true") {
    return;
  }

  form.dataset.abCampaignBound = "true";

  const submitButton = form.querySelector(
    '[type="submit"]'
  );

  // Update campaign estimate when form values change.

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

  // Submit campaign.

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
