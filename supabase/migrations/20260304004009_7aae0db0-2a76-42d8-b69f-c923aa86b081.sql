
UPDATE public.profiles SET credits_balance = credits_balance + 500 WHERE id = '54aba0eb-674a-4ff7-b1d7-6e035186fab5';

INSERT INTO public.credit_transactions (user_id, type, amount)
VALUES ('54aba0eb-674a-4ff7-b1d7-6e035186fab5', 'bonus', 500);
