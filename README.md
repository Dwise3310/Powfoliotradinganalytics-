# Powfolio Trading Analytics

Standalone exchange-synced trading journal, developed independently of the Powfolio application.

## Stack
- Next.js 15 App Router, React 19 and TypeScript
- Tailwind CSS 3
- Supabase Auth and PostgreSQL

## Local setup
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local`.
3. Add the Supabase publishable key from the Supabase Dashboard. Never commit secrets.
4. Run `npm install`, then `npm run dev`.

## Phase 1 foundation
The initial app includes a landing page, email/password authentication, a private dashboard shell and an owner-scoped database baseline. Exchange API credentials and synchronization are a later implementation step.

## Supabase configuration
Add the local and deployed application callback URLs to Supabase Auth's allowed redirect URLs:
- `http://localhost:3000/auth/callback`
- The appropriate Vercel preview and production callback URLs.

Verify email confirmation and SMTP delivery before inviting real users.

## Security
- Publishable keys may be used in browser code. Secret/service-role keys must never be exposed to browsers or committed.
- User-owned rows are protected by Row Level Security.
- Exchange credentials will use a separate encrypted server-side secret store.
- Never grant exchange trading or withdrawal permissions.
