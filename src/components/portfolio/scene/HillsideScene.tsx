import { useEffect, useRef, useState } from 'react'
import { getSectionScrollPositions } from '../../../portfolioSections'
import { getCameraPose, type CameraAnchors } from './cameraPath'
import type { Camera } from './projection'
import type { HillsideRenderer } from './HillsideRenderer'

export function HillsideScene({ onProgress, onSettled }: { onProgress: (progress: number) => void; onSettled: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const camera = { pitch: 0, yaw: 0, night: 0, sunVisibility: 1, motion: { roll: 0, x: 0, y: 0, z: 0 }, pointer: { x: 0, y: 0 }, width: window.innerWidth, height: window.innerHeight } satisfies Camera
    const pointer = { x: 0, y: 0, active: false }
    let anchors: CameraAnchors = { about: 1, projects: 2, contact: 3 }
    let targetPose = getCameraPose(0, anchors)
    let renderer: HillsideRenderer | undefined
    let disposed = false
    let settled = false
    let reportedProgress = 0
    let frame = 0
    let lastTime = 0
    const settle = () => {
      if (settled) return
      settled = true
      onSettled()
    }
    const failure = () => {
      if (disposed) return
      setFailed(true)
      settle()
    }
    const updateScroll = () => {
      targetPose = getCameraPose(window.scrollY, anchors, motion.matches)
      const section = document.getElementById('projects')
      if (!section) return
      const height = window.innerHeight
      const formed = anchors.projects
      const start = formed - height * 0.7
      const clamp = (value: number) => Math.max(0, Math.min(1, value))
      const entering = clamp((window.scrollY - start) / Math.max(1, formed - start))
      const reveal = motion.matches ? 1 : clamp((entering - 0.25) / 0.6)
      section.style.setProperty('--project-reveal', String(reveal))
      section.style.setProperty('--project-offset', `${(1 - reveal) * 32}px`)
      section.style.setProperty('--title-opacity', String(motion.matches ? 1 : clamp(entering / 0.55)))
      const list = section.querySelector<HTMLElement>('.project-list')
      if (list) list.inert = reveal < 0.05
    }
    const updatePositions = () => {
      anchors = getSectionScrollPositions()
      updateScroll()
    }
    const resize = () => {
      camera.width = window.innerWidth
      camera.height = window.innerHeight
      updatePositions()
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
      camera.night += (targetPose.night - camera.night) * smoothing
      if (Math.abs(targetPose.night - camera.night) < 0.002) camera.night = targetPose.night
      camera.sunVisibility += (targetPose.sunVisibility - camera.sunVisibility) * smoothing
      for (const key of ['roll', 'x', 'y', 'z'] as const) camera.motion[key] += (targetPose.motion[key] - camera.motion[key]) * smoothing
      camera.pointer.x += ((motion.matches ? 0 : pointer.x) - camera.pointer.x) * smoothing
      camera.pointer.y += ((motion.matches ? 0 : -pointer.y) - camera.pointer.y) * smoothing
      try {
        if (!settled && renderer && renderer.loadProgress !== reportedProgress) {
          reportedProgress = renderer.loadProgress
          onProgress(reportedProgress)
        }
        if (renderer?.render(camera, delta, time / 1000, motion.matches, pointer)) settle()
      } catch {
        failure()
        return
      }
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
    const observer = new ResizeObserver(updatePositions)
    const main = document.getElementById('portfolio-content')
    if (main) observer.observe(main)
    camera.pitch = targetPose.pitch
    camera.yaw = targetPose.yaw
    camera.night = targetPose.night
    camera.sunVisibility = targetPose.sunVisibility
    Object.assign(camera.motion, targetPose.motion)
    void import('./HillsideRenderer').then(module => {
      if (disposed) return
      renderer = new module.HillsideRenderer(canvas, failure)
      renderer.resize(camera.width, camera.height)
      if (!document.hidden) frame = requestAnimationFrame(render)
    }).catch(failure)
    window.addEventListener('resize', resize)
    window.addEventListener('scroll', updateScroll, { passive: true })
    motion.addEventListener('change', updateScroll)
    window.addEventListener('pointermove', move, { passive: true })
    document.documentElement.addEventListener('pointerleave', resetPointer)
    window.addEventListener('blur', resetPointer)
    document.addEventListener('visibilitychange', visibility)
    canvas.addEventListener('webglcontextlost', failure)
    return () => {
      disposed = true
      observer.disconnect()
      cancelAnimationFrame(frame)
      renderer?.dispose()
      window.removeEventListener('resize', resize)
      window.removeEventListener('scroll', updateScroll)
      motion.removeEventListener('change', updateScroll)
      window.removeEventListener('pointermove', move)
      document.documentElement.removeEventListener('pointerleave', resetPointer)
      window.removeEventListener('blur', resetPointer)
      document.removeEventListener('visibilitychange', visibility)
      canvas.removeEventListener('webglcontextlost', failure)
    }
  }, [onProgress, onSettled])

  return <>
    <canvas ref={canvasRef} className="hillside-scene" aria-hidden="true" />
    {failed && <p className="scene-status" role="status">Scene unavailable</p>}
  </>
}
