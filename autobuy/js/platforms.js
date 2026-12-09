
/**
 * SMMARIA AUTO BUY
 * Universal platform detection and URL validation.
 *
 * Responsibilities:
 * 1. Recognize supported social platforms from their domains.
 * 2. Normalize platform IDs, names and service categories.
 * 3. Detect account, video, photo, post, channel and group URLs.
 * 4. Validate URLs against the selected platform and service.
 * 5. Identify shortened URLs that need redirect resolution.
 */

// ======================================================
// 1. SUPPORTED PLATFORMS
// ======================================================

export const PLATFORMS = [
  {
    id: "instagram",
    name: "Instagram",
    hosts: ["instagram.com"],
    services: ["followers", "likes", "views", "comments", "shares"]
  },
  {
    id: "tiktok",
    name: "TikTok",
    hosts: ["tiktok.com"],
    services: ["followers", "likes", "views", "shares", "comments"]
  },
  {
    id: "facebook",
    name: "Facebook",
    hosts: ["facebook.com", "fb.watch"],
    services: ["followers", "page_likes", "likes", "views", "shares", "comments"]
  },
  {
    id: "youtube",
    name: "YouTube",
    hosts: ["youtube.com", "youtu.be"],
    services: ["subscribers", "views", "likes", "comments", "shares"]
  },
  {
    id: "telegram",
    name: "Telegram",
    hosts: ["t.me", "telegram.me"],
    services: ["members", "views", "reactions"]
  },
  {
    id: "x",
    name: "X",
    hosts: ["x.com", "twitter.com"],
    services: ["followers", "likes", "views", "retweets"]
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    hosts: ["whatsapp.com", "wa.me"],
    services: ["group_members", "channel_followers"]
  },
  {
    id: "threads",
    name: "Threads",
    hosts: ["threads.net"],
    services: ["followers", "likes", "views", "replies"]
  },
  {
    id: "snapchat",
    name: "Snapchat",
    hosts: ["snapchat.com"],
    services: ["followers", "views", "subscribers"]
  },
  {
    id: "pinterest",
    name: "Pinterest",
    hosts: ["pinterest.com", "pin.it"],
    services: ["followers", "views", "saves", "clicks"]
  },
  {
    id: "reddit",
    name: "Reddit",
    hosts: ["reddit.com", "redd.it"],
    services: ["followers", "views", "upvotes", "comments"]
  },
  {
    id: "twitch",
    name: "Twitch",
    hosts: ["twitch.tv"],
    services: ["followers", "views", "live_views"]
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    hosts: ["linkedin.com"],
    services: ["followers", "connections", "likes", "views"]
  },
  {
    id: "discord",
    name: "Discord",
    hosts: ["discord.com", "discord.gg"],
    services: ["members", "server_members"]
  },
  {
    id: "spotify",
    name: "Spotify",
    hosts: ["spotify.com", "spotify.link"],
    services: ["followers", "plays", "streams"]
  },
  {
    id: "soundcloud",
    name: "SoundCloud",
    hosts: ["soundcloud.com"],
    services: ["followers", "plays", "likes", "reposts"]
  }
];

// ======================================================
// 2. SERVICE TARGET TYPES
// ======================================================

export const SERVICE_TARGET_TYPES = {
  followers: ["profile"],
  subscribers: ["channel", "profile"],
  members: ["group", "channel"],
  group_members: ["group"],
  server_members: ["group"],
  channel_followers: ["channel"],
  page_likes: ["page"],
  connections: ["profile"],
  likes: ["post", "video"],
  views: ["video"],
  live_views: ["video", "channel"],
  comments: ["post", "video"],
  replies: ["post", "video"],
  shares: ["post", "video"],
  retweets: ["post"],
  reactions: ["post", "video"],
  saves: ["post"],
  clicks: ["post"],
  upvotes: ["post"],
  plays: ["video"],
  streams: ["video"],
  reposts: ["post"]
};

// ======================================================
// 3. PLATFORM NORMALIZATION
// ======================================================

export function normalizePlatformId(value) {
  const raw = String(value || "")
    .trim()
    .toLowerCase();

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
    ["threads", /\bthreads\b/],
    ["snapchat", /\bsnapchat\b|\bsnap\b/],
    ["pinterest", /\bpinterest\b/],
    ["reddit", /\breddit\b/],
    ["twitch", /\btwitch\b/],
    ["linkedin", /\blinkedin\b/],
    ["discord", /\bdiscord\b/],
    ["spotify", /\bspotify\b/],
    ["soundcloud", /\bsoundcloud\b/],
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

// ======================================================
// 4. GET PLATFORM
// ======================================================

export function getPlatform(platformId) {
  const id = normalizePlatformId(platformId);

  return PLATFORMS.find(item => item.id === id) || null;
}

// ======================================================
// 5. DOMAIN RECOGNITION
// ======================================================

export function getPlatformFromHost(hostname) {
  const host = String(hostname || "")
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^www\./, "");

  if (!host) return null;

  for (const platform of PLATFORMS) {
    const matched = platform.hosts.some(domain =>
      host === domain || host.endsWith("." + domain)
    );

    if (matched) return platform;
  }

  return null;
}

// ======================================================
// 6. URL TARGET DETECTION
// ======================================================

function detectTargetType(platformId, host, path, url) {
  const segments = path
    .split("/")
    .filter(Boolean);

  switch (platformId) {

    // --------------------------------------------------
    // TIKTOK
    // --------------------------------------------------

    case "tiktok": {

      // Normal TikTok video URL.
      if (/\/@[^/]+\/video\/\d+/i.test(path)) {
        return "video";
      }

      // TikTok photo/carousel post URL.
      if (/\/@[^/]+\/photo\/\d+/i.test(path)) {
        return "post";
      }

      // Other TikTok content paths.
      if (/\/photo\/\d+/i.test(path)) {
        return "post";
      }

      // TikTok profile URL.
      if (/^\/@[^/]+\/?$/i.test(path)) {
        return "profile";
      }

      // TikTok shortened share URLs.
      // Their final destination may be a video OR photo post.
      // Classify them as content links so views services
      // accepting both types can proceed.
      if (
        host === "vt.tiktok.com" ||
        host === "vm.tiktok.com"
      ) {
        return "post";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // INSTAGRAM
    // --------------------------------------------------

    case "instagram": {

      if (/^\/(p|reel|reels|tv)\//i.test(path)) {
        return "post";
      }

      if (/^\/stories\//i.test(path)) {
        return "post";
      }

      if (
        segments.length === 1 &&
        !["explore", "accounts", "direct"].includes(segments[0])
      ) {
        return "profile";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // YOUTUBE
    // --------------------------------------------------

    case "youtube": {

      if (
        host === "youtu.be" ||
        url.searchParams.has("v") ||
        /^\/(shorts|live|embed)\//i.test(path)
      ) {
        return "video";
      }

      if (
        /^\/(channel|c|user)\//i.test(path) ||
        /^\/@[^/]+\/?$/i.test(path)
      ) {
        return "channel";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // FACEBOOK
    // --------------------------------------------------

    case "facebook": {

      if (
        /^\/(watch|reel|videos)\//i.test(path) ||
        /\/posts\//i.test(path) ||
        /\/videos\//i.test(path)
      ) {
        return "video";
      }

      if (/^\/groups\//i.test(path)) {
        return "group";
      }

      if (/^\/pages\//i.test(path)) {
        return "page";
      }

      if (segments.length === 1) {
        return "page";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // TELEGRAM
    // --------------------------------------------------

    case "telegram": {

      if (
        /^\/joinchat\//i.test(path) ||
        /^\/\+/i.test(path) ||
        url.searchParams.has("start")
      ) {
        return "group";
      }

      if (segments.length >= 1) {
        return "channel";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // X / TWITTER
    // --------------------------------------------------

    case "x": {

      if (/\/status\/\d+/i.test(path)) {
        return "post";
      }

      if (/^\/[^/]+\/?$/i.test(path)) {
        return "profile";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // WHATSAPP
    // --------------------------------------------------

    case "whatsapp": {

      if (host === "wa.me") {
        return "profile";
      }

      if (
        host === "chat.whatsapp.com" ||
        /^\/channel\//i.test(path)
      ) {
        return "group";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // THREADS
    // --------------------------------------------------

    case "threads": {

      if (/\/post\//i.test(path)) {
        return "post";
      }

      if (/^\/@[^/]+\/?$/i.test(path)) {
        return "profile";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // SNAPCHAT
    // --------------------------------------------------

    case "snapchat": {

      if (/\/add\//i.test(path)) {
        return "profile";
      }

      if (/\/spotlight\//i.test(path)) {
        return "video";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // PINTEREST
    // --------------------------------------------------

    case "pinterest": {

      if (/\/pin\/\d+/i.test(path)) {
        return "post";
      }

      if (segments.length >= 2) {
        return "profile";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // REDDIT
    // --------------------------------------------------

    case "reddit": {

      if (/\/comments\//i.test(path)) {
        return "post";
      }

      if (/^\/r\/[^/]+/i.test(path)) {
        return "group";
      }

      if (/^\/user\/[^/]+/i.test(path)) {
        return "profile";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // TWITCH
    // --------------------------------------------------

    case "twitch": {

      if (/\/videos\/\d+/i.test(path)) {
        return "video";
      }

      if (segments.length === 1) {
        return "channel";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // LINKEDIN
    // --------------------------------------------------

    case "linkedin": {

      if (/\/(posts|feed|pulse)\//i.test(path)) {
        return "post";
      }

      if (/\/(in|company)\//i.test(path)) {
        return "profile";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // DISCORD
    // --------------------------------------------------

    case "discord": {

      if (
        /\/(invite|channels)\//i.test(path) ||
        host === "discord.gg"
      ) {
        return "group";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // SPOTIFY
    // --------------------------------------------------

    case "spotify": {

      if (/\/(track|album|playlist|episode|show)\//i.test(path)) {
        return "video";
      }

      if (/\/artist\//i.test(path)) {
        return "profile";
      }

      return "unknown";
    }

    // --------------------------------------------------
    // SOUNDCLOUD
    // --------------------------------------------------

    case "soundcloud": {

      if (segments.length >= 2) {
        return "video";
      }

      if (segments.length === 1) {
        return "profile";
      }

      return "unknown";
    }

    default:
      return "unknown";
  }
}

// ======================================================
// 7. UNIVERSAL URL CLASSIFICATION
// ======================================================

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

  if (url.username || url.password) {
    return {
      valid: false,
      reason: "URLs containing embedded login credentials are not accepted."
    };
  }

  const platform = getPlatformFromHost(url.hostname);

  if (!platform) {
    return {
      valid: false,
      reason: "This platform or domain is not supported."
    };
  }

  const host = url.hostname
    .toLowerCase()
    .replace(/\.$/, "")
    .replace(/^www\./, "");

  let path;

  try {
    path = decodeURIComponent(url.pathname).toLowerCase();
  } catch {
    return {
      valid: false,
      reason: "The URL contains an invalid path."
    };
  }

  const targetType = detectTargetType(
    platform.id,
    host,
    path,
    url
  );

  const needsResolution =
    targetType === "unknown" &&
    (
      host === "vt.tiktok.com" ||
      host === "vm.tiktok.com" ||
      host === "pin.it" ||
      host === "youtu.be" ||
      host === "fb.watch"
    );

  return {
    valid: true,
    url: url.href,
    host,
    platformId: platform.id,
    platformName: platform.name,
    targetType,
    needsResolution,
    message: needsResolution
      ? "Platform recognized. Destination type requires link resolution."
      : null
  };
}

// ======================================================
// 8. SERVICE TYPE DETECTION
// ======================================================

/**
 * Identify the expected target type from a service.
 *
 * TikTok views services accept both:
 * - Video links
 * - Photo-post links
 *
 * Other platforms retain their normal video-view rules.
 */

export function getServiceTargetTypes(service, platformId = "") {
  const values = [];

  if (typeof service === "string" || typeof service === "number") {
    values.push(String(service));
  } else if (service && typeof service === "object") {
    values.push(
      service.type,
      service.serviceType,
      service.name,
      service.category,
      service.description
    );

    if (!platformId) {
      platformId =
        service.platformId ||
        service.platform ||
        service.platformName ||
        "";
    }
  }

  const text = values
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .replace(/[_-]+/g, " ");

  const selectedPlatform = normalizePlatformId(platformId);

  // TikTok video views and general views can target
  // either a video or a photo post.
  if (
    selectedPlatform === "tiktok" &&
    /\b(views?|plays?)\b/.test(text)
  ) {
    return ["video", "post"];
  }

  const rules = [
    [/\b(subscribers?|channel subscribers?)\b/, ["channel", "profile"]],
    [/\b(followers?|following)\b/, ["profile"]],
    [/\b(group members?|server members?|members?)\b/, ["group", "channel"]],
    [/\b(page likes?)\b/, ["page"]],
    [/\b(connections?)\b/, ["profile"]],
    [/\b(video views?|live views?|views?|plays?|streams?)\b/, ["video"]],
    [/\b(comments?|replies|retweets?|reposts?|shares?|saves?|upvotes?|reactions?|likes?)\b/, ["post", "video"]]
  ];

  for (const [pattern, types] of rules) {
    if (pattern.test(text)) {
      return types;
    }
  }

  const normalized = normalizePlatformId(service);

  return SERVICE_TARGET_TYPES[normalized] || [];
}

// ======================================================
// 9. FINAL PLATFORM + SERVICE VALIDATION
// ======================================================

export function validatePlatformServiceLink({
  platformId,
  service,
  url
}) {
  const result = classifySocialUrl(url);

  if (!result.valid) {
    return result;
  }

  const selectedPlatformId = normalizePlatformId(platformId);

  if (
    selectedPlatformId &&
    result.platformId !== selectedPlatformId
  ) {
    return {
      valid: false,
      reason: `This is a ${result.platformName} link, but you selected another platform.`,
      detectedPlatform: result.platformId,
      selectedPlatform: selectedPlatformId
    };
  }

  // TikTok shortened URLs can represent either videos
  // or photo posts. The frontend accepts them as content
  // links, while backend resolution can verify the final URL.
  if (result.needsResolution) {
    return {
      ...result,
      valid: false,
      needsResolution: true,
      reason: "Platform recognized. Resolve the shortened link to identify its destination."
    };
  }

  if (result.targetType === "unknown") {
    return {
      ...result,
      valid: false,
      reason: "The platform is recognized, but this URL does not match a supported account, video, post, channel or group format."
    };
  }

  const acceptedTypes = getServiceTargetTypes(
    service,
    selectedPlatformId
  );

  if (
    acceptedTypes.length &&
    !acceptedTypes.includes(result.targetType)
  ) {
    return {
      ...result,
      valid: false,
      reason: `This service requires a ${acceptedTypes.join(" or ")} link, but the URL appears to be a ${result.targetType} link.`
    };
  }

  return {
    ...result,
    valid: true,
    reason: null,
    acceptedTargetTypes: acceptedTypes
  };
}
