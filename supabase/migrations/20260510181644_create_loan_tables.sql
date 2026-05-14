-- Create loan-related tables for Finova Loans
-- Migration: 20260510181644_create_loan_tables

-- Loan Products table
CREATE TABLE public.loan_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  min_amount DECIMAL(10,2) NOT NULL,
  max_amount DECIMAL(10,2) NOT NULL,
  interest_rate DECIMAL(5,2) NOT NULL, -- Monthly interest rate as percentage
  term_days INTEGER NOT NULL,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Loan Applications table
CREATE TABLE public.loan_applications (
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

-- Loans table (active loans)
CREATE TABLE public.loans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.loan_applications(id),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  loan_product_id UUID NOT NULL REFERENCES public.loan_products(id),
  principal_amount DECIMAL(10,2) NOT NULL,
  interest_rate DECIMAL(5,2) NOT NULL,
  term_days INTEGER NOT NULL,
  total_amount DECIMAL(10,2) NOT NULL, -- Principal + interest
  outstanding_balance DECIMAL(10,2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paid', 'defaulted', 'written_off')),
  disbursement_date TIMESTAMPTZ,
  due_date TIMESTAMPTZ NOT NULL,
  mpesa_phone TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Payments table
CREATE TABLE public.payments (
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

-- Credit Scores table
CREATE TABLE public.credit_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score >= 0 AND score <= 1000),
  risk_level TEXT NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high', 'very_high')),
  factors JSONB, -- Store factors that affected the score
  calculated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Indexes for performance
CREATE INDEX idx_loan_applications_user_id ON public.loan_applications(user_id);
CREATE INDEX idx_loan_applications_status ON public.loan_applications(status);
CREATE INDEX idx_loans_user_id ON public.loans(user_id);
CREATE INDEX idx_loans_status ON public.loans(status);
CREATE INDEX idx_loans_due_date ON public.loans(due_date);
CREATE INDEX idx_payments_loan_id ON public.payments(loan_id);
CREATE INDEX idx_payments_user_id ON public.payments(user_id);
CREATE INDEX idx_payments_status ON public.payments(status);
CREATE INDEX idx_credit_scores_user_id ON public.credit_scores(user_id);

-- Row Level Security Policies

-- Loan Products - publicly readable
ALTER TABLE public.loan_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Loan products are publicly readable" ON public.loan_products FOR SELECT TO authenticated USING (true);

-- Loan Applications - users can only see their own
ALTER TABLE public.loan_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own loan applications" ON public.loan_applications FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own loan applications" ON public.loan_applications FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own loan applications" ON public.loan_applications FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Loans - users can only see their own
ALTER TABLE public.loans ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own loans" ON public.loans FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can update own loans" ON public.loans FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- Payments - users can only see their own
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own payments" ON public.payments FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own payments" ON public.payments FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- Credit Scores - users can only see their own
ALTER TABLE public.credit_scores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own credit scores" ON public.credit_scores FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- Insert sample loan products
INSERT INTO public.loan_products (name, description, min_amount, max_amount, interest_rate, term_days) VALUES
('Emergency Loan', 'Quick cash for urgent needs', 1000.00, 10000.00, 3.00, 30),
('Personal Loan', 'Flexible loan for personal expenses', 5000.00, 50000.00, 2.50, 90),
('Business Loan', 'Loan to grow your business', 10000.00, 100000.00, 2.00, 180);

-- Function to calculate next payment amount
CREATE OR REPLACE FUNCTION calculate_next_payment(p_loan_id UUID)
RETURNS DECIMAL(10,2)
LANGUAGE plpgsql
AS $$
DECLARE
    loan_record RECORD;
    total_paid DECIMAL(10,2) := 0;
    remaining_balance DECIMAL(10,2);
    daily_rate DECIMAL(10,4);
    days_elapsed INTEGER;
    next_payment DECIMAL(10,2);
BEGIN
    -- Get loan details
    SELECT * INTO loan_record FROM public.loans WHERE id = p_loan_id;

    IF NOT FOUND THEN
        RETURN 0;
    END IF;

    -- Calculate total paid so far
    SELECT COALESCE(SUM(amount), 0) INTO total_paid
    FROM public.payments
    WHERE loan_id = p_loan_id AND status = 'completed';

    -- Calculate remaining balance
    remaining_balance := loan_record.total_amount - total_paid;

    IF remaining_balance <= 0 THEN
        RETURN 0;
    END IF;

    -- Calculate days elapsed since disbursement
    days_elapsed := GREATEST(1, EXTRACT(EPOCH FROM (now() - loan_record.disbursement_date)) / 86400)::INTEGER;

    -- Calculate daily interest rate
    daily_rate := loan_record.interest_rate / 100 / 30;

    -- For simplicity, suggest minimum payment as 1/3 of remaining balance
    -- In a real system, this would be more sophisticated
    next_payment := GREATEST(500.00, ROUND(remaining_balance / 3, 2));

    RETURN next_payment;
END;
$$;

-- Function to update loan status based on payments
CREATE OR REPLACE FUNCTION update_loan_status()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    loan_record RECORD;
    total_paid DECIMAL(10,2) := 0;
BEGIN
    -- Get the loan
    SELECT * INTO loan_record FROM public.loans WHERE id = NEW.loan_id;

    IF NOT FOUND THEN
        RETURN NEW;
    END IF;

    -- Calculate total paid
    SELECT COALESCE(SUM(amount), 0) INTO total_paid
    FROM public.payments
    WHERE loan_id = NEW.loan_id AND status = 'completed';

    -- Update outstanding balance
    UPDATE public.loans
    SET outstanding_balance = GREATEST(0, total_amount - total_paid),
        status = CASE
            WHEN total_paid >= total_amount THEN 'paid'
            WHEN now() > due_date AND total_paid < total_amount THEN 'defaulted'
            ELSE 'active'
        END,
        updated_at = now()
    WHERE id = NEW.loan_id;

    RETURN NEW;
END;
$$;

-- Trigger to update loan status when payments are made
CREATE TRIGGER update_loan_status_trigger
    AFTER INSERT OR UPDATE ON public.payments
    FOR EACH ROW
    EXECUTE FUNCTION update_loan_status();