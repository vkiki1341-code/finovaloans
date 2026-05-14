-- Comprehensive migration to ensure all required tables exist
-- This migration uses IF NOT EXISTS to safely apply even if tables already exist

-- =====================
-- PROFILES TABLE
-- =====================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS if not already enabled
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Add extended profile columns for permanent loan profile storage
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS id_number TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone_number TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employment_status TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS monthly_income DECIMAL(10,2);
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS employer_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS job_title TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS years_employed INTEGER;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS emergency_contact_name TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_payment_method TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS mpesa_phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS kyc_document_url TEXT;

-- Policies (safe to recreate - they won't duplicate)
DROP POLICY IF EXISTS "Profiles are viewable by owner" ON public.profiles;
CREATE POLICY "Profiles are viewable by owner"
  ON public.profiles FOR SELECT TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
CREATE POLICY "Users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = id);

-- =====================
-- LOAN PRODUCTS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS public.loan_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  min_amount DECIMAL(10,2) NOT NULL,
  max_amount DECIMAL(10,2) NOT NULL,
  interest_rate DECIMAL(5,2) NOT NULL,
  term_days INTEGER NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.loan_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Loan products are publicly readable" ON public.loan_products;
CREATE POLICY "Loan products are publicly readable" ON public.loan_products FOR SELECT TO authenticated USING (true);

-- =====================
-- LOAN APPLICATIONS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS public.loan_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  loan_product_id UUID NOT NULL REFERENCES public.loan_products(id),
  amount_requested DECIMAL(10,2) NOT NULL,
  amount_approved DECIMAL(10,2),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'pending_disbursement', 'approved', 'rejected', 'cancelled')),
  purpose TEXT,
  employment_status TEXT,
  monthly_income DECIMAL(10,2),
  id_document_url TEXT,
  proof_of_income_url TEXT,
  application_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  approval_date TIMESTAMPTZ,
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Add additional columns for comprehensive loan application
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS full_name TEXT;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS id_number TEXT;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS phone_number TEXT;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS employer_name TEXT;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS job_title TEXT;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS years_employed INTEGER;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS emergency_contact_name TEXT;
ALTER TABLE public.loan_applications ADD COLUMN IF NOT EXISTS emergency_contact_phone TEXT;

ALTER TABLE public.loan_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own loan applications" ON public.loan_applications;
CREATE POLICY "Users can view own loan applications" ON public.loan_applications FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own loan applications" ON public.loan_applications;
CREATE POLICY "Users can insert own loan applications" ON public.loan_applications FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own loan applications" ON public.loan_applications;
CREATE POLICY "Users can update own loan applications" ON public.loan_applications FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- =====================
-- LOANS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID REFERENCES public.loan_applications(id),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  loan_product_id UUID NOT NULL REFERENCES public.loan_products(id),
  principal_amount DECIMAL(10,2) NOT NULL,
  interest_rate DECIMAL(5,2) NOT NULL,
  term_days INTEGER NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL,
  outstanding_balance DECIMAL(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paid', 'defaulted', 'written_off')),
  disbursement_date TIMESTAMPTZ,
  due_date TIMESTAMPTZ NOT NULL,
  mpesa_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own loans" ON public.loans;
CREATE POLICY "Users can view own loans" ON public.loans FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own loans" ON public.loans;
CREATE POLICY "Users can update own loans" ON public.loans FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- =====================
-- PAYMENTS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  loan_id UUID NOT NULL REFERENCES public.loans(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount DECIMAL(10,2) NOT NULL,
  payment_method TEXT NOT NULL DEFAULT 'mpesa' CHECK (payment_method IN ('mpesa', 'bank_transfer', 'cash')),
  transaction_id TEXT UNIQUE,
  mpesa_receipt_number TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed', 'cancelled')),
  payment_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  processed_date TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own payments" ON public.payments;
CREATE POLICY "Users can view own payments" ON public.payments FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own payments" ON public.payments;
CREATE POLICY "Users can insert own payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- =====================
-- CREDIT SCORES TABLE
-- =====================
CREATE TABLE IF NOT EXISTS public.credit_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 1000),
  risk_level TEXT NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high', 'very_high')),
  factors JSONB,
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.credit_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own credit scores" ON public.credit_scores;
CREATE POLICY "Users can view own credit scores" ON public.credit_scores FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- =====================
-- IDENTITY DOCUMENTS TABLE
-- =====================
CREATE TABLE IF NOT EXISTS public.identity_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL CHECK (document_type IN ('national_id', 'passport', 'driving_license', 'selfie')),
  document_url TEXT NOT NULL,
  document_number TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'rejected', 'expired')),
  verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.identity_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own documents" ON public.identity_documents;
CREATE POLICY "Users can view own documents" ON public.identity_documents FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert own documents" ON public.identity_documents;
CREATE POLICY "Users can insert own documents" ON public.identity_documents FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- =====================
-- INDEXES
-- =====================
CREATE INDEX IF NOT EXISTS idx_profiles_id ON public.profiles(id);
CREATE INDEX IF NOT EXISTS idx_loan_applications_user_id ON public.loan_applications(user_id);
CREATE INDEX IF NOT EXISTS idx_loan_applications_status ON public.loan_applications(status);
CREATE INDEX IF NOT EXISTS idx_loans_user_id ON public.loans(user_id);
CREATE INDEX IF NOT EXISTS idx_loans_status ON public.loans(status);
CREATE INDEX IF NOT EXISTS idx_loans_due_date ON public.loans(due_date);
CREATE INDEX IF NOT EXISTS idx_payments_loan_id ON public.payments(loan_id);
CREATE INDEX IF NOT EXISTS idx_payments_user_id ON public.payments(user_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status);
CREATE INDEX IF NOT EXISTS idx_credit_scores_user_id ON public.credit_scores(user_id);
CREATE INDEX IF NOT EXISTS idx_identity_documents_user_id ON public.identity_documents(user_id);

-- =====================
-- SAMPLE DATA (Only insert if loan_products is empty)
-- =====================
INSERT INTO public.loan_products (name, description, min_amount, max_amount, interest_rate, term_days, is_active)
SELECT 'Emergency Loan', 'Quick cash for urgent needs', 1000.00, 10000.00, 3.00, 30, true
WHERE NOT EXISTS (SELECT 1 FROM public.loan_products WHERE name = 'Emergency Loan');

INSERT INTO public.loan_products (name, description, min_amount, max_amount, interest_rate, term_days, is_active)
SELECT 'Personal Loan', 'Flexible loan for personal expenses', 5000.00, 50000.00, 2.50, 90, true
WHERE NOT EXISTS (SELECT 1 FROM public.loan_products WHERE name = 'Personal Loan');

INSERT INTO public.loan_products (name, description, min_amount, max_amount, interest_rate, term_days, is_active)
SELECT 'Business Loan', 'Loan to grow your business', 10000.00, 100000.00, 2.00, 180, true
WHERE NOT EXISTS (SELECT 1 FROM public.loan_products WHERE name = 'Business Loan');

-- =====================
-- AUTO-CREATE PROFILE TRIGGER
-- =====================
DROP FUNCTION IF EXISTS public.handle_new_user() CASCADE;
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)))
  ON CONFLICT (id) DO UPDATE SET display_name = COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
