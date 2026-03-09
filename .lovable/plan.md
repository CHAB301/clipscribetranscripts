

## Fix Stripe "No such price" Error

**Problem**: The `create-checkout` edge function has outdated/incorrect price IDs that don't match the current Stripe products.

**Fix**: Update the `PACKS` mapping in `supabase/functions/create-checkout/index.ts` with the correct price IDs:

| Pack | Price | Old Price ID | New Price ID |
|------|-------|-------------|-------------|
| Starter | $5 | `price_1T6wK3Cq9C34QVr6lraKwxUU` | `price_1T8spQCq9C34QVr6T45C5UUm` |
| Creator | $15 | `price_1T6wL0Cq9C34QVr6wskk7Nrw` | `price_1T8spsCq9C34QVr6BJCslO80` |
| Pro | $35 | `price_1T6wLICq9C34QVr6bpvQ5D2r` | `price_1T8sqGCq9C34QVr6mVcRy2qa` |

**Changes**: Single file edit — update lines 11-13 in `supabase/functions/create-checkout/index.ts`. The edge function will redeploy automatically.

