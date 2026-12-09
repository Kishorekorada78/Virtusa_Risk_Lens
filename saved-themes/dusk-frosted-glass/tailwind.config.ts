import type { Config } from 'tailwindcss'
import animate from 'tailwindcss-animate'

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: 'hsl(var(--background) / <alpha-value>)',
        surface: 'hsl(var(--surface) / <alpha-value>)',
        'surface-chrome': 'hsl(var(--surface-chrome) / <alpha-value>)',
        'surface-2': 'hsl(var(--surface-2) / <alpha-value>)',
        border: 'hsl(var(--border) / <alpha-value>)',
        foreground: 'hsl(var(--foreground) / <alpha-value>)',
        muted: 'hsl(var(--muted) / <alpha-value>)',
        'muted-strong': 'hsl(var(--muted-strong) / <alpha-value>)',
        primary: 'hsl(var(--primary-brand) / <alpha-value>)',
        'primary-hover': 'hsl(var(--primary-hover-hsl) / <alpha-value>)',
        'primary-dark': 'hsl(var(--primary-dark-hsl) / <alpha-value>)',
        mint: 'hsl(var(--mint-hsl) / <alpha-value>)',
        'bg-accent': 'hsl(var(--bg-accent-hsl) / <alpha-value>)',
        navy: 'hsl(var(--navy-hsl) / <alpha-value>)',
        sage: 'hsl(var(--sage-hsl) / <alpha-value>)',
        'sage-soft': 'hsl(var(--sage-soft-hsl) / <alpha-value>)',
        gold: 'hsl(var(--gold-hsl) / <alpha-value>)',
        'gold-text': 'hsl(var(--gold-text-hsl) / <alpha-value>)',
        'gold-light': 'hsl(var(--gold-light-hsl) / <alpha-value>)',
        'gold-soft': 'hsl(var(--gold-soft-hsl) / <alpha-value>)',
        'coral-bright': 'hsl(var(--coral-bright-hsl) / <alpha-value>)',
        'blue-bright': 'hsl(var(--coral-bright-hsl) / <alpha-value>)',
        accent: 'hsl(var(--accent) / <alpha-value>)',
        'accent-strong': 'hsl(var(--accent-strong) / <alpha-value>)',
        'accent-soft': 'hsl(var(--accent-soft) / <alpha-value>)',
        'on-accent': 'hsl(var(--on-accent) / <alpha-value>)',
        success: 'hsl(var(--success) / <alpha-value>)',
        warning: 'hsl(var(--warning) / <alpha-value>)',
        danger: 'hsl(var(--danger) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['Wix Madefor Text', 'Inter Variable', 'Inter', 'system-ui', 'sans-serif'],
        heading: ['Wix Madefor Display', 'Manrope Variable', 'Manrope', 'sans-serif'],
        mono: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        sm: 'var(--radius-sm)',
        md: 'var(--radius-md)',
        lg: 'var(--radius-lg)',
        card: 'var(--radius-lg)',
        control: 'var(--radius-md)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
        dialog: 'var(--shadow-dialog)',
        btn: 'var(--shadow-btn)',
      },
    },
  },
  plugins: [animate],
}

export default config
