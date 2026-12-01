// Instagram utilities
export function calculateInstagramEngagement({ likes = 0, comments = 0, followers = 0 }) {
    const totalFollowers = Number(followers);
    if (totalFollowers <= 0) throw new Error("Follower count must be greater than zero.");
    return ((Number(likes) + Number(comments)) / totalFollowers) * 100;
}

export function formatInstagramBio(text) {
    return String(text).replace(/\\s*\\n\\s*/g, "\\n").trim();
}

export function generateInstagramHashtags(keywords = []) {
    return keywords.map(word => String(word).trim().replace(/^#/, "").replace(/\\s+/g, ""))
        .filter(Boolean).map(word => `#${word}`);
}
