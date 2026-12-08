import { api } from "./api.js";
import { CONFIG } from "./config.js";

let cachedServices = [];
let lastLoaded = 0;

export async function loadServices({ force = false, platformId = "" } = {}) {
  if (!force && cachedServices.length && Date.now() - lastLoaded < 60000) return filterServices(cachedServices, platformId);
  const response = await api.get(CONFIG.endpoints.services);
  const list = Array.isArray(response) ? response : response?.services;
  if (!Array.isArray(list)) throw new Error("The service catalogue response is invalid.");
  cachedServices = list.map(normalizeService).filter(item => item.id && item.active);
  lastLoaded = Date.now();
  return filterServices(cachedServices, platformId);
}

function normalizeService(item) {
  return {
    ...item,
    id: String(item.id ?? item.service ?? ""),
    name: String(item.name ?? item.title ?? "Unnamed service"),
    platform: String(item.platform ?? item.platformId ?? "").toLowerCase(),
    category: String(item.category ?? item.type ?? "").toLowerCase(),
    pricePerThousand: Number(item.sellingPrice ?? item.pricePerThousand ?? item.rate ?? NaN),
    min: Number(item.min ?? item.minimum ?? 1),
    max: Number(item.max ?? item.maximum ?? Number.MAX_SAFE_INTEGER),
    active: item.active !== false && item.status !== "disabled"
  };
}
function filterServices(list, platformId) { return platformId ? list.filter(s => s.platform === platformId) : [...list]; }
export function getCachedServices() { return [...cachedServices]; }
export function getServiceById(id) { return cachedServices.find(item => item.id === String(id)) || null; }
export function renderServiceOptions(select, services) {
  if (!select) return;
  select.replaceChildren(new Option("Select a service", ""));
  services.forEach(service => {
    const option = new Option(`${service.name} — ${Number.isFinite(service.pricePerThousand) ? service.pricePerThousand : "Price unavailable"} / 1K`, service.id);
    option.dataset.min = service.min; option.dataset.max = service.max; option.dataset.category = service.category;
    select.add(option);
  });
}
export function validateServiceQuantity(service, quantity) {
  const n = Number(quantity);
  if (!service) return { valid: false, reason: "Select a service." };
  if (!Number.isInteger(n) || n <= 0) return { valid: false, reason: "Quantity must be a positive whole number." };
  if (n < service.min || n > service.max) return { valid: false, reason: `This service accepts quantities from ${service.min} to ${service.max}.` };
  return { valid: true };
}
export function estimateServiceCost(service, quantity) {
  if (!service || !Number.isFinite(service.pricePerThousand)) return null;
  return Number(quantity) / 1000 * service.pricePerThousand;
}
