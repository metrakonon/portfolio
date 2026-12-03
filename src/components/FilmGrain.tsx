import { useEffect, useRef } from 'react'
import { mobileViewportQuery } from '../mobileViewport'
import './filmGrain.css'

export function FilmGrain() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const tile = document.createElement('canvas')
    tile.width = 128
    tile.height = 128
    const tileContext = tile.getContext('2d')
    if (!tileContext) return
    const pixels = tileContext.createImageData(tile.width, tile.height)
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const mobileViewport = window.matchMedia(mobileViewportQuery)
    let timer: ReturnType<typeof setInterval> | undefined
    let pattern: CanvasPattern | null = null

    const paint = () => {
      if (!pattern) return
      context.fillStyle = pattern
      context.fillRect(0, 0, canvas.width, canvas.height)
    }

    const draw = () => {
      for (let index = 0; index < pixels.data.length; index += 4) {
        const value = Math.floor(Math.random() * 256)
        pixels.data[index] = value
        pixels.data[index + 1] = value
        pixels.data[index + 2] = value
        pixels.data[index + 3] = 255
      }
      tileContext.putImageData(pixels, 0, 0)
      pattern = context.createPattern(tile, 'repeat')
      paint()
    }

    const resize = () => {
      if (canvas.width === window.innerWidth && canvas.height === window.innerHeight) return
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
      paint()
    }

    const updateAnimation = () => {
      clearInterval(timer)
      if (!document.hidden && !motion.matches && !mobileViewport.matches) {
        timer = setInterval(draw, 1000 / 12)
      }
    }

    resize()
    draw()
    updateAnimation()
    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', updateAnimation)
    motion.addEventListener('change', updateAnimation)
    mobileViewport.addEventListener('change', updateAnimation)
    return () => {
      clearInterval(timer)
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', updateAnimation)
      motion.removeEventListener('change', updateAnimation)
      mobileViewport.removeEventListener('change', updateAnimation)
    }
  }, [])

  return <canvas ref={canvasRef} className="film-grain" aria-hidden="true" />
}
