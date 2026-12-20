import { useLayoutEffect, useRef, useState } from 'react'

type Message = { text: string; type?: 'success' | 'error' }

export function useTooltip() {
  const [message, setMessage] = useState<Message & { target: HTMLElement }>()
  const timer = useRef<number>(undefined)
  const ref = useRef<HTMLOutputElement>(null)

  useLayoutEffect(() => () => window.clearTimeout(timer.current), [])

  useLayoutEffect(() => {
    const tip = ref.current
    const target = message?.target
    const panel = target?.closest('main')
    if (!tip || !target || !panel) return

    // Keep feedback inside the scrolling picker, below the navigation bar.
    const reposition = () => {
      const bounds = panel.getBoundingClientRect()
      const cell = target.getBoundingClientRect()
      const { width, height } = tip.getBoundingClientRect()
      const center = cell.left + (cell.width - width) / 2
      const above = cell.top - height - 5
      const top = above >= bounds.top ? above : cell.bottom + 5
      const left = Math.max(bounds.left + 4, Math.min(center, bounds.right - width - 4))
      tip.style.left = left + 'px'
      tip.style.top = Math.min(top, bounds.bottom - height) + 'px'
      tip.style.visibility =
        cell.bottom <= bounds.top || cell.top >= bounds.bottom ? 'hidden' : 'visible'
    }

    reposition()
    const observer = new ResizeObserver(reposition)
    observer.observe(panel)
    observer.observe(target)
    observer.observe(tip)
    panel.addEventListener('scroll', reposition)
    return () => {
      observer.disconnect()
      panel.removeEventListener('scroll', reposition)
    }
  }, [message])

  function dismiss() {
    window.clearTimeout(timer.current)
    setMessage(undefined)
  }

  function show(target: HTMLElement, next: Message, duration: number, delay = 0) {
    dismiss()
    const display = () => {
      setMessage({ ...next, target })
      timer.current = window.setTimeout(dismiss, duration)
    }
    if (delay) timer.current = window.setTimeout(display, delay)
    else display()
  }

  return { show, dismiss, message, ref }
}
