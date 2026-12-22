import { useMessages } from '../store/settings'
import { useRef, useState } from 'react'
import { Link } from 'react-router'
import { backup, merge, readCollection } from '../store/favorites'
import { useFavorites } from '../store/FavoritesProvider'
import { saveBackup } from '../utils/save-backup'
import { FeatureSwitch } from './FeatureSwitch'

export function FavoriteSettings() {
  const t = useMessages()
  const { data, save } = useFavorites()
  return (
    <>
      <section aria-labelledby='favorites-heading'>
        <h2 id='favorites-heading'>
          <FeatureSwitch
            name='enableFavorites'
            label={t.favorites}
            description={t.favoritesHint}
            checked={data.enabled}
            onChange={(checked) =>
              save((current) => {
                current.enabled = checked
              })
            }
          />
        </h2>
        {data.enabled && (
          <>
            <FeatureSwitch
              name='startup'
              label={t.startup}
              description={t.startupHint}
              checked={data.startup}
              onChange={(checked) =>
                save((current) => {
                  current.startup = checked
                })
              }
            />
            <FeatureSwitch
              name='remember'
              label={t.remember}
              description={t.rememberHint}
              checked={data.remember}
              onChange={(checked) =>
                save((current) => {
                  current.remember = checked
                })
              }
            />
            {data.usage.length > 0 && (
              <div className='favorite-usage'>
                <button
                  type='button'
                  onClick={() =>
                    save((current) => {
                      current.usage = []
                    })
                  }
                >
                  {t.clearList}
                </button>
              </div>
            )}
          </>
        )}
      </section>
      <section aria-labelledby='lists-heading'>
        <h2 id='lists-heading'>
          <FeatureSwitch
            name='showCustom'
            label={t.customLists}
            description={t.customHint}
            checked={data.showCustom}
            onChange={(checked) =>
              save((current) => {
                current.showCustom = checked
              })
            }
          />
        </h2>
        <Link className='custom-lists' to='/settings/lists'>
          {t.editLists}
          <span>{data.lists.length}</span>
          <i aria-hidden='true' className='codicon codicon-chevron-right' />
        </Link>
        <FavoriteBackup />
      </section>
    </>
  )
}

function FavoriteBackup() {
  const t = useMessages()
  const { data, save } = useFavorites()
  const [status, setStatus] = useState<'backupFailed' | 'imported' | 'invalidBackup'>()
  const input = useRef<HTMLInputElement>(null)
  async function download() {
    setStatus(undefined)
    try {
      await saveBackup(backup(data))
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setStatus('backupFailed')
    }
  }
  async function restore(file: File) {
    try {
      if (file.size > 4 * 1024 * 1024) throw new Error()
      const parsed = readCollection(await file.text())
      if (await save((current) => merge(current, parsed))) setStatus('imported')
    } catch {
      setStatus('invalidBackup')
    }
  }
  return (
    <div className='favorite-backup'>
      <div>
        <button type='button' onClick={download}>
          <i aria-hidden='true' className='codicon codicon-save' /> {t.backup}
        </button>
        <button type='button' onClick={() => input.current?.click()}>
          <i aria-hidden='true' className='codicon codicon-folder-opened' />{' '}
          {t.importLists}
        </button>
        <input
          hidden
          ref={input}
          type='file'
          accept='.json,application/json'
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) void restore(file)
          }}
        />
      </div>
      <output>{status && t[status]}</output>
    </div>
  )
}
