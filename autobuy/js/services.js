import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { normalizePlatform, normalizePlatformId } from "./platforms.js";

let cachedServices = [];
let cachedPlatforms = [];
let lastLoaded = 0;

function normalizeService(item = {}) {
  const status = String(item.status || "").trim().toLowerCase();
  const active = status ? status === "active" : item.active === true;
  const price = Number(item.sellingPrice ?? item.pricePerThousand ?? item.price ?? item.rate);
  const min = Number(item.min ?? item.minimum ?? 0);
  const max = Number(item.max ?? item.maximum ?? 0);
  const platformId = normalizePlatformId(item.platformId ?? item.platform);

  return {
    ...item,
    id: String(item.id ?? item.serviceId ?? ""),
    serviceId: String(item.serviceId ?? item.id ?? ""),
    name: String(item.name ?? item.serviceName ?? item.title ?? "Unnamed service"),
    platform: platformId,
    platformId,
    platformName: String(item.platformName ?? item.platform ?? platformId),
    type: String(item.type ?? item.serviceType ?? ""),
    category: String(item.category ?? ""),
    sellingPrice: price,
    pricePerThousand: price,
    min,
    max,
    active,
    status: status || (active ? "active" : "inactive")
  };
}

function unwrapList(response, key, label) {
  // The Auto Buy API returns { success: true, [key]: [...] }.
  // Also accept a bare array for compatibility with existing deployments.
  const list = Array.isArray(response) ? response : response?.[key];
  if (!Array.isArray(list)) {
    const detail = response?.message || response?.error;
    throw new Error(detail || `The backend returned an invalid ${label} response.`);
  }
  return list;
}

export async function loadPlatforms({ force = false } = {}) {
  const cacheIsFresh = cachedPlatforms.length > 0 && Date.now() - lastLoaded < 60000;
  if (force || !cacheIsFresh) {
    const response = await api.get(CONFIG.endpoints.platforms);
    const nextPlatforms = unwrapList(response, "platforms", "platform catalogue")
      .map(normalizePlatform)
      .filter(platform => platform.id && platform.name)
      .sort((a, b) => a.name.localeCompare(b.name));

    cachedPlatforms = nextPlatforms;
    lastLoaded = Date.now();
  }
  return cachedPlatforms.map(platform => ({ ...platform }));
}

export async function loadServices({ force = false, platformId = "" } = {}) {
  const cacheIsFresh = cachedServices.length > 0 && Date.now() - lastLoaded < 60000;
  if (force || !cacheIsFresh) {
    const response = await api.get(CONFIG.endpoints.services);
    cachedServices = unwrapList(response, "services", "service catalogue")
      .map(normalizeService)
      .filter(service => service.id && service.active);
    lastLoaded = Date.now();
  }

  const selectedPlatform = normalizePlatformId(platformId);
  return selectedPlatform
    ? cachedServices.filter(service => service.platformId === selectedPlatform)
    : [...cachedServices];
}

export function getCachedServices() {
  return [...cachedServices];
}

export function getServiceById(id) {
  return cachedServices.find(item => item.id === String(id)) || null;
}

export function renderServiceOptions(select, services) {
  if (!select) return;
  select.replaceChildren(new Option("Select a service", ""));
  services.forEach(service => {
    const priceText = Number.isFinite(service.sellingPrice)
      ? `${service.sellingPrice} / 1K`
      : "Price unavailable";
    const option = new Option(`${service.name} — ${priceText}`, service.id);
    option.dataset.min = String(service.min);
    option.dataset.max = String(service.max);
    option.dataset.category = service.category;
    option.dataset.type = service.type;
    option.dataset.platformId = service.platformId;
    select.add(option);
  });
}

export function validateServiceQuantity(service, quantity) {
  const amount = Number(quantity);
  if (!service) return { valid: false, reason: "Select a service." };
  if (!Number.isInteger(amount) || amount <= 0) {
    return { valid: false, reason: "Quantity must be a positive whole number." };
  }
  if (amount < service.min || amount > service.max) {
    return { valid: false, reason: `This service accepts quantities from ${service.min} to ${service.max}.` };
  }
  return { valid: true };
}

export function estimateServiceCost(service, quantity) {
  if (!service || !Number.isFinite(service.sellingPrice)) return null;
  return Number(quantity) / 1000 * service.sellingPrice;
}
