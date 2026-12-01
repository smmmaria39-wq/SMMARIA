// X / Twitter utilities
export function formatTwitterPost(text, maxLength = 280) {
    return String(text).trim().slice(0, maxLength);
}

export const countTwitterCharacters = text => [...String(text)].length;

export function generateTwitterHashtags(keywords = []) {
    return keywords.map(word => String(word).trim().replace(/^#/, "").replace(/\\s+/g, ""))
        .filter(Boolean).map(word => `#${word}`);
}

export function generateTwitterShareLink(text, url = "") {
    const params = new URLSearchParams({ text: String(text) });
    if (url) params.set("url", String(url));
    return `https://twitter.com/intent/tweet?${params.toString()}`;
}
