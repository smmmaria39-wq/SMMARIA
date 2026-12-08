import { api } from "./api.js";
import { CONFIG, money } from "./config.js";

let walletSnapshot = null;
export async function loadWallet() {
  const result = await api.get(CONFIG.endpoints.wallet);
  walletSnapshot = result?.wallet || result;
  renderWallet(walletSnapshot);
  return walletSnapshot;
}
export function getWalletSnapshot() { return walletSnapshot ? { ...walletSnapshot } : null; }
export function renderWallet(wallet, root = document.querySelector("[data-ab-wallet]")) {
  if (!root || !wallet) return;
  root.replaceChildren();
  const balance = document.createElement("strong"); balance.textContent = money(wallet.balance ?? wallet.availableBalance ?? 0);
  const label = document.createElement("span"); label.className = "ab-muted"; label.textContent = "Available SMMARIA wallet balance";
  const spent = document.createElement("div"); spent.className = "ab-help"; spent.textContent = `Auto Buy spending: ${money(wallet.autoBuySpent ?? wallet.periodSpent ?? 0)}`;
  root.append(balance,label,spent);
}
