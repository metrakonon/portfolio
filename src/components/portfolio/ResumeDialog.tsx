import { useEffect, useRef } from 'react'
import { ResumePreview } from './ResumePreview'

const resumeUrl = `/cv/${encodeURIComponent('CV Full-stack. Artem Kononenko.pdf.pdf')}`

type ResumeDialogProps = {
  open: boolean
  onClose: () => void
}

export function ResumeDialog({ open, onClose }: ResumeDialogProps) {
  const resumeDialog = useRef<HTMLDialogElement>(null)
  const resumeBackdropPressed = useRef(false)

  useEffect(() => {
    if (open && resumeDialog.current && !resumeDialog.current.open) {
      resumeDialog.current.showModal()
    }
  }, [open])

  return (
  <dialog
    ref={resumeDialog}
    className="resume-dialog"
    aria-label="Resume"
    onClose={onClose}
    onPointerDown={(event) => {
      resumeBackdropPressed.current = event.target === event.currentTarget
    }}
    onClick={(event) => {
      if (resumeBackdropPressed.current && event.target === event.currentTarget) event.currentTarget.close()
      resumeBackdropPressed.current = false
    }}
  >
    <div className="resume-dialog-content">
      <div className="resume-dialog-heading">
        <div className="resume-dialog-actions">
          <a href={resumeUrl} target="_blank" rel="noreferrer">OPEN PDF</a>
          <a href={resumeUrl} download="Artem Kononenko - CV.pdf">DOWNLOAD PDF</a>
          <form method="dialog">
            <button type="submit" aria-label="Close resume"><span aria-hidden="true">×</span></button>
          </form>
        </div>
      </div>
      {open && <ResumePreview />}
    </div>
  </dialog>
  )
}
