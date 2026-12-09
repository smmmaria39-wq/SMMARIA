import { validatePlatformServiceLink } from "./platforms.js";

/**
 * The Auto Buy backend does not expose a separate /links/validate route.
 * Perform strict format/platform checks in the browser, then use POST /preview
 * as the backend's authoritative platform/URL validation.
 */
export async function validateTarget({ platformId, service = "", url }) {
  return validatePlatformServiceLink({
    platformId,
    service,
    url
  });
}
