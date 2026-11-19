import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { createPortal } from 'react-dom'

type ProjectVideoProps = {
  src: string
  poster: string
}

export function ProjectVideo({ src, poster }: ProjectVideoProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)

  function showTooltip(event: PointerEvent<HTMLVideoElement>) {
    if (event.pointerType === 'mouse') {
      setPointer({ x: event.clientX, y: event.clientY })
    }
  }

  function hideTooltip() {
    setPointer(null)
  }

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
    <>
      <video
        key={src}
        ref={videoRef}
        className="project-image"
        poster={poster}
        preload="none"
        muted
        loop
        playsInline
        aria-hidden="true"
        onPointerEnter={showTooltip}
        onPointerMove={showTooltip}
        onPointerLeave={hideTooltip}
        onPointerCancel={hideTooltip}
      />
      {pointer && createPortal(
        <span
          className="project-preview-tooltip"
          aria-hidden="true"
          style={{
            transform: `translate3d(
              ${Math.max(8, Math.min(pointer.x + 14, document.documentElement.clientWidth - 84))}px,
              ${Math.max(8, Math.min(pointer.y + 16, document.documentElement.clientHeight - 46))}px,
              0
            )`,
          }}
        >
          Open
        </span>,
        document.body,
      )}
    </>
  )
}
