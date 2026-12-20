import { expect, test } from 'bun:test'
import { isOriginalUser, parseSettings } from '../store/settings'
import { welcomeV2Id } from '../store/notices'
import { displayName } from '../store/emoji'

test('missing or corrupt local preferences restore safe defaults', () => {
  for (const raw of [null, 'null', '{}', '[]', '{', 'true', '"text"']) {
    expect(parseSettings(raw)).toEqual({
      disableTooltipHints: true,
      showCategoryIcons: false,
      dismissedNoticeIds: [],
      themeVariant: 'system',
      oldStyle: false,
    })
  }
})

test('the original single preference remains valid after an update', () => {
  expect(parseSettings('{"disableTooltipHints":false}')).toEqual({
    disableTooltipHints: false,
    showCategoryIcons: false,
    dismissedNoticeIds: [],
    themeVariant: 'system',
    oldStyle: false,
  })
})

test('settings retain boolean choices and ignore unknown or wrongly typed fields', () => {
  expect(
    parseSettings('{"oldStyle":true,"disableTooltipHints":false,"unused":1}'),
  ).toEqual({
    showCategoryIcons: false,
    dismissedNoticeIds: [],
    themeVariant: 'system',
    oldStyle: true,
    disableTooltipHints: false,
  })
  expect(parseSettings('{"oldStyle":"true","disableTooltipHints":"false"}')).toEqual({
    showCategoryIcons: false,
    dismissedNoticeIds: [],
    themeVariant: 'system',
    oldStyle: false,
    disableTooltipHints: true,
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
      disableTooltipHints: false,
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
