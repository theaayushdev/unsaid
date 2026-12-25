# Deploying Unsaid

Never write real keys in this file or anywhere else in the repository.

## 1. Database

1. Open your project in the [Supabase dashboard](https://supabase.com/dashboard). Restore it if it is paused, or create a new one.
2. If a secret key was ever committed, create a new one in the API key settings and delete the old one. Removing it from a file is not enough, because git keeps the history.
3. Open the SQL editor, paste all of `supabase/schema.sql` and run it. It keeps existing posts and is safe to run again.

## 2. Environment variables

Add these in Vercel under **Settings > Environment Variables**, and in `.env.local` for local work:

| Name | Value |
|------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Your secret (service role) key |
| `ADMIN_PASSWORD` | A long random password, used at `/devunsaid` |

`NEXT_PUBLIC_SUPABASE_ANON_KEY` is no longer used and can be removed.

## 3. Deploy

Run the SQL before you deploy: this version needs the new columns, and the older version stops working once the SQL has run. Then push to the branch Vercel deploys from. Changes to environment variables need a redeploy.

## 4. Check

- Release a post, open its private link, reply to it, then take it back.
- Sign in at `/devunsaid` and look at the Reported tab regularly. Three reports hide a post until you approve it.
