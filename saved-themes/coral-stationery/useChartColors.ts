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
    text: dark ? '#F1ECE4' : '#251D18',
    muted: dark ? '#B2A89F' : '#6C5C51',
    grid: dark ? '#49413C' : '#DAD4CE',
    accent: dark ? '#F08466' : '#B73F24',
    accentSoft: dark ? '#462820' : '#FCEDE9',
    surface: dark ? '#2B2522' : '#FDFCFA',
  }
}
