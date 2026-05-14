-- Add pending_disbursement and processing status checks for loan applications
ALTER TABLE public.loan_applications
  DROP CONSTRAINT IF EXISTS loan_applications_status_check;

ALTER TABLE public.loan_applications
  ADD CONSTRAINT loan_applications_status_check CHECK (
    status IN (
      'pending',
      'processing',
      'pending_disbursement',
      'approved',
      'rejected',
      'cancelled'
    )
  );
