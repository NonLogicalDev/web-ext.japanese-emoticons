import { useMessages } from '../store/settings'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useFavorites } from '../store/FavoritesProvider'
import { toggle, type FavoriteList, type Favorites } from '../store/favorites'

export function Icon({ name }: { name: string }) {
  return <i aria-hidden='true' className={'codicon codicon-' + name} />
}

export function Tool({
  label,
  icon,
  action,
}: {
  label: string
  icon: string
  action: () => void
}) {
  return (
    <button type='button' aria-label={label} onClick={action}>
      <Icon name={icon} />
    </button>
  )
}

function Modal({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const t = useMessages()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    dialog.querySelector<HTMLElement>('input,textarea')?.focus()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      className='favorite-dialog'
      aria-label={title}
      ref={ref}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      onClose={close}
    >
      <div>
        <header>
          <strong dir='auto'>{title}</strong>
          <Tool label={t.close} icon='close' action={close} />
        </header>
        {children}
      </div>
    </dialog>
  )
}

type DialogProps = {
  close: () => void
  face?: string
  list?: FavoriteList
  pinned?: boolean
}

export function FavoriteDialog({ face, list, pinned, close }: DialogProps) {
  const t = useMessages()
  const { data, save } = useFavorites()
  const [confirming, setConfirming] = useState(false)
  const [error, setError] = useState<
    'saveFailed' | 'duplicateName' | 'missingName' | 'longLine' | 'missingFace'
  >()
  const [name, setName] = useState(list?.name ?? '')
  const [text, setText] = useState(() => list?.entries.join('\n') ?? '')
  async function apply(change: (state: Favorites) => void) {
    if (await save(change)) close()
    else setError('saveFailed')
  }
  if (face) {
    const isPinned = data.pinned.includes(face)
    return (
      <Modal title={face} close={close}>
        <div className='favorite-options'>
          <button
            type='button'
            onClick={() => apply((current) => toggle(current.pinned, face))}
          >
            <Icon name={isPinned ? 'star-full' : 'star-empty'} />
            {isPinned ? t.unpin : t.pin}
          </button>
          {data.remember && data.usage.some((entry) => entry.face === face) && (
            <button
              type='button'
              onClick={() =>
                apply((current) => {
                  current.usage = current.usage.filter((item) => item.face !== face)
                })
              }
            >
              <Icon name='history' />
              {t.forget}
            </button>
          )}
        </div>
        {error && <p role='alert'>{t[error]}</p>}
      </Modal>
    )
  }
  const title = pinned ? t.addPinned : list ? t.editList : t.newList
  return (
    <Modal title={title} close={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          const clean = name.trim()
          if (
            !pinned &&
            (!clean ||
              data.lists.some(
                (l) => l.id !== list?.id && l.name.toLowerCase() === clean.toLowerCase(),
              ))
          ) {
            setError(clean ? 'duplicateName' : 'missingName')
            return
          }
          const entries = [
            ...new Set(
              text
                .split(/\r?\n/)
                .map((v) => v.trim())
                .filter(Boolean),
            ),
          ]
          if (entries.some((v) => v.length > 512)) {
            setError('longLine')
            return
          }
          if (pinned && !entries.length) {
            setError('missingFace')
            return
          }
          void apply((current) => {
            if (pinned) current.pinned = [...new Set([...current.pinned, ...entries])]
            else if (list) {
              const target = current.lists.find((item) => item.id === list.id)
              if (
                !target ||
                target.name !== list.name ||
                target.entries.join('\n') !== list.entries.join('\n')
              ) {
                throw new Error('List changed')
              }
              target.name = clean
              target.entries = entries
            } else {
              if (!current.lists.length) current.showCustom = true
              current.lists.push({ id: crypto.randomUUID(), name: clean, entries })
            }
          })
        }}
      >
        {!pinned && (
          <label>
            {t.listName}
            <input
              maxLength={48}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.exampleName}
            />
          </label>
        )}
        <label>
          {pinned ? t.kaomoji : t.kaomojiLines}
          <textarea
            rows={pinned ? 4 : 8}
            value={text}
            placeholder={t.perLine}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        {error && <p role='alert'>{t[error]}</p>}
        <footer>
          {list && (
            <button
              type='button'
              className='danger'
              onClick={() =>
                confirming
                  ? apply((current) => {
                      current.lists = current.lists.filter((item) => item.id !== list.id)
                    })
                  : setConfirming(true)
              }
            >
              {confirming ? t.confirmDelete : t.deleteList}
            </button>
          )}
          <button type='submit' className='primary'>
            {list ? t.save : pinned ? t.add : t.createList}
          </button>
        </footer>
      </form>
    </Modal>
  )
}
