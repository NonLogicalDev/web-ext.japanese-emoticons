import { useMessages } from '../../store/settings'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  constructTableGroups,
  orderedTableRows,
  tableGroupsToTableRows,
  type TableRowGroup,
} from '../../utils/table-layout'
import { useFavorites } from '../../store/FavoritesProvider'
import { useKaomoji } from '../Kaomoji'

export function EMViewSmileTable({
  entries,
  preserveOrder,
}: {
  entries: string[]
  preserveOrder: boolean
}) {
  const t = useMessages()
  const { actions, feedback } = useKaomoji()
  const measure = useRef<HTMLDivElement>(null)
  const [groups, setGroups] = useState<TableRowGroup[][]>([])

  useLayoutEffect(() => {
    if (!measure.current) return
    const widths = constructTableGroups(measure.current, entries)
    setGroups(preserveOrder ? orderedTableRows(widths) : tableGroupsToTableRows(widths))
  }, [entries, preserveOrder])

  return (
    <section className='view-smile-table' data-ordered={preserveOrder || undefined}>
      {feedback}
      <span hidden id='pin-description'>
        {t.pinned}
      </span>
      {/* Firefox changes fallback fonts by language. Measure and render faces as
          nonlinguistic symbols so changing the UI language preserves the grid. */}
      <EmojiTable groups={groups} actions={actions} />
      <div
        lang='zxx'
        className='view-smile-table-calc'
        aria-hidden='true'
        ref={measure}
      />
    </section>
  )
}

const EmojiTable = (props: {
  groups: TableRowGroup[][]
  actions: ReturnType<typeof useKaomoji>['actions']
}) => {
  const { data } = useFavorites()
  const pinned = useMemo(
    () => (data.enabled ? new Set(data.pinned) : null),
    [data.enabled, data.pinned],
  )
  return (
    <table lang='zxx' className='widget-smile-table'>
      <tbody>
        {props.groups.map((row) => (
          <tr key={row[0]?.item.sourceIndex}>
            {row.map(({ item, colspan }) => {
              const isPinned = pinned?.has(item.smiley)
              return (
                <td
                  key={item.sourceIndex}
                  colSpan={colspan}
                  style={{
                    fontSize: `${item.em_size}em`,
                  }}
                >
                  <button
                    type='button'
                    className='widget-expanded-button'
                    value={item.smiley}
                    aria-describedby={isPinned ? 'pin-description' : undefined}
                    {...props.actions}
                  >
                    {item.smiley}
                    {isPinned && (
                      <i className='codicon codicon-star-full' aria-hidden='true' />
                    )}
                  </button>
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
