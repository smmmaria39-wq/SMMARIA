import { inspectTargetUrl, normalizePlatformId } from "./platforms.js";

/**
 * Perform only generic URL checks in the browser. Platform/domain matching is
 * delegated to the existing backend POST /preview endpoint so the frontend
 * does not maintain a separate hardcoded platform or hostname allowlist.
 */
export async function validateTarget({ platformId, url }) {
  const selectedPlatform = normalizePlatformId(platformId);
  if (!selectedPlatform) {
    return { valid: false, reason: "Select a platform before validating the target link." };
  }

  const inspected = inspectTargetUrl(url);
  if (!inspected.valid) return inspected;

  return {
    valid: true,
    platformId: selectedPlatform,
    url: inspected.url
  };
}
