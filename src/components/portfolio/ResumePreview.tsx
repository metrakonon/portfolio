import { useEffect, useRef, useState, type MouseEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { resumeCopyTargets, resumeLinks } from './resumeLinks'

export function ResumePreview() {
  const previewRef = useRef<HTMLDivElement>(null)
  const documentRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const [canScrollUp, setCanScrollUp] = useState(false)
  const [canScrollDown, setCanScrollDown] = useState(false)
  const [copyStatus, setCopyStatus] = useState<{ message: string; followsMouse: boolean } | null>(null)
  const [hoverLabel, setHoverLabel] = useState<string | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0, rightEdge: 0 })
  const tooltipLabel = copyStatus?.message ?? hoverLabel

  function positionTooltip(clientX: number, clientY: number) {
    const bounds = previewRef.current?.getBoundingClientRect()
    if (!bounds) return

    setTooltipPosition({
      x: Math.max(8, clientX - bounds.left + 14),
      y: Math.max(4, Math.min(clientY - bounds.top + 16, bounds.height - 42)),
      rightEdge: bounds.width - 8,
    })
  }

  function trackLinkHover(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') return

    const label = event.target instanceof HTMLElement ? event.target.dataset.tooltip : undefined
    setHoverLabel(label ?? null)
    if (label) positionTooltip(event.clientX, event.clientY)
  }

  useEffect(() => {
    if (!copyStatus) return

    const timeout = window.setTimeout(() => setCopyStatus(null), 2000)
    return () => window.clearTimeout(timeout)
  }, [copyStatus])

  useEffect(() => {
    if (!copyStatus?.followsMouse) return

    function followMouse(event: PointerEvent) {
      if (event.pointerType === 'mouse') positionTooltip(event.clientX, event.clientY)
    }

    window.addEventListener('pointermove', followMouse)
    return () => window.removeEventListener('pointermove', followMouse)
  }, [copyStatus])

  async function copyContact(value: string, event: MouseEvent<HTMLButtonElement>) {
    const followsMouse = event.detail > 0 && 'pointerType' in event.nativeEvent && event.nativeEvent.pointerType === 'mouse'
    const buttonBounds = event.currentTarget.getBoundingClientRect()
    positionTooltip(
      followsMouse ? event.clientX : buttonBounds.left,
      followsMouse ? event.clientY : buttonBounds.bottom,
    )

    try {
      await navigator.clipboard.writeText(value)
      setCopyStatus({ message: 'Copied', followsMouse })
    } catch {
      setCopyStatus({ message: 'Couldn’t copy', followsMouse })
    }
  }

  function updateIndicators() {
    const viewport = documentRef.current
    if (!viewport) return

    setCanScrollUp(viewport.scrollTop > 1)
    setCanScrollDown(viewport.scrollHeight - viewport.clientHeight - viewport.scrollTop > 1)
  }

  useEffect(() => {
    const observer = new ResizeObserver(updateIndicators)
    if (documentRef.current) observer.observe(documentRef.current)
    if (pageRef.current) observer.observe(pageRef.current)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={previewRef} className="resume-preview">
      <span role="status" className="sr-only">{copyStatus?.message}</span>
      {tooltipLabel && (
        <span
          className="hover-tooltip hover-tooltip-pointer resume-tooltip"
          aria-hidden="true"
          style={{ transform: `translate3d(min(${tooltipPosition.x}px, calc(${tooltipPosition.rightEdge}px - 100%)), ${tooltipPosition.y}px, 0)` }}
        >
          {tooltipLabel}
        </span>
      )}
      {canScrollUp && <span className="resume-scroll-indicator resume-scroll-up" aria-hidden="true" />}
      <div
        ref={documentRef}
        className="resume-document"
        tabIndex={0}
        role="region"
        aria-label="CV preview"
        onScroll={() => {
          updateIndicators()
          setHoverLabel(null)
        }}
        onPointerMove={trackLinkHover}
        onPointerLeave={() => setHoverLabel(null)}
        onPointerCancel={() => setHoverLabel(null)}
      >
        <div ref={pageRef} className="resume-page">
          <img src="/cv/resume-preview.png" width={1273} height={1800} alt="Artem Kononenko’s CV" />
          {resumeCopyTargets.map(({ label, value, x, y, width, height }) => (
            <button
              key={label}
              type="button"
              className="resume-page-link"
              aria-label={`${label} ${value}`}
              data-tooltip="Copy email"
              onClick={(event) => void copyContact(value, event)}
              style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}
            />
          ))}
          {resumeLinks.map(({ label, tooltip, href, x, y, width, height }) => (
            <a
              key={label}
              className="resume-page-link"
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={label}
              data-tooltip={tooltip}
              style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}
            />
          ))}
        </div>
      </div>
      {canScrollDown && <span className="resume-scroll-indicator resume-scroll-down" aria-hidden="true" />}
    </div>
  )
}
