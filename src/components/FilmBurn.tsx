import { useEffect, useRef } from 'react'
import { portfolioSections } from '../portfolioSections'
import './filmBurn.css'

export function FilmBurn() {
  const bloomRef = useRef<HTMLDivElement>(null)
  const coreRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const bloom = bloomRef.current
    const core = coreRef.current
    if (!bloom || !core) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let activeIndex: number | undefined
    let animations: Animation[] = []
    let lastBurn = -Infinity

    const stopAnimation = () => animations.forEach(animation => animation.cancel())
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
        const sweep = (x: number, y: number, spread: number) =>
          `translate(${x * direction}%, ${y}%) scale(${spread * direction}, ${spread})`
        stopAnimation()
        animations = [
          bloom.animate([
            { opacity: 0, transform: sweep(-25, 14, 0.86) },
            { opacity: 0.42, transform: sweep(-12, 7, 1), offset: 0.24 },
            { opacity: 0.38, transform: sweep(2, -1, 1.13), offset: 0.49 },
            { opacity: 0.18, transform: sweep(13, -9, 1.2), offset: 0.76 },
            { opacity: 0, transform: sweep(20, -15, 1.24) },
          ], { duration: 920 }),
          core.animate([
            { opacity: 0, transform: sweep(-20, 12, 0.8) },
            { opacity: 0, transform: sweep(-14, 8, 0.9), offset: 0.12 },
            { opacity: 0.24, transform: sweep(-2, 1, 1.05), offset: 0.43 },
            { opacity: 0, transform: sweep(14, -10, 1.2) },
          ], { duration: 640 }),
        ]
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
      stopAnimation()
      motion.removeEventListener('change', stopAnimation)
      document.removeEventListener('visibilitychange', stopAnimation)
    }
  }, [])

  return (
    <div className="film-burn" aria-hidden="true">
      <div ref={bloomRef} className="film-burn-bloom" />
      <div ref={coreRef} className="film-burn-core" />
    </div>
  )
}
