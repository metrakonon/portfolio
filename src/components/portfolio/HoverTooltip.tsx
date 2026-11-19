import { useState, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type HoverTooltipProps = {
  label: string
  children: ReactNode
  showOnFocus?: boolean
}

export function HoverTooltip({ label, children, showOnFocus = false }: HoverTooltipProps) {
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null)

  function trackPointer(event: PointerEvent<HTMLSpanElement>) {
    if (event.pointerType === 'mouse') {
      setPointer({ x: event.clientX, y: event.clientY })
    }
  }

  function clearPointer() {
    setPointer(null)
  }

  return (
    <span
      className="hover-tooltip-trigger"
      onPointerEnter={trackPointer}
      onPointerMove={trackPointer}
      onPointerLeave={clearPointer}
      onPointerCancel={clearPointer}
    >
      {children}
      {showOnFocus && !pointer && (
        <span className="hover-tooltip hover-tooltip-focus" aria-hidden="true">{label}</span>
      )}
      {pointer && createPortal(
        <span
          className="hover-tooltip hover-tooltip-pointer"
          aria-hidden="true"
          style={{
            transform: `translate3d(
              ${Math.max(8, Math.min(pointer.x + 14, document.documentElement.clientWidth - (showOnFocus ? 240 : 84)))}px,
              ${Math.max(8, Math.min(pointer.y + 16, document.documentElement.clientHeight - 46))}px,
              0
            )`,
          }}
        >
          {label}
        </span>,
        document.body,
      )}
    </span>
  )
}
