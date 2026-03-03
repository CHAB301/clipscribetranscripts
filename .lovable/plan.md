

## Plan: Sign-Up Cleanup, Settings Tab, and Stripe Integration

### 1. Add password confirmation to sign-up form (`src/pages/Auth.tsx`)
- Add a `confirmPassword` state, shown only when `isSignUp` is true
- Validate passwords match before submitting, show toast error if mismatch

### 2. Add Settings tab to Dashboard (`src/pages/Dashboard.tsx`)
- Add a tabbed layout using the existing `Tabs` component (already in the project)
- **Tab 1: Transcribe** — current upload + recent jobs content
- **Tab 2: Settings** — shows:
  - Email address (read-only)
  - Credits balance
  - Credit transaction history (from `credit_transactions` table)
  - Current plan / purchase more credits link
  - Sign out button

### 3. Set up Stripe for credit pack purchases
- Enable the Stripe integration (this will provide detailed tooling and instructions)
- Create a `create-checkout` edge function that:
  - Receives a `packId` (starter/creator/pro)
  - Creates a Stripe Checkout Session with the correct price
  - Returns the checkout URL
- Create a `stripe-webhook` edge function to:
  - Listen for `checkout.session.completed`
  - Add purchased credits to the user's balance
  - Record a `credit_transactions` entry of type `purchase`
- Wire the BuyCredits page to call the checkout edge function

### Pricing Recommendation

For a transcription tool like ClipScribe, credit-based pay-as-you-go is the right model. Here's what I'd recommend:

| Pack | Price | Credits (minutes) | Per-Minute Cost |
|------|-------|--------------------|-----------------|
| **Starter** | $5 | 60 | $0.083 |
| **Creator** | $15 | 250 | $0.060 |
| **Pro** | $35 | 750 | $0.047 |

**Rationale:**
- OpenAI Whisper costs ~$0.006/min, so even the Pro tier gives you ~8x margin
- The current prices ($10 for 300 credits at $0.033/min) are very competitive but leave thin margins — the above gives more room
- 30 free credits on signup is a great hook (enough for a real test)
- No subscription needed at this stage — subscriptions add complexity and churn risk for a utility tool. Credit packs are simpler and match usage patterns better
- You can always add a subscription tier later once you have recurring users

### Changes Summary

| File | Change |
|------|--------|
| `src/pages/Auth.tsx` | Add confirm password field for sign-up |
| `src/pages/Dashboard.tsx` | Wrap content in Tabs (Transcribe / Settings) |
| `src/pages/BuyCredits.tsx` | Update pack pricing, wire to Stripe checkout |
| `supabase/functions/create-checkout/index.ts` | New — creates Stripe Checkout Session |
| `supabase/functions/stripe-webhook/index.ts` | New — handles payment completion |
| `supabase/config.toml` | Add new function configs |

