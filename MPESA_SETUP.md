# M-Pesa Integration Setup Guide

## Overview

This guide explains how to configure M-Pesa payment integration for local development and production deployment.

## Development Setup (Local Testing)

### 1. Environment Variables

The local development server reads M-Pesa credentials from your `.env` file. These are configured for Safaricom production:

```env
MPESA_BASE_URL="https://api.safaricom.co.ke"
MPESA_SHORTCODE="174379"
MPESA_CONSUMER_KEY="YOUR_PRODUCTION_CONSUMER_KEY"
MPESA_CONSUMER_SECRET="YOUR_PRODUCTION_CONSUMER_SECRET"
MPESA_INITIATOR_NAME="testapi"
MPESA_SECURITY_CREDENTIAL="Safaricom999!*"
Passkey="YOUR_PRODUCTION_PASSKEY"
```

> **Important:** Replace the placeholder values with your actual Safaricom production credentials. The sandbox credentials will not work in production.
> Note: The M-Pesa OAuth token endpoint is called with `GET` and `grant_type=client_credentials` in the query string.

### 2. Local API Endpoint

When running locally (`npm run dev`), the `/api/mpesa/deposit` endpoint uses the credentials from your `.env` file.

**Important:** For production M-Pesa (`MPESA_BASE_URL=https://api.safaricom.co.ke`), the callback URL defaults to your Supabase function: `https://cyswqdjohczomibojrnm.supabase.co/functions/v1/mpesa-callback`. This ensures callbacks are handled securely via your Supabase backend.

You can override this by setting `MPESA_CALLBACK_URL` to any public HTTPS URL if needed.

**Note:** If you see a `502 Bad Gateway` error on the local endpoint, ensure:

- Your `.env` file has valid M-Pesa credentials
- The `npm run dev` process was restarted after updating `.env`

## Vercel/Production Deployment

### 1. Set Environment Variables in Vercel

When deploying to Vercel, you need to configure the same M-Pesa environment variables in your Vercel project settings.

In Vercel dashboard:

1. Go to your project settings
2. Navigate to **Environment Variables**
3. Add each variable:
   - `MPESA_BASE_URL` (set to `https://api.safaricom.co.ke` for production)
   - `MPESA_SHORTCODE` (your production shortcode)
   - `MPESA_CONSUMER_KEY` (your production consumer key)
   - `MPESA_CONSUMER_SECRET` (your production consumer secret)
   - `MPESA_PASSKEY` (or `Passkey`, your production passkey)
   - `MPESA_CALLBACK_URL` (recommended: `https://<your-vercel-domain>/api/mpesa/callback`)

**For production:** Use your actual Safaricom production credentials obtained from the Safaricom Developer Portal.

> Note: If `MPESA_CALLBACK_URL` is not set, the app will default to a Supabase callback endpoint or infer the Vercel app callback URL from the request host.

### 2. Sync with Supabase (Alternative)

Credentials can also be stored in Supabase's `integration_settings` table. Insert rows like:

```sql
INSERT INTO integration_settings (service, key, value) VALUES
  ('mpesa', 'MPESA_BASE_URL', 'https://api.safaricom.co.ke'),
  ('mpesa', 'MPESA_CONSUMER_KEY', 'your-production-key'),
  ('mpesa', 'MPESA_CONSUMER_SECRET', 'your-production-secret'),
  ('mpesa', 'MPESA_SHORTCODE', 'your-production-shortcode'),
  ('mpesa', 'MPESA_PASSKEY', 'your-production-passkey');
```

This is useful if you want to rotate credentials without redeploying.

## Supabase Edge Function Setup

The M-Pesa integration uses Supabase Edge Functions for secure, serverless payment processing:

1. **mpesa-deposit**: Handles STK Push requests (initiate payments)
2. **mpesa-callback**: Processes payment confirmations from Safaricom

Both functions are deployed and available at:

- Deposit: `https://cyswqdjohczomibojrnm.supabase.co/functions/v1/mpesa-deposit`
- Callback: `https://cyswqdjohczomibojrnm.supabase.co/functions/v1/mpesa-callback`

The local `/api/mpesa/deposit` endpoint now uses the Supabase callback URL by default for production M-Pesa.

### 1. Supabase Secrets

Set environment variables for your edge functions:

```bash
supabase secrets set MPESA_BASE_URL=https://api.safaricom.co.ke
supabase secrets set MPESA_CONSUMER_KEY=your-production-key
supabase secrets set MPESA_CONSUMER_SECRET=your-production-secret
supabase secrets set MPESA_SHORTCODE=your-production-shortcode
supabase secrets set MPESA_PASSKEY=your-production-passkey
```

### 2. Deploy Functions

Deploy the functions to Supabase:

```bash
supabase functions deploy mpesa-deposit
supabase functions deploy mpesa-callback
```

## Testing the Integration

### Local Testing

1. Start the dev server: `npm run dev`
2. Navigate to the Payment page
3. Enter test phone number: `0797894003` (Safaricom sandbox test number)
4. Enter amount: Any amount > 0
5. Click "Pay Now"
6. Complete the M-Pesa prompt

### Troubleshooting

**Error: "Failed to get access token: 400"**

- Verify M-Pesa credentials in `.env` or Vercel/Supabase settings
- Check that credentials match your Safaricom account
- Ensure baseUrl is correct (sandbox vs production)

**Error: "502 Bad Gateway"** (Local API)

- Restart the dev server after updating `.env`
- Verify all required M-Pesa keys are present
- Check that `MPESA_CONSUMER_KEY` and `MPESA_CONSUMER_SECRET` are not empty

**Error: "Method not allowed"** (Supabase Function)

- Ensure you're making a POST request
- Send valid JSON body with: `phoneNumber`, `amount`, and either `loanApplicationId` or `paymentReference`

## Production Considerations

1. **Use production Safaricom credentials** - Don't deploy sandbox credentials to production
2. **Set MPESA_CALLBACK_URL** - Point to your production domain for payment callbacks
3. **Enable Deployment Protection** - In Vercel, use a bypass secret for direct API access if needed
4. **Monitor M-Pesa API errors** - Check logs for authentication failures

## API Callback Setup

M-Pesa will POST payment confirmations to the Supabase Edge Function at:

```
https://cyswqdjohczomibojrnm.supabase.co/functions/v1/mpesa-callback
```

This endpoint automatically:

- Updates loan application status to "processing" on successful payment
- Updates payment records with M-Pesa receipt number
- Handles failed transactions by setting status to "failed"

The callback function uses your Supabase database directly for secure, backend-only processing.

---

For more information, see the [Vercel Best Practices](./AGENTS.md) and [Supabase Documentation](https://supabase.com/docs/guides/functions).
