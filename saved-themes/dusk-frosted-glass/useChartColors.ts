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
    text: dark ? '#EAECF5' : '#1B1C32',
    muted: dark ? '#A0A4BA' : '#4D516F',
    grid: dark ? '#3B3D54' : '#C8CCDA',
    accent: dark ? '#8D94F6' : '#3439D5',
    accentSoft: dark ? '#24264C' : '#E4E6FB',
    surface: dark ? '#1D1E2D' : '#F2F3F9',
  }
}
