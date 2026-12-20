import { useEffect, useState } from 'react'

export type EmoticonGroup = { url: string; list: string[] }
type Library = Record<string, Record<string, EmoticonGroup>>

export function useEmojiStore() {
  const [data, setData] = useState<Library>()
  const [error, setError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/data/emoticons.json', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(response.statusText)
        return response.json() as Promise<Library>
      })
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [])

  return { data, error }
}

export function displayName(name: string) {
  return name
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}
