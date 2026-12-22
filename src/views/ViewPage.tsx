import { useMessages } from '../store/settings'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'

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

function MoreActions() {
  const t = useMessages()
  const navigate = useNavigate()
  return (
    <>
      <button
        type='button'
        className='button'
        aria-label={t.more}
        popoverTarget='page-actions'
      >
        <i className='codicon codicon-three-bars' aria-hidden='true' />
      </button>
      <div
        id='page-actions'
        popover='auto'
        onBeforeToggle={(event) => {
          if (event.newState !== 'open') return
          const menu = event.currentTarget
          const bar = menu.parentElement!.getBoundingClientRect()
          menu.style.top = bar.bottom + 5 + 'px'
          menu.style.right = window.innerWidth - bar.right + 'px'
        }}
      >
        <button
          type='button'
          aria-label={t.settings}
          onClick={() => navigate('/settings')}
        >
          <i className='codicon codicon-gear' /> {t.settings}
        </button>
        <button
          type='button'
          aria-label={t.detach}
          popoverTarget='page-actions'
          popoverTargetAction='hide'
          onClick={detach}
        >
          <i className='codicon codicon-multiple-windows' /> {t.detach}
        </button>
        <button type='button' aria-label={t.about} onClick={() => navigate('/about')}>
          <i className='codicon codicon-question' /> {t.about}
        </button>
      </div>
    </>
  )
}

export function EMViewPage({
  title,
  actions,
  more = false,
  back = true,
  children,
}: {
  title: string
  actions?: ReactNode
  more?: boolean
  back?: boolean
  children?: ReactNode
}) {
  const t = useMessages()
  const navigate = useNavigate()
  return (
    <>
      <nav className='page-nav'>
        <h1 className='page-nav-title'>{title}</h1>
        <div className='page-nav-widget'>
          {actions}
          {more && <MoreActions />}
          {back && (
            <button
              type='button'
              aria-label={t.back}
              className='button'
              onClick={() => navigate(-1)}
            >
              {t.back}
            </button>
          )}
        </div>
      </nav>
      <main className='page-view'>{children}</main>
    </>
  )
}
