
// assets/modules/buy-account.js

import { api } from '../utils/api.js';
import { createAccountCard } from '../components/account-card.js';
import { showPurchaseModal } from '../components/account-purchase-modal.js';

async function initBuyAccountPage() {
    const categoriesGrid = document.getElementById('categoriesGrid');
    const accountsGrid = document.getElementById('accountsGrid');
    const marketplaceFilters = document.getElementById('marketplaceFilters');

    let currentBalance = 0;
    let allAccounts = [];

    // --- Load Announcements ---
    async function loadNewAccountAnnouncements() {
        const scrollContainer = document.getElementById('announcementScrollContainer');
        if (!scrollContainer) return;

        try {
            const res = await api.getAccounts();
            const accounts = res.data || [];
            const sevenDaysAgo = Date.now() - (7 * 24 * 60 * 60 * 1000);

            const newAccounts = accounts.filter(acc =>
                acc.createdAt && acc.createdAt > sevenDaysAgo
            );

            if (newAccounts.length > 0) {
                const platforms = [...new Set(newAccounts.map(a => a.platform))];

                const newAccountsBanner = `
                    <div style="display:flex;align-items:center;gap:10px;flex-shrink:0;background:rgba(244,179,66,0.15);padding:6px 14px;border-radius:20px;border:1px solid var(--color-gold);">
                        <span style="color:var(--color-gold);font-weight:700;font-size:13px;">🚀 New Accounts Added!</span>
                        <span style="color:var(--text-secondary);font-size:13px;">${platforms.join(', ')}</span>
                    </div>
                    <a href="#accountsGrid" class="btn btn--primary btn--sm" style="flex-shrink:0;padding:5px 15px;height:auto;line-height:1.4;text-decoration:none;">
                        Buy Account
                    </a>
                `;

                scrollContainer.innerHTML += newAccountsBanner;
            }
        } catch (err) {
            console.error('Failed to load new account announcements', err);
        }
    }

    loadNewAccountAnnouncements();

    // 1. Fetch Wallet Balance
    try {
        const walletRes = await api.getWallet();
        currentBalance = walletRes.data.balance || 0;

        if (window.updateNavbarBalance) {
            window.updateNavbarBalance(currentBalance);
        }
    } catch (err) {
        console.error('Failed to fetch wallet balance', err);
    }

    // 2. Load Categories
    try {
        if (categoriesGrid) {
            const categoriesRes = await api.getAccountCategories();
            const categories = categoriesRes.data || [];

            categoriesGrid.innerHTML = '';

            if (categories.length === 0) {
                categoriesGrid.innerHTML = '<p>No categories available at the moment.</p>';
            } else {
                categories.forEach(cat => {
                    const catEl = document.createElement('div');
                    catEl.className = 'category-card card';
                    catEl.setAttribute('data-category-id', cat.categoryId);

                    const icon = document.createElement('div');
                    icon.className = 'category-card__icon';
                    icon.textContent = '📱';

                    const name = document.createElement('div');
                    name.className = 'category-card__name';
                    name.textContent = cat.name || '';

                    const count = document.createElement('div');
                    count.className = 'category-card__count';
                    count.textContent = `${cat.availableCount || 0} available`;

                    const stock = document.createElement('span');
                    const stockStatus = cat.stockStatus || 'Available';
                    stock.className = `stock-badge stock-badge--${stockStatus.toLowerCase().replace(' ', '')}`;
                    stock.textContent = stockStatus;

                    catEl.append(icon, name, count, stock);
                    categoriesGrid.appendChild(catEl);
                });
            }
        }
    } catch (err) {
        if (categoriesGrid) {
            categoriesGrid.innerHTML = '<p class="text-danger">Failed to load categories.</p>';
        }
    }

    // 3. Create Search Bar
    let searchInput = document.getElementById('accountSearchInput');

    if (!searchInput) {
        const searchContainer = marketplaceFilters || document.createElement('div');

        if (!marketplaceFilters && accountsGrid) {
            accountsGrid.parentNode.insertBefore(searchContainer, accountsGrid);
        }

        searchContainer.innerHTML = `
            <div class="account-search" style="width:100%;max-width:600px;margin:0 auto 20px;">
                <input
                    type="search"
                    id="accountSearchInput"
                    placeholder="Search accounts by platform, username, region..."
                    aria-label="Search available accounts"
                    style="width:100%;box-sizing:border-box;padding:13px 16px;border:1px solid var(--border-color, #ddd);border-radius:8px;font:inherit;outline:none;"
                >
            </div>
        `;

        searchInput = searchContainer.querySelector('#accountSearchInput');
    }

    // 4. Render Accounts
    function renderAccounts(accounts) {
        if (!accountsGrid) return;

        accountsGrid.innerHTML = '';

        if (accounts.length === 0) {
            accountsGrid.innerHTML = '<p>No accounts found. Try another search.</p>';
            return;
        }

        accounts.forEach(acc => {
            // Preserve account data while making region and image fields available.
            const accountForCard = {
                ...acc,
                region: acc.region || acc.country || '',
                imageUrl: acc.imageUrl || acc.imageURL || acc.image || '',
                description: acc.description || ''
            };

            const card = createAccountCard(accountForCard, selectedAccount => {
                showPurchaseModal(selectedAccount, currentBalance, async accountId => {
                    try {
                        const purchaseRes = await api.purchaseAccount(accountId);

                        // Read the purchased account description from the response,
                        // falling back to the account selected before purchase.
                        const purchasedAccount =
                            purchaseRes?.data?.account ||
                            purchaseRes?.data ||
                            selectedAccount;

                        const description =
                            purchasedAccount?.description ||
                            selectedAccount.description ||
                            'No additional account description was provided.';

                        alert(
                            `Purchase Successful!\n\n` +
                            `Check your email/My Accounts for credentials.\n\n` +
                            `Account Description:\n${description}`
                        );

                        // Deduct from local balance state and refresh UI.
                        currentBalance -= selectedAccount.price;

                        if (window.updateNavbarBalance) {
                            window.updateNavbarBalance(currentBalance);
                        }

                        await loadAccounts();
                    } catch (err) {
                        alert(`Purchase Failed: ${err.message}`);
                    }
                });
            });

            accountsGrid.appendChild(card);
        });
    }

    // 5. Fetch Accounts
    async function loadAccounts() {
        if (!accountsGrid) return;

        accountsGrid.innerHTML = '<div class="account-skeleton card">Loading accounts...</div>';

        try {
            const accountsRes = await api.getAccounts();
            allAccounts = accountsRes.data || [];

            renderAccounts(allAccounts);
        } catch (err) {
            accountsGrid.innerHTML = '<p class="text-danger">Failed to load accounts.</p>';
            console.error('Failed to load accounts', err);
        }
    }

    // 6. Search Accounts
    if (searchInput) {
        searchInput.addEventListener('input', () => {
            const query = searchInput.value.trim().toLowerCase();

            if (!query) {
                renderAccounts(allAccounts);
                return;
            }

            const matchingAccounts = allAccounts.filter(acc => {
                const searchableFields = [
                    acc.platform,
                    acc.username,
                    acc.country,
                    acc.region,
                    acc.niche,
                    acc.accountType,
                    acc.accountAge,
                    acc.followers,
                    acc.description
                ];

                return searchableFields.some(value =>
                    String(value || '').toLowerCase().includes(query)
                );
            });

            renderAccounts(matchingAccounts);
        });
    }

    // Initial Load
    await loadAccounts();
}

export default initBuyAccountPage;
