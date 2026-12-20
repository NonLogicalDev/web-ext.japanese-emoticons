export interface ComputedSpanItem {
  sourceIndex: number
  smiley: string
  em_size: number
  colspan: number
}

export type TableGroups = [
  singles: ComputedSpanItem[],
  doubles: ComputedSpanItem[],
  triples: ComputedSpanItem[],
  full: ComputedSpanItem[],
  scaled: ComputedSpanItem[],
]

export type Layout = 'original' | 'modern'

export function constructTableGroups(
  parent: HTMLElement,
  spanList: string[],
  layout: Layout,
) {
  const original = layout === 'original'
  // Measure in the picker's actual font, including per-character fallback fonts.
  // Batch DOM writes before reading widths so a group needs one initial layout.
  const probes = Array.from(original ? spanList : new Set(spanList), (smiley) => {
    const span = document.createElement('span')
    span.textContent = smiley
    return span
  })
  const groups: TableGroups = [[], [], [], [], []]
  parent.replaceChildren(...probes)
  try {
    // V1 measured the rounded interior of a cell with collapsed 1px borders.
    // V2 divides the full picker width. Both used strict cutoffs and a 1px margin.
    const quarter = parent.clientWidth / 4
    const column = original ? Math.round(quarter - 1) : quarter
    const margin = original ? 6 : 5
    const fullWidth = 4 * column - margin
    const limits = [column - 5, 2 * column - margin, 3 * column - margin, fullWidth]
    let pending: { span: HTMLSpanElement; item: ComputedSpanItem }[] = []
    for (const [sourceIndex, span] of probes.entries()) {
      const width = span.clientWidth
      const bucket = limits.findIndex((limit) => width < limit)
      const group = groups[bucket]
      const item = {
        sourceIndex,
        smiley: span.textContent,
        em_size: 1,
        colspan: group ? bucket + 1 : -1,
      }
      if (group) {
        group.push(item)
      } else {
        groups[4].push(item)
        pending.push({ span, item })
      }
    }

    // Keep the original order even when different entries fit at different sizes.
    const step = original ? 5 : 10
    for (let percent = 90; pending.length && percent >= 50; percent -= step) {
      for (const { span, item } of pending) {
        item.em_size = percent / 100
        span.style.fontSize = item.em_size + 'em'
      }
      if (percent === 50) break
      pending = pending.filter(({ span }) => span.clientWidth >= fullWidth)
    }
    return groups
  } finally {
    parent.replaceChildren()
  }
}

export interface TableRowGroup {
  item: ComputedSpanItem
  colspan: number
}

function take(bucket: ComputedSpanItem[], colspan: number) {
  const item = bucket.pop()
  if (!item) throw new Error('Empty kaomoji width bucket')
  return { item, colspan }
}

export function tableGroupsToTableRows(
  groups: TableGroups,
  layout: Layout = 'modern',
): TableRowGroup[][] {
  const [ones, twos, threes, fours, scaled] = groups
  const rows: TableRowGroup[][] = []
  // Build from the bottom up, then reverse once instead of shifting every row.
  while (fours.length) rows.push([take(fours, 4)])

  if (twos.length % 2) {
    // V1 gave the last unpaired medium entry a row of its own.
    const count = layout === 'original' ? 0 : Math.min(2, ones.length)
    rows.push([
      take(twos, 4 - count),
      ...Array.from({ length: count }, () => take(ones, 1)),
    ])
  }

  // Both versions skipped this entire bucket when no short entry remained at this point.
  // Append those missing entries later so existing rows keep their rotation.
  if (ones.length) {
    while (threes.length) {
      rows.push(ones.length ? [take(threes, 3), take(ones, 1)] : [take(threes, 4)])
    }
  }

  for (let pair = 0; twos.length; pair++) {
    if (pair % 3 === 0 && ones.length >= 4) {
      const first = [take(twos, 2), take(ones, 1), take(ones, 1)]
      const second = [take(twos, 2), take(ones, 1), take(ones, 1)]
      rows.push(second, first)
    } else {
      rows.push([take(twos, 2), take(twos, 2)])
    }
  }
  while (ones.length) {
    const count = Math.min(4, ones.length)
    const widths = count === 3 ? [1, 1, 2] : Array<number>(count).fill(4 / count)
    rows.push(widths.map((width) => take(ones, width)))
  }

  rows.reverse()
  rows.forEach((row, index) => {
    const offset = index % row.length
    // V1 rotated right. The dev-2.0 port rotated left.
    if (offset) {
      const split = layout === 'original' ? row.length - offset : offset
      row.push(...row.splice(0, split))
    }
  })
  while (scaled.length) rows.push([take(scaled, 4)])
  for (const item of threes) rows.push([{ item, colspan: 4 }])
  return rows
}
