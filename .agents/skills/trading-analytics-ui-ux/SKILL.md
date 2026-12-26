---
name: trading-analytics-ui-ux
description: Product-specific UI and UX standards for the Powfolio Trading Analytics app. Use when designing, implementing, reviewing or polishing any page or component.
---

Read `docs/ui-ux/DESIGN-SYSTEM.md` before changing UI. Preserve existing business logic, data flow, route guards and Supabase integrations. Build one page at a time and run the full CI commands before proposing a merge.

# Workflow
1. Inspect the current page and all child components it uses.
2. Record existing behaviour, props, query dependencies, callbacks and error states.
3. Apply the design system. Keep changes presentational unless a UI interaction defect is proven and separately scoped.
4. Check responsive layout, focus/keyboard interaction, reduced motion and loading/success/error feedback.
5. Run `npm run typecheck`, `npm run lint` and `npm run build`.
6. Review the diff for accidental business-logic changes. Never remove an existing feature to simplify UI.
7. Open one focused pull request per page/area, with screenshots and a behaviour-preservation checklist.

# Protected behaviour
- Do not change Supabase RPC/table names, RLS, server/client boundaries, auth redirects or cookie/session logic as part of visual work.
- Do not modify exchange API or Edge Function behaviour in a UI PR.
- Do not change PnL, ROI, margin, fees, funding, price or FX calculations.
- Do not remove Last/Mark price distinctions, polling, WebSocket subscriptions, pagination, filters, record details or admin monitoring categories.
- Do not invent metrics or show illustrative values as real account data.
- Do not log or persist API credentials.
- Destructive actions retain explicit confirmation.
