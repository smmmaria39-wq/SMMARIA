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
    count.textContent = `${platform.serviceCount} active services`;
    card.append(name, count);
    root.append(card);
  });
}

async function initializeServicePicker() {
  const platformSelect = $('[name="platformId"]');
  const serviceSelect = $('[name="serviceId"]');
  const platforms = await loadPlatforms({ force: true });

  renderPlatformCards(platforms);
  renderPlatformOptions(platformSelect, platforms);
  if (!platformSelect || !serviceSelect) return;

  const refresh = async () => {
    serviceSelect.disabled = true;
    serviceSelect.replaceChildren(new Option("Loading services…", ""));
    try {
      const services = await loadServices({
        force: true,
        platformId: platformSelect.value
      });
      renderServiceOptions(serviceSelect, services);
      if (!services.length) {
        serviceSelect.replaceChildren(new Option("No active services for this platform", ""));
      }
    } catch (error) {
      serviceSelect.replaceChildren(new Option("Unable to load services", ""));
      showError(error);
    } finally {
      serviceSelect.disabled = false;
    }
  };

  platformSelect.addEventListener("change", refresh);
  await refresh();

  serviceSelect.addEventListener("change", () => {
    const service = getServiceById(serviceSelect.value);
    if (service && serviceSelect.selectedOptions[0]) {
      serviceSelect.selectedOptions[0].dataset.category = service.category;
    }
    document.dispatchEvent(new CustomEvent("autobuy:service-changed", { detail: service }));
  });
}
function displayError(error) {
  const root = $("[data-ab-global-message]");
  if (root) {
    root.className = "ab-message error";
    root.textContent = error?.message || "Something went wrong.";
  }
}

function showError(error) {
  document.dispatchEvent(new CustomEvent("autobuy:error", { detail: error }));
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
  document.addEventListener("autobuy:error", event => displayError(event.detail || new Error("Auto Buy error")));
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

    // Keep wallet/orders/history visible even if the service catalogue is down.
    const serviceTask = initializeServicePicker().catch(showError);
    await loadDashboardData();
    await serviceTask;
    startSchedulerDisplay();
  } catch (error) { showError(error); }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
else start();
