import { useLayoutEffect, useRef, useState, type MouseEventHandler } from 'react'
import {
  constructTableGroups,
  tableGroupsToTableRows,
  type TableRowGroup,
} from '../../utils/table-layout'
import { useSettingsContext } from '../../store/settings'
import type { EmoticonGroup } from '../../store/emoji'
import { useTooltip } from '../../utils/Tooltip'

export function EMViewSmileTable({ content }: { content: EmoticonGroup }) {
  const { settings } = useSettingsContext()
  const tooltip = useTooltip()
  const measure = useRef<HTMLDivElement>(null)
  const [groups, setGroups] = useState<TableRowGroup[][]>([])

  useLayoutEffect(() => {
    if (!measure.current) return
    const layout = settings.oldStyle ? 'original' : 'modern'
    const widths = constructTableGroups(measure.current, content.list, layout)
    setGroups(tableGroupsToTableRows(widths, layout))
  }, [content, settings.oldStyle])

  const copy: MouseEventHandler<HTMLButtonElement> = async ({
    currentTarget: target,
  }) => {
    tooltip.dismiss()
    try {
      await navigator.clipboard.writeText(target.textContent)
      tooltip.show(target, { text: 'Copied', type: 'success' }, 500)
    } catch {
      tooltip.show(target, { text: 'Error Copying to Clipboard', type: 'error' }, 3000)
    }
  }

  const hover: MouseEventHandler<HTMLButtonElement> = (event) => {
    if (event.type === 'mouseleave') tooltip.dismiss()
    else if (!settings.disableTooltipHints) {
      tooltip.show(event.currentTarget, { text: 'Click to copy' }, 3000, 1000)
    }
  }

  return (
    <section className='view-smile-table'>
      {tooltip.message && (
        <output
          ref={tooltip.ref}
          className={'widget-tooltip widget-tooltip-' + (tooltip.message.type ?? 'hint')}
        >
          {tooltip.message.text}
        </output>
      )}
      <EmojiTable groups={groups} onClick={copy} onHover={hover} />
      <div className='view-smile-table-calc' aria-hidden='true' ref={measure} />
    </section>
  )
}

const EmojiTable = (props: {
  groups: TableRowGroup[][]
  onClick: MouseEventHandler<HTMLButtonElement>
  onHover: MouseEventHandler<HTMLButtonElement>
}) => {
  return (
    <table className='widget-smile-table'>
      <tbody>
        {props.groups.map((row) => (
          <tr key={row[0]?.item.sourceIndex}>
            {row.map(({ item, colspan }) => (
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
                  onClick={props.onClick}
                  onMouseEnter={props.onHover}
                  onMouseLeave={props.onHover}
                >
                  {item.smiley}
                </button>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
