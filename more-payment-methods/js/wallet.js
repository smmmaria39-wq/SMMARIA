
import { api } from "../../assets/utils/api.js";
import { getAuthToken } from "./auth.js";

const money = value =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(Number(value) || 0);

const escapeHtml = value =>
  String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

function responseData(response) {
  return response?.data ?? response ?? {};
}

function getTransactions(walletData, paymentsResponse) {
  if (Array.isArray(walletData?.transactions)) {
    return walletData.transactions;
  }

  const payments = responseData(paymentsResponse);

  if (Array.isArray(payments)) return payments;
  if (Array.isArray(payments?.payments)) return payments.payments;
  if (Array.isArray(payments?.transactions)) return payments.transactions;
  if (Array.isArray(payments?.data)) return payments.data;

  return [];
}

export async function loadWallet() {
  if (!getAuthToken()) {
    throw new Error("Not signed in.");
  }

  // Use the same API helper as the main SMMARIA frontend.
  const [
    profileResult,
    walletResult,
    paymentsResult
  ] = await Promise.allSettled([
    api.getMe(),
    api.getWallet(),
    api.getPayments()
  ]);

  const profile = profileResult.status === "fulfilled"
    ? responseData(profileResult.value)
    : {};

  const wallet = walletResult.status === "fulfilled"
    ? responseData(walletResult.value)
    : {};

  const balance =
    wallet.balance ??
    wallet.walletBalance ??
    wallet.availableBalance ??
    profile.balance ??
    profile.walletBalance ??
    profile.availableBalance;

  const name =
    profile.name ||
    profile.fullName ||
    profile.username ||
    wallet.user?.name ||
    wallet.user?.username ||
    "SMMARIA User";

  const email =
    profile.email ||
    wallet.user?.email ||
    "";

  const nameElement = document.getElementById("userName");
  const emailElement = document.getElementById("userEmail");
  const avatarElement = document.getElementById("userAvatar");
  const balanceElement = document.getElementById("walletBalance");

  if (nameElement) {
    nameElement.textContent = name;
  }

  if (emailElement) {
    emailElement.textContent = email;
  }

  if (avatarElement) {
    avatarElement.textContent =
      name.trim().charAt(0).toUpperCase();
  }

  if (balanceElement) {
    balanceElement.textContent =
      balance !== undefined &&
      balance !== null &&
      Number.isFinite(Number(balance))
        ? money(balance)
        : "Unavailable";
  }

  const transactions = getTransactions(
    wallet,
    paymentsResult.status === "fulfilled"
      ? paymentsResult.value
      : null
  );

  renderTransactions(transactions);

  // A history endpoint failure should not prevent
  // a successfully retrieved balance from displaying.
  if (
    walletResult.status === "rejected" &&
    profileResult.status === "rejected"
  ) {
    throw walletResult.reason ||
      profileResult.reason ||
      new Error("Unable to load your SMMARIA wallet.");
  }

  if (
    balance === undefined ||
    balance === null ||
    !Number.isFinite(Number(balance))
  ) {
    throw new Error(
      walletResult.status === "rejected"
        ? walletResult.reason?.message ||
          "Unable to retrieve wallet balance."
        : "The wallet response did not include a balance."
    );
  }

  if (
    paymentsResult.status === "rejected" &&
    !Array.isArray(wallet.transactions)
  ) {
    renderTransactionError(
      paymentsResult.reason?.message ||
      "Unable to load recent transactions."
    );
  }

  return {
    ...wallet,
    balance: Number(balance),
    user: profile
  };
}

function renderTransactions(items) {
  const element = document.getElementById("transactionList");

  if (!element) return;

  if (!Array.isArray(items) || items.length === 0) {
    element.innerHTML =
      '<p class="empty">No recent transactions found.</p>';
    return;
  }

  element.innerHTML = items.slice(0, 8).map(item => {
    const status = String(
      item.status || "pending"
    ).toLowerCase();

    const rawDate =
      item.createdAt ||
      item.date ||
      item.timestamp;

    const date = rawDate
      ? new Date(
          typeof rawDate === "number" && rawDate < 1e12
            ? rawDate * 1000
            : rawDate
        ).toLocaleString()
      : "Date unavailable";

    const amount =
      item.amount ??
      item.amountUSD ??
      item.totalCreditUSD ??
      item.totalCredit ??
      0;

    return `
      <article class="transaction">
        <div>
          <b>${escapeHtml(
            item.description ||
            item.method ||
            item.gateway ||
            item.type ||
            "Wallet transaction"
          )}</b>
          <small>${escapeHtml(date)}</small>
        </div>

        <div class="tx-right">
          <b>${money(amount)}</b>
          <small class="status-${escapeHtml(status)}">
            ${escapeHtml(status)}
          </small>
        </div>
      </article>
    `;
  }).join("");
}

function renderTransactionError(message) {
  const element = document.getElementById("transactionList");

  if (!element) return;

  element.innerHTML =
    `<p class="empty error">${escapeHtml(message)}</p>`;
}

export function showWalletError(error) {
  const balanceElement =
    document.getElementById("walletBalance");

  if (balanceElement) {
    balanceElement.textContent = "Unavailable";
  }

  renderTransactionError(
    error?.message || "Unable to load wallet."
  );

  console.error("[SMMARIA wallet]", error);
}
