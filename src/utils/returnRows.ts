import type { ReturnLine } from '../types'

// One selectable row: a product line, or a whole bundle with all its lines
export interface ReturnRowModel {
  key: string
  bundle: ReturnLine['bundle']
  lines: ReturnLine[]
  // Most that can still be returned, in units or in bundles
  max: number
}

const perUnit = (line: ReturnLine) => line.bundle?.perBundle ?? 1

export function toReturnRows(lines: ReturnLine[]): ReturnRowModel[] {
  const rows = new Map<string, ReturnRowModel>()
  for (const line of lines) {
    const key = line.bundle ? `bundle:${line.bundle.key}` : line.itemId
    const max = Math.max(0, Math.floor(line.returnable / perUnit(line)))
    const row = rows.get(key)
    if (row) {
      row.lines.push(line)
      row.max = Math.min(row.max, max)
    } else rows.set(key, { key, bundle: line.bundle, lines: [line], max })
  }
  return [...rows.values()]
}

// Piastres refunded for `units` more of a line. The same rounding as the server, so the sum matches exactly:
// the shares of all the returns of a line add up to its lineTotal
function lineShare(line: ReturnLine, units: number): number {
  const upTo = (n: number) =>
    Math.round(((n >= line.quantity ? line.lineTotal : (line.lineTotal * n) / line.quantity) + Number.EPSILON) * 100)
  return upTo(line.returned + units) - upTo(line.returned)
}

export const rowRefund = (row: ReturnRowModel, count: number) =>
  row.lines.reduce((sum, line) => sum + lineShare(line, count * perUnit(line)), 0)

// The items of POST /returns: a bundle sends every one of its lines
export const toReturnItems = (rows: ReturnRowModel[], quantities: Record<string, number>) =>
  rows.flatMap((row) => {
    const count = quantities[row.key] ?? 0
    return count > 0 ? row.lines.map((line) => ({ itemId: line.itemId, quantity: count * perUnit(line) })) : []
  })
