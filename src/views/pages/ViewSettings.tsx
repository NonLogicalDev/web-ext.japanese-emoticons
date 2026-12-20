import { NoticeResets } from '../Notices'
import { parseThemeVariant, useSettingsContext } from '../../store/settings'
import styles from './ViewSettings.css?inline'

export function EMSettingsPage() {
  const { settings, setSettings } = useSettingsContext()
  return (
    <section className='view-settings-page'>
      <style>{styles}</style>
      <label title='Disable hints when hovering over a kaomoji'>
        Disable Hover Tooltips
        <input
          role='switch'
          type='checkbox'
          name='disableTooltipHints'
          aria-checked={settings.disableTooltipHints}
          checked={settings.disableTooltipHints}
          onChange={({ target }) =>
            setSettings({ ...settings, disableTooltipHints: target.checked })
          }
        />
      </label>
      <label>
        Theme
        <select
          name='theme'
          value={settings.oldStyle ? 'original' : 'modern'}
          onChange={({ target }) =>
            setSettings({ ...settings, oldStyle: target.value === 'original' })
          }
        >
          <option value='original'>Version 1 (original)</option>
          <option value='modern'>Version 2 (modern)</option>
        </select>
      </label>
      <label>
        Theme Variant
        <select
          name='themeVariant'
          value={settings.themeVariant}
          onChange={({ target }) =>
            setSettings({ ...settings, themeVariant: parseThemeVariant(target.value) })
          }
        >
          <option value='light'>Light</option>
          <option value='dark'>Dark</option>
          <option value='system'>System</option>
        </select>
      </label>
      {!settings.oldStyle && (
        <label>
          Show category icons
          <input
            role='switch'
            type='checkbox'
            name='showCategoryIcons'
            aria-checked={settings.showCategoryIcons}
            checked={settings.showCategoryIcons}
            onChange={({ target }) =>
              setSettings({ ...settings, showCategoryIcons: target.checked })
            }
          />
        </label>
      )}
      <NoticeResets />
    </section>
  )
}
