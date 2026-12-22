import { useMessages } from '../../store/settings'
import { useState } from 'react'
import { Navigate } from 'react-router'
import { frequent, type FavoriteList } from '../../store/favorites'
import { useFavorites } from '../../store/FavoritesProvider'
import { FavoriteDialog, Icon, Tool } from '../FavoriteDialog'
import { useKaomoji } from '../Kaomoji'
import { EMViewPage } from '../ViewPage'

function move<T>(values: T[], index: number, offset: number) {
  const next = index + offset
  if (index < 0 || next < 0 || next >= values.length) return
  values.splice(next, 0, ...values.splice(index, 1))
}

function Order({
  index,
  count,
  change,
}: {
  index: number
  count: number
  change: (offset: number) => void
}) {
  const t = useMessages()
  return (
    <>
      <button
        type='button'
        aria-label={t.up}
        disabled={index === 0}
        onClick={() => change(-1)}
      >
        <Icon name='arrow-up' />
      </button>
      <button
        type='button'
        aria-label={t.down}
        disabled={index === count - 1}
        onClick={() => change(1)}
      >
        <Icon name='arrow-down' />
      </button>
    </>
  )
}

function EditPins() {
  const t = useMessages()
  const { data, save } = useFavorites()
  return (
    <div>
      {data.pinned.map((face, index) => (
        <div className='favorite-row' key={face}>
          <span dir='auto'>{face}</span>
          <Order
            index={index}
            count={data.pinned.length}
            change={(offset) =>
              save((current) => {
                const values = current.pinned
                move(values, values.indexOf(face), offset)
              })
            }
          />
          <Tool
            label={t.remove}
            icon='close'
            action={() =>
              save((current) => {
                const values = current.pinned
                if (values.includes(face)) values.splice(values.indexOf(face), 1)
              })
            }
          />
        </div>
      ))}
    </div>
  )
}

function Faces({ items }: { items: string[] }) {
  const { actions, feedback } = useKaomoji()
  return (
    <div lang='zxx' className='favorite-grid'>
      {items.map((face) => (
        <button type='button' key={face} value={face} {...actions} dir='auto'>
          {face}
        </button>
      ))}
      {feedback}
    </div>
  )
}

function FrequentlyUsed() {
  const t = useMessages()
  const { data } = useFavorites()
  // Freeze ranking while the picker is open, including in a detached window.
  const [ranked] = useState(() => frequent(data))
  const shown = ranked.filter(
    (face) => !data.pinned.includes(face) && data.usage.some((x) => x.face === face),
  )
  return (
    <>
      <header>
        <Icon name='history' />
        <strong>{t.frequent}</strong>
      </header>
      {shown.length ? <Faces items={shown} /> : <p>{t.noUsage}</p>}
    </>
  )
}

function EditButton({
  label,
  editing,
  toggle,
}: {
  label: string
  editing: boolean
  toggle: () => void
}) {
  const t = useMessages()
  return (
    <button
      type='button'
      className='button'
      aria-label={editing ? t.done : label}
      onClick={toggle}
    >
      {editing ? t.done : <Icon name='edit' />}
    </button>
  )
}

export function FavoritesPage() {
  const t = useMessages()
  const { data } = useFavorites()
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  if (!data.enabled) return <Navigate to='/list' replace />
  return (
    <EMViewPage
      title={t.favorites}
      more
      actions={
        <EditButton
          label={t.editFavorites}
          editing={editing}
          toggle={() => setEditing(!editing)}
        />
      }
    >
      <section className='favorites'>
        <header>
          <Icon name='star-full' />
          <strong>{t.pinned}</strong>
          <Tool label={t.addPinned} icon='add' action={() => setAdding(true)} />
        </header>
        {data.pinned.length === 0 ? (
          <p>{t.noPins}</p>
        ) : editing ? (
          <EditPins />
        ) : (
          <Faces items={data.pinned} />
        )}
        {data.remember && <FrequentlyUsed />}
      </section>
      {adding && <FavoriteDialog pinned close={() => setAdding(false)} />}
    </EMViewPage>
  )
}

export function CustomListsPage() {
  const t = useMessages()
  const { data, save } = useFavorites()
  const [reordering, setReordering] = useState(false)
  const [dialog, setDialog] = useState<FavoriteList | 'new'>()
  return (
    <EMViewPage
      title={t.customLists}
      actions={
        <>
          {data.lists.length > 1 && (
            <EditButton
              label={t.reorder}
              editing={reordering}
              toggle={() => setReordering(!reordering)}
            />
          )}
          <button
            type='button'
            className='button'
            aria-label={t.newList}
            onClick={() => setDialog('new')}
          >
            <Icon name='add' />
          </button>
        </>
      }
    >
      <section className='favorites view-custom-lists'>
        {!data.lists.length && <p>{t.noLists}</p>}
        {data.lists.map((item, index) => (
          <div className='favorite-row' key={item.id}>
            <button
              type='button'
              className='favorite-link'
              onClick={() => setDialog(item)}
            >
              <span>{item.name}</span>
              <small>{item.entries.length}</small>
            </button>
            {reordering && data.lists.length > 1 && (
              <Order
                index={index}
                count={data.lists.length}
                change={(offset) =>
                  save((current) =>
                    move(
                      current.lists,
                      current.lists.findIndex((l) => l.id === item.id),
                      offset,
                    ),
                  )
                }
              />
            )}
          </div>
        ))}

        {dialog && (
          <FavoriteDialog
            {...(dialog !== 'new' && { list: dialog })}
            close={() => setDialog(undefined)}
          />
        )}
      </section>
    </EMViewPage>
  )
}
