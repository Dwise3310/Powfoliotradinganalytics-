# Powfolio Trading Analytics
Standalone exchange-synced trading journal.

## Stack
- Next.js 15 App Router, React 19 and TypeScript
- Tailwind CSS 3
- Supabase Auth and PostgreSQL

## Local setup
1. Install Node.js 20 or newer.
2. Copy `.env.example` to `.env.local`.
3. Set the Supabase publishable key (never commit secrets).
4. Run `npm install`, then `npm run dev`.

## Initial foundation
The foundation includes the landing page, email/password auth, private dashboard shell and owner-scoped database tables. Exchange API connections and synchronization are subsequent implementation work.

## Supabase Auth
Add `http://localhost:3000/auth/callback` and the eventual Vercel callback URLs to Auth's allowed redirect URLs. Verify email confirmation and SMTP delivery before inviting users.

## Security
Publishable keys may be used in browser code. Secret/service-role keys must never be exposed to browsers or committed. User-owned rows use RLS. Exchange credentials will use encrypted server-side secret storage. Never grant exchange trading or withdrawal permissions.
