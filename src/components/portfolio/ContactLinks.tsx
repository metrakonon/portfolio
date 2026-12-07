import { useEffect, useState } from 'react'
import { HoverTooltip } from './HoverTooltip'

const email = 'kononenko.artem.dev@ukr.net'

export function ContactLinks({ onOpenResume }: { onOpenResume: () => void }) {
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
        <li className="contact-github">
          <HoverTooltip label="Browse the source" showOnFocus>
            <a href="https://github.com/metrakonon" target="_blank" rel="noreferrer">
              <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
                <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.64 7.64 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8 8 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
              </svg>
              GitHub
            </a>
          </HoverTooltip>
        </li>
        <li className="contact-linkedin">
          <HoverTooltip label="Let’s talk opportunities" showOnFocus>
            <a href="https://www.linkedin.com/in/artem-kononenko-421908432/" target="_blank" rel="noreferrer">
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M20.5 2h-17A1.5 1.5 0 0 0 2 3.5v17A1.5 1.5 0 0 0 3.5 22h17a1.5 1.5 0 0 0 1.5-1.5v-17A1.5 1.5 0 0 0 20.5 2ZM8 19H5V9h3ZM6.5 7.7a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4ZM19 19h-3v-5.4c0-1.3-.5-1.9-1.4-1.9-1 0-1.6.7-1.6 1.9V19h-3V9h2.9v1.3A3.4 3.4 0 0 1 15.8 9c2.1 0 3.2 1.3 3.2 3.8Z" />
              </svg>
              LinkedIn
            </a>
          </HoverTooltip>
        </li>
        <li>
          <HoverTooltip label="Open Telegram" showOnFocus>
            <a href="https://t.me/artemfsdev" target="_blank" rel="noreferrer">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13" />
              </svg>
              Telegram
            </a>
          </HoverTooltip>
        </li>
        <li>
          <HoverTooltip label="Copy email" showOnFocus>
            <button type="button" onClick={copyEmail} aria-label={`Copy email address ${email}`}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                <rect x="2.5" y="5" width="19" height="14" rx="2" />
                <path d="m3 7 9 6 9-6" />
              </svg>
              <span>{email}</span>
            </button>
          </HoverTooltip>
          <p className="contact-copy-status" data-copied={copyStatus?.copied} role="status">{copyStatus?.message}</p>
        </li>
        <li>
          <HoverTooltip label="Open resume" showOnFocus>
            <button type="button" aria-haspopup="dialog" onClick={onOpenResume}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6" />
              </svg>
              Resume
            </button>
          </HoverTooltip>
        </li>
      </ul>
    </div>
  )
}
