# Stripe Embedded Checkout Setup (#208)

`theEngine` Digital Tapes use **Stripe Embedded Checkout** (`ui_mode: 'embedded_page'`) by default on `/tapes/:tapeSlug/unlock` and `/tapes/plans`, styled with Genesis RPG branding via `branding_settings`.

## One-Time Stripe Dashboard & Cloud Functions Setup

1. **Set `STRIPE_PUBLISHABLE_KEY` (non-secret env var) on Cloud Functions:**
   - Set `STRIPE_PUBLISHABLE_KEY=pk_live_...` (or `pk_test_...` in test mode) on the `stripeBilling` Cloud Function (or `functions/.env.genesisrpg-site`).
   - `POST /api/stripe/checkout` returns `publishableKey` alongside `clientSecret`, so no frontend rebuild or GitLab CI `VITE_*` variable is required.
   - If `STRIPE_PUBLISHABLE_KEY` is unset, `stripeBilling` logs a warning and falls back safely to branded Hosted Checkout (`ui_mode: 'hosted_page'`) so live checkout never breaks during rollout.

2. **Match Stripe Dashboard Branding (also styles Billing Portal, invoices, and receipts):**
   - `stripeBilling` only sends `branding_settings.icon` on `hosted_page` sessions because Stripe rejects `icon` when `ui_mode` is `embedded_page` (#212). Embedded Checkout relies on the Dashboard Branding settings below for icon, Billing Portal, invoice, and receipt parity.
   - Go to **Stripe Dashboard → Settings → Branding**:
     - **Background color:** `#0a0d14`
     - **Accent / Button color:** `#f59e0b` (Genesis amber)
     - **Border style:** Rounded
     - **Font:** Chakra Petch (`chakra_petch`)
     - **Display name:** `Genesis RPG — theEngine`
     - **Icon:** `https://genesisrpg.com/images/favicon/android-chrome-512x512.png`

3. **Optional — Enable Apple Pay on `genesisrpg.com`:**
   - `firebase.json` already allows `payment=(self "https://js.stripe.com" "https://checkout.stripe.com")` and Stripe CSP origins.
   - To surface Apple Pay inside Embedded Checkout without a custom Stripe domain, verify `genesisrpg.com` once in **Stripe Dashboard → Settings → Payment methods → Domains**.
   - Custom Stripe domains (`pay.genesisrpg.com`) are intentionally skipped for now to avoid the `$10/mo USD` fee.

## Instant Rollback Flag

Set `STRIPE_CHECKOUT_UI_MODE=hosted_page` on the `stripeBilling` Cloud Function to revert immediately to branded Stripe Hosted Checkout redirects without a code change or frontend redeploy. Remove the env var (or set `STRIPE_CHECKOUT_UI_MODE=embedded_page`) to re-enable Embedded Checkout.
