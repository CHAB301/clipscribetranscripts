

## Plan

### 1. Go live with Stripe

**Steps:**
- Use the `stripe--update_stripe_secret_key` tool to switch from test to live secret key
- Create 3 new products + prices in live mode using `stripe--create_stripe_product_and_price`
- Update `supabase/functions/create-checkout/index.ts` with the new live price IDs
- Set up the live webhook secret via the secrets tool

**Note:** Before we can do this, you'll need to have your Stripe account fully activated (business verification complete). Once activated, you'll paste your live secret key (`sk_live_...`) when prompted. We'll also need you to create a webhook endpoint in the Stripe dashboard pointing to `https://epbxbynqvmqqvobjueeb.supabase.co/functions/v1/stripe-webhook` and provide the webhook signing secret.

### 2. Add back button to Auth page

Add an `ArrowLeft` icon button (from lucide-react) at the top of the Auth page that navigates back to `/` (the landing page). This will be placed above the Card component or inside the CardHeader.

**File:** `src/pages/Auth.tsx`
- Import `ArrowLeft` from lucide-react
- Add a back button/link at the top-left that calls `navigate("/")`

