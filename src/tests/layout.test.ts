import { expect, test } from 'bun:test'
import {
  orderedTableRows,
  tableGroupsToTableRows,
  type TableGroups,
} from '../utils/table-layout'

test('a three-column kaomoji without a short neighbor still has a row', () => {
  const item = { sourceIndex: 0, smiley: '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', colspan: 3, em_size: 1 }
  expect(tableGroupsToTableRows([[], [], [item], [], []])).toEqual([
    [{ item, colspan: 4 }],
  ])
})

test('all entries appear once and every row fills four columns', () => {
  for (let short = 0; short <= 12; short++) {
    for (let medium = 0; medium <= 8; medium++) {
      for (let wide = 0; wide <= 3; wide++) {
        const counts: Counts = [short, medium, wide, 2, 1]
        const groups = makeGroups(counts)
        const expected = groups
          .flat()
          .map((item) => item.smiley)
          .toSorted()
        const rows = tableGroupsToTableRows(groups)
        // The last odd medium entry occupies its own row in Version 1.2.
        const remaining = 2 * (medium - (medium % 2)) + Math.max(0, short - wide)
        expect(rows.length).toBe(3 + wide + (medium % 2) + Math.ceil(remaining / 4))
        expect(rows.flat().every(({ item, colspan }) => colspan >= item.colspan)).toBe(
          true,
        )
        expect(
          rows
            .flat()
            .map((cell) => cell.item.smiley)
            .toSorted(),
        ).toEqual(expected)
        expect(
          rows.every((row) => row.reduce((total, cell) => total + cell.colspan, 0) === 4),
        ).toBe(true)
      }
    }
  }
})

// Expected cells from Version 1.2. Letters identify the width buckets,
// digits the source order, and the suffix the number of occupied columns.
type Counts = [number, number, number, number, number]

function makeGroups(counts: Counts): TableGroups {
  let sourceIndex = 0
  function bucket(index: 0 | 1 | 2 | 3 | 4) {
    return Array.from({ length: counts[index] }, (_, offset) => ({
      sourceIndex: sourceIndex++,
      smiley: 'ABCDE'.charAt(index) + offset,
      colspan: index === 4 ? -1 : index + 1,
      em_size: 1,
    }))
  }
  return [bucket(0), bucket(1), bucket(2), bucket(3), bucket(4)]
}

function positions(counts: Counts) {
  return tableGroupsToTableRows(makeGroups(counts)).map((row) =>
    row.map(({ item, colspan }) => item.smiley + '-' + colspan).join(' '),
  )
}

test('retain the original mixed row order, alternating pairs and rotations', () => {
  expect(positions([16, 9, 2, 2, 2])).toEqual([
    'A1-2 A0-2',
    'A2-1 A5-1 A4-1 A3-1',
    'A9-1 A8-1 B1-2',
    'B0-2 A7-1 A6-1',
    'B3-2 B2-2',
    'B4-2 B5-2',
    'B7-2 A13-1 A12-1',
    'A10-1 B6-2 A11-1',
    'C0-3 A14-1',
    'A15-1 C1-3',
    'B8-4',
    'D0-4',
    'D1-4',
    'E1-4',
    'E0-4',
  ])
})

test('append missing wide entries only after every familiar row', () => {
  expect(positions([2, 3, 2, 2, 1])).toEqual([
    'B1-2 B0-2',
    'A0-1 C0-3',
    'C1-3 A1-1',
    'B2-4',
    'D0-4',
    'D1-4',
    'E0-4',
  ])
  expect(positions([0, 4, 1, 0, 1])).toEqual(['B1-2 B0-2', 'B2-2 B3-2', 'E0-4', 'C0-4'])
  expect(positions([3, 2, 6, 2, 1])).toEqual([
    'B1-2 B0-2',
    'C0-4',
    'C1-4',
    'C2-4',
    'C3-3 A0-1',
    'A1-1 C4-3',
    'C5-3 A2-1',
    'D0-4',
    'D1-4',
    'E0-4',
  ])
})

test('Version 1.2 rotates to the right and keeps the unpaired medium entry separate', () => {
  expect(positions([8, 1, 0, 0, 0])).toEqual([
    'A3-1 A2-1 A1-1 A0-1',
    'A4-1 A7-1 A6-1 A5-1',
    'B0-4',
  ])
})

test('custom lists keep manual order across width buckets and fill each row', () => {
  const groups = makeGroups([3, 1, 1, 0, 1])
  const order = [1, 3, 5, 0, 2, 4]
  groups.flat().forEach((item, i) => {
    item.sourceIndex = order[i]!
  })
  const rows = orderedTableRows(groups)
  expect(rows.map((row) => row.map(({ item }) => item.smiley))).toEqual([
    ['B0', 'A0'],
    ['C0', 'A1'],
    ['E0'],
    ['A2'],
  ])
  expect(rows.map((row) => row.reduce((sum, cell) => sum + cell.colspan, 0))).toEqual([
    4, 4, 4, 4,
  ])
})
