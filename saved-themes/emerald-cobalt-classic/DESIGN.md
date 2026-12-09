# Saved RiskLens Theme: Emerald + Cobalt + Warm Gold (Classic SaaS)

Saved before applying the new Hallmark theme. Copy these files back to restore this theme and layout configuration at any time:

- `index.css` -> `risklens/src/index.css`
- `tailwind.config.ts` -> `risklens/tailwind.config.ts`
- `useChartColors.ts` -> `risklens/src/hooks/useChartColors.ts`
- `index.html` -> `risklens/index.html`

## Palette Summary
- **Light Mode**:
  - Canvas `--bg-main`: `#F8FAFC`
  - Card `--bg-card`: `#FFFFFF`
  - Nested surface `--surface-2`: `#F1F5F9`
  - Hairline `--border`: `#E2E8F0`
  - Primary Ink `--text-primary`: `#0F172A` (Midnight Navy)
  - Secondary Ink `--text-secondary`: `#64748B`
  - Brand Emerald `--primary`: `#059669` (`--primary-hover: #047857`, `--mint: #D1FAE5`)
  - Primary UI Accent `--accent`: `#2563EB` (`--accent-strong: #1D4ED8`, `--accent-soft: #EFF6FF`)
  - Secondary Gold `--gold-hsl`: `#C38218` (`--gold-text: #9A5B13`, `--gold-soft: #FEF5DA`)
- **Dark Mode**:
  - Canvas Obsidian Black: `#0A0C10` (`--surface-chrome: #0C0F14`)
  - Cards Charcoal Grey: `#13171F`
  - Nested Slate Grey: `#1D232E`
  - Borders Neutral Grey: `#2B3240`
  - Text Ink: `#F2F5F9` / Muted `#9BA3B2`
  - Primary Blue: `#5999FA` (`--accent-strong: #74B3FC`, `--accent-soft: #152238`)
  - Signal Emerald: `#1BC488` (`--mint: #153D32`)
  - Warm Gold: `#EAB959` (`--gold-soft: #2F2513`)

## Typography, Radii & Elevation
- **Fonts**: Manrope Variable (headings) + Inter Variable (body)
- **Radii**: `6px` (`--radius-sm`), `10px` (`--radius-md`), `16px` (`--radius-lg`)
- **Design Traits**: Floating individual sidebar (`248px`) and rounded topbar, proportional score bars, clean sentence-case controls, tabular figures, instant `:focus-visible` outlines, and WCAG AA verified contrast in both modes.
