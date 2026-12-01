// TikTok utilities
export function estimateTikTokEarnings({ views = 0, estimatedRatePerThousand = 0 }) {
    return (Math.max(0, Number(views)) / 1000) *
        Math.max(0, Number(estimatedRatePerThousand));
}

export function formatTikTokCaption(text, maxLength = 2200) {
    return String(text).trim().slice(0, maxLength);
}

export function generateTikTokHashtags(keywords = []) {
    return keywords.map(word => String(word).trim().replace(/^#/, "").replace(/\\s+/g, ""))
        .filter(Boolean).map(word => `#${word}`);
}
