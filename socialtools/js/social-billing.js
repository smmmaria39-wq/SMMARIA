// SMMARIA Social Tools billing
// 1,000 tokens = USD $1.00; one-time welcome reward = 500 tokens.
// The backend must enforce rewards, pricing, wallet deductions and token usage.
import { socialApiGet, socialApiPost } from "./social-api.js";

export const TOKENS_PER_DOLLAR = 1000;
export const WELCOME_REWARD = 500;

let billingData = {
    tokenBalance: 0,
    totalUsed: 0,
    totalPurchased: 0,
    rewardReceived: false
};

export function getBillingData() {
    return { ...billingData };
}

export async function loadSocialBilling() {
    const response = await socialApiGet("/api/social-tools/billing");
    billingData = { ...billingData, ...(response.billing || {}) };
    updateBillingDisplay();
    return getBillingData();
}

export function calculateTokenPrice(tokens) {
    return Number(tokens) / TOKENS_PER_DOLLAR;
}

export async function purchaseSocialTokens(tokens) {
    const amount = Number(tokens);
    if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error("Enter a valid token amount.");
    }
    return socialApiPost("/api/social-tools/billing/purchase", { tokens: amount });
}

export function loadSocialInvoices() {
    return socialApiGet("/api/social-tools/billing/invoices");
}

export function updateBillingDisplay() {
    const balance = document.querySelector("[data-social-token-balance]");
    const used = document.querySelector("[data-social-token-used]");
    if (balance) balance.textContent = Number(billingData.tokenBalance).toLocaleString();
    if (used) used.textContent = Number(billingData.totalUsed).toLocaleString();
}

export function initializeSocialBilling() {
    document.querySelector('[data-action="refresh-billing"]')
        ?.addEventListener("click", () => {
            loadSocialBilling().catch(error => console.error("Billing error:", error));
        });
    loadSocialBilling().catch(error => {
        console.warn("Social billing is not available yet:", error.message);
    });
}
