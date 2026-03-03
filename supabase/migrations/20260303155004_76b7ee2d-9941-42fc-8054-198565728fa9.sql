
-- Create custom types
CREATE TYPE public.job_status AS ENUM ('uploaded', 'processing', 'complete', 'error');
CREATE TYPE public.transaction_type AS ENUM ('bonus', 'purchase', 'usage', 'refund');

-- Create profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  credits_balance INTEGER NOT NULL DEFAULT 30,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT credits_balance_non_negative CHECK (credits_balance >= 0)
);

-- Create transcription_jobs table
CREATE TABLE public.transcription_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  original_filename TEXT NOT NULL,
  media_path TEXT NOT NULL,
  status public.job_status NOT NULL DEFAULT 'uploaded',
  duration_seconds INTEGER,
  credits_used INTEGER NOT NULL DEFAULT 0,
  transcript_text TEXT,
  vtt_text TEXT,
  srt_text TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

-- Create credit_transactions table
CREATE TABLE public.credit_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type public.transaction_type NOT NULL,
  amount INTEGER NOT NULL,
  job_id UUID REFERENCES public.transcription_jobs(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcription_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_transactions ENABLE ROW LEVEL SECURITY;

-- Profiles RLS
CREATE POLICY "Users can view own profile" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);

-- Transcription jobs RLS
CREATE POLICY "Users can view own jobs" ON public.transcription_jobs FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own jobs" ON public.transcription_jobs FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own jobs" ON public.transcription_jobs FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users can delete own jobs" ON public.transcription_jobs FOR DELETE USING (auth.uid() = user_id);

-- Credit transactions RLS
CREATE POLICY "Users can view own transactions" ON public.credit_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own transactions" ON public.credit_transactions FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Auto-create profile on signup trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, credits_balance)
  VALUES (NEW.id, NEW.email, 30);
  
  INSERT INTO public.credit_transactions (user_id, type, amount)
  VALUES (NEW.id, 'bonus', 30);
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Create storage buckets
INSERT INTO storage.buckets (id, name, public) VALUES ('media_uploads', 'media_uploads', false);
INSERT INTO storage.buckets (id, name, public) VALUES ('transcripts_outputs', 'transcripts_outputs', false);

-- Storage RLS for media_uploads
CREATE POLICY "Users can upload own media" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'media_uploads' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Users can view own media" ON storage.objects FOR SELECT USING (
  bucket_id = 'media_uploads' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Users can delete own media" ON storage.objects FOR DELETE USING (
  bucket_id = 'media_uploads' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Storage RLS for transcripts_outputs
CREATE POLICY "Users can upload own transcripts" ON storage.objects FOR INSERT WITH CHECK (
  bucket_id = 'transcripts_outputs' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Users can view own transcripts" ON storage.objects FOR SELECT USING (
  bucket_id = 'transcripts_outputs' AND auth.uid()::text = (storage.foldername(name))[1]
);
CREATE POLICY "Users can delete own transcripts" ON storage.objects FOR DELETE USING (
  bucket_id = 'transcripts_outputs' AND auth.uid()::text = (storage.foldername(name))[1]
);

-- Indexes
CREATE INDEX idx_jobs_user_id ON public.transcription_jobs(user_id);
CREATE INDEX idx_jobs_status ON public.transcription_jobs(status);
CREATE INDEX idx_transactions_user_id ON public.credit_transactions(user_id);
CREATE INDEX idx_transactions_job_id ON public.credit_transactions(job_id);
