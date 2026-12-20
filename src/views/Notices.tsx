import { Link, useLocation } from 'react-router'
import { type NoticeId, welcomeV2Id } from '../store/notices'
import { useSettingsContext } from '../store/settings'

function WelcomeMessage() {
  const { pathname } = useLocation()
  return (
    <>
      <p>This is me, the same original developer from 2013.</p>
      <p>
        Your original theme and settings have been preserved, but I cooked up a new,
        cleaner interface that you can try in{' '}
        {pathname === '/settings' ? 'Settings' : <Link to='/settings'>Settings</Link>}.
      </p>
      <p>
        All behavior has been preserved. The layout and ordering have been lovingly kept
        as they were.
      </p>
    </>
  )
}

const notices = [
  {
    id: welcomeV2Id,
    originalOnly: true,
    title: 'I finally shipped Version 2.0!',
    label: 'Version 2.0 welcome',
    kaomoji: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧',
    Message: WelcomeMessage,
  },
]

function useNotices() {
  const { settings, setSettings, originalUser } = useSettingsContext()
  const eligible = notices.filter((notice) => !notice.originalOnly || originalUser)
  const dismissed = (id: NoticeId) => settings.dismissedNoticeIds.includes(id)
  function setDismissed(id: NoticeId, hide: boolean) {
    setSettings((previous) => {
      const ids = new Set(previous.dismissedNoticeIds)
      if (hide) ids.add(id)
      else ids.delete(id)
      return { ...previous, dismissedNoticeIds: [...ids] }
    })
  }
  return { eligible, dismissed, setDismissed }
}

export function NoticeBanner() {
  const { eligible, dismissed, setDismissed } = useNotices()
  const notice = eligible.find(({ id }) => !dismissed(id))
  if (!notice) return null
  return (
    <aside
      className='version-welcome'
      data-notice-id={notice.id}
      aria-labelledby='welcome-title'
    >
      <header>
        <strong id='welcome-title'>{notice.title}</strong>
        <code>{notice.kaomoji}</code>
        <button
          type='button'
          aria-label={'Dismiss ' + notice.label}
          onClick={() => setDismissed(notice.id, true)}
        >
          <i className='codicon codicon-close' aria-hidden='true' />
        </button>
      </header>
      <notice.Message />
    </aside>
  )
}

export function NoticeResets() {
  const { eligible, dismissed, setDismissed } = useNotices()
  return eligible
    .filter(({ id }) => dismissed(id))
    .map(({ id, label }) => (
      <button
        key={id}
        type='button'
        data-reset-notice={id}
        onClick={() => setDismissed(id, false)}
      >
        Show {label} again
      </button>
    ))
}

export function NoticesPage() {
  return (
    <section className='view-notices'>
      {notices.map(({ id, title, kaomoji, Message }) => (
        <article key={id} data-notice-id={id}>
          <h2>
            {title} <code>{kaomoji}</code>
          </h2>
          <Message />
        </article>
      ))}
    </section>
  )
}
