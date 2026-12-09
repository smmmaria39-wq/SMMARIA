/** Platform definitions and conservative URL classification. */
export const PLATFORMS = [
  { id: "instagram", name: "Instagram", hosts: ["instagram.com", "www.instagram.com"], services: ["followers","likes","views","comments","shares"] },
  { id: "tiktok", name: "TikTok", hosts: ["tiktok.com","www.tiktok.com","vm.tiktok.com","vt.tiktok.com"], services: ["followers","likes","views","shares","comments"] },
  { id: "facebook", name: "Facebook", hosts: ["facebook.com","www.facebook.com","fb.watch","m.facebook.com"], services: ["followers","page_likes","likes","views","shares","comments"] },
  { id: "youtube", name: "YouTube", hosts: ["youtube.com","www.youtube.com","youtu.be","m.youtube.com"], services: ["subscribers","views","likes","comments","shares"] },
  { id: "telegram", name: "Telegram", hosts: ["t.me","telegram.me","www.t.me"], services: ["members","views","reactions"] },
  { id: "x", name: "X", hosts: ["x.com","www.x.com","twitter.com","www.twitter.com"], services: ["followers","likes","views","retweets"] },
  { id: "whatsapp", name: "WhatsApp", hosts: ["whatsapp.com","chat.whatsapp.com","wa.me"], services: ["group_members","channel_followers"] }
];

export const SERVICE_TARGET_TYPES = {
  followers: ["profile"], subscribers: ["channel"], members: ["group","channel"], group_members: ["group"],
  channel_followers: ["channel"], page_likes: ["page"], likes: ["post","video"], views: ["video"],
  comments: ["post","video"], shares: ["post","video"], retweets: ["post","video"], reactions: ["post","video"]
};

export function getPlatform(platformId) { return PLATFORMS.find(item => item.id === platformId) || null; }

export function classifySocialUrl(value) {
  let url;
  try { url = new URL(String(value || "").trim()); } catch { return { valid: false, reason: "Enter a complete URL including https://." }; }
  if (!["http:", "https:"].includes(url.protocol)) return { valid: false, reason: "Only HTTP and HTTPS links are accepted." };
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const platform = PLATFORMS.find(item => item.hosts.some(h => h.replace(/^www\./, "") === host));
  if (!platform) return { valid: false, reason: "This domain is not in the supported platform list." };
  const path = url.pathname.toLowerCase();
  let targetType = "unknown";
  if (platform.id === "tiktok") targetType = /\/@[^/]+\/video\/\d+/.test(path) ? "video" : /\/@[^/]+\/?$/.test(path) ? "profile" : "unknown";
  if (platform.id === "instagram") targetType = /\/(p|reel|reels|tv)\//.test(path) ? "post" : /^\/[^/]+\/?$/.test(path) ? "profile" : "unknown";
  if (platform.id === "youtube") targetType = /\/(watch|shorts)\b/.test(path) || host === "youtu.be" ? "video" : /\/(channel|@|c|user)\//.test(path) ? "channel" : "unknown";
  if (platform.id === "facebook") targetType = /\/(videos|watch|reel|posts)\b/.test(path) ? "video" : /\/(groups)\//.test(path) ? "group" : path.length > 1 ? "page" : "unknown";
  if (platform.id === "telegram") targetType = path.split("/").filter(Boolean).length ? "channel" : "unknown";
  if (platform.id === "x") targetType = /\/status\/\d+/.test(path) ? "post" : /^\/[^/]+\/?$/.test(path) ? "profile" : "unknown";
  if (platform.id === "whatsapp") targetType = host === "wa.me" ? "profile" : /\/(channel|chat)\//.test(path) || host === "chat.whatsapp.com" ? "group" : "unknown";
  return { valid: true, url: url.href, host, platformId: platform.id, platformName: platform.name, targetType };
}

export function validatePlatformServiceLink({ platformId, service, url }) {
  const result = classifySocialUrl(url);
  if (!result.valid) return result;
  if (result.platformId !== platformId) return { valid: false, reason: `This is a ${result.platformName} link, but you selected another platform.` };
  const accepted = SERVICE_TARGET_TYPES[service] || [];
  if (accepted.length && !accepted.includes(result.targetType)) {
    return { valid: false, reason: `This service expects ${accepted.join(" or ")} links. The URL appears to be a ${result.targetType} link.` };
  }
  if (result.targetType === "unknown") return { valid: false, reason: "The link format is not recognized. Check the URL or use a supported public link." };
  return { ...result, valid: true };
}
