
import { initializeAuth, getCurrentUser } from "./auth.js";

import {
  loadPlatforms,
  loadServices,
  renderServiceOptions,
  getServiceById
} from "./services.js";

import { CONFIG, money } from "./config.js";
import { bindLinkPreview } from "./link-preview.js";

import {
  setValidatedTarget,
  bindCampaignForm,
  loadCampaigns,
  updateCampaignAction
} from "./campaign.js";

import { startSchedulerDisplay } from "./scheduler.js";
import { loadAutoBuyOrders } from "./orders.js";
import { loadWallet } from "./wallet.js";
import { loadHistory } from "./history.js";
import { loadNotifications } from "./notifications.js";

const $ = (selector, root = document) => root.querySelector(selector);

let servicePickerSequence = 0;

// ======================================================
// PLATFORM OPTIONS
// ======================================================

function renderPlatformOptions(select, platforms) {
  if (!select) return;

  select.replaceChildren(
    new Option("Select a platform", "")
  );

  platforms.forEach(platform => {
    const option = new Option(platform.name, platform.id);
    select.add(option);
  });

  select.disabled = platforms.length === 0;
}

function renderPlatformCards(platforms) {
  const root = $("[data-ab-platform-list]");
  if (!root) return;

  root.replaceChildren();

  if (!platforms.length) {
    const empty = document.createElement("p");
    empty.className = "autobuy-muted";
    empty.textContent = "No active platforms are currently available.";
    root.append(empty);
    return;
  }

  platforms.forEach(platform => {
    const card = document.createElement("div");
    card.className = "ab-platform-card";

    const name = document.createElement("strong");
    name.textContent = platform.name;

    const count = document.createElement("span");
    count.className = "ab-muted";
    count.textContent = `${Number(platform.serviceCount) || 0} active services`;

    card.append(name, count);
    root.append(card);
  });
}

// ======================================================
// SERVICE DETAILS
// ======================================================

function renderSelectedServiceDetails(service) {
  const root = $("[data-ab-service-details]");
  if (!root) return;

  root.replaceChildren();

  if (!service) {
    root.hidden = true;
    return;
  }

  root.hidden = false;

  const heading = document.createElement("strong");
  heading.textContent = service.name || "Selected service";
  root.append(heading);

  const details = [
    ["Service ID", service.id || "—"],
    [
      "Selling price / 1,000",
      Number.isFinite(Number(service.sellingPrice))
        ? money(Number(service.sellingPrice), service.currency)
        : "Not provided by catalogue"
    ],
    ["Minimum quantity", Number.isFinite(Number(service.min)) ? service.min : "—"],
    ["Maximum quantity", Number.isFinite(Number(service.max)) ? service.max : "—"],
    ["Category", service.category || service.platformName || "—"]
  ];

  if (
    service.refill !== null &&
    service.refill !== undefined &&
    service.refill !== ""
  ) {
    details.push(["Refill", String(service.refill)]);
  }

  const list = document.createElement("dl");
  list.className = "ab-service-details__list";

  details.forEach(([label, value]) => {
    const row = document.createElement("div");

    const term = document.createElement("dt");
    term.textContent = label;

    const description = document.createElement("dd");
    description.textContent = String(value);

    row.append(term, description);
    list.append(row);
  });

  root.append(list);

  if (service.description) {
    const description = document.createElement("p");
    description.className = "ab-service-details__description";
    description.textContent = service.description;
    root.append(description);
  }
}

// ======================================================
// SERVICE OPTION METADATA
// ======================================================

/**
 * Attach the actual service name, category and type to
 * each option so link-preview.js can validate the correct
 * service instead of relying only on its ID.
 */
function attachServiceMetadata(select, services) {
  if (!select) return;

  const serviceMap = new Map(
    services.map(service => [String(service.id), service])
  );

  Array.from(select.options).forEach(option => {
    if (!option.value) return;

    const service = serviceMap.get(String(option.value));
    if (!service) return;

    option.dataset.type =
      service.type ||
      service.serviceType ||
      service.service_type ||
      service.category ||
      "";

    option.dataset.serviceType =
      option.dataset.type;

    option.dataset.serviceName =
      service.name || "";

    option.dataset.category =
      service.category || "";

    option.dataset.platformId =
      service.platformId || "";
  });
}

// ======================================================
// SERVICE PICKER
// ======================================================

async function initializeServicePicker() {
  const platformSelect = $('[name="platformId"]');
  const serviceSelect = $('[name="serviceId"]');

  const platforms = await loadPlatforms({ force: true });

  renderPlatformCards(platforms);
  renderPlatformOptions(platformSelect, platforms);

  if (!platformSelect || !serviceSelect) return;

  const refresh = async () => {
    const sequence = ++servicePickerSequence;
    const selectedPlatform = platformSelect.value;

    serviceSelect.disabled = true;

    serviceSelect.replaceChildren(
      new Option(
        selectedPlatform ? "Loading services…" : "Select a platform first",
        ""
      )
    );

    renderSelectedServiceDetails(null);

    // Clear an earlier validated target whenever the platform
    // changes. The URL must be checked against the new selection.
    const confirmation = $('[name="targetConfirmed"]');
    if (confirmation) confirmation.checked = false;

    setValidatedTarget(null);

    try {
      if (!selectedPlatform) return;

      const services = await loadServices({
        platformId: selectedPlatform,
        force: true
      });

      // Ignore stale responses from an earlier platform selection.
      if (
        sequence !== servicePickerSequence ||
        platformSelect.value !== selectedPlatform
      ) {
        return;
      }

      renderServiceOptions(serviceSelect, services);
      attachServiceMetadata(serviceSelect, services);

      if (!services.length) {
        serviceSelect.replaceChildren(
          new Option("No active services for this platform", "")
        );
      }

      document.dispatchEvent(
        new CustomEvent("autobuy:services-loaded", {
          detail: {
            platformId: selectedPlatform,
            services
          }
        })
      );

    } catch (error) {
      if (sequence !== servicePickerSequence) return;

      serviceSelect.replaceChildren(
        new Option("Unable to load services", "")
      );

      showError(error);

    } finally {
      if (sequence === servicePickerSequence) {
        serviceSelect.disabled = false;
      }
    }
  };

  const handleServiceChange = () => {
    const service = getServiceById(serviceSelect.value);

    renderSelectedServiceDetails(service);

    const confirmation = $('[name="targetConfirmed"]');
    if (confirmation) confirmation.checked = false;

    setValidatedTarget(null);

    document.dispatchEvent(
      new CustomEvent("autobuy:service-changed", {
        detail: service || null
      })
    );
  };

  platformSelect.addEventListener("change", refresh);
  serviceSelect.addEventListener("change", handleServiceChange);

  await refresh();
}

// ======================================================
// ERROR HANDLING
// ======================================================

function displayError(error) {
  const root = $("[data-ab-global-message]");

  if (root) {
    root.className = "ab-message error";
    root.textContent =
      error?.message || "Something went wrong.";
  }
}

function showError(error) {
  document.dispatchEvent(
    new CustomEvent("autobuy:error", {
      detail: error
    })
  );
}

// ======================================================
// CAMPAIGN ACTIONS
// ======================================================

function bindActions() {
  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-ab-action]");
    if (!button) return;

    const action = button.dataset.abAction;
    const id = button.dataset.campaignId;

    if (!id) return;

    if (
      action === "cancel" &&
      !window.confirm(
        "Cancel this Auto Buy campaign? No future batches will be scheduled."
      )
    ) {
      return;
    }

    button.disabled = true;

    try {
      await updateCampaignAction(id, action);
    } catch (error) {
      showError(error);
    } finally {
      button.disabled = false;
    }
  });

  document.addEventListener("autobuy:error", event => {
    displayError(
      event.detail || new Error("Auto Buy error")
    );
  });
}

// ======================================================
// DASHBOARD DATA
// ======================================================

async function loadDashboardData() {
  const tasks = [
    loadCampaigns({ force: true }),
    loadWallet(),
    loadAutoBuyOrders(),
    loadHistory(),
    loadNotifications()
  ];

  const results = await Promise.allSettled(tasks);

  results
    .filter(item => item.status === "rejected")
    .forEach(item => showError(item.reason));
}

// ======================================================
// APPLICATION STARTUP
// ======================================================

async function start() {
  if (
    !document.querySelector(
      ".autobuy-page, [data-autobuy-page]"
    )
  ) {
    return;
  }

  bindActions();

  try {
    const user = await initializeAuth();

    if (!user) return;

    document.dispatchEvent(
      new CustomEvent("autobuy:ready", {
        detail: getCurrentUser()
      })
    );

    const form = $("[data-ab-campaign-form]");

    bindLinkPreview({
      platformInput: form?.querySelector('[name="platformId"]'),
      serviceInput: form?.querySelector('[name="serviceId"]'),
      urlInput: form?.querySelector('[name="targetUrl"]'),
      previewRoot: form?.querySelector("[data-ab-preview]"),
      statusRoot: form?.querySelector("[data-ab-link-status]"),
      confirmInput: form?.querySelector('[name="targetConfirmed"]'),
      onValidated: setValidatedTarget
    });

    bindCampaignForm(form);

    // Load independent dashboard data even if the catalogue fails.
    const serviceTask = initializeServicePicker().catch(showError);

    await loadDashboardData();
    await serviceTask;

    startSchedulerDisplay();

  } catch (error) {
    showError(error);
  }
}

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    start,
    { once: true }
  );
} else {
  start();
}
