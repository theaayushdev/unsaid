# Deploying 'Unsaid' to Vercel

Your application is production-ready. Follow these steps to deploy it live.

## 1. Push to GitHub
If you haven't already, push your code to a GitHub repository.

## 2. Connect to Vercel
1. Go to [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **"Add New..."** -> **"Project"**.
3. Import your GitHub repository.

## 3. Configure Environment Variables (CRITICAL)
Before clicking "Deploy", you must add the environment variables. 
Find the **"Environment Variables"** section in the Vercel deployment screen and add these three:

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://fpgxhlhrlymcvzfqhptn.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `sb_publishable_JDQW0Urbf5zB6S4vKuKR8Q_6MtL0mZp` |
| `SUPABASE_SERVICE_ROLE_KEY` | `sb_secret_fRK2dtOFhrKB8C7RrGjavw_yRR3bP2Z` |
| `ADMIN_PASSWORD` | *Your secure password (e.g. `MySecret123`)* |

*(Note: These are the same keys currently in your `.env.local` file).*

## 4. Deploy
Click **"Deploy"**. Vercel will build your app.
Once finished, you will get a live URL (e.g., `https://unsaid.vercel.app`).

## 5. Verify Database
Your database is already set up and working. You do not need to do anything else in Supabase.

---
### Troubleshooting
If the build fails on Vercel:
- Ensure you copied the keys exactly without extra spaces.
- Check the "Build Logs" in Vercel for any specific error messages.
