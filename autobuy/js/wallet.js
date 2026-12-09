import { api } from "./api.js";
import { CONFIG, money } from "./config.js";

let walletSnapshot = null;

function walletRoot() {
  return document.querySelector("[data-ab-wallet]");
}

function renderWalletMessage(message, state = "muted", root = walletRoot()) {
  if (!root) return;
  root.replaceChildren();
  const text = document.createElement("span");
  text.className = state === "error" ? "ab-message error" : "ab-muted";
  text.textContent = message;
  root.append(text);
}

export async function loadWallet() {
  const root = walletRoot();
  renderWalletMessage("Loading your SMMARIA wallet…", "muted", root);

  try {
    const result = await api.get(CONFIG.endpoints.wallet);
    // Current backend contract: { success: true, balance: number, currency: "USD" }.
    const wallet = result?.wallet ?? result;
    const balance = typeof wallet === "number" ? wallet : Number(wallet?.balance ?? wallet?.availableBalance);

    if (!Number.isFinite(balance)) {
      throw new Error("The wallet endpoint returned an invalid balance.");
    }

    walletSnapshot = {
      ...(wallet && typeof wallet === "object" ? wallet : {}),
      balance,
      currency: wallet?.currency || CONFIG.currency
    };
    renderWallet(walletSnapshot, root);
    return { ...walletSnapshot };
  } catch (error) {
    renderWalletMessage(error?.message || "Unable to load your wallet balance.", "error", root);
    throw error;
  }
}

export function getWalletSnapshot() {
  return walletSnapshot ? { ...walletSnapshot } : null;
}

export function renderWallet(wallet, root = walletRoot()) {
  if (!root) return;
  if (!wallet) {
    renderWalletMessage("Wallet balance is not available.", "muted", root);
    return;
  }

  const balanceValue = typeof wallet === "number"
    ? wallet
    : Number(wallet.balance ?? wallet.availableBalance);
  if (!Number.isFinite(balanceValue)) {
    renderWalletMessage("The wallet endpoint returned an invalid balance.", "error", root);
    return;
  }

  root.replaceChildren();
  const balance = document.createElement("strong");
  balance.textContent = money(balanceValue, wallet.currency || CONFIG.currency);
  const label = document.createElement("span");
  label.className = "ab-muted";
  label.textContent = "Available SMMARIA wallet balance";
  const spentValue = Number(wallet.autoBuySpent ?? wallet.periodSpent ?? 0);
  const spent = document.createElement("div");
  spent.className = "ab-help";
  spent.textContent = `Auto Buy spending: ${money(Number.isFinite(spentValue) ? spentValue : 0, wallet.currency || CONFIG.currency)}`;
  root.append(balance, label, spent);
}
