// Payment channels exposed by the independent payment backend.
// Limits are enforced in the browser for usability AND must be enforced again
// by the payment backend before creating a gateway payment.
export const MAX_DEPOSIT_USD = 2000;

export const PAYMENT_METHODS = Object.freeze([
  {
    id: "cashapp", name: "Cash App", region: "Supported regions", icon: "💵",
    description: "Pay using Cash App", minAmount: 1, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Cash App and enter an amount between $1 and $2,000.",
      "Continue to create a secure payment request.",
      "Follow the Cash App instructions shown by the payment checkout.",
      "Complete the payment in Cash App, then return to SMMARIA.",
      "Your wallet is credited after the gateway confirms the payment."
    ]
  },
  {
    id: "ecashapp", name: "Cash App Personal", region: "Supported regions", icon: "💵",
    description: "Alternative Cash App payment channel", minAmount: 1, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Cash App Personal and enter an amount between $1 and $2,000.",
      "Continue to view the payment instructions generated for this channel.",
      "Check the recipient and amount carefully before authorizing payment.",
      "Complete the payment using the method requested at checkout.",
      "Return to SMMARIA and allow the gateway to verify your payment."
    ]
  },
  {
    id: "zelle", name: "Zelle", region: "United States", icon: "💜",
    description: "Pay using Zelle", minAmount: 1, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Zelle and enter an amount between $1 and $2,000.",
      "Continue to generate your payment request.",
      "Review the recipient and instructions supplied by the secure checkout.",
      "Complete the transfer through your participating bank or Zelle.",
      "Your wallet is credited after successful gateway verification."
    ]
  },
  {
    id: "btcpay", name: "Bitcoin Pay", region: "Crypto", icon: "₿",
    description: "Pay using the Bitcoin channel", minAmount: 1, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Bitcoin Pay and enter an amount between $1 and $2,000.",
      "Continue to open the cryptocurrency checkout.",
      "Review the exact amount, supported network and payment address shown.",
      "Send the exact requested amount from your cryptocurrency wallet.",
      "Wait for the gateway to confirm the transaction before wallet credit is applied."
    ]
  },
  {
    id: "paypal", name: "PayPal", region: "Global", icon: "🅿️",
    description: "Pay using PayPal", minAmount: 5, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose PayPal. The minimum deposit for this channel is $5.",
      "Enter an amount between $5 and $2,000, then continue.",
      "Open the secure PayPal checkout supplied by the payment service.",
      "Sign in to PayPal, review the amount and authorize the payment.",
      "Return to SMMARIA. Your wallet is credited after payment verification."
    ]
  },
  {
    id: "applepay", name: "Apple Pay", region: "Global", icon: "A",
    description: "Fast and convenient Apple device payments.", minAmount: 5, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Apple Pay. The minimum deposit for this channel is $5.",
      "Enter an amount between $5 and $2,000, then continue.",
      "Open the secure checkout on a compatible Apple device and browser.",
      "Select Apple Pay if it is offered by the checkout, then authenticate the payment.",
      "Return to SMMARIA and wait for the gateway to verify the transaction."
    ]
  },
  {
    id: "googlepay", name: "Google Pay", region: "Global", icon: "G",
    description: "Simple payments using your Google Wallet.", minAmount: 2, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Google Pay. The minimum deposit for this channel is $2.",
      "Enter an amount between $2 and $2,000, then continue.",
      "Open the secure checkout and choose Google Pay if it is available.",
      "Select an eligible saved payment card and authorize the payment.",
      "Return to SMMARIA and wait for the gateway to verify the transaction."
    ]
  },
  {
    id: "card", name: "Visa / Mastercard", region: "Global", icon: "💳",
    description: "Pay by bank card", minAmount: 1, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Visa / Mastercard and enter an amount between $1 and $2,000.",
      "Continue to the secure card checkout.",
      "Enter your card details only on the payment provider's secure page.",
      "Complete any bank verification requested by your card issuer.",
      "Return to SMMARIA after payment and allow verification to finish."
    ]
  },
  {
    id: "chime", name: "Chime", region: "United States", icon: "🏦",
    description: "Pay using Chime", minAmount: 1, maxAmount: MAX_DEPOSIT_USD,
    instructions: [
      "Choose Chime and enter an amount between $1 and $2,000.",
      "Continue to view the payment instructions supported by the gateway.",
      "Review the details and complete the payment using the offered Chime option.",
      "Return to SMMARIA after authorizing the payment.",
      "Your wallet is credited after successful gateway verification."
    ]
  }
]);

export const getMethodById = id =>
  PAYMENT_METHODS.find(method => method.id === id) || null;

const ICON_CLASS_BY_METHOD = Object.freeze({
  applepay: "apple-icon",
  googlepay: "google-icon",
  paypal: "paypal-icon",
  cashapp: "cashapp-icon",
  ecashapp: "cashapp-icon",
  zelle: "zelle-icon",
  btcpay: "bitcoin-icon",
  card: "card-icon",
  chime: "chime-icon"
});

const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;"
})[character]);

const formatAmount = amount =>
  Number(amount).toLocaleString("en-US", { maximumFractionDigits: 2 });

/**
 * Render payment methods using the card markup and CSS classes already
 * defined in more-payment-methods.html. No additional stylesheet is needed.
 */
export function renderMethodList(methods, container, onSelect, selectedId = null) {
  if (!container) return;

  if (!Array.isArray(methods) || methods.length === 0) {
    container.innerHTML = '<p class="empty-methods">No matching payment methods.</p>';
    return;
  }

  container.innerHTML = methods.map(method => {
    const id = escapeHtml(method.id);
    const name = escapeHtml(method.name);
    const icon = escapeHtml(method.icon);
    const description = escapeHtml(method.description);
    const region = escapeHtml(method.region);
    const iconClass = ICON_CLASS_BY_METHOD[method.id] || "";
    const isSelected = method.id === selectedId;
    const instructions = (Array.isArray(method.instructions) ? method.instructions : [])
      .map(step => `<li>${escapeHtml(step)}</li>`)
      .join("");

    return `
      <article
        class="method-card${isSelected ? " selected-method" : ""}"
        data-method-card="${id}"
      >
        <div class="method-card-top">
          <div class="method-icon ${iconClass}" aria-hidden="true">${icon}</div>

          <div class="method-information">
            <h3>${name}</h3>
            <p>${description}</p>
          </div>

          <span class="method-region">${region}</span>
        </div>

        <div class="method-pricing">
          <span>Minimum: <strong>$${formatAmount(method.minAmount)}</strong></span>
          <span>Maximum: <strong>$${formatAmount(method.maxAmount)}</strong></span>
        </div>

        <details class="method-guide">
          <summary>How to deposit using ${name}</summary>
          <ol>${instructions}</ol>
        </details>

        <button
          class="method-select-btn"
          type="button"
          data-select-method="${id}"
          aria-pressed="${isSelected ? "true" : "false"}"
        >Select</button>
      </article>
    `;
  }).join("");

  container.querySelectorAll("[data-select-method]").forEach(button => {
    button.addEventListener("click", () => {
      const method = getMethodById(button.dataset.selectMethod);
      if (method && typeof onSelect === "function") onSelect(method);
    });
  });
}
