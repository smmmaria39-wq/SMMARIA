// Social Tools favorites (browser-local for this starter version)
const STORAGE_KEY = "smmaria_socialtools_favorites";

function readFavorites() {
    try {
        const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        return Array.isArray(value) ? value : [];
    } catch {
        return [];
    }
}

function saveFavorites(items) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

export const getSocialFavorites = () => readFavorites();
export const isSocialFavorite = id => readFavorites().includes(id);

export function toggleSocialFavorite(id) {
    const favorites = readFavorites();
    const index = favorites.indexOf(id);
    if (index >= 0) favorites.splice(index, 1);
    else favorites.push(id);
    saveFavorites(favorites);
    document.dispatchEvent(new CustomEvent("socialtools:favorites-updated", {
        detail: { favorites }
    }));
    return favorites;
}

export function initializeSocialFavorites() {
    document.addEventListener("click", event => {
        const button = event.target.closest("[data-favorite-tool]");
        if (!button) return;
        const id = button.dataset.favoriteTool;
        const favorites = toggleSocialFavorite(id);
        const active = favorites.includes(id);
        button.classList.toggle("active", active);
        button.setAttribute("aria-pressed", String(active));
    });
}
