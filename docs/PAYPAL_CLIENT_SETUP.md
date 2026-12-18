# Riwaayat — PayPal Client Credential Setup

> **Just want to demonstrate checkout without PayPal?** No credentials are needed. Leave the PayPal keys empty and the checkout offers "Pay with PayPal (test mode)" with a dummy PayPal ID. Payments appear in Admin Studio → Payments marked TEST. See README section 4. Test mode is always disabled in production and with `PAYPAL_MODE=live`.

The PayPal Checkout integration is included in the application source. The client does not need to change the payment code. The client (or the client's authorised PayPal account administrator) must supply the PayPal REST application credentials when they are ready to connect their merchant account.

## Important: two credentials are required

PayPal Checkout needs both:

- **Client ID** — used by the browser PayPal button and by the backend OAuth flow.
- **Client Secret** — backend only. Never place this value in the frontend, a public repository, a screenshot, or a shared ZIP.

A Client ID alone is not sufficient for server-side order creation, capture verification, and refunds.

## Sandbox configuration

1. The client signs in to the PayPal Developer Dashboard using an account eligible to manage a PayPal merchant integration.
2. In **Apps & Credentials**, choose **Sandbox** and create or select the Riwaayat REST app.
3. Copy its Sandbox Client ID and Secret.
4. In `backend/.env`, set:

```dotenv
PAYPAL_MODE=sandbox
PAYPAL_CLIENT_ID=paste_sandbox_client_id_here
PAYPAL_CLIENT_SECRET=paste_sandbox_secret_here
```

5. In `frontend/.env`, set:

```dotenv
VITE_PAYPAL_CLIENT_ID=paste_the_same_sandbox_client_id_here
```

6. Keep the Client Secret only in `backend/.env`. Do not prefix it with `VITE_`.
7. Restart both development servers. Vite reads its environment variables when it starts.
8. Use a PayPal Sandbox buyer account to approve a test payment. Confirm that the backend creates exactly one paid order and decrements stock once. Also test cancellation and duplicate capture.

## Live configuration

Do not switch to live until Sandbox testing passes. The client must have a PayPal merchant account eligible for receiving payments, complete PayPal's onboarding/KYC requirements, and supply the **Live** REST app Client ID and Secret. Set `PAYPAL_MODE=live` in the backend and use the matching Live Client ID in the frontend. Deploy the application on HTTPS before accepting real payments. Merchant availability and account eligibility are determined by PayPal and the client's country/business status; code configuration cannot bypass those requirements.

## Current behaviour before credentials are supplied

- The PayPal button is intentionally not rendered until `VITE_PAYPAL_CLIENT_ID` is configured.
- The backend rejects payment creation until both backend credentials are configured.
- Demo/simulated payments are disabled.
- Customers cannot place a paid order through the PayPal flow until PayPal confirms a completed capture.

## Local environment safety

- Copy `.env.example` to `.env` only if a local `.env` does not already exist.
- If the backend `.env` already contains working MySQL and JWT settings, do not overwrite it. Add or update only the three PayPal variables.
- Never include either `.env` file in a client source ZIP or commit it to version control.
