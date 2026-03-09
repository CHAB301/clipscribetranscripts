

## Plan: Switch Stripe to Live Mode

### Step 1 — Update the Stripe secret key
Use `stripe--update_stripe_secret_key` to prompt you for your restricted live key (`rk_live_...`). This replaces the current test key in the Supabase vault.

### Step 2 — Create 3 live products + prices
Use `stripe--create_stripe_product_and_price` three times:

| Product | Price | Credits |
|---------|-------|---------|
| Starter Pack | $5.00 (500 cents) | 60 |
| Creator Pack | $15.00 (1500 cents) | 250 |
| Pro Pack | $35.00 (3500 cents) | 750 |

### Step 3 — Update price IDs in code
Replace the test `price_` IDs in `supabase/functions/create-checkout/index.ts` (the `PACKS` constant, lines 12-16) with the new live price IDs returned from Step 2.

### Step 4 — Webhook setup guidance
Provide instructions for creating a live webhook endpoint in the Stripe dashboard pointing to `https://epbxbynqvmqqvobjueeb.supabase.co/functions/v1/stripe-webhook`, listening for `checkout.session.completed`. Then update the `STRIPE_WEBHOOK_SECRET` in Supabase vault with the new `whsec_...` signing secret.

