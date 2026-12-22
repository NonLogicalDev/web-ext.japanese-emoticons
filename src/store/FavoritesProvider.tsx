import { useMessages } from './settings'
import { createContext, useContext, useState, useEffect, type ReactNode } from 'react'
import { emptyFavorites, readCollection, type Favorites } from './favorites'

const key = 'favorites'
type Change = (current: Favorites) => void
const Context = createContext<{
  data: Favorites
  save: (change: Change) => Promise<boolean>
} | null>(null)

function read() {
  const raw = localStorage.getItem(key)
  if (!raw) return emptyFavorites()
  const data = JSON.parse(raw)
  const collection = readCollection(raw)
  const usage = Array.isArray(data.usage)
    ? data.usage.filter(
        (entry: Favorites['usage'][number]) =>
          entry &&
          typeof entry.face === 'string' &&
          Number.isFinite(entry.score) &&
          Number.isFinite(entry.time),
      )
    : []
  return {
    ...collection,
    // Collections created before the switch were always enabled.
    enabled: data.enabled !== false,
    showCustom:
      typeof data.showCustom === 'boolean'
        ? data.showCustom
        : collection.lists.length > 0,
    usage,
    remember: data.remember === true,
    startup: data.startup === true,
  } satisfies Favorites
}

function load() {
  try {
    return read()
  } catch {
    return emptyFavorites()
  }
}

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const t = useMessages()
  const [data, setData] = useState<Favorites>(load)
  const [error, setError] = useState(false)
  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (!event.key || event.key === key) setData(load())
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [])
  async function save(change: Change) {
    try {
      // Serialize the popup and detached window, reading the latest state inside the lock.
      await navigator.locks.request(key, () => {
        const current = read()
        change(current)
        localStorage.setItem(key, JSON.stringify(current))
        setData(current)
      })
      setError(false)
      return true
    } catch {
      setError(true)
      return false
    }
  }
  return (
    <Context.Provider value={{ data, save }}>
      {children}
      {error && (
        <button type='button' className='favorite-error' onClick={() => setError(false)}>
          <span role='alert'>{t.storageError}</span> ×
        </button>
      )}
    </Context.Provider>
  )
}
export function useFavorites() {
  const value = useContext(Context)
  if (!value) throw new Error('Missing FavoritesProvider')
  return value
}
