# Loan Disbursement System Setup

This document explains how the automated loan disbursement system works and how to configure it.

## Overview

The loan disbursement process happens after a user completes the following steps:

1. **Apply for Loan** - User submits loan application with personal details
2. **Pay Processing Fee** - User pays 10% processing fee via M-Pesa (application status: `pending` → `processing`)
3. **Pay Disbursement Fee** - User pays 10% disbursement fee via M-Pesa (application status: `processing` → `pending_disbursement`)
4. **Admin Approval** - Admin reviews and approves application (application status: `pending_disbursement` → `approved`)
5. **Automatic Disbursement** - Cron job processes approved applications and creates active loans (application status: `approved` → `active`)

## Disbursement Flow

```
Pending Disbursement (User paid both fees)
    ↓
Admin Approves Application (Almasi page)
    ↓
Application Status: "approved"
    ↓
Disbursement Cron Triggers (manual or scheduled)
    ↓
✓ Create Loan Record in "loans" table
✓ Calculate interest and total amount
✓ Set disbursement date and due date
✓ Update application to "active"
    ↓
User Sees Active Loan on Dashboard
    ↓
User Can Make Repayments
```

## Configuration

### Environment Variables

Add the following to your `.env` file or Vercel environment variables:

```env
# Cron job secret - use a strong random value
CRON_SECRET=your-strong-random-secret-here

# M-Pesa Configuration (existing)
MPESA_BASE_URL=https://sandbox.safaricom.co.ke
MPESA_CONSUMER_KEY=your-consumer-key
MPESA_CONSUMER_SECRET=your-consumer-secret
MPESA_SHORTCODE=123456
MPESA_PASSKEY=your-passkey
MPESA_CALLBACK_URL=https://your-domain.com/api/mpesa/callback
```

### Database Migration

The system requires the following database changes:

```sql
-- Added in migration 20260514000000_add_disbursement_tracking.sql
ALTER TABLE public.loan_applications
ADD COLUMN IF NOT EXISTS disbursed_at TIMESTAMPTZ DEFAULT NULL;

ALTER TABLE public.loan_applications
ADD CONSTRAINT loan_applications_status_check 
CHECK (status IN ('pending', 'processing', 'pending_disbursement', 'approved', 'active', 'rejected', 'cancelled'));
```

## Triggering Disbursement

### Method 1: Manual Trigger (Admin UI)

On the Almasi (Admin) page, click "Process Disbursement" button:

1. Navigate to `/almasi` (admin page)
2. Click "Process Disbursement" button
3. System processes all approved applications
4. Creates loan records and updates statuses

### Method 2: Vercel Cron Jobs (Production)

Configure automatic disbursement with Vercel Cron Jobs:

```json
{
  "crons": [
    {
      "path": "/api/disburse",
      "schedule": "0 */6 * * *"
    }
  ]
}
```

Add to `vercel.json`:

```json
{
  "version": 2,
  "crons": [
    {
      "path": "/api/disburse",
      "schedule": "0 */6 * * *"
    }
  ]
}
```

This schedule means: Run disbursement every 6 hours (0:00, 6:00, 12:00, 18:00 UTC).

### Method 3: External Cron Service

Use a service like EasyCron or AWS EventBridge:

```bash
curl -X POST https://your-app.com/api/disburse \
  -H "Authorization: Bearer your-cron-secret" \
  -H "Content-Type: application/json"
```

## API Endpoint

### POST /api/disburse

Processes all approved applications pending disbursement.

**Authorization:**
```
Authorization: Bearer <CRON_SECRET>
```

**Response:**
```json
{
  "message": "Disbursement processing complete",
  "count": 5,
  "results": [
    {
      "applicationId": "uuid",
      "loanId": "uuid",
      "amount": 5000,
      "status": "success"
    }
  ]
}
```

**Error Response:**
```json
{
  "error": "Unauthorized"
}
```

## Monitoring Disbursement

### Check Pending Applications (Admin)

```sql
SELECT id, user_id, amount_requested, status, created_at
FROM loan_applications
WHERE status = 'approved' AND disbursed_at IS NULL
ORDER BY created_at ASC;
```

### Check Disbursed Applications

```sql
SELECT id, user_id, amount_requested, status, disbursed_at
FROM loan_applications
WHERE status = 'active' AND disbursed_at IS NOT NULL
ORDER BY disbursed_at DESC;
```

### Check Active Loans

```sql
SELECT l.id, l.user_id, l.principal_amount, l.total_amount, l.outstanding_balance, l.due_date
FROM loans l
WHERE l.status = 'active'
ORDER BY l.disbursement_date DESC;
```

## Troubleshooting

### Applications stuck in "approved" status

1. Check if CRON_SECRET is set correctly
2. Verify database migrations have been run: `supabase migration list`
3. Try manual trigger via admin page "Process Disbursement" button
4. Check server logs for errors: `npm run logs`

### Loan not showing up for user

1. Ensure loan application status is "active"
2. Check dashboard query: it fetches loans where `status = 'active'`
3. Verify loan record was created in `loans` table

### M-Pesa related issues

1. Ensure M-Pesa credentials are correct
2. Verify MPESA_CALLBACK_URL is publicly accessible
3. Test M-Pesa endpoint: `curl https://your-app.com/api/mpesa/deposit -X POST`

## Related Files

- **Disbursement Logic:** `src/lib/disbursement.ts`
- **API Endpoint:** `src/server.ts` (handleDisbursementCron)
- **Admin UI:** `src/routes/almasi.tsx` (triggerLoanDisbursement)
- **Database Schema:** `supabase/migrations/20260514000000_add_disbursement_tracking.sql`
- **Config:** `vercel.json` (cron configuration)

## Status Definitions

| Status | Meaning | Next Action |
|--------|---------|-------------|
| `pending` | Application created, waiting for processing fee | User pays processing fee |
| `processing` | Processing fee paid, waiting for disbursement fee | User pays disbursement fee |
| `pending_disbursement` | Both fees paid, awaiting admin approval | Admin reviews and approves |
| `approved` | Admin approved, queued for disbursement | Cron job creates loan and disburses |
| `active` | Loan created and active, user can repay | User makes repayments |
| `rejected` | Admin rejected application | User can apply again |
| `cancelled` | Application cancelled | User can apply again |
