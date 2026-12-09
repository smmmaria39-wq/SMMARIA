
/**
 * Platform definitions and URL validation.
 */

export const PLATFORMS = [
  {
    id: "instagram",
    name: "Instagram",
    hosts: ["instagram.com", "www.instagram.com"],
    services: ["followers", "likes", "views", "comments", "shares"]
  },
  {
    id: "tiktok",
    name: "TikTok",
    hosts: ["tiktok.com", "www.tiktok.com", "vm.tiktok.com", "vt.tiktok.com"],
    services: ["followers", "likes", "views", "shares", "comments"]
  },
  {
    id: "facebook",
    name: "Facebook",
    hosts: ["facebook.com", "www.facebook.com", "fb.watch", "m.facebook.com"],
    services: ["followers", "page_likes", "likes", "views", "shares", "comments"]
  },
  {
    id: "youtube",
    name: "YouTube",
    hosts: ["youtube.com", "www.youtube.com", "youtu.be", "m.youtube.com"],
    services: ["subscribers", "views", "likes", "comments", "shares"]
  },
  {
    id: "telegram",
    name: "Telegram",
    hosts: ["t.me", "telegram.me", "www.t.me"],
    services: ["members", "views", "reactions"]
  },
  {
    id: "x",
    name: "X",
    hosts: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"],
    services: ["followers", "likes", "views", "retweets"]
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    hosts: ["whatsapp.com", "chat.whatsapp.com", "wa.me"],
    services: ["group_members", "channel_followers"]
  }
];

export const SERVICE_TARGET_TYPES = {
  followers: ["profile"],
  subscribers: ["channel"],
  members: ["group", "channel"],
  group_members: ["group"],
  channel_followers: ["channel"],
  page_likes: ["page"],
  likes: ["post", "video"],
  views: ["video"],
  comments: ["post", "video"],
  shares: ["post", "video"],
  retweets: ["post", "video"],
  reactions: ["post", "video"]
};

/**
 * Normalize platform IDs and category names.
 *
 * Examples:
 * TikTok
 * tiktok
 * tiktok_views
 * TikTok Views [Cheapest]
 *
 * All resolve to: tiktok
 */
export function normalizePlatformId(value) {
  const raw = String(value || "").trim().toLowerCase();

  if (!raw) return "";

  const compact = raw
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const aliases = [
    ["instagram", /\binstagram\b|\big\b/],
    ["tiktok", /\btik\s*tok\b/],
    ["facebook", /\bfacebook\b|\bmeta\b/],
    ["youtube", /\byoutube\b|\byt\b/],
    ["telegram", /\btelegram\b/],
    ["whatsapp", /\bwhatsapp\b/],
    ["x", /\btwitter\b|\btwitter\s*\/\s*x\b|^x$/]
  ];

  for (const [id, pattern] of aliases) {
    if (pattern.test(compact)) {
      return id;
    }
  }

  const exact = PLATFORMS.find(item =>
    item.id === compact ||
    item.name.toLowerCase() === compact
  );

  return exact?.id || compact.replace(/\s+/g, "-");
}

/**
 * Get platform by ID, name or category.
 */
export function getPlatform(platformId) {
  const canonicalId = normalizePlatformId(platformId);

  return PLATFORMS.find(
    item => item.id === canonicalId
  ) || null;
}

/**
 * Identify the platform and target type from a URL.
 */
export function classifySocialUrl(value) {
  let url;

  try {
    url = new URL(String(value || "").trim());
  } catch {
    return {
      valid: false,
      reason: "Enter a complete URL including https://."
    };
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    return {
      valid: false,
      reason: "Only HTTP and HTTPS links are accepted."
    };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");

  const platform = PLATFORMS.find(item =>
    item.hosts.some(
      supportedHost => supportedHost.replace(/^www\./, "") === host
    )
  );

  if (!platform) {
    return {
      valid: false,
      reason: "This domain is not in the supported platform list."
    };
  }

  const path = url.pathname.toLowerCase();

  let targetType = "unknown";

  if (platform.id === "tiktok") {
    // Normal TikTok video links.
    if (/\/@[^/]+\/video\/\d+/.test(path)) {
      targetType = "video";
    }

    // TikTok profile links.
    else if (/\/@[^/]+\/?$/.test(path)) {
      targetType = "profile";
    }

    // TikTok shortened links normally redirect to a video.
    else if (
      ["vt.tiktok.com", "vm.tiktok.com"].includes(host) &&
      path.length > 1
    ) {
      targetType = "video";
    }
  }

  if (platform.id === "instagram") {
    if (/\/(p|reel|reels|tv)\//.test(path)) {
      targetType = "post";
    } else if (/^\/[^/]+\/?$/.test(path)) {
      targetType = "profile";
    }
  }

  if (platform.id === "youtube") {
    if (
      /\/(watch|shorts)\b/.test(path) ||
      host === "youtu.be"
    ) {
      targetType = "video";
    } else if (/\/(channel|@|c|user)\//.test(path)) {
      targetType = "channel";
    }
  }

  if (platform.id === "facebook") {
    if (/\/(videos|watch|reel|posts)\b/.test(path)) {
      targetType = "video";
    } else if (/\/groups\//.test(path)) {
      targetType = "group";
    } else if (path.length > 1) {
      targetType = "page";
    }
  }

  if (platform.id === "telegram") {
    if (path.split("/").filter(Boolean).length) {
      targetType = "channel";
    }
  }

  if (platform.id === "x") {
    if (/\/status\/\d+/.test(path)) {
      targetType = "post";
    } else if (/^\/[^/]+\/?$/.test(path)) {
      targetType = "profile";
    }
  }

  if (platform.id === "whatsapp") {
    if (host === "wa.me") {
      targetType = "profile";
    } else if (
      /\/(channel|chat)\//.test(path) ||
      host === "chat.whatsapp.com"
    ) {
      targetType = "group";
    }
  }

  return {
    valid: true,
    url: url.href,
    host,
    platformId: platform.id,
    platformName: platform.name,
    targetType
  };
}

/**
 * Validate selected platform against the target URL.
 */
export function validatePlatformServiceLink({
  platformId,
  service,
  url
}) {
  const result = classifySocialUrl(url);

  if (!result.valid) {
    return result;
  }

  // Normalize the selected platform before comparison.
  const selectedPlatformId = normalizePlatformId(platformId);

  if (
    selectedPlatformId &&
    result.platformId !== selectedPlatformId
  ) {
    return {
      valid: false,
      reason: `This is a ${result.platformName} link, but you selected another platform.`
    };
  }

  const accepted = SERVICE_TARGET_TYPES[service] || [];

  if (
    accepted.length &&
    !accepted.includes(result.targetType)
  ) {
    return {
      valid: false,
      reason: `This service expects ${accepted.join(" or ")} links. The URL appears to be a ${result.targetType} link.`
    };
  }

  if (result.targetType === "unknown") {
    return {
      valid: false,
      reason: "The link format is not recognized. Check the URL or use a supported public link."
    };
  }

  return {
    ...result,
    valid: true
  };
}
