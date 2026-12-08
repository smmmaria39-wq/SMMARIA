# SMMARIA Auto Buy frontend modules

This archive contains the requested `autobuy/css` and `autobuy/js` files. Every listed file contains working implementation code; no empty module files or placeholder functions are included.

## Loading the modules

Add the CSS files to the Auto Buy page in this order:

1. `autobuy/css/autobuy.css`
2. `autobuy/css/autobuy-responsive.css`
3. `autobuy/css/autobuy-preview.css`
4. `autobuy/css/autobuy-campaign.css`
5. `autobuy/css/autobuy-history.css`
6. `autobuy/css/autobuy-modals.css`

Load the JavaScript entry point:

```html
<script type="module" src="autobuy/js/app.js"></script>
```

Before the module loads, configure the independent backend URL:

```html
<script>
  window.SMMARIA_AUTO_BUY_CONFIG = {
    apiBaseUrl: "https://YOUR-AUTO-BUY-BACKEND-DOMAIN",
    apiPrefix: "/api/v1/auto-buy",
    mainApiBaseUrl: "https://YOUR-MAIN-SMMARIA-API-DOMAIN",
    currency: "USD"
  };
</script>
```

The URL values above are configuration instructions, not live endpoints. Set them to your deployed backend URLs.

## Required page hooks

The modules bind to semantic attributes rather than depending on a particular CSS framework. The page should include:

- Root: `.autobuy-page` or `[data-autobuy-page]`
- Campaign form: `[data-ab-campaign-form]`
- Form fields: `name="platformId"`, `name="serviceId"`, `name="targetUrl"`, `name="totalQuantity"`, `name="batchQuantity"`, `name="intervalMinutes"`, `name="durationDays"`, optional `name="startAt"`, `name="dailyBudget"`, `name="totalBudget"`, and checkbox `name="targetConfirmed"`
- Link preview elements inside the form: `[data-ab-preview]`, `[data-ab-link-status]`
- Estimate output: `[data-ab-calculation]`
- Form feedback: `[data-ab-form-message]`
- Campaign list: `[data-ab-campaign-list]`
- Schedule: `[data-ab-schedule]`
- Wallet: `[data-ab-wallet]`
- Orders: `[data-ab-orders]`
- History: `[data-ab-history]`
- Notifications: `[data-ab-notifications]`
- Optional global error output: `[data-ab-global-message]`

The form submit button must be a real submit button. Service options are populated from the backend service catalogue.

## Backend API contract expected by these modules

All requests use JSON and send `Authorization: Bearer <Firebase ID token>` when the current SMMARIA Firebase user is available.

- `GET /api/v1/auto-buy/auth/me` — authenticated user/session check (optional for backend implementation, but endpoint is declared)
- `GET /api/v1/auto-buy/services` — active service catalogue. Each item should include `id`, `name`, `platform` (e.g. `tiktok`), `category` (e.g. `followers`, `views`), `sellingPrice` per 1,000, `min`, `max`, and `active`.
- `POST /api/v1/auto-buy/links/validate` — body `{ platformId, service, url, targetType }`; response `{ valid, reason? }`.
- `POST /api/v1/auto-buy/links/preview` — body `{ url, platformId, targetType }`; response may include `title`, `username`, `displayName`, `thumbnailUrl`, `previewAvailable`.
- `GET /api/v1/auto-buy/campaigns` — campaigns; optionally support `?include=schedule`.
- `POST /api/v1/auto-buy/campaigns` — create campaign.
- `POST /api/v1/auto-buy/campaigns/:id/pause`
- `POST /api/v1/auto-buy/campaigns/:id/resume`
- `POST /api/v1/auto-buy/campaigns/:id/cancel`
- `GET /api/v1/auto-buy/executions?limit=50` — recent executions / generated orders.
- `GET /api/v1/auto-buy/executions?type=all&limit=100` — history.
- `GET /api/v1/auto-buy/wallet` — read-only view of the existing SMMARIA wallet.
- `GET /api/v1/auto-buy/notifications?unreadOnly=false` — campaign notifications.

The independent backend must verify the Firebase ID token, derive the UID from the verified token (never trust a UID supplied by the browser), read the same `users/{uid}/balance` record used by the main SMMARIA panel, and use server-side transactions/idempotency for every debit and execution. It must create each generated order in the existing SMMARIA Orders history and mark its source/type as `Auto Buy Orders`.

## Important integration notes

- The browser modules do not run the campaign scheduler. The backend scheduler must keep campaigns running while the browser is closed or the user is logged out.
- The frontend link classifier is an early format check, not proof that a URL belongs to the user or that a platform supports the service. The backend must repeat validation and apply the service's authoritative link rules.
- Public previews depend on platform access and provider/API availability. When metadata cannot be retrieved, the backend should return `previewAvailable: false`; the interface should ask the user to inspect and confirm the submitted URL without fabricating profile or video information.
- The calculator is an estimate. The backend must calculate the authoritative charge using the current service price at execution time.
- The backend must handle retries, uncertain supplier responses, duplicate scheduler workers, campaign locks, partial final batches, insufficient balance, and reconciliation. Do not rely on frontend timers for order execution.
- The modules expect a Firebase Auth instance exposed as `window.firebase.auth()` or `window.smmariaAuth`, or a signed-in user exposed as `window.SMMARIA_USER`. If the main SMMARIA app uses a different auth bootstrap, adapt `firebaseAuth()` in `auth.js` to return the existing authenticated Firebase Auth instance.
