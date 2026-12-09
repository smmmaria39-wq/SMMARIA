import { initializeAuth, getCurrentUser } from "./auth.js";
import { loadPlatforms, loadServices, renderServiceOptions, getServiceById } from "./services.js";
import { bindLinkPreview } from "./link-preview.js";
import { setValidatedTarget, bindCampaignForm, loadCampaigns, updateCampaignAction } from "./campaign.js";
import { startSchedulerDisplay } from "./scheduler.js";
import { loadAutoBuyOrders } from "./orders.js";
import { loadWallet } from "./wallet.js";
import { loadHistory } from "./history.js";
import { loadNotifications } from "./notifications.js";

const $ = (selector, root = document) => root.querySelector(selector);

function renderPlatformOptions(select, platforms) {
  if (!select) return;
  select.replaceChildren(new Option("Select a platform", ""));
  platforms.forEach(platform => select.add(new Option(platform.name, platform.id)));
  select.disabled = platforms.length === 0;
  if (platforms.length === 0) {
    select.replaceChildren(new Option("No platforms currently available", ""));
  }
}

function renderPlatformCatalogue(root, platforms) {
  if (!root) return;
  root.replaceChildren();
  if (!platforms.length) {
    const message = document.createElement("p");
    message.className = "autobuy-muted";
    message.textContent = "No platforms currently have active services.";
    root.append(message);
    return;
  }
  platforms.forEach(platform => {
    const item = document.createElement("div");
    item.className = "autobuy-platform";
    const indicator = document.createElement("i");
    indicator.setAttribute("aria-hidden", "true");
    const label = document.createElement("span");
    label.textContent = platform.name;
    item.append(indicator, label);
    root.append(item);
  });
}

async function initializeServicePicker() {
  const platformSelect = $('[name="platformId"]');
  const serviceSelect = $('[name="serviceId"]');
  if (!platformSelect || !serviceSelect) return;

  platformSelect.disabled = true;
  serviceSelect.disabled = true;
  try {
    const platforms = await loadPlatforms({ force: true });
    renderPlatformOptions(platformSelect, platforms);
    renderPlatformCatalogue($("[data-ab-platform-list]"), platforms);
  } catch (error) {
    platformSelect.replaceChildren(new Option("Unable to load platforms", ""));
    renderPlatformCatalogue($("[data-ab-platform-list]"), []);
    showError(error);
    return;
  } finally {
    platformSelect.disabled = platformSelect.options.length <= 1;
  }

  const refresh = async () => {
    serviceSelect.disabled = true;
    serviceSelect.replaceChildren(new Option("Loading services…", ""));
    try {
      if (!platformSelect.value) {
        serviceSelect.replaceChildren(new Option("Select a platform first", ""));
        return;
      }
      const services = await loadServices({ force: true, platformId: platformSelect.value });
      renderServiceOptions(serviceSelect, services);
      if (!services.length) serviceSelect.replaceChildren(new Option("No active services for this platform", ""));
    } catch (error) {
      serviceSelect.replaceChildren(new Option("Unable to load services", ""));
      showError(error);
    } finally {
      serviceSelect.disabled = !platformSelect.value;
    }
  };
  platformSelect.addEventListener("change", refresh);
  serviceSelect.addEventListener("change", () => {
    const service = getServiceById(serviceSelect.value);
    if (service) serviceSelect.selectedOptions[0].dataset.category = service.category;
    document.dispatchEvent(new CustomEvent("autobuy:service-changed", { detail: service }));
  });
  serviceSelect.replaceChildren(new Option("Select a platform first", ""));
}

function renderGlobalError(error) {
  const root = $("[data-ab-global-message]");
  if (!root) return;
  root.className = "ab-message error";
  root.textContent = error?.message || "Something went wrong.";
}

function showError(error) {
  const normalized = error instanceof Error ? error : new Error(String(error || "Something went wrong."));
  // Emit the event for other page modules, but do not recursively re-emit it
  // from the event listener below.
  document.dispatchEvent(new CustomEvent("autobuy:error", { detail: normalized }));
  renderGlobalError(normalized);
}

function bindActions() {
  document.addEventListener("click", async event => {
    const button = event.target.closest("[data-ab-action]");
    if (!button) return;
    const action = button.dataset.abAction, id = button.dataset.campaignId;
    if (!id) return;
    if (action === "cancel" && !window.confirm("Cancel this Auto Buy campaign? No future batches will be scheduled.")) return;
    button.disabled = true;
    try { await updateCampaignAction(id, action); }
    catch (error) { showError(error); }
    finally { button.disabled = false; }
  });
  document.addEventListener("autobuy:error", event => renderGlobalError(event.detail || new Error("Auto Buy error")));
}

async function loadDashboardData() {
  const tasks = [
    loadCampaigns({ force: true }),
    loadWallet(),
    loadAutoBuyOrders(),
    loadHistory(),
    loadNotifications()
  ];
  const results = await Promise.allSettled(tasks);
  results.filter(item => item.status === "rejected").forEach(item => showError(item.reason));
}

async function start() {
  if (!document.querySelector(".autobuy-page,[data-autobuy-page]")) return;
  bindActions();
  try {
    const user = await initializeAuth();
    if (!user) return;
    document.dispatchEvent(new CustomEvent("autobuy:ready", { detail: getCurrentUser() }));
    await initializeServicePicker();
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
    await loadDashboardData();
    startSchedulerDisplay();
  } catch (error) { showError(error); }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
else start();
