import { useTheme } from 'next-themes'

/**
 * Recharts SVG attributes don't resolve CSS variables, so charts need literal
 * colours per theme. Everything here mirrors the design tokens.
 */
export function useChartColors() {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  return {
    dark,
    text: dark ? '#F2F5F9' : '#0F172A',
    muted: dark ? '#9BA3B2' : '#64748B',
    grid: dark ? '#2B3240' : '#E2E8F0',
    accent: dark ? '#60A5FA' : '#2563EB',
    accentSoft: dark ? '#152238' : '#EFF6FF',
    surface: dark ? '#13171F' : '#FFFFFF',
  }
}
