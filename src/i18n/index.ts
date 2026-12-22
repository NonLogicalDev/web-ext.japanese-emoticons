import { en } from './en'
import { ja } from './ja'

export const messages = { en, ja }
export type Language = keyof typeof messages

export type LanguagePreference = Language | 'auto'

export function parseLanguage(value: unknown): LanguagePreference {
  return typeof value === 'string' && Object.hasOwn(messages, value)
    ? (value as Language)
    : 'auto'
}

// Only the browser's interface language matters, even if Japanese is first
// in the user's preferred languages for websites.
export function resolveLanguage(
  preference: LanguagePreference,
  uiLanguage?: string,
): Language {
  if (preference !== 'auto') return preference
  if (!uiLanguage) return 'en'
  try {
    return new Intl.Locale(uiLanguage).language === 'ja' ? 'ja' : 'en'
  } catch {
    return 'en'
  }
}
