import { api } from "./api.js";
import { CONFIG } from "./config.js";
import { validatePlatformServiceLink } from "./platforms.js";

export async function validateTarget({ platformId, service, url }) {
  const local = validatePlatformServiceLink({ platformId, service, url });
  if (!local.valid) return local;
  const remote = await api.post(CONFIG.endpoints.validateLink, { platformId, service, url: local.url, targetType: local.targetType });
  if (remote?.valid === false) return { ...local, ...remote, valid: false };
  return { ...local, ...(remote || {}), valid: true };
}
