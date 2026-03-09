
# Plan: Fix Warning-Level Security Issues

From the scan results, there are 5 warnings. One is already ignored (profiles DELETE policy). Here are the 4 active warnings and the plan for each:

---

## 1. Edge Functions Expose Internal Error Details
**Difficulty: Low**

The `create-checkout/index.ts` catch block (line 69) returns `error.message` directly to the client. The `transcribe/index.ts` catch block (line 191) also returns raw error messages.

**Fix**: Replace both catch blocks with generic error messages while keeping `console.error` for server-side logging. The transcribe function's catch at line 191 still leaks `e.message` — will change to a generic message. The create-checkout catch at line 69 does the same.

---

## 2. Credit Transactions Missing UPDATE/DELETE Policies
**Difficulty: Low**

The `credit_transactions` table has no UPDATE or DELETE RLS policies, meaning transaction history could theoretically be modified.

**Fix**: Add a database migration with explicit deny policies:
```sql
CREATE POLICY "Deny update on credit_transactions" ON public.credit_transactions FOR UPDATE USING (false);
CREATE POLICY "Deny delete on credit_transactions" ON public.credit_transactions FOR DELETE USING (false);
```

---

## 3. Leaked Password Protection Disabled
**Difficulty: Low (Supabase Dashboard)**

This is a Supabase Auth setting, not a code change. Will inform you to enable it in the Supabase Dashboard under Authentication > Attack Protection > Leaked Password Protection.

---

## 4. No Rate Limiting on Edge Functions
**Difficulty: High**

This requires an external service like Upstash Redis. The credit system already provides natural throttling. Will update the finding to note this is accepted risk and mark remediation as high.

---

## Summary of Code Changes

| Change | File/Location |
|--------|--------------|
| Generic error in catch block | `supabase/functions/create-checkout/index.ts` line 69 |
| Generic error in catch block | `supabase/functions/transcribe/index.ts` line 191 |
| Deny UPDATE/DELETE policies | New DB migration on `credit_transactions` |
| Dashboard setting | User action: enable leaked password protection |
| Rate limiting | Mark as accepted risk (high difficulty) |
