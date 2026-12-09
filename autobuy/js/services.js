import { api } from "./api.js";
import { CONFIG } from "./config.js";

let cachedServices = [];
let lastLoaded = 0;
let cachedPlatforms = [];
let platformsLoadedAt = 0;

export async function loadPlatforms({ force = false } = {}) {
  const fresh = cachedPlatforms.length > 0 && Date.now() - platformsLoadedAt < 60000;
  if (force || !fresh) {
    const response = await api.get(CONFIG.endpoints.platforms);
    const list = Array.isArray(response) ? response : response?.platforms;
    if (!Array.isArray(list)) {
      throw new Error("The Auto Buy backend returned an invalid platform list.");
    }
    cachedPlatforms = list
      .filter(item => item && item.id && item.name)
      .map(item => ({
        id: normalizePlatform(item.id),
        name: String(item.name),
        serviceCount: Number(item.serviceCount || 0)
      }));
    platformsLoadedAt = Date.now();
  }
  return [...cachedPlatforms];
}

const PLATFORM_ALIASES = {
  twitter: "x",
  "x (twitter)": "x",
  yt: "youtube"
};

function normalizePlatform(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return PLATFORM_ALIASES[normalized] || normalized;
}

function normalizeService(item = {}) {
  const status = String(item.status || "").trim().toLowerCase();
  const active = status
    ? status === "active"
    : item.active !== false;

  const price = Number(item.sellingPrice ?? item.pricePerThousand ?? item.price ?? item.rate);
  const min = Number(item.min ?? item.minimum ?? 0);
  const max = Number(item.max ?? item.maximum ?? 0);

  return {
    ...item,
    id: String(item.id ?? item.serviceId ?? ""),
    serviceId: String(item.serviceId ?? item.id ?? ""),
    name: String(item.name ?? item.serviceName ?? item.title ?? "Unnamed service"),
    platform: normalizePlatform(item.platformId ?? item.platform),
    platformId: normalizePlatform(item.platformId ?? item.platform),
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

export async function loadServices({ force = false, platformId = "" } = {}) {
  const cacheIsFresh = cachedServices.length > 0 && Date.now() - lastLoaded < 60000;

  if (force || !cacheIsFresh) {
    const response = await api.get(CONFIG.endpoints.services);
    const list = Array.isArray(response)
      ? response
      : response?.services;

    if (!Array.isArray(list)) {
      throw new Error("The Auto Buy backend returned an invalid service catalogue.");
    }

    cachedServices = list
      .map(normalizeService)
      .filter(service => service.id && service.active);
    lastLoaded = Date.now();
  }

  const selectedPlatform = normalizePlatform(platformId);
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
    option.dataset.type = service.type || service.category;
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
    return {
      valid: false,
      reason: `This service accepts quantities from ${service.min} to ${service.max}.`
    };
  }

  return { valid: true };
}

export function estimateServiceCost(service, quantity) {
  if (!service || !Number.isFinite(service.sellingPrice)) return null;
  return Number(quantity) / 1000 * service.sellingPrice;
}
