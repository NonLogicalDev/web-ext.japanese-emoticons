import { useLayoutEffect } from 'react'
import { MemoryRouter, Route, Routes, useNavigate, useParams } from 'react-router'
import { NoticeBanner, NoticesPage } from './Notices'
import { EMViewPage, type WidgetSpec } from './ViewPage'
import { SettingsProvider, useSettingsContext } from '../store/settings'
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
    <SettingsProvider>
      <MemoryRouter initialEntries={['/list']}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>
  )
}

function AppRoutes() {
  const { settings } = useSettingsContext()
  useLayoutEffect(() => {
    document.documentElement.dataset.variant = settings.themeVariant
  }, [settings.themeVariant])
  const navigate = useNavigate()
  const back = {
    content: 'Back',
    hint: 'Go to the previous page',
    action: () => navigate(-1),
  }

  return (
    <>
      <style>{sharedTheme}</style>
      <style>{settings.oldStyle ? classicTheme : currentTheme}</style>
      <NoticeBanner />
      <Routes>
        <Route
          path='/about/notices'
          element={
            <EMViewPage title='Notices' widgets={[back]}>
              <NoticesPage />
            </EMViewPage>
          }
        />
        <Route
          path='/about'
          element={
            <EMViewPage title='About' widgets={[back]}>
              <EMAboutPage />
            </EMViewPage>
          }
        />
        <Route
          path='/settings'
          element={
            <EMViewPage title='Settings' widgets={[back]}>
              <EMSettingsPage />
            </EMViewPage>
          }
        />
        <Route path='/list/:category?/:group?' element={<Library back={back} />} />
      </Routes>
    </>
  )
}

function detach() {
  if (globalThis.chrome?.windows) {
    void chrome.windows.create({
      url: 'index.html',
      type: 'popup',
      width: 330,
      height: 550,
    })
    return
  }
  window.open('index.html', '_blank', 'popup,width=330,height=550,noopener')
}

function Library({ back }: { back: WidgetSpec }) {
  const navigate = useNavigate()
  const { category, group } = useParams()
  const { settings } = useSettingsContext()
  const { data, error } = useEmojiStore()
  const widgets: WidgetSpec[] = [
    {
      content: <i className='codicon codicon-multiple-windows' />,
      hint: 'Detach the extension',
      action: detach,
    },
    {
      content: <i className='codicon codicon-question' />,
      hint: 'About this extension',
      action: () => navigate('/about'),
    },
    {
      content: <i className='codicon codicon-gear' />,
      hint: 'Extension settings',
      action: () => navigate('/settings'),
    },
  ]
  if (category) widgets.push(back)

  if (error) return <EMViewPage title='Could not load emoticons' widgets={widgets} />
  if (!data) return <EMViewPage title='Loading...' widgets={widgets} />

  const groups = category ? data[category] : undefined
  const content = group ? groups?.[group] : undefined
  if ((category && !groups) || (group && !content)) {
    return <EMViewPage title='Group not found' widgets={widgets} />
  }
  return (
    <EMViewPage
      title={displayName(group ?? category ?? 'categories') + ':'}
      widgets={widgets}
    >
      {content ? (
        <EMViewSmileTable key={group} content={content} />
      ) : (
        <EMViewCategoryList
          categories={Object.keys(groups ?? data)}
          showIcons={!settings.oldStyle && settings.showCategoryIcons}
        />
      )}
    </EMViewPage>
  )
}
