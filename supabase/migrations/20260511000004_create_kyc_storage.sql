-- Create storage bucket for KYC documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'kyc_documents',
  'kyc_documents',
  false,
  5242880, -- 5MB limit
  ARRAY['image/jpeg', 'image/png', 'image/jpg']
)
ON CONFLICT (id) DO NOTHING;

-- Policy for users to upload their own KYC documents
CREATE POLICY "Users can upload their own KYC documents" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'kyc_documents' AND auth.uid()::text = (storage.foldername(name))[1]);

-- Policy for users to view their own KYC documents
CREATE POLICY "Users can view their own KYC documents" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'kyc_documents' AND auth.uid()::text = (storage.foldername(name))[1]);
