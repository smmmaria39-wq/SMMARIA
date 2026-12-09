/**
 * Platform helpers.
 * Platform availability and labels come from the existing backend service
 * catalogue. This module intentionally contains no platform allowlist.
 */
export function normalizePlatformId(value) {
  const normalized = String(value || "").trim().toLowerCase();
  return normalized.replace(/[^a-z0-9_-]/g, "");
}

export function normalizePlatform(item = {}) {
  const id = normalizePlatformId(item.id ?? item.platformId ?? item.platform);
  const name = String(item.name ?? item.platformName ?? item.label ?? id).trim();
  return {
    id,
    name,
    serviceCount: Number(item.serviceCount ?? item.servicesCount ?? 0)
  };
}

/** Basic URL hygiene only. The backend preview endpoint is authoritative. */
export function inspectTargetUrl(value) {
  let url;
  try {
    url = new URL(String(value || "").trim());
  } catch {
    return { valid: false, reason: "Enter a complete target URL including https://." };
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return { valid: false, reason: "Only HTTP and HTTPS links are accepted." };
  }
  if (!url.hostname || url.username || url.password) {
    return { valid: false, reason: "Enter a valid public target URL." };
  }

  return { valid: true, url: url.href };
}
