
// assets/components/account-filters.js

export function renderAccountFilters(container, categories = [], onApply) {
    if (!container) return;

    container.innerHTML = `
        <div class="account-search" style="width:100%;max-width:600px;margin:0 auto 20px;">
            <input
                type="search"
                id="accountSearchInput"
                class="form-input"
                placeholder="Search accounts by platform, username or region..."
                aria-label="Search accounts"
                autocomplete="off"
                style="width:100%;box-sizing:border-box;"
            >
        </div>
    `;

    const searchInput = container.querySelector('#accountSearchInput');

    if (searchInput && typeof onApply === 'function') {
        searchInput.addEventListener('input', () => {
            onApply({
                search: searchInput.value.trim()
            });
        });
    }
}
