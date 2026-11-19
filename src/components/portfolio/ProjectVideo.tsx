import { useEffect, useRef } from 'react'
import { HoverTooltip } from './HoverTooltip'

type ProjectVideoProps = {
  src: string
  poster: string
}

export function ProjectVideo({ src, poster }: ProjectVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let inView = false

    function updatePlayback() {
      if (!video) return
      if (reducedMotion.matches) {
        if (video.hasAttribute('src')) {
          video.removeAttribute('src')
          video.load()
        }
      } else if (inView) {
        if (!video.hasAttribute('src')) video.src = src
        void video.play().catch(() => {})
      } else {
        video.pause()
      }
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting
      updatePlayback()
    })
    observer.observe(video)
    reducedMotion.addEventListener('change', updatePlayback)

    return () => {
      observer.disconnect()
      reducedMotion.removeEventListener('change', updatePlayback)
      video.pause()
    }
  }, [src])

  return (
    <HoverTooltip label="Open">
      <video key={src} ref={videoRef} className="project-image" poster={poster} preload="none" muted loop playsInline aria-hidden="true" />
    </HoverTooltip>
  )
}
