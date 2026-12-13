import { useEffect, useRef } from 'react'

/** One fixed healthcare photo used consistently behind every gateway section. */
export function GatewayBackground() {
  const backgroundRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const background = backgroundRef.current
    if (!background) return

    const updateViewport = () => {
      const viewport = window.visualViewport
      const width = viewport?.width ?? window.innerWidth
      const height = viewport?.height ?? window.innerHeight
      background.style.setProperty('--gateway-viewport-width', `${width}px`)
      background.style.setProperty('--gateway-viewport-height', `${height}px`)
    }

    updateViewport()
    window.addEventListener('resize', updateViewport, { passive: true })
    window.visualViewport?.addEventListener('resize', updateViewport, { passive: true })
    return () => {
      window.removeEventListener('resize', updateViewport)
      window.visualViewport?.removeEventListener('resize', updateViewport)
    }
  }, [])

  return (
    <div ref={backgroundRef} className="gateway-background" aria-hidden="true">
      <img
        className="gateway-background__image"
        src="/images/gateway-hero.jpg"
        alt=""
        decoding="async"
        fetchPriority="high"
      />
      <div className="gateway-background__wash" />
    </div>
  )
}
