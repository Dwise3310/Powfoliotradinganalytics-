# UI/UX Reference Stack

This is the project's reference map for UI design, implementation and self-review. It is a **design/tooling stack, not a runtime dependency list**. Each source is used for the job it is good at; no repository's generic rules override this product's requirements, existing design tokens, accessibility, live-data correctness or user instructions.

## Primary design intelligence

### UI UX Pro Max — master reference
Source: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill

Use this first when setting or revisiting cross-page design direction. It contains searchable guidance for visual styles, product palettes, typography pairings, UX rules, icon systems, charts and technology stacks.

Use the smallest relevant query: a design-system query for a new cross-page direction; a targeted UX/accessibility/chart query for one problem; then a Next.js/React/Tailwind stack query for implementation details. Verify that every retrieved pattern fits a high-density financial workspace before using it. Do not copy a marketing/landing-page pattern into an internal dashboard just because it ranks highly.

Codex installer documented upstream: `npm install -g ui-ux-pro-max-cli`, then `uipro init --ai codex`. This has **not** been run as part of this documentation change. Do not add the CLI as a production application dependency.

## Specialised references

| Source | Best use in this product | How to apply |
|---|---|---|
| [Affect UI](https://github.com/flohoeller/affectui) | React component examples for data tables, KPI/breakdown charts, filters, notifications, decision inboxes and future autonomous-agent views. | Inspect the exact clean item reference and props before adopting. Prefer the `*-clean` examples where available. Treat each component as source to evaluate, not as a requirement to install. Check whether it fits React Server Components, the current Tailwind tokens and existing interaction state. Pro-only components need the user's own entitlement. |
| [Hallmark](https://github.com/Nutlope/hallmark) | Anti-generic visual craft, material/theme direction and deterministic design review. | Use its floor/finish thinking selectively. Its main workflow targets websites and brand pages; do not impose its hero, copy quota or page-theme workflow on Analytics/Ops/API. Do not run `/hallmark redesign` unless the user explicitly asks for a Hallmark redesign. |
| [Emil Kowalski — Skills](https://github.com/emilkowalski/skills) | Motion design and animation self-review. | Use `emil-design-eng` for one new motion decision and `improve-animations` for an audit/review of existing motion. Every animation needs a purpose; prefer the cheapest implementation; reuse existing tokens; include reduced-motion and interruption behaviour. Never animate live P&L values or data traces just for spectacle. |
| [No Slop UI](https://github.com/LeoStehlik/no-slop-ui) | Operational dashboard, forms and tables review. | Check whether the primary action is findable, data density is scannable, real states exist, mobile behaviour is usable and actions preserve permissions. Its own instruction is to respect the repository's existing system; it is a review layer, not a stack migration. |
| [Moodboard First](https://github.com/adeline-ai/moodboard-first) | Establish and preserve art direction when a new page or coherent visual family is being designed. | Use a brief and one agreed visual direction. Mark decisions as `given`, `seen` or `proposed`; keep a project design record. The user supplied repository references, not an approved image moodboard, so do not claim that an image board has been created or approved. |
| [Impeccable](https://github.com/pbakaus/impeccable) | Self-review and final polish of existing screens. | Use the critique mindset to rank usability/visual issues, and audit for measurable accessibility, responsive, performance and theme defects. Polish must preserve existing content, wiring and design system. The upstream installer and browser tooling have not been installed or run by this documentation change. |
| [Anthropic Agent Skills — Frontend Design](https://github.com/anthropics/skills/tree/main/skills/frontend-design) | Design point of view and grounding decisions in the actual product. | Use as a secondary creative brief: choose type, palette and structure based on the product and actual data. Avoid defaulting to generic dashboard patterns. Its per-skill licence is Apache 2.0; retain the upstream notice if its files are ever vendored. |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | Cross-page design intelligence and targeted lookup. | This is the master reference above, not another runtime package. |
| [Design Anti-Slop](https://github.com/prathameshagrawal/design-anti-slop) | Diagnose sameness at the conceptual, structural and visual levels. | Fix in that order. A colour swap does not repair a generic information architecture, a false data claim or a missing functional state. |
| [Taste Skill](https://github.com/Leonxlnx/taste-skill) | Product workspace composition and data visualisation. | Use the workspace guidance to keep work, evidence and frequent tools visible. Use data-picture guidance to choose chart geometry from the question being answered; keep exact lookups in the ledger. Its landing-page-specific workflows are not the governing direction for this plugin-like product. |

## Application order for each page

1. **Understand the task:** inspect the page, its current states, actual data and neighbouring product patterns. Name the user decision the page supports.
2. **Choose direction:** use UI UX Pro Max for the relevant product/UX query. Preserve the existing charcoal/gold financial-terminal identity unless a deliberate change is proposed and approved.
3. **Choose structure:** use No Slop UI and Design Anti-Slop to test conceptual truth first, information architecture second, visual styling third. Do not default to identical KPI cards, bento grids, nested cards, marketing heroes or decorative metrics.
4. **Choose components:** consult Affect UI or existing shadcn/Radix patterns only for a specific need. Read exact API and keyboard behaviour before using; do not introduce a new UI framework wholesale.
5. **Choose motion:** apply Emil's purpose/frequency gate. Motion should clarify feedback, state or spatial continuity. Data used to make trading decisions remains visually stable.
6. **Self-review:** run the No Slop checklist and an Impeccable-style critique/audit. Rank issues by task impact, not by ease or cosmetic visibility.
7. **Verify:** compare the same data and state at desktop, tablet and phone sizes; test keyboard, touch, reduced motion, empty/loading/error/success states and real CTAs.
8. **Ship:** preserve application logic, run typecheck/lint/build, merge the completed PR immediately, verify Vercel production READY, then report exactly which pages and changes are live.

## Product-specific constraints

- Core focus: `/dashboard` (Analytics), `/ops` (Operations) and `/apis` (API connections). The public landing page is not the current redesign priority.
- Preserve the charcoal/near-black and warm gold identity, DM Sans / Manrope / DM Mono typography and semantic emerald/rose/amber/blue states unless a proposed change is approved.
- No fake or illustrative account metrics. No invented provider coverage or feature availability.
- Preserve all P&L/ROI/fees/funding/FX calculations, global P&L privacy, Live/Mark distinctions, WebSocket and polling behaviour, ledger details, Ops permissions and connection actions.
- Do not install ten competing design systems. Reuse the current Next.js 15, React 19, Tailwind 3 and existing icon/component stack unless an evaluated component solves a concrete problem.
- Do not run an upstream installer that overwrites project configuration, changes Tailwind versions, adds large dependencies or installs hooks without inspecting its file changes first.
