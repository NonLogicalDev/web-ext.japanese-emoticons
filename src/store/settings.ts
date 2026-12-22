import { createContext, createElement, useContext, useEffect, useState } from 'react'
import type { Dispatch, ReactNode, SetStateAction } from 'react'

import {
  messages,
  parseLanguage,
  resolveLanguage,
  type Language,
  type LanguagePreference,
} from '../i18n'
import { type NoticeId, parseDismissals } from './notices'

type ThemeVariant = 'light' | 'dark' | 'system'
type Settings = {
  language: LanguagePreference
  showCategoryIcons: boolean
  oldStyle: boolean
  dismissedNoticeIds: NoticeId[]
  themeVariant: ThemeVariant
}

export function parseThemeVariant(value: unknown): ThemeVariant {
  return value === 'light' || value === 'dark' ? value : 'system'
}

type SettingsContextValue = {
  language: Language
  originalUser: boolean
  settings: Settings
  setSettings: Dispatch<SetStateAction<Settings>>
}

const SettingsContext = createContext<SettingsContextValue | null>(null)

export function parseSettings(raw: string | null, originalUser = false): Settings {
  const defaults: Settings = {
    language: 'auto',
    showCategoryIcons: false,
    oldStyle: originalUser,
    dismissedNoticeIds: [],
    themeVariant: 'system',
  }
  try {
    const saved: unknown = JSON.parse(raw ?? '{}')
    if (!saved || typeof saved !== 'object') return defaults
    return {
      language: parseLanguage('language' in saved ? saved.language : undefined),
      showCategoryIcons: 'showCategoryIcons' in saved && saved.showCategoryIcons === true,
      dismissedNoticeIds: parseDismissals(saved),
      oldStyle:
        'oldStyle' in saved && typeof saved.oldStyle === 'boolean'
          ? saved.oldStyle
          : defaults.oldStyle,
      themeVariant: parseThemeVariant(
        'themeVariant' in saved ? saved.themeVariant : undefined,
      ),
    }
  } catch {
    return defaults
  }
}

// Version tracking started in 1.1.7. Earlier installs can have only a tutorial flag.
// The saved theme takes precedence, including an explicit switch back to Modern.
export function isOriginalUser(storage: Pick<Storage, 'getItem'>) {
  const version = storage.getItem('currentVersion')
  return version
    ? /^1(?:\.\d+)*$/.test(version)
    : ['readTheTutorial', 'readTheClipTip', 'tutorialShown'].some(
        (key) => storage.getItem(key) !== null,
      )
}

export function SettingsProvider({
  children,
  uiLanguage,
}: {
  children: ReactNode
  uiLanguage: string
}) {
  const [originalUser] = useState(() => isOriginalUser(localStorage))
  const [settings, setSettings] = useState(() =>
    parseSettings(localStorage.getItem('settings'), originalUser),
  )
  useEffect(() => {
    localStorage.setItem('settings', JSON.stringify(settings))
  }, [settings])

  // A detached picker can outlive the popup. Keep it from writing an old
  // dismissal or theme back to storage when another preference changes.
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === 'settings')
        setSettings(parseSettings(localStorage.getItem('settings'), originalUser))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [originalUser])

  const language = resolveLanguage(settings.language, uiLanguage)
  return createElement(
    SettingsContext.Provider,
    { value: { language, settings, setSettings, originalUser } },
    children,
  )
}

export function useSettingsContext() {
  const context = useContext(SettingsContext)
  if (!context) throw new Error('Missing SettingsProvider')
  return context
}

export function useMessages() {
  return messages[useSettingsContext().language]
}
