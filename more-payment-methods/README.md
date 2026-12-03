# SMMARIA More Payment Methods frontend

## Required project placement

Place the HTML page at the website root, beside `wallet.html`:

```text
project-root/
├── more-payment-methods.html
├── wallet.html
└── more-payment-methods/
    ├── css/
    │   └── more-payment-methods.css
    └── js/
        ├── config.js
        ├── app.js
        ├── auth.js
        ├── wallet.js
        ├── payment-methods.js
        ├── infinitepay.js
        └── transactions.js
```

The page imports only `more-payment-methods/js/app.js`; its modules are kept outside the HTML.

## Configure

Edit `more-payment-methods/js/config.js`:
- `MAIN_API_BASE_URL`: existing SMMARIA backend URL.
- `PAYMENT_API_BASE_URL`: separately deployed payment backend URL.
- Confirm the wallet and transaction endpoint paths and response shapes.

The frontend uses the existing `smmmaria_token` localStorage key. It does not create a new user identity or wallet.

## Deposit amount rules

- Apple Pay: minimum $5 USD.
- Google Pay: minimum $2 USD.
- PayPal: minimum $5 USD.
- Every other listed method: minimum $1 USD.
- Maximum for every method: $2,000 USD.

These limits are shown on method cards and applied to the amount input and submit validation. **The independent payment backend must repeat the same validation** before creating any gateway payment; frontend validation is not a security boundary.

## Payment backend contract

Authenticated POST `/api/v1/payments/create` with JSON:

```json
{ "method": "paypal", "amount": 10, "currency": "USD" }
```

The backend must:
1. Verify the SMMARIA bearer token and resolve the user's UID server-side.
2. Allow only configured payment method IDs.
3. Enforce method-specific minimums and the universal $2,000 maximum.
4. Reject invalid amounts (including non-finite values and more than two decimal places).
5. Create the gateway Pay-In and persist the payment-to-UID association.
6. Return a trusted HTTPS checkout URL or payment instructions.

Never put gateway API keys or webhook secrets in browser code. Verify gateway webhook signatures server-side and credit the existing `users/{uid}/balance` only after confirmed successful payment. Do not trust a browser redirect as proof of payment.

The optional status helper expects GET `/api/v1/payments/:paymentId/status`.

## Authentication note

The page redirects to `login.html` when the expected SMMARIA token is absent. The main and payment backends must still validate that token on every protected request; checking localStorage in the browser alone does not authenticate a user.
