import { useEffect, useRef, useState } from 'react'
import { getCameraPose, type CameraAnchors } from './cameraPath'
import type { Camera } from './projection'
import type { HillsideRenderer } from './HillsideRenderer'

export function HillsideScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const camera: Camera = { pitch: 0, yaw: 0, pointer: { x: 0, y: 0 }, width: window.innerWidth, height: window.innerHeight }
    const pointer = { x: 0, y: 0, active: false }
    let anchors: CameraAnchors = { about: 1, contact: 2 }
    let targetPose = { pitch: 0, yaw: 0 }
    let renderer: HillsideRenderer | undefined
    let disposed = false
    let frame = 0
    let lastTime = 0
    const failure = () => {
      if (!disposed) setFailed(true)
    }
    const updateScroll = () => { targetPose = getCameraPose(window.scrollY, anchors) }
    const resize = () => {
      camera.width = window.innerWidth
      camera.height = window.innerHeight
      anchors = {
        about: document.getElementById('about')?.offsetTop ?? camera.height,
        contact: document.getElementById('contact')?.offsetTop ?? camera.height * 3,
      }
      updateScroll()
      renderer?.resize(camera.width, camera.height)
    }
    const move = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return
      pointer.x = event.clientX / camera.width * 2 - 1
      pointer.y = 1 - event.clientY / camera.height * 2
      pointer.active = true
    }
    const resetPointer = () => { pointer.x = 0; pointer.y = 0; pointer.active = false }
    const render = (time: number) => {
      const delta = Math.min((time - lastTime) / 1000 || 1 / 60, 0.05)
      lastTime = time
      const smoothing = motion.matches ? 1 : 1 - Math.exp(-delta * 8)
      camera.pitch += (targetPose.pitch - camera.pitch) * smoothing
      camera.yaw += (targetPose.yaw - camera.yaw) * smoothing
      camera.pointer.x += ((motion.matches ? 0 : pointer.x) - camera.pointer.x) * smoothing
      camera.pointer.y += ((motion.matches ? 0 : -pointer.y) - camera.pointer.y) * smoothing
      renderer?.render(camera, delta, time / 1000, motion.matches, pointer)
      if (!document.hidden) frame = requestAnimationFrame(render)
    }
    const visibility = () => {
      cancelAnimationFrame(frame)
      if (!document.hidden && renderer) {
        lastTime = 0
        frame = requestAnimationFrame(render)
      }
    }
    resize()
    camera.pitch = targetPose.pitch
    camera.yaw = targetPose.yaw
    void import('./HillsideRenderer').then(module => {
      if (disposed) return
      renderer = new module.HillsideRenderer(canvas, failure)
      renderer.resize(camera.width, camera.height)
      if (!document.hidden) frame = requestAnimationFrame(render)
    }).catch(failure)
    window.addEventListener('resize', resize)
    window.addEventListener('scroll', updateScroll, { passive: true })
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', resetPointer)
    window.addEventListener('blur', resetPointer)
    document.addEventListener('visibilitychange', visibility)
    canvas.addEventListener('webglcontextlost', failure)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      renderer?.dispose()
      window.removeEventListener('resize', resize)
      window.removeEventListener('scroll', updateScroll)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', resetPointer)
      window.removeEventListener('blur', resetPointer)
      document.removeEventListener('visibilitychange', visibility)
      canvas.removeEventListener('webglcontextlost', failure)
    }
  }, [])

  return <>
    <canvas ref={canvasRef} className="hillside-scene" aria-hidden="true" />
    {failed && <p className="scene-status" role="status">Scene unavailable</p>}
  </>
}
