import { CONFIG } from "./config.js";
import { requireAuthentication } from "./auth.js";
import { loadWallet, showWalletError } from "./wallet.js";
import {
  PAYMENT_METHODS,
  getMethodById,
  renderMethodList
} from "./payment-methods.js";
import { createInfinitePayPayment } from "./infinitepay.js";

const $ = id => document.getElementById(id);
let selectedMethod = null;
let isSubmitting = false;

function message(text, type = "") {
  $("paymentMessage").textContent = text;
  $("paymentMessage").className = `message ${type}`.trim();
}

function getVisibleMethods() {
  const query = $("methodSearch").value.trim().toLowerCase();

  if (!query) return PAYMENT_METHODS;

  return PAYMENT_METHODS.filter(method =>
    `${method.name} ${method.region} ${method.id} ${method.description}`
      .toLowerCase()
      .includes(query)
  );
}

function renderAvailableMethods() {
  renderMethodList(
    getVisibleMethods(),
    $("methodList"),
    selectMethod,
    selectedMethod?.id || null
  );
}

function renderSelectedMethod(method) {
  const instructions = method.instructions.map((step, index) =>
    `<li><span class="instruction-number">${index + 1}</span><span>${step}</span></li>`
  ).join("");

  $("selectedMethodView").innerHTML = `
    <div class="selected-item">
      <span class="method-icon big">${method.icon}</span>
      <div>
        <b>${method.name}</b>
        <small>${method.description}</small>
      </div>
      <span class="tick" aria-hidden="true">✓</span>
    </div>
    <div class="selected-limits">
      <span>Minimum deposit <b>$${method.minAmount.toLocaleString("en-US")}</b></span>
      <span>Maximum deposit <b>$${method.maxAmount.toLocaleString("en-US")}</b></span>
    </div>
    <div class="method-instructions">
      <h3>How to deposit using ${method.name}</h3>
      <ol>${instructions}</ol>
    </div>
  `;
}

function selectMethod(method) {
  selectedMethod = method;
  $("selectedTitle").textContent = method.name;
  renderSelectedMethod(method);
  renderAvailableMethods();

  const amountInput = $("depositAmount");
  amountInput.min = String(method.minAmount);
  amountInput.max = String(method.maxAmount);
  amountInput.value = "";
  amountInput.placeholder = method.minAmount.toFixed(2);
  $("minimumAmountText").textContent = `Minimum deposit: $${method.minAmount.toLocaleString("en-US")}`;
  $("maximumAmountText").textContent = `Maximum deposit: $${method.maxAmount.toLocaleString("en-US")}`;

  $("paymentFormWrap").hidden = false;
  $("changeMethodBtn").hidden = false;
  $("methodPicker").hidden = true;
  message("");
  $("continuePaymentBtn").disabled = false;
  $("continuePaymentBtn").textContent = "Continue";
  $("paymentSelectionPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function showPicker() {
  selectedMethod = null;
  $("selectedTitle").textContent = "Select a payment method";
  $("selectedMethodView").innerHTML = `
    <div class="empty-selection">
      <div class="empty-selection-icon">💳</div>
      <h3>Choose a payment method</h3>
      <p>Select a channel to see its deposit limits and step-by-step instructions.</p>
    </div>
  `;
  $("paymentFormWrap").hidden = true;
  $("changeMethodBtn").hidden = true;
  $("methodPicker").hidden = false;
  $("depositAmount").value = "";
  message("");
  renderAvailableMethods();
}

async function refreshWallet() {
  try {
    await loadWallet();
  } catch (error) {
    showWalletError(error);
  }
}

function validateAmount() {
  if (!selectedMethod) return "Select a payment method first.";

  const raw = $("depositAmount").value.trim();
  if (!raw) return "Enter the amount you want to deposit.";

  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount <= 0) return "Enter a valid deposit amount.";
  if (amount < selectedMethod.minAmount) {
    return `${selectedMethod.name} requires a minimum deposit of $${selectedMethod.minAmount}.`;
  }
  if (amount > selectedMethod.maxAmount) {
    return `The maximum deposit for ${selectedMethod.name} is $${selectedMethod.maxAmount.toLocaleString("en-US")}.`;
  }
  if (Math.round(amount * 100) !== amount * 100) {
    return "Enter an amount with no more than two decimal places.";
  }
  return "";
}

async function continuePayment() {
  if (isSubmitting) return;

  const validationError = validateAmount();
  if (validationError) {
    message(validationError, "error");
    $("depositAmount").focus();
    return;
  }

  const amount = Math.round(Number($("depositAmount").value) * 100) / 100;
  const button = $("continuePaymentBtn");
  isSubmitting = true;
  button.disabled = true;
  button.textContent = "Creating payment…";
  message("Connecting securely to the payment service…");

  try {
    const result = await createInfinitePayPayment({ method: selectedMethod, amount });
    const checkoutUrl = result.checkoutUrl || result.paymentUrl || result.redirectUrl;

    if (checkoutUrl) {
      const parsedUrl = new URL(checkoutUrl);
      if (parsedUrl.protocol !== "https:") {
        throw new Error("The payment service returned an insecure checkout URL.");
      }
      location.assign(parsedUrl.href);
      return;
    }

    message(
      result.instructions || result.paymentInstructions || result.message ||
      "Payment request created. Follow the instructions returned by the payment service.",
      "success"
    );
  } catch (error) {
    message(error.message || "Unable to start payment. Please try again.", "error");
  } finally {
    isSubmitting = false;
    button.disabled = false;
    button.textContent = "Continue to payment";
  }
}

function init() {
  $("currentYear").textContent = new Date().getFullYear();

  // Authentication gate: the page does not initialize wallet/payment UI without a token.
  if (!requireAuthentication()) return;

  renderAvailableMethods();

  $("methodSearch").addEventListener("input", renderAvailableMethods);

  $("depositAmount").addEventListener("input", () => {
    if ($("paymentMessage").classList.contains("error")) message("");
  });

  $("changeMethodBtn").addEventListener("click", showPicker);
  $("continuePaymentBtn").addEventListener("click", continuePayment);
  $("refreshWalletBtn").addEventListener("click", refreshWallet);
  $("sideRefreshBtn").addEventListener("click", refreshWallet);

  const requestedMethod = getMethodById(new URLSearchParams(location.search).get("method"));
  if (requestedMethod) selectMethod(requestedMethod);

  refreshWallet();

  if (
    CONFIG.MAIN_API_BASE_URL.includes("YOUR-EXISTING") ||
    CONFIG.PAYMENT_API_BASE_URL.includes("YOUR-NEW")
  ) {
    console.warn("Set the main and independent payment backend URLs in config.js before deployment.");
  }
}

init();
