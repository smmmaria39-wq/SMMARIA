// Facebook utilities
export function formatFacebookPost(text, maxLength = 63206) {
    return String(text).trim().slice(0, maxLength);
}

export function generateFacebookHashtags(keywords = []) {
    return keywords.map(word => String(word).trim().replace(/^#/, "").replace(/\\s+/g, ""))
        .filter(Boolean).map(word => `#${word}`);
}

export function calculateFacebookEngagement({ reactions = 0, comments = 0, shares = 0, reach = 0 }) {
    const totalReach = Number(reach);
    if (totalReach <= 0) throw new Error("Reach must be greater than zero.");
    return ((Number(reactions) + Number(comments) + Number(shares)) / totalReach) * 100;
}
