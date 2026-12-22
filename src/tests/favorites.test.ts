import { expect, test } from 'bun:test'
import {
  emptyFavorites,
  recordCopy,
  frequent,
  toggle,
  backup,
  readCollection,
  merge,
} from '../store/favorites'

test('usage is opt-in and old copies lose half their weight every two weeks', () => {
  const state = emptyFavorites()
  recordCopy(state, 'unused')
  expect(state.usage).toEqual([])
  state.remember = true
  recordCopy(state, 'disabled')
  expect(state.usage).toEqual([])
  state.enabled = true
  const fortnight = 14 * 86400000
  for (let i = 0; i < 3; i++) recordCopy(state, 'old', 0)
  recordCopy(state, 'new', fortnight)
  expect(frequent(state, fortnight)).toEqual(['old', 'new'])
  recordCopy(state, 'today', 2 * fortnight)
  expect(frequent(state, 2 * fortnight)).toEqual(['today', 'old', 'new'])
  toggle(state.pinned, 'today')
  expect(frequent(state, 2 * fortnight)).toEqual(['old', 'new'])
  expect(frequent(state, 20 * fortnight)).toEqual([])
})

test('favorites round trip without usage and merge without duplicating entries', () => {
  const data = emptyFavorites()
  data.enabled = true
  data.remember = true
  data.startup = true
  recordCopy(data, 'private')
  data.pinned = ['first', '(◕‿◕)']
  data.lists = [{ id: 'example', name: 'Waves', entries: ['( ^_^)/'] }]
  const saved = backup(data)
  expect(saved).not.toContain('private')
  expect(saved).not.toContain('startup')
  expect(saved).not.toContain('enabled')
  const target = emptyFavorites()
  target.pinned = ['current', 'first']
  merge(target, readCollection(saved))
  merge(target, readCollection(saved))
  expect(target.pinned).toEqual(['current', 'first', '(◕‿◕)'])
  expect(target.lists).toEqual(data.lists)
  expect(target.remember).toBe(false)
  expect(target.usage).toEqual([])
})

test('invalid backups are rejected before merging', () => {
  for (const value of [
    null,
    {},
    { version: 1, pinned: [0], lists: [] },
    { version: 1, pinned: [], lists: [{ name: 'empty', entries: [], id: 'bad/id' }] },
  ]) {
    expect(() => readCollection(JSON.stringify(value))).toThrow()
  }
})
