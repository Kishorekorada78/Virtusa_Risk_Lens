import { useTheme } from 'next-themes'
import { Toaster as SonnerToaster } from 'sonner'

/** Toasts are the only place semantic success/warning/danger colours appear. */
export function Toaster() {
  const { resolvedTheme } = useTheme()
  return (
    <SonnerToaster
      theme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      position="bottom-right"
      toastOptions={{
        style: {
          borderRadius: 'var(--radius-md)',
          border: '1px solid hsl(var(--border))',
          background: 'hsl(var(--surface))',
          color: 'hsl(var(--foreground))',
          fontFamily: 'inherit',
          fontSize: '14px',
        },
      }}
    />
  )
}
