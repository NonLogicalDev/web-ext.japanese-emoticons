import { expect, test } from 'bun:test'
import { isOriginalUser, parseSettings } from '../store/settings'
import { welcomeV2Id } from '../store/notices'
import { messages, resolveLanguage } from '../i18n'
import library from '../../assets/public/data/emoticons.json'
import { displayName } from '../store/emoji'

test('missing or corrupt local preferences restore safe defaults', () => {
  for (const raw of [null, 'null', '{}', '[]', '{', 'true', '"text"']) {
    expect(parseSettings(raw)).toEqual({
      language: 'auto',
      showCategoryIcons: false,
      dismissedNoticeIds: [],
      themeVariant: 'system',
      oldStyle: false,
    })
  }
})

test('discard the retired hover preference on update', () => {
  expect(parseSettings('{"disableTooltipHints":false}')).toEqual({
    language: 'auto',
    showCategoryIcons: false,
    dismissedNoticeIds: [],
    themeVariant: 'system',
    oldStyle: false,
  })
})

test('settings retain boolean choices and ignore unknown or wrongly typed fields', () => {
  expect(parseSettings('{"oldStyle":true,"unused":1}')).toEqual({
    language: 'auto',
    showCategoryIcons: false,
    dismissedNoticeIds: [],
    themeVariant: 'system',
    oldStyle: true,
  })
  expect(parseSettings('{"oldStyle":"true"}')).toEqual({
    language: 'auto',
    showCategoryIcons: false,
    dismissedNoticeIds: [],
    themeVariant: 'system',
    oldStyle: false,
  })
})

test('category icons require an explicit boolean opt-in', () => {
  expect(parseSettings('{"showCategoryIcons":true}').showCategoryIcons).toBe(true)
  expect(parseSettings('{"showCategoryIcons":"true"}').showCategoryIcons).toBe(false)
})

test('theme variants default to system and only accept supported values', () => {
  for (const variant of ['light', 'dark', 'system', 'invalid', null, 1, true]) {
    const settings = parseSettings(JSON.stringify({ themeVariant: variant }))
    expect(settings.themeVariant).toBe(
      variant === 'light' || variant === 'dark' ? variant : 'system',
    )
  }
})

test('keep explicit language choices and default to the browser for unknown preferences', () => {
  for (const language of [
    'auto',
    'en',
    'ja',
    'ja-JP',
    'constructor',
    '__proto__',
    null,
    ['ja'],
    1,
  ]) {
    const saved = parseSettings(JSON.stringify({ language, oldStyle: true }))
    expect(saved.language).toBe(
      language === 'ja' || language === 'en' ? language : 'auto',
    )
    expect(saved.oldStyle).toBe(true)
  }
})

test('automatic Japanese requires a Japanese browser interface', () => {
  for (const ui of ['ja', 'ja-JP', 'ja-JP-macos', 'JA-jp']) {
    expect(resolveLanguage('auto', ui)).toBe('ja')
    expect(resolveLanguage('en', ui)).toBe('en')
  }
  for (const ui of [
    'en-US',
    'en-JP',
    'fr',
    'zh-JP',
    'ja,en',
    'ja-',
    'japanese',
    '',
    undefined,
  ]) {
    expect(resolveLanguage('auto', ui)).toBe('en')
    expect(resolveLanguage('ja', ui)).toBe('ja')
  }
})

test('each language covers the full library and matches the English catalog', () => {
  const ids = Object.entries(library).flatMap(([name, groups]) => [
    name,
    ...Object.keys(groups),
  ])
  for (const catalog of Object.values(messages)) {
    expect(Object.keys(catalog).sort()).toEqual(Object.keys(messages.en).sort())
    expect(Object.keys(catalog.library).sort()).toEqual(ids.toSorted())
    for (const message of [
      ...Object.values(catalog),
      ...Object.values(catalog.library),
    ]) {
      if (typeof message === 'string') expect(message.trim()).not.toBe('')
    }
  }
  for (const [id, name] of Object.entries(messages.en.library))
    expect(name).toBe(displayName(id))
})

test('group labels preserve Japanese text and special characters', () => {
  expect(displayName('いってらっしゃい')).toBe('いってらっしゃい')
  expect(displayName('fish_&_sea_creatures')).toBe('Fish & Sea Creatures')
  expect(displayName('happy_or_joyful')).toBe('Happy Or Joyful')
})

const readProfile = (values: Record<string, string>) =>
  parseSettings(
    values.settings ?? null,
    isOriginalUser({ getItem: (key) => values[key] ?? null }),
  )

test('upgrade Version 1 profiles to Original until they choose a theme', () => {
  expect(readProfile({}).oldStyle).toBe(false)
  for (const currentVersion of ['1.1.7', '1.2']) {
    expect(readProfile({ currentVersion, settings: '{' }).oldStyle).toBe(true)
    expect(
      readProfile({ currentVersion, settings: '{"disableTooltipHints":false}' }),
    ).toMatchObject({
      oldStyle: true,
    })
    expect(readProfile({ currentVersion, settings: '{"oldStyle":false}' }).oldStyle).toBe(
      false,
    )
  }
  for (const key of ['readTheTutorial', 'readTheClipTip', 'tutorialShown']) {
    expect(readProfile({ [key]: 'true' }).oldStyle).toBe(true)
    expect(readProfile({ [key]: 'true', currentVersion: '2.0' }).oldStyle).toBe(false)
  }
  expect(readProfile({ currentVersion: '12.0' }).oldStyle).toBe(false)
})

test('remember dismissals independently of theme, normalize IDs and migrate the early welcome flag', () => {
  const other = '856f2979-0825-44ae-8a5b-333c16a9e249'
  const raw = JSON.stringify({
    oldStyle: false,
    dismissedNoticeIds: [other, other.toUpperCase(), 'bad', null],
    welcomeV2: 'dismissed',
  })
  expect(parseSettings(raw, true).dismissedNoticeIds).toEqual([other, welcomeV2Id])
  expect(parseSettings('{"dismissedNoticeIds":false}').dismissedNoticeIds).toEqual([])
  expect(parseSettings('{"welcomeV2":"visible"}', true).dismissedNoticeIds).toEqual([])
})
