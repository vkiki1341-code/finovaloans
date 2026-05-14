-- Add disbursement tracking to loan_applications
ALTER TABLE public.loan_applications
ADD COLUMN IF NOT EXISTS disbursed_at TIMESTAMPTZ DEFAULT NULL;

-- Update the status check constraint to include "active" status
ALTER TABLE public.loan_applications
DROP CONSTRAINT IF EXISTS loan_applications_status_check;

ALTER TABLE public.loan_applications
ADD CONSTRAINT loan_applications_status_check 
CHECK (status IN ('pending', 'processing', 'pending_disbursement', 'approved', 'active', 'rejected', 'cancelled'));

-- Create index for disbursement query
CREATE INDEX IF NOT EXISTS idx_loan_applications_approved_undisbursed 
ON public.loan_applications(status, disbursed_at)
WHERE status = 'approved' AND disbursed_at IS NULL;

-- Add comment for clarity
COMMENT ON COLUMN public.loan_applications.disbursed_at IS 'Timestamp when the loan was disbursed to the user';
COMMENT ON COLUMN public.loan_applications.status IS 'Application status: pending (fee payment pending) -> processing (fee paid, awaiting disbursement) -> pending_disbursement (fees paid) -> approved (admin approved) -> active (loan created and disbursed) -> rejected/cancelled';
