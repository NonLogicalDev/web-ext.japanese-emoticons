import { Link, useLocation } from 'react-router'
import { welcomeV2Id } from '../store/notices'
import { useMessages, useSettingsContext } from '../store/settings'

function WelcomeMessage() {
  const t = useMessages()
  const { pathname } = useLocation()
  return (
    <>
      <p>{t.welcomeIntro}</p>
      <p>
        {t.welcomeTheme(
          pathname === '/settings' ? (
            t.settings
          ) : (
            <Link to='/settings'>{t.settings}</Link>
          ),
        )}
      </p>
      <p>{t.welcomeLayout}</p>
    </>
  )
}

const notices = [
  {
    id: welcomeV2Id,
    date: '2026-12-21',
    originalOnly: true,
    title: 'welcomeTitle',
    dismiss: 'dismissWelcome',
    kaomoji: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧',
    Message: WelcomeMessage,
  },
] as const

function NoticeDate({ date }: { date: string }) {
  const { language } = useSettingsContext()
  return (
    <time dateTime={date}>
      {new Date(date).toLocaleDateString(language, {
        dateStyle: 'medium',
        timeZone: 'UTC',
      })}
    </time>
  )
}

export function NoticeBanner() {
  const t = useMessages()
  const { settings, setSettings, originalUser } = useSettingsContext()
  const notice = notices.find(
    ({ originalOnly, id }) =>
      (!originalOnly || originalUser) && !settings.dismissedNoticeIds.includes(id),
  )
  if (!notice) return null
  return (
    <aside
      className='version-welcome'
      data-notice-id={notice.id}
      aria-labelledby='welcome-title'
    >
      <header>
        <strong id='welcome-title'>{t[notice.title]}</strong>
        <code>{notice.kaomoji}</code>
        <button
          type='button'
          aria-label={t[notice.dismiss]}
          onClick={() =>
            setSettings((previous) => ({
              ...previous,
              dismissedNoticeIds: [...previous.dismissedNoticeIds, notice.id],
            }))
          }
        >
          <i className='codicon codicon-close' aria-hidden='true' />
        </button>
      </header>
      <NoticeDate date={notice.date} />
      <notice.Message />
    </aside>
  )
}

export function NoticesPage() {
  const t = useMessages()
  return (
    <section className='view-notices'>
      {notices.map(({ id, date, title, kaomoji, Message }) => (
        <article key={id} data-notice-id={id}>
          <h2>
            {t[title]} <code>{kaomoji}</code>
          </h2>
          <NoticeDate date={date} />
          <Message />
        </article>
      ))}
    </section>
  )
}
