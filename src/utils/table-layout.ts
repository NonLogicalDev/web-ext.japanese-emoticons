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

export function constructTableGroups(parent: HTMLElement, spanList: string[]) {
  // Keep repeated entries. Removing one shifts the positions of other faces in V1.
  // Measure in the picker's actual font, including per-character fallback fonts.
  // Batch DOM writes before reading widths so a group needs one initial layout.
  const probes = spanList.map((smiley) => {
    const span = document.createElement('span')
    span.textContent = smiley
    return span
  })
  const groups: TableGroups = [[], [], [], [], []]
  parent.replaceChildren(...probes)
  try {
    // V1 measured the rounded cell interior and added 1px to each text width.
    const column = Math.round(parent.clientWidth / 4 - 1)
    const fullWidth = 4 * column - 6
    const limits = [column - 5, 2 * column - 6, 3 * column - 6, fullWidth]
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
    for (let percent = 90; pending.length && percent >= 50; percent -= 5) {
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

// Custom lists keep the order chosen in Settings. Fill unused columns
// in the current row instead of pulling a later face forward.
export function orderedTableRows(groups: TableGroups): TableRowGroup[][] {
  const items: ComputedSpanItem[] = []
  for (const group of groups) {
    for (const item of group) items[item.sourceIndex] = item
  }
  const rows: TableRowGroup[][] = []
  let row: TableRowGroup[] = []
  let remaining = 4
  function finishRow() {
    if (!row.length) return
    for (let i = 0; i < remaining; i++) row[i % row.length]!.colspan++
    rows.push(row)
    row = []
    remaining = 4
  }
  for (const item of items) {
    const colspan = item.colspan < 0 ? 4 : item.colspan
    if (colspan > remaining) finishRow()
    row.push({ item, colspan })
    remaining -= colspan
  }
  finishRow()
  return rows
}

export function tableGroupsToTableRows(groups: TableGroups): TableRowGroup[][] {
  const [ones, twos, threes, fours, scaled] = groups
  const rows: TableRowGroup[][] = []
  // Build from the bottom up, then reverse once instead of shifting every row.
  while (fours.length) rows.push([take(fours, 4)])

  // V1 gave the last unpaired medium entry a row of its own.
  if (twos.length % 2) rows.push([take(twos, 4)])

  // V1 skipped three-column entries when there were no short neighbors.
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
    if (offset) row.unshift(...row.splice(-offset))
  })
  while (scaled.length) rows.push([take(scaled, 4)])
  for (const item of threes) rows.push([{ item, colspan: 4 }])
  return rows
}
