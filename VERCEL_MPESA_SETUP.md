# Vercel M-Pesa Production Setup

## The Problem

M-Pesa works locally because your `.env` file contains the credentials. **On Vercel, these environment variables are not automatically transferred** — the `.env` file is not deployed to production.

## Solution: Set Vercel Environment Variables

### Step 1: Get Your M-Pesa Credentials from Local `.env`

From your local `.env` file, you need these values:

```env
MPESA_BASE_URL="https://api.safaricom.co.ke"
MPESA_CONSUMER_KEY="YOUR_KEY"
MPESA_CONSUMER_SECRET="YOUR_SECRET"
MPESA_SHORTCODE="4010727"
Passkey="YOUR_PASSKEY"
```

Also, ensure you have Supabase credentials:

```env
SUPABASE_URL="https://cyswqdjohczomibojrnm.supabase.co"
SUPABASE_PUBLISHABLE_KEY="YOUR_KEY"
SUPABASE_SERVICE_ROLE_KEY="YOUR_KEY"
```

### Step 2: Add Environment Variables to Vercel

1. Go to **Vercel Dashboard** → Your Project
2. Click **Settings** → **Environment Variables**
3. Add the following variables (copy values from your `.env`):

| Variable                    | Value                                             | Source                            |
| --------------------------- | ------------------------------------------------- | --------------------------------- |
| `MPESA_BASE_URL`            | `https://api.safaricom.co.ke`                     | From `.env`                       |
| `MPESA_SHORTCODE`           | Your shortcode                                    | From `.env` MPESA_SHORTCODE       |
| `MPESA_CONSUMER_KEY`        | Your consumer key                                 | From `.env` MPESA_CONSUMER_KEY    |
| `MPESA_CONSUMER_SECRET`     | Your consumer secret                              | From `.env` MPESA_CONSUMER_SECRET |
| `Passkey`                   | Your passkey                                      | From `.env` Passkey               |
| `MPESA_CALLBACK_URL`        | `https://<your-vercel-domain>/api/mpesa/callback` | Your production URL               |
| `SUPABASE_URL`              | Your Supabase URL                                 | From `.env`                       |
| `SUPABASE_PUBLISHABLE_KEY`  | Your publishable key                              | From `.env`                       |
| `SUPABASE_SERVICE_ROLE_KEY` | Your service role key                             | From `.env`                       |

### Step 3: Redeploy to Vercel

After adding environment variables, you need to redeploy:

```bash
vercel --prod
```

Or in Vercel Dashboard, go to **Deployments** → Click the last deployment → Click **Redeploy** (it will pick up the new env vars).

### Step 4: Test M-Pesa on Vercel

1. Visit your Vercel production URL
2. Go to Payment page
3. Enter a phone number and amount
4. Click "Pay Now"
5. Check for the M-Pesa prompt (or check logs for errors)

## Troubleshooting

### Error: "M-Pesa integration is not configured"

**Cause:** Env vars are missing or empty on Vercel.

**Fix:**

1. Double-check all env vars were added correctly in Vercel Settings
2. Ensure you copied the full values (check for truncation)
3. Redeploy: `vercel --prod`
4. Check Vercel function logs: Dashboard → Deployments → latest → Logs

### Error: "Failed to get access token: 400"

**Cause:** M-Pesa credentials are incorrect or the API is rejecting them.

**Fix:**

1. Verify credentials match your Safaricom account
2. Check that `MPESA_BASE_URL` is `https://api.safaricom.co.ke` (production)
3. Ensure `MPESA_CONSUMER_KEY` and `MPESA_CONSUMER_SECRET` are for production, not sandbox

### Error: "Could not load M-Pesa configuration from database"

**Cause:** Supabase connection failed or `SUPABASE_SERVICE_ROLE_KEY` is not set.

**Fix:**

1. Add `SUPABASE_SERVICE_ROLE_KEY` to Vercel env vars
2. Ensure the key is valid (copied from Supabase dashboard → Settings → API)
3. Check Vercel logs for detailed error message

## Vercel Logs

To debug M-Pesa issues on Vercel:

1. Go to **Vercel Dashboard** → Your Project
2. Click **Deployments** → Select the latest deployment
3. Click **Logs** to see real-time server errors
4. Look for "M-Pesa" related errors

## Security Notes

⚠️ **Never commit your M-Pesa credentials or API keys to git.**

The `.env` file should stay local and private. Environment variables set in Vercel are encrypted and only accessible by your deployment.

## Next Steps

1. Set all environment variables in Vercel ✅
2. Redeploy: `vercel --prod` ✅
3. Test M-Pesa on production ✅
4. Monitor Vercel logs for any issues ✅
