// Social Tools navigation, search and category filtering
import { getAllSocialTools } from "./social-registry.js";

export function initializeSocialNavigation() {
    const searchInput = document.querySelector("[data-social-search]");
    const categoryButtons = document.querySelectorAll("[data-social-category]");

    searchInput?.addEventListener("input", () => {
        filterSocialTools({ search: searchInput.value });
    });

    categoryButtons.forEach(button => {
        button.addEventListener("click", () => {
            categoryButtons.forEach(item => item.classList.remove("active"));
            button.classList.add("active");
            filterSocialTools({
                category: button.dataset.socialCategory,
                search: searchInput?.value || ""
            });
        });
    });

    document.addEventListener("click", event => {
        const launchButton = event.target.closest("[data-open-tool]");
        if (launchButton) openSocialTool(launchButton.dataset.openTool);
    });
}

export function filterSocialTools({ category = "all", search = "" } = {}) {
    const term = search.trim().toLowerCase();
    const tools = getAllSocialTools().filter(tool => {
        const categoryMatch = category === "all" || tool.category === category;
        const searchMatch = !term ||
            tool.name.toLowerCase().includes(term) ||
            tool.description.toLowerCase().includes(term);
        return categoryMatch && searchMatch;
    });
    document.dispatchEvent(new CustomEvent("socialtools:filtered", {
        detail: { tools }
    }));
    return tools;
}

export function openSocialTool(toolId) {
    document.dispatchEvent(new CustomEvent("socialtools:open", {
        detail: { toolId }
    }));
}
