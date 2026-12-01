// Universal Social Tools utilities
export const countCharacters = text => [...String(text)].length;

export function countWords(text) {
    const value = String(text).trim();
    return value ? value.split(/\\s+/).length : 0;
}

export const formatNumber = number => Number(number).toLocaleString();

export function calculatePercentage(value, total) {
    if (Number(total) <= 0) return 0;
    return (Number(value) / Number(total)) * 100;
}

export function generateRandomId(length = 12) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

export function copyText(text) {
    if (!navigator.clipboard) return Promise.reject(new Error("Clipboard access is not supported."));
    return navigator.clipboard.writeText(String(text));
}

export function downloadTextFile(filename, content) {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
}

export function debounce(callback, delay = 300) {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => callback(...args), delay);
    };
}

export function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
    })[character]);
}
