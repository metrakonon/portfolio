import { useEffect, useRef, useState } from 'react'
import { resumeLinks } from './resumeLinks'

export function ResumePreview() {
  const documentRef = useRef<HTMLDivElement>(null)
  const pageRef = useRef<HTMLDivElement>(null)
  const [canScrollUp, setCanScrollUp] = useState(false)
  const [canScrollDown, setCanScrollDown] = useState(false)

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
    <div className="resume-preview">
      {canScrollUp && <span className="resume-scroll-indicator resume-scroll-up" aria-hidden="true" />}
      <div ref={documentRef} className="resume-document" tabIndex={0} role="region" aria-label="CV preview" onScroll={updateIndicators}>
        <div ref={pageRef} className="resume-page">
          <img src="/cv/resume-preview.png" width={1273} height={1800} alt="Artem Kononenko’s CV" />
          {resumeLinks.map(({ label, href, x, y, width, height }) => (
            <a
              key={label}
              className="resume-page-link"
              href={href}
              target="_blank"
              rel="noreferrer"
              aria-label={label}
              style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` }}
            />
          ))}
        </div>
      </div>
      {canScrollDown && <span className="resume-scroll-indicator resume-scroll-down" aria-hidden="true" />}
    </div>
  )
}
