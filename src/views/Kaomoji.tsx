import { useMessages, useSettingsContext } from '../store/settings'
import { createPortal } from 'react-dom'
import { useEffect, useState, type MouseEventHandler } from 'react'
import { useFavorites } from '../store/FavoritesProvider'
import { recordCopy, toggle } from '../store/favorites'
import { FavoriteDialog } from './FavoriteDialog'

export function useKaomoji() {
  const t = useMessages()
  const { language } = useSettingsContext()
  const { data, save } = useFavorites()
  const [selected, setSelected] = useState('')
  const [feedback, setFeedback] = useState<{
    target: HTMLButtonElement
    failed: boolean
  }>()
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(
      () => setFeedback(undefined),
      feedback.failed ? 3000 : 650,
    )
    return () => window.clearTimeout(timer)
  }, [feedback])
  if (!data.enabled && selected) setSelected('')
  const copy: MouseEventHandler<HTMLButtonElement> = async (event) => {
    const target = event.currentTarget
    const face = target.value
    setFeedback(undefined)
    if (data.enabled && event.shiftKey) {
      void save((current) => toggle(current.pinned, face))
      return
    }
    try {
      await navigator.clipboard.writeText(face)
      setFeedback({ target, failed: false })
      if (data.enabled && data.remember) void save((current) => recordCopy(current, face))
    } catch {
      setFeedback({ target, failed: true })
    }
  }
  const menu: MouseEventHandler<HTMLButtonElement> = (event) => {
    event.preventDefault()
    setFeedback(undefined)
    setSelected(event.currentTarget.value)
  }
  return {
    actions: {
      onClick: copy,
      onContextMenu: data.enabled ? menu : undefined,
      'aria-haspopup': data.enabled ? ('dialog' as const) : undefined,
    },
    feedback: (
      <>
        {feedback &&
          createPortal(
            <output
              lang={language}
              className={feedback.failed ? 'copy-feedback error' : 'copy-feedback'}
            >
              {feedback.failed ? t.failed : t.copied}
            </output>,
            feedback.target,
          )}
        {selected && <FavoriteDialog face={selected} close={() => setSelected('')} />}
      </>
    ),
  }
}
