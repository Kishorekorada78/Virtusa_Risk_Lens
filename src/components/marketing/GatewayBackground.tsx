import { useEffect, useRef, useState } from 'react'

/** Crossfades between two gateway photos after the How it works section. */
export function GatewayBackground() {
  const backgroundRef = useRef<HTMLDivElement>(null)
  const [showCareTeamImage, setShowCareTeamImage] = useState(false)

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

    const updateSectionImage = () => {
      const featuresStart = document.querySelector<HTMLElement>('#features')
      setShowCareTeamImage(Boolean(featuresStart && featuresStart.getBoundingClientRect().top <= window.innerHeight * 0.82))
    }

    updateViewport()
    updateSectionImage()
    window.addEventListener('resize', updateViewport, { passive: true })
    window.visualViewport?.addEventListener('resize', updateViewport, { passive: true })
    window.addEventListener('scroll', updateSectionImage, { passive: true })
    return () => {
      window.removeEventListener('resize', updateViewport)
      window.visualViewport?.removeEventListener('resize', updateViewport)
      window.removeEventListener('scroll', updateSectionImage)
    }
  }, [])

  return (
    <div
      ref={backgroundRef}
      className={`gateway-background${showCareTeamImage ? ' gateway-background--care-team' : ''}`}
      aria-hidden="true"
    >
      <img
        className="gateway-background__image gateway-background__image--hero"
        src="/images/gateway-hero.jpg"
        alt=""
        decoding="async"
        fetchPriority="high"
      />
      <img
        className="gateway-background__image gateway-background__image--care-team"
        src="/images/auth-register-background.jpg"
        alt=""
        decoding="async"
        fetchPriority="low"
      />
      <div className="gateway-background__wash" />
    </div>
  )
}
