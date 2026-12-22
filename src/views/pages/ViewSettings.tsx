import { messages, parseLanguage } from '../../i18n'
import { useFavorites } from '../../store/FavoritesProvider'
import { FeatureSwitch } from '../FeatureSwitch'
import { FavoriteSettings } from '../FavoriteSettings'
import { parseThemeVariant, useMessages, useSettingsContext } from '../../store/settings'
import styles from './ViewSettings.css?inline'

export function EMSettingsPage() {
  const t = useMessages()
  const { settings, setSettings } = useSettingsContext()
  return (
    <section className='view-settings-page'>
      <style>{styles}</style>
      <section aria-labelledby='appearance-heading'>
        <h2 id='appearance-heading'>{t.appearance}</h2>
        <label>
          {t.theme}
          <select
            name='theme'
            value={settings.oldStyle ? 'original' : 'modern'}
            onChange={({ target }) =>
              setSettings({ ...settings, oldStyle: target.value === 'original' })
            }
          >
            <option value='original'>{t.original}</option>
            <option value='modern'>{t.modern}</option>
          </select>
        </label>
        <label>
          {t.variant}
          <select
            name='themeVariant'
            value={settings.themeVariant}
            onChange={({ target }) =>
              setSettings({ ...settings, themeVariant: parseThemeVariant(target.value) })
            }
          >
            <option value='light'>{t.light}</option>
            <option value='dark'>{t.dark}</option>
            <option value='system'>{t.system}</option>
          </select>
        </label>
        <label>
          {t.language}
          <select
            name='language'
            value={settings.language}
            onChange={({ target }) =>
              setSettings({ ...settings, language: parseLanguage(target.value) })
            }
          >
            <option value='auto'>{t.browserLanguage}</option>
            {Object.entries(messages).map(([code, locale]) => (
              <option key={code} value={code} lang={code}>
                {locale.nativeName}
              </option>
            ))}
          </select>
        </label>
      </section>
      <FeaturePresets />
      <section aria-labelledby='features-heading'>
        <h2 id='features-heading'>{t.features}</h2>
        <FeatureSwitch
          name='showCategoryIcons'
          label={t.categoryIcons}
          description={t.categoryIconsHint}
          checked={settings.showCategoryIcons}
          onChange={(showCategoryIcons) =>
            setSettings({ ...settings, showCategoryIcons })
          }
        />
      </section>
      <FavoriteSettings />
    </section>
  )
}

function FeaturePresets() {
  const t = useMessages()
  const { settings, setSettings } = useSettingsContext()
  const { data, save } = useFavorites()
  const flags = [settings.showCategoryIcons, data.enabled, data.remember, data.showCustom]

  async function apply(enabled: boolean) {
    const saved = await save((current) => {
      current.enabled = enabled
      current.remember = enabled
      current.showCustom = enabled
      current.startup = false
    })
    if (saved) setSettings((current) => ({ ...current, showCategoryIcons: enabled }))
  }

  return (
    <fieldset className='feature-presets' aria-labelledby='preset-label'>
      <span id='preset-label'>{t.preset}</span>
      <div>
        <button
          type='button'
          aria-pressed={!data.startup && !flags.some(Boolean)}
          onClick={() => apply(false)}
        >
          2013
        </button>
        <button
          type='button'
          aria-pressed={!data.startup && flags.every(Boolean)}
          onClick={() => apply(true)}
        >
          2026
        </button>
      </div>
    </fieldset>
  )
}
