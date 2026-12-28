---
name: trading-analytics-ui-ux
description: Product-specific UI and UX standards for the Powfolio Trading Analytics app. Use when designing, implementing, reviewing or polishing any page or component.
---

Read `docs/ui-ux/DESIGN-SYSTEM.md` and `docs/ui-ux/REFERENCE-STACK.md` before changing UI. Preserve existing business logic, data flow, route guards and Supabase integrations. Build one page at a time. When the task is ready, merge the PR immediately, verify production deployment and tell the user what is live.

# Workflow

1. Inspect the current page and all child components it uses.
2. Record existing behaviour, props, query dependencies, callbacks, roles, permissions and loading/empty/error/success states.
3. Name the screen's primary user decision. Use UI UX Pro Max as the master reference; query only the relevant UX, dashboard, charts, typography or stack guidance.
4. Establish or preserve the product-specific design direction. Do not treat website/landing-page instructions as default guidance for internal operational screens.
5. Review conceptual truth first, information structure second, visual styling third. Avoid generic KPI grids, bento-by-default, nested cards, decorative metrics and empty brand copy.
6. Select a component only when it solves a real need. Inspect the exact component API, styling model, licensing and accessibility behaviour before adoption. Keep the existing Next.js 15, React 19 and Tailwind 3 stack unless a concrete, approved need justifies change.
7. Apply motion only when it clarifies feedback, state or spatial continuity. Use existing tokens; prefer CSS for simple transitions; include reduced-motion and interruption behaviour. Never animate live trading values just for decoration.
8. Apply the design system. Keep changes presentational unless a UI interaction defect is proven and separately scoped.
9. Self-review with the No Slop UI and Design Anti-Slop checklists, then an Impeccable-style critique/audit. Fix the highest-impact conceptual and interaction issues before cosmetic details.
10. Check desktop, tablet and mobile layout, focus/keyboard, touch, reduced motion and real loading/success/error feedback.
11. Run `npm run typecheck`, `npm run lint` and `npm run build`.
12. Review the diff for accidental business-logic changes. Never remove an existing feature to simplify UI.
13. Open one focused pull request per page/area. Once CI/review is adequate, merge immediately, verify the production deployment is READY and report the exact live pages/changes.

# Protected behaviour

- Do not change Supabase RPC/table names, RLS, server/client boundaries, auth redirects or cookie/session logic as part of visual work.
- Do not modify exchange API or Edge Function behaviour in a UI PR.
- Do not change PnL, ROI, margin, fees, funding, price or FX calculations.
- Do not remove Last/Mark price distinctions, polling, WebSocket subscriptions, pagination, filters, record details or admin monitoring categories.
- Do not invent metrics or show illustrative values as real account data.
- Do not log or persist API credentials.
- Destructive actions retain explicit confirmation.
- Do not install a library, CLI, plugin or agent hook just because a reference recommends it. Inspect the installer's changes and dependencies first; preserve the project's stack and ask before adding material runtime weight.

# Current page scope

- `/dashboard`: analytics, positions, performance, heatmap and unified trading ledger.
- `/ops`: platform operations, API/sync telemetry, alerts, users and administration.
- `/apis`: exchange connections, permissions, sync status and safe connection actions.

The landing page and onboarding are not current redesign priorities unless the user changes scope.
