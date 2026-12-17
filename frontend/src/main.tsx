import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import { MotionConfig } from 'framer-motion'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import './index.css'
import './workspaceAppearance.css'
import { App } from '@/App'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { SessionProvider } from '@/services/session'
import { WorkspaceBackgroundProvider } from '@/services/workspaceBackground'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <WorkspaceBackgroundProvider>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={300}>
            <SessionProvider>
              <App />
              <Toaster />
            </SessionProvider>
          </TooltipProvider>
        </MotionConfig>
        </WorkspaceBackgroundProvider>
      </ThemeProvider>
    </QueryClientProvider>
  </StrictMode>,
)
