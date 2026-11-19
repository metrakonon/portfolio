import { useEffect, useRef } from 'react'
import { portfolioSections } from '../portfolioSections'
import './filmBurn.css'

export function FilmBurn() {
  const flareRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const flare = flareRef.current
    if (!flare) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let activeIndex: number | undefined
    let animation: Animation | undefined
    let lastBurn = -Infinity

    const stopAnimation = () => animation?.cancel()
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const index = portfolioSections.findIndex(section => section.id === entry.target.id)
        if (index < 0 || index === activeIndex) continue
        const previousIndex = activeIndex
        activeIndex = index
        if (previousIndex === undefined || motion.matches || document.hidden) continue
        const now = performance.now()
        if (now - lastBurn < 1000) continue
        lastBurn = now
        const direction = index > previousIndex ? 1 : -1
        animation?.cancel()
        animation = flare.animate([
          { opacity: 0, transform: `translateX(${-24 * direction}%) scaleX(0.8)`, offset: 0 },
          { opacity: 0.7, transform: `translateX(${-8 * direction}%) scaleX(1.1)`, offset: 0.3 },
          { opacity: 0.35, transform: `translateX(${10 * direction}%) scaleX(1.3)`, offset: 0.6 },
          { opacity: 0, transform: `translateX(${28 * direction}%) scaleX(1.5)`, offset: 1 },
        ], { duration: 850, easing: 'ease-out' })
      }
    }, { rootMargin: '-35% 0px -45% 0px' })

    for (const section of portfolioSections) {
      const element = document.getElementById(section.id)
      if (element) observer.observe(element)
    }
    motion.addEventListener('change', stopAnimation)
    document.addEventListener('visibilitychange', stopAnimation)
    return () => {
      observer.disconnect()
      animation?.cancel()
      motion.removeEventListener('change', stopAnimation)
      document.removeEventListener('visibilitychange', stopAnimation)
    }
  }, [])

  return <div className="film-burn" aria-hidden="true"><div ref={flareRef} className="film-burn-flare" /></div>
}
