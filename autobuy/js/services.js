import { api } from "./api.js";
import { CONFIG, money } from "./config.js";

let cachedServices = [];
let lastLoaded = 0;
let cachedPlatforms = [];
let platformsLoadedAt = 0;

const PLATFORM_ALIASES = {
  twitter: "x",
  "x (twitter)": "x",
  "twitter / x": "x",
  yt: "youtube"
};

const KNOWN_PLATFORMS = [
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["facebook", "Facebook"],
  ["youtube", "YouTube"],
  ["telegram", "Telegram"],
  ["whatsapp", "WhatsApp"],
  ["twitter", "X"],
  ["x", "X"],
  ["twitch", "Twitch"],
  ["spotify", "Spotify"],
  ["soundcloud", "SoundCloud"],
  ["linkedin", "LinkedIn"],
  ["pinterest", "Pinterest"],
  ["reddit", "Reddit"],
  ["website", "Website Traffic"]
];

function normalizePlatform(value) {
  const normalized = String(value || "").trim().toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
  return PLATFORM_ALIASES[normalized] || normalized.replace(/\s+/g, "-");
}

function platformFromFields(item = {}) {
  const explicit = item.platformId ?? item.platform ?? item.platformName ??
    item.socialPlatform ?? item.network;
  if (explicit) {
    const raw = String(explicit).trim();
    const known = KNOWN_PLATFORMS.find(([id, name]) =>
      raw.toLowerCase() === id || raw.toLowerCase() === name.toLowerCase()
    );
    if (known) return { id: known[0] === "twitter" ? "x" : known[0], name: known[1] };
    return { id: normalizePlatform(raw), name: raw };
  }

  // The main SMMARIA catalogue commonly stores the platform inside category,
  // e.g. "Instagram Followers" or "TikTok Views".
  const searchable = [
    item.category, item.name, item.serviceName, item.title, item.description
  ].filter(Boolean).join(" ").toLowerCase();

  const match = KNOWN_PLATFORMS.find(([id, name]) => {
    const needle = id === "x" ? /\bx\b|twitter/ : new RegExp(`\\b${id}\\b`);
    return needle.test(searchable) || searchable.includes(name.toLowerCase());
  });

  if (match) {
    return { id: match[0] === "twitter" ? "x" : match[0], name: match[1] };
  }

  const category = String(item.category || "").trim();
  if (category) return { id: normalizePlatform(category), name: category };
  return { id: "other", name: "Other services" };
}

function normalizeService(item = {}) {
  const status = String(item.status ?? "").trim().toLowerCase();
  const active = status
    ? !["inactive", "disabled", "paused", "deleted", "pending", "rejected"].includes(status)
    : item.active !== false && item.isActive !== false;

  const rawPrice = item.sellingPrice ?? item.pricePerThousand ??
    item.rate ?? item.price ?? item.amount;
  const price = rawPrice === null || rawPrice === undefined || rawPrice === ""
    ? NaN
    : Number(rawPrice);
  const platform = platformFromFields(item);

  return {
    ...item,
    id: String(item.id ?? item.serviceId ?? item.service_id ?? ""),
    serviceId: String(item.serviceId ?? item.id ?? item.service_id ?? ""),
    name: String(item.name ?? item.serviceName ?? item.title ?? "Unnamed service"),
    description: String(item.description ?? item.details ?? item.note ?? ""),
    platform: platform.name,
    platformId: platform.id,
    platformName: platform.name,
    type: String(item.type ?? item.serviceType ?? ""),
    category: String(item.category ?? ""),
    sellingPrice: price,
    pricePerThousand: price,
    currency: String(item.currency || CONFIG.currency),
    min: Number(item.min ?? item.minimum ?? item.minQuantity ?? 0),
    max: Number(item.max ?? item.maximum ?? item.maxQuantity ?? 0),
    refill: item.refill ?? item.refillDays ?? null,
    active,
    status: status || (active ? "active" : "inactive")
  };
}

async function fetchCatalogue({ force = false } = {}) {
  const fresh = cachedServices.length > 0 && Date.now() - lastLoaded < 60000;
  if (!force && fresh) return [...cachedServices];

  const response = await api.get(CONFIG.endpoints.services);
  const list = Array.isArray(response)
    ? response
    : response?.services ?? response?.items ?? response?.results;

  if (!Array.isArray(list)) {
    throw new Error("The Auto Buy backend returned an invalid service catalogue.");
  }

  cachedServices = list
    .map(normalizeService)
    .filter(service => service.id && service.active);
  lastLoaded = Date.now();
  return [...cachedServices];
}

function derivePlatforms(services) {
  const grouped = new Map();
  services.forEach(service => {
    const id = normalizePlatform(service.platformId);
    if (!id) return;
    const current = grouped.get(id) || {
      id,
      name: service.platformName || service.platform || id,
      serviceCount: 0
    };
    current.serviceCount += 1;
    grouped.set(id, current);
  });
  return [...grouped.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function loadPlatforms({ force = false } = {}) {
  const fresh = cachedPlatforms.length > 0 && Date.now() - platformsLoadedAt < 60000;
  if (!force && fresh) return [...cachedPlatforms];

  // Build the list from the actual catalogue as well as the platform endpoint.
  // This prevents a stale/incomplete platform endpoint from hiding services.
  const [platformResponse, services] = await Promise.all([
    api.get(CONFIG.endpoints.platforms).catch(() => null),
    fetchCatalogue({ force })
  ]);

  const platformList = Array.isArray(platformResponse)
    ? platformResponse
    : platformResponse?.platforms ?? [];
  const merged = new Map();

  platformList.forEach(item => {
    if (!item) return;
    const rawId = item.id ?? item.platformId ?? item.slug ?? item.name;
    const rawName = item.name ?? item.platformName ?? item.label ?? rawId;
    if (!rawId || !rawName) return;
    const id = normalizePlatform(rawId);
    merged.set(id, {
      id,
      name: String(rawName),
      serviceCount: Number(item.serviceCount || item.count || 0)
    });
  });

  // Catalogue-derived entries fill missing platforms and correct zero/stale counts.
  derivePlatforms(services).forEach(platform => {
    const existing = merged.get(platform.id);
    merged.set(platform.id, {
      ...platform,
      ...(existing || {}),
      serviceCount: platform.serviceCount,
      name: existing?.name || platform.name
    });
  });

  cachedPlatforms = [...merged.values()].filter(item => item.id && item.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  platformsLoadedAt = Date.now();
  return [...cachedPlatforms];
}

export async function loadServices({ force = false, platformId = "" } = {}) {
  const services = await fetchCatalogue({ force });
  const selectedPlatform = normalizePlatform(platformId);
  return selectedPlatform
    ? services.filter(service => normalizePlatform(service.platformId) === selectedPlatform)
    : [...services];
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
      ? `${money(service.sellingPrice, service.currency)} / 1K`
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
