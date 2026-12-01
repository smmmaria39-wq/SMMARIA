// YouTube utilities
export function generateYouTubeTags(keywords = []) {
    return [...new Set(keywords.map(value => String(value).trim()).filter(Boolean))];
}

export function getYouTubeVideoId(input) {
    try {
        const url = new URL(input);
        if (url.hostname === "youtu.be") return url.pathname.slice(1);
        if (url.searchParams.has("v")) return url.searchParams.get("v");
        const match = url.pathname.match(/\\/(?:embed|shorts)\\/([^/]+)/);
        return match ? match[1] : null;
    } catch {
        return null;
    }
}

export function getYouTubeThumbnail(videoId, quality = "hqdefault") {
    const allowed = ["default", "mqdefault", "hqdefault", "sddefault", "maxresdefault"];
    if (!allowed.includes(quality)) quality = "hqdefault";
    return `https://img.youtube.com/vi/${encodeURIComponent(videoId)}/${quality}.jpg`;
}
