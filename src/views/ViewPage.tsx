import { Fragment, type ReactNode } from 'react'

export type WidgetSpec = {
  action: () => void
  hint: string
  content: ReactNode
}

export const EMViewPage = (props: {
  title: string
  widgets?: WidgetSpec[]
  children?: ReactNode
}) => {
  return (
    <Fragment>
      <nav className='page-nav'>
        <h1 className='page-nav-title'>{props.title}</h1>
        <div className='page-nav-widget'>{renderWidgetSpecs(props.widgets)}</div>
      </nav>
      <main className='page-view'>{props.children}</main>
    </Fragment>
  )
}

function renderWidgetSpecs(widgets?: WidgetSpec[]) {
  if (!widgets) return null
  return (
    <Fragment>
      {widgets.map((w, idx) => (
        <Fragment key={w.hint}>
          {idx > 0 ? ' ' : null}
          <button
            type='button'
            title={w.hint}
            aria-label={w.hint}
            className='button'
            onClick={w.action}
          >
            {w.content}
          </button>
        </Fragment>
      ))}
    </Fragment>
  )
}
