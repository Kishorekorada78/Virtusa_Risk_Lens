# RiskLens

Hospitalisation-risk scoring for health-plan care teams — **front end only**, React 18 + Vite + TypeScript, with a typed mock service layer designed to be replaced by a Java Spring Boot REST API later. No backend, no auth providers, no database. **All data in this app is sample data, not real results.**

## Getting started

```bash
npm install
npm run dev        # local dev server
npm run build      # typecheck + production build
npm run preview    # serve the production build
```

Node 18+ recommended. Fonts (Manrope headings, Inter body) are self-hosted via `@fontsource-variable` — no external font CDN.

## What's inside

| Area | Choice |
| --- | --- |
| UI | React 18, Vite 5, TypeScript (strict), Tailwind CSS 3.4 (token-driven) |
| Components | shadcn/ui-style hand-vendored Radix primitives in `src/components/ui` |
| State | TanStack Query v5 for all server-shaped data |
| Forms | react-hook-form + zod (`src/lib/validators.ts`) |
| Charts | Recharts (evidence + home insight) |
| Motion | Framer Motion (`src/lib/motion.ts` holds the easing/duration/spring tokens) |
| Routing | React Router v6 with role guards (`src/components/layout/guards.tsx`) |
| Theme | next-themes (system default, user choice persists), tokens in `src/index.css` |
| Toasts | sonner (the only place semantic success/warning/danger colours are used) |

## Design system — "Calm Clinical"

Tokens live as CSS variables in `src/index.css` (HSL triplets) and are mapped in `tailwind.config.ts`. Class names: `bg-background`, `bg-surface`, `bg-surface-2`, `border-border`, `text-foreground`, `text-muted`, `bg-accent`, `bg-accent-soft`, `text-on-accent`, `rounded-card` (16px), `rounded-control` (12px), `shadow-card` / `shadow-card-hover` (light only; dark mode uses borders + surface lift instead of shadows).

- One muted accent (~10% of screen), flat background with a single faint radial accent tint (≤6%).
- Risk tiers: **High** = filled accent chip, **Medium** = accent-soft chip with accent text, **Lower** = neutral chip. Text label always present.
- Motion: `cubic-bezier(.2,.8,.2,1)`, 150–250 ms interactions, 400–600 ms entrances, springs at stiffness 500 / damping 32. Page transitions fade + 8px slide; cards stagger 60 ms; numbers count up; bars/rings/lines draw in; skeletons shimmer. `prefers-reduced-motion` is honoured globally (`MotionConfig reducedMotion="user"` + CSS guards).
- Feedback colours (success/warning/danger) appear **only** in toasts and validation errors. The dark-mode values are lightened variants of the specified hexes to keep text ≥4.5:1 contrast on dark surfaces.

## Roles and routes

| Route | Care manager | Data engineer |
| --- | --- | --- |
| `/home` (bento) | ✓ | |
| `/upload`, `/mapping` | | ✓ |
| `/worklist`, `/members`, `/member/:id` | ✓ | |
| `/evidence`, `/audit` | ✓ | ✓ |

Auth is a **mock session** (`src/services/session.tsx`): the role comes from the sign-in/register selector; "Keep me signed in" chooses localStorage vs sessionStorage. Route guards bounce unauthenticated users to `/login` and wrong-role users to their role's home. Sign out clears the session.

## Service layer (the Spring Boot swap point)

```
src/services/
  api/client.ts    # RiskLensApi interface — the contract the UI talks to (+ REST mapping table)
  api/mock.ts      # in-memory implementation with 400–700ms fake latency
  api/http.ts      # fetch helpers ready for the future HttpRiskLensApi
  api/index.ts     # single swap point: export const api = mockApi
  api/hooks.ts     # TanStack Query hooks (useWorklist, useMember, useMapping, …)
  mock/data.ts     # typed seed data: members, reasons, mapping fields, evidence, audit
  session.tsx      # mock auth store
```

To connect the Java backend:

1. Implement `HttpRiskLensApi implements RiskLensApi` in `src/services/api/http.ts` using the provided `http.get/post/put` helpers and `API_BASE` (`VITE_API_BASE_URL`, default `/api`).
2. Change `src/services/api/index.ts` to export the new implementation.
3. No page, hook, or component code changes — everything goes through the interface and TanStack Query.

The mock mutates in-memory state (approvals, reviews, notes, capacity) so the UI behaves realistically within a session; a refresh reseeds. Placeholder content is intentional and visible: `[NAME]`, `[EMAIL]`, `[DATE]`, `[DATASET NAME]`, `[ORGANISATION NAME]`, `[PASSWORD RULE]`, `[TERMS]`, `[PRIVACY NOTICE]`.

## Accessibility & responsiveness

Real buttons/links, labelled inputs, `aria-label`s on every icon button, visible 2px accent focus ring, 44px touch targets, tables scroll inside their own container, sidebar becomes a drawer under `lg`, and everything is checked down to a 375px viewport. Animations touch only `transform` and `opacity` (the card spotlight updates two CSS variables on pointer move).

## Known sample-data rules

Every number, member ID, and chart value is labelled "Sample data, not real results". The fast-onboarding claim says it is *designed for about a day and will be measured in a pilot — not proven*. No customers, statistics, or testimonials are invented; people shown (e.g. "D. Ward") are fictional sample users of the demo.
