// Telegram utilities
export function generateTelegramLink(username) {
    const clean = String(username).trim().replace(/^@/, "");
    if (!/^[a-zA-Z0-9_]{5,32}$/.test(clean)) {
        throw new Error("Enter a valid Telegram username.");
    }
    return `https://t.me/${clean}`;
}

export const formatTelegramMessage = text => String(text).trim();
export const countTelegramCharacters = text => [...String(text)].length;
