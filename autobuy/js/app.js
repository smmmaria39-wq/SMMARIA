import { initializeAuth, getCurrentUser } from "./auth.js";
import { PLATFORMS } from "./platforms.js";
import { loadServices, renderServiceOptions, getServiceById } from "./services.js";
import { bindLinkPreview } from "./link-preview.js";
import { setValidatedTarget, bindCampaignForm, loadCampaigns, updateCampaignAction } from "./campaign.js";
import { startSchedulerDisplay } from "./scheduler.js";
import { loadAutoBuyOrders } from "./orders.js";
import { loadWallet } from "./wallet.js";
import { loadHistory } from "./history.js";
import { loadNotifications } from "./notifications.js";

const $ = (selector, root = document) => root.querySelector(selector);

function renderPlatformOptions(select) {
  if (!select) return;
  select.replaceChildren(new Option("Select a platform", ""));
  PLATFORMS.forEach(platform => select.add(new Option(platform.name, platform.id)));
}

async function initializeServicePicker() {
  const platformSelect = $('[name="platformId"]');
  const serviceSelect = $('[name="serviceId"]');
  if (!platformSelect || !serviceSelect) return;
  renderPlatformOptions(platformSelect);
  const refresh = async () => {
    serviceSelect.disabled = true;
    try {
      const services = await loadServices({ force: true, platformId: platformSelect.value });
      renderServiceOptions(serviceSelect, services);
    } catch (error) {
      serviceSelect.replaceChildren(new Option("Unable to load services", ""));
      showError(error);
    } finally { serviceSelect.disabled = false; }
  };
  platformSelect.addEventListener("change", refresh);
  await refresh();
  serviceSelect.addEventListener("change", () => {
    const service = getServiceById(serviceSelect.value);
    if (service) serviceSelect.selectedOptions[0].dataset.category = service.category;
    document.dispatchEvent(new CustomEvent("autobuy:service-changed", { detail: service }));
  });
}

function showError(error) {
  document.dispatchEvent(new CustomEvent("autobuy:error", { detail: error }));
  const root = $("[data-ab-global-message]");
  if (root) { root.className = "ab-message error"; root.textContent = error.message || "Something went wrong."; }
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
  document.addEventListener("autobuy:error", event => showError(event.detail || new Error("Auto Buy error")));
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
