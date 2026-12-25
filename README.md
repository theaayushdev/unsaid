# Unsaid

**Unsaid** is a place for the words you couldn’t send, for the feelings you kept inside.

It’s a safe space to pour out your heart, to share thoughts, love, or emotions without fear. Here, every word matters, even the ones left unsaid.

Sometimes, we carry messages in our hearts that never reach the people we care about. **Unsaid** gives them a home a place where your emotions can exist freely, beautifully, and anonymously.

Because even if the world never sees them, your feelings are real, and they deserve to be felt.

> Let your heart speak. Let it be heard, even if it’s only here.

## Development

```bash
cp .env.example .env.local   # then fill it in
npm install
npm run dev
```

Set up the database with `supabase/schema.sql`. See [VERCEL_DEPLOY.md](VERCEL_DEPLOY.md) for the full steps.

`npm test`, `npm run lint` and `npm run typecheck` check the code.

The browser only talks to the routes in `app/api`. Those check every request and are the only code that reaches the database. Content rules live in `lib/safety.ts`, and login, rate limits and tokens in `lib/security.ts`.
