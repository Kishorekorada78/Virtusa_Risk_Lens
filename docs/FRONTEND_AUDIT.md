# RiskLens Frontend Audit (Phase 1)

## 1. Repository & Toolchain Baseline

- **Repository**: `Virtusa_Risk_Lens` (branch `raju-risklens`, clean working tree prior to Phase 1 changes)
- **Framework & Libraries**:
  - React `18.3.1`, Vite `5.4.21` (`^5.4.11`), TypeScript `5.6.3`
  - Tailwind CSS `3.4.15` + `tailwindcss-animate`
  - Radix UI primitives (`avatar`, `checkbox`, `dialog`, `dropdown-menu`, `label`, `select`, `separator`, `slot`, `tabs`, `tooltip`)
  - TanStack Query `5.59.0`, React Router DOM `6.28.0`
  - Framer Motion `11.11.17`, Recharts `2.13.3` (`2.15.4` installed), React Hook Form `7.53.2`, Zod `3.23.8`, Lucide React `0.468.0`, `next-themes` `0.4.3`, `sonner` `1.7.0`, `cmdk` `1.0.4`
- **Baseline Commands Executed**:
  - `npm ci`: Exited `0` (237 packages added; npm 12 reported `esbuild@0.21.5` install script blocked by `allowScripts`, while prebuilt `@esbuild/win32-x64/esbuild.exe` is present and Vite runs normally).
  - `npm run typecheck` (`tsc -b`): Exited `0`, zero TypeScript errors.
  - `npm run build` (`tsc -b && vite build`): Exited `0`, 2,751 modules transformed.

## 2. Active Theme & Design Token Verification

- `src/index.css` matches `saved-themes/emerald-cobalt-classic/index.css` line-for-line.
- Verified palette tokens:
  - Primary brand / Emerald green: `#059669` (`--primary` / `--primary-brand: 161.4 93.5% 30.4%`)
  - Accent / Cobalt blue: `#2563EB` (`--accent: 221.2 83.2% 53.3%`, `--accent-strong: 224.3 76.3% 48%`)
  - Midnight navy foreground / dark showcase: `#0F172A` (`--foreground`, `--navy-hsl`)
  - Slate white canvas: `#F8FAFC` (`--background: 210 40% 98%`)
  - Dark mode obsidian canvas & chrome surface: `--background: 222 20% 5%`, `--surface: 220 17% 9.5%`, `--surface-chrome: 218 25% 6.3%`
- Fonts: `@fontsource-variable/inter` (body) and `@fontsource-variable/manrope` (headings) bundled locally in `src/main.tsx`.

## 3. Baseline Build & Architecture Findings

### 3.1 Build Warnings
- **Mixed static + dynamic import of `src/services/mock/data.ts`**: Vite reports that `src/services/api/mock.ts` dynamically imports `mock/data.ts` (`homeStats`, `seedEvidence`), while `mock.ts`, `MemberRow.tsx`, `FloatingCardStack.tsx`, `HomePage.tsx`, `MemberPage.tsx`, `MembersPage.tsx`, and `WorklistPage.tsx` statically import it, preventing chunk separation and leaking mock internals into UI components.
- **Large main JS bundle**: `dist/assets/index-*.js` is ~1,203 kB (~354 kB gzipped) without route-level or vendor code splitting.

### 3.2 Navigation & Layout Findings
- `src/components/layout/Sidebar.tsx`: Fixed `w-[248px]` desktop panel (`hidden lg:flex`). No collapse (`~72px`) or hidden (`0px`) state, no `localStorage` persistence, and no toggle button in `Sidebar` or `AppShell`.
- `src/components/layout/SidebarNav.tsx`: Already accepts `collapsed?: boolean`, but `Sidebar.tsx` never passes it; icon-only links lack accessible tooltips when collapsed.
- `src/components/layout/AppShell.tsx`: Top `<header>` and `Sidebar` use solid `bg-surface dark:bg-surface-chrome` without subtle glassmorphism (`backdrop-filter`) or fallback support.

### 3.3 API & Integration Blockers
1. **Unconditional mock wiring**: `src/services/api/index.ts` unconditionally exports `mockApi` (`export const api: RiskLensApi = mockApi`) with no explicit mode switch (`mock` vs `http`).
2. **Incomplete HTTP client**: `src/services/api/http.ts` only provides `get`, `post`, `put` JSON helpers and does not implement `RiskLensApi`, `FormData` uploads, query serialization, `PATCH`, `credentials: 'include'`, CSRF header forwarding, `204` empty responses, or structured error parsing.
3. **Upload flow discards real `File`**: `src/pages/UploadPage.tsx` extracts only `{ name, sizeKb }`, generates random row counts (`800 + Math.floor(Math.random() * 900)`), never calls `createDataset`, and navigates unconditionally to `/mapping`.
4. **Direct mock-data imports in UI components & pages**:
   - `src/pages/WorklistPage.tsx`: imports `REASONS` from `@/services/mock/data`.
   - `src/pages/MembersPage.tsx`: imports `REASONS` from `@/services/mock/data`.
   - `src/pages/HomePage.tsx`: imports `REASONS` from `@/services/mock/data` and hardcodes `MODEL_PCT = 36` and `BASELINE_PCT = 5` in `MiniComparisonCard`.
   - `src/pages/MemberPage.tsx`: imports `CARE_MANAGERS` and `state` from `@/services/mock/data` (to populate outreach assignees and compute cohort rank).
   - `src/components/common/MemberRow.tsx`: imports `REASONS` from `@/services/mock/data` even though `MemberDetail` (or hydrated reasons) can be supplied via props/API.
   - `src/components/marketing/FloatingCardStack.tsx`: imports `state` from `@/services/mock/data` for the public landing-page preview cards (acceptable for public gateway demo, should pass reasons cleanly).
5. **Missing states & controls across pages**:
   - Missing error + retry states on `HomePage`, `WorklistPage`, `MembersPage`, `MemberPage`, `MappingPage`, `EvidencePage`, `AuditPage`, and `UploadPage`.
   - `MappingPage.tsx`: targets are static text (no editable target selection), value rules are local-only state, and there is no dataset quality summary card.
   - `HomePage.tsx` and `EvidencePage.tsx` lack model provenance (`modelVersion`, `predictionHorizon`, `scoredAt`) fields and conditional sample-data notices based on actual API mode / provenance.
   - `src/components/layout/NotificationsMenu.tsx` uses a static `ITEMS` list instead of API/provenance-aware state.

## 4. Phase 1 API Integration Points & Remaining Backend Requirements (Java Spring Boot)

### Implemented Frontend Contract
- **Mode Switch (`src/services/api/index.ts`)**: `VITE_API_MODE` (`mock` | `http`, default `mock`) selects either `mockApi` or `httpApi` (`HttpRiskLensApi`). HTTP mode never falls back silently to mock data.
- **HTTP Client (`src/services/api/http.ts`)**: Implements `RiskLensApi` using `fetch` with `credentials: 'include'`, `URLSearchParams` query serialization, automatic `X-XSRF-TOKEN` / `<meta name="_csrf">` header forwarding on mutating requests, `FormData` multipart support (without overriding `Content-Type`), `PATCH` support, `204` / empty body handling, and structured `ApiError` parsing.
- **Sample/Provenance Guarding (`src/components/common/SampleDataNote.tsx`, `PageHeader.tsx`)**: Sample-data badges and notices render conditionally based on `IS_MOCK_MODE` and server-provided `dataSource` (`'sample' | 'production'`).

### Remaining Backend Endpoints Required (`VITE_API_BASE_URL=/api`)
- Cookie-based authentication + CSRF (`X-XSRF-TOKEN` cookie/header or configured CSRF header) with `401`/`403` structured JSON errors (`{ message, code, fieldErrors, status }`).
- `POST /api/datasets/validate` (`multipart/form-data` with `file`) returning `DatasetValidationResult` (`fileName`, `sizeKb`, `rows`, `checks`, `quality`, `allPassed`, `dataSource`).
- `POST /api/datasets` (`multipart/form-data` with `file`, `name`, `customer`, `description`, `effectiveDate`) returning `DatasetUploadResult` (`dataset`, `checks`, `quality`, `dataSource`).
- `GET /api/datasets/current` returning `DatasetSummary | null`.
- `GET /api/mapping` returning `MappingResponse` (`fields`, `progress`, `targetOptions`, `valueRules`, `dataset`, `dataSource`), `PATCH /api/mapping/{fieldId}` (`{ target?, approved? }`), `POST /api/mapping/{fieldId}/approve`, `PATCH /api/mapping/value-rules/{ruleId}`, `POST /api/mapping/approve`.
- `GET /api/home` returning `HomeStats` (including `modelComparison`, `modelProvenance`, `capacity`, `dataSource`), `PUT /api/settings/capacity`.
- `GET /api/members` (`Paged<MemberDetail>` with hydrated `reasons`), `GET /api/members/{id}` (`MemberDetail` with `rank`, `cohortTotal`, `predictionHorizon`, `modelVersion`, `dataSource`), `POST /api/members/{id}/review`, `POST /api/members/{id}/outreach`, `POST /api/members/{id}/notes`.
- `GET /api/care-managers` returning `string[]`.
- `GET /api/evidence` (including `modelProvenance`, `dataSource`), `GET /api/audit`, `GET /api/pipeline`.

