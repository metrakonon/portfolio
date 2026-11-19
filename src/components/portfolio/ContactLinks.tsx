import { useEffect, useState } from 'react'

const email = 'kononenko.artem.dev@ukr.net'

export function ContactLinks() {
  const [copyStatus, setCopyStatus] = useState<{ message: string; copied: boolean } | null>(null)

  useEffect(() => {
    if (!copyStatus?.copied) return

    const timeout = window.setTimeout(() => setCopyStatus(null), 2000)
    return () => window.clearTimeout(timeout)
  }, [copyStatus])

  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(email)
      setCopyStatus({ message: 'Copied', copied: true })
    } catch {
      setCopyStatus({ message: 'Couldn’t copy. Select the address to copy it manually.', copied: false })
    }
  }

  return (
    <div className="contact-links">
      <ul>
        <li className="contact-github"><a href="https://github.com/metrakonon" target="_blank" rel="noreferrer">GitHub <span aria-hidden="true">↗</span></a></li>
        <li className="contact-linkedin"><a href="https://www.linkedin.com/in/artem-kononenko-421908432/" target="_blank" rel="noreferrer">LinkedIn <span aria-hidden="true">↗</span></a></li>
        <li><button type="button" onClick={copyEmail} aria-label={`Copy email address ${email}`}>{email}</button></li>
      </ul>
      <p className="contact-copy-status" role="status">{copyStatus?.message}</p>
    </div>
  )
}
