import { FavoritesProvider, useFavorites } from '../store/FavoritesProvider'
import { CustomListsPage, FavoritesPage } from './pages/ViewFavorites'
import favoriteStyles from './Favorites.css?inline'
import { useLayoutEffect } from 'react'
import { MemoryRouter, Navigate, Route, Routes, useParams } from 'react-router'
import { NoticeBanner, NoticesPage } from './Notices'
import { EMViewPage } from './ViewPage'
import { SettingsProvider, useMessages, useSettingsContext } from '../store/settings'
import { displayName, useEmojiStore } from '../store/emoji'
import {
  EMAboutPage,
  EMSettingsPage,
  EMViewCategoryList,
  EMViewSmileTable,
} from './pages'
import sharedTheme from '../theme.css?inline'
import currentTheme from '../styles.css?inline'
import classicTheme from '../styles-old.css?inline'

export default function App() {
  return (
    <SettingsProvider uiLanguage={globalThis.chrome?.i18n?.getUILanguage?.() ?? 'en'}>
      <FavoritesProvider>
        <Picker />
      </FavoritesProvider>
    </SettingsProvider>
  )
}

function Picker() {
  const { data } = useFavorites()
  return (
    <MemoryRouter
      initialEntries={data.enabled && data.startup ? ['/list', '/favorites'] : ['/list']}
    >
      <AppRoutes />
    </MemoryRouter>
  )
}

function AppRoutes() {
  const t = useMessages()
  const { settings, language } = useSettingsContext()
  useLayoutEffect(() => {
    document.documentElement.dataset.variant = settings.themeVariant
    document.documentElement.lang = language
  }, [settings.themeVariant, language])
  return (
    <>
      <style>{sharedTheme}</style>
      <style>{settings.oldStyle ? classicTheme : currentTheme}</style>
      <style>{favoriteStyles}</style>
      <NoticeBanner />
      <Routes>
        <Route
          path='/about/notices'
          element={
            <EMViewPage title={t.notices}>
              <NoticesPage />
            </EMViewPage>
          }
        />
        <Route
          path='/about'
          element={
            <EMViewPage title={t.about}>
              <EMAboutPage />
            </EMViewPage>
          }
        />
        <Route
          path='/settings'
          element={
            <EMViewPage title={t.settings}>
              <EMSettingsPage />
            </EMViewPage>
          }
        />
        <Route path='/favorites' element={<FavoritesPage />} />
        <Route path='/settings/lists' element={<CustomListsPage />} />
        <Route path='/list/:category?/:group?' element={<Library />} />
      </Routes>
    </>
  )
}

function Library() {
  const t = useMessages()
  const { category, group } = useParams()
  const { settings } = useSettingsContext()
  const { data, error } = useEmojiStore()
  const { data: favorites } = useFavorites()
  const toolbar = { back: Boolean(category), more: true }

  if (error) return <EMViewPage title={t.loadError} {...toolbar} />
  if (!data) return <EMViewPage title={t.loading} {...toolbar} />

  const custom = category === 'custom'
  if (custom && (!favorites.showCustom || !favorites.lists.length))
    return <Navigate to='/list' replace />
  const groups = category ? data[category] : undefined
  const list = custom ? favorites.lists.find((item) => item.id === group) : undefined
  const entries = group ? (list?.entries ?? groups?.[group]?.list) : undefined
  if ((category && !custom && !groups) || (group && !entries)) {
    return <EMViewPage title={t.missingGroup} {...toolbar} />
  }

  const names: Readonly<Record<string, string>> = t.library
  const label = (id: string) => names[id] ?? displayName(id)
  const title =
    list?.name ?? (custom ? t.custom : category ? label(group ?? category) : t.categories)
  if (entries) {
    return (
      <EMViewPage title={t.heading(title)} {...toolbar}>
        {entries.length ? (
          <EMViewSmileTable key={group} entries={entries} preserveOrder={custom} />
        ) : (
          <p>{t.emptyList}</p>
        )}
      </EMViewPage>
    )
  }

  const categories = custom
    ? favorites.lists.map(({ id, name }) => ({ id, name, icon: 'custom_list' }))
    : Object.keys(groups ?? data).map((id) => ({ id, name: label(id), icon: id }))
  if (!category && favorites.showCustom && favorites.lists.length) {
    categories.push({ id: 'custom', name: t.custom, icon: 'custom' })
  }
  return (
    <EMViewPage title={t.heading(title)} {...toolbar}>
      <EMViewCategoryList
        showFavorites={!category && favorites.enabled}
        categories={categories}
        showIcons={settings.showCategoryIcons}
      />
    </EMViewPage>
  )
}
