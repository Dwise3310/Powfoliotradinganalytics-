# Trading Analytics UI/UX System

## Product intent
A serious, private trading analytics workspace. It should feel like a refined financial terminal, not a generic SaaS template. It must support rapid scanning, confident interpretation of performance, safe exchange-key management, and high-density information without visual clutter.

## Visual direction
- Preserve charcoal/near-black surfaces and warm gold identity.
- Use DM Sans for interface/body, Manrope for headings, DM Mono for identifiers and dense numeric readouts.
- Use restrained warm glow only on top-level highlights and active states; avoid decorative gradient panels everywhere.
- Prefer editorial hierarchy, alignment, whitespace, subtle separators and typographic rhythm over nesting every element in cards.
- Use cards only when they establish a distinct interactive surface, data group or state boundary.
- Avoid glassmorphism, rainbow gradients, fake metrics, decorative charts pretending to be live data, and overanimated backgrounds.
- Motion is purposeful: route/page entrance 180–420ms, CTA hover 140–200ms, menu/drawer 180–240ms, success confirmation 160–240ms. Respect reduced motion.
- Semantic colors: emerald for success/profit, rose for negative PnL/error/critical, amber for warnings/pending, blue for neutral/system info. Never use color alone to convey state.

## Global interaction standards
- Touch targets at least 44x44px.
- Visible keyboard focus, descriptive labels, aria-live for asynchronous state changes, correct dialog semantics and keyboard escape behaviour.
- CTAs transition through idle/loading/success/error/disabled states. Never simulate success before a server response.
- Show errors adjacent to the control or affected page region; preserve entered non-secret form values when safe.
- Never persist API secrets in local storage, analytics, or logs.
- Tables may scroll within their own region on mobile, but the page itself must not overflow horizontally.
- Use tabular numerals for PnL, prices, dates, counts and IDs.
- Distinguish success, error, pending and unknown with text as well as color.

## Route requirements

### Landing /
Editorial hero, clear product promise, one primary CTA. Product previews must be labelled illustrative, never fabricated account/market data. Explain read-only security, connected-account separation, journal and live positions.

### Login / Signup
Focused two-column desktop layout, compact single-column mobile. Preserve Supabase Auth behaviour and safe next-path redirects. Password visibility toggle, inline validation, async pending state, email-confirmation success and accessible errors. No unimplemented OAuth options.

### Exchange chooser /connect
Show Bybit as the only available connector. Mark future providers unavailable. Do not imply Binance/OKX/DEX integrations are operational.

### Bybit connection /connect/bybit
Lead with read-only trust and environment selection. Explain Live permission verification vs Demo user-attested permissions. Keep API fields masked and never persist credentials in browser storage. Progress must reflect real server stages. Show actionable failure reason. Keep deletion confirmation.

### API key management /apis
Present each connection as a clear row/surface, not a dashboard card grid. Surface environment, key suffix, permission verification, status and last successful sync. Rename, sync and delete show loading/success/error states. Destructive deletion explicitly explains records affected.

### Analytics dashboard /dashboard
Preserve every calculation, filter, source selection, currency conversion, privacy setting, ticker WebSocket and position polling.
Hierarchy: headline metrics, live open positions, daily/monthly performance, calendar, unified ledger, exchange connections.
Keep Live vs Demo and source visible. Unrealized PnL stays tied to mark price; show Last and Mark separately. Gains emerald, losses rose; neutral values foreground.
Mobile calendar remains a compact contribution-style heatmap; desktop retains detailed calendar.
Ledger may scroll within its own region or adapt to detail rows, but never remove fields.
Loading, empty, error distinguish no data from unavailable data and failed sync.

### Operations /ops
Keep all nine existing sections and admin-only server authorization. Compact operations shell, stable desktop side navigation, compact mobile section selector. Critical alerts prominent but not noisy. Amber warnings, emerald healthy, neutral unknown/disconnected. Preserve truthful "not connected" provider metrics.

## Components and motion
- Prefer shadcn/ui accessible primitives where semantics fit; copy components into the project and customize to the existing Tailwind 3 tokens. Do not replace the stack or run global init blindly.
- Use Magic UI sparingly for subtle list entrance, CTA loading shimmer, and animated number transitions only after confirmed data changes.
- Avoid continuous animation on PnL, charts, tables, critical alerts or content users must read.
- Toasts for non-critical saves; persistent inline messages for connection failures and sync outcomes.
- Skeletons only when dimensions are reserved to prevent layout shift.

## Acceptance gate
- Typecheck, lint, production build.
- Desktop widths 1440/1280/1024 and mobile 390/360.
- Test keyboard navigation and reduced motion.
- Test login/signup redirect, Bybit Live/Demo validation, successful/failed connection, rename, manual sync, deletion confirmation, dashboard source/currency filters, global PnL privacy, heatmap dialog, ledger filters/details/pagination, LivePositions WebSocket and Ops actions.
- No database migrations or Edge Function changes as part of visual-only work.
