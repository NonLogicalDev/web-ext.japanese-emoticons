export type FavoriteList = { id: string; name: string; entries: string[] }
type Usage = { face: string; score: number; time: number }
export type Collection = { version: 1; pinned: string[]; lists: FavoriteList[] }
export type Favorites = Collection & {
  enabled: boolean
  showCustom: boolean
  usage: Usage[]
  remember: boolean
  startup: boolean
}

export function emptyFavorites(): Favorites {
  return {
    version: 1,
    pinned: [],
    lists: [],
    enabled: false,
    showCustom: false,
    usage: [],
    remember: false,
    startup: false,
  }
}

function weight(item: Usage, now: number) {
  return item.score * 2 ** (-Math.max(0, now - item.time) / (14 * 86400000))
}

export function recordCopy(data: Favorites, face: string, now = Date.now()) {
  if (!data.enabled || !data.remember) return
  const old = data.usage.find((item) => item.face === face)
  data.usage = [
    { face, time: now, score: 1 + (old ? weight(old, now) : 0) },
    ...data.usage.filter((item) => item.face !== face && weight(item, now) > 0.01),
  ]
}

export function frequent(data: Favorites, now = Date.now()) {
  return data.usage
    .filter((item) => !data.pinned.includes(item.face) && weight(item, now) > 0.01)
    .sort((a, b) => weight(b, now) - weight(a, now) || b.time - a.time)
    .slice(0, 12)
    .map((item) => item.face)
}

export function toggle(entries: string[], face: string) {
  const index = entries.indexOf(face)
  if (index < 0) entries.push(face)
  else entries.splice(index, 1)
}

export function backup({ version, pinned, lists }: Collection) {
  return JSON.stringify({ version, pinned, lists }, null, 2)
}

function invalid(): never {
  throw new Error('Choose a valid Favorites backup.')
}

export function readCollection(raw: string): Collection {
  const data: unknown = JSON.parse(raw)
  if (
    !data ||
    typeof data !== 'object' ||
    !('version' in data) ||
    data.version !== 1 ||
    !('pinned' in data) ||
    !('lists' in data) ||
    !Array.isArray(data.lists)
  )
    return invalid()
  function entries(value: unknown) {
    if (
      !Array.isArray(value) ||
      !value.every(
        (v) => typeof v === 'string' && v.trim() && v.length <= 512 && !/[\n\r]/.test(v),
      )
    )
      return invalid()
    return [...new Set<string>(value)]
  }
  const ids = new Set<string>()
  const lists = data.lists.map(({ id, name, entries: values }) => {
    if (
      typeof id !== 'string' ||
      !/^[\w-]{1,64}$/.test(id) ||
      ids.has(id) ||
      id === 'pinned' ||
      typeof name !== 'string' ||
      !name.trim() ||
      name.length > 48
    )
      return invalid()
    ids.add(id)
    return { id, name: name.trim(), entries: entries(values) }
  })
  return { version: 1, pinned: entries(data.pinned), lists }
}

export function merge(data: Favorites, incoming: Collection) {
  data.pinned = [...new Set([...data.pinned, ...incoming.pinned])]
  if (!data.lists.length && incoming.lists.length) data.showCustom = true
  for (const list of incoming.lists) {
    const current = data.lists.find((item) => item.id === list.id)
    if (current) current.entries = [...new Set([...current.entries, ...list.entries])]
    else data.lists.push(list)
  }
}
