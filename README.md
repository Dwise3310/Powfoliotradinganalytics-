# Powfolio Trading Analytics

Standalone exchange-synced trading journal. This repository is independent of the Powfolio application.

## Stack
- Next.js 15 App Router
- React 19
- TypeScript
- Tailwind CSS 3
- Supabase Auth and PostgreSQL

## Local setup
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local`.
3. Add the Supabase publishable key from the Supabase Dashboard. Never commit secrets.
4. Run `npm install`, then `npm run dev`.

The initial implementation covers the app foundation, authentication, a private dashboard shell and the database baseline. Exchange API credentials and synchronization are a later step.

## Security
- Publishable keys may be used in browser code. Secret/service-role keys must never be exposed to browsers or committed.
- User-owned rows are protected by Row Level Security.
- Exchange credentials will be stored in a separate encrypted server-side secret store.
- Never grant exchange trading or withdrawal permissions.
