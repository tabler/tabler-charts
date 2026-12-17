import type { TableContext } from '../chart.ts'
import { formatDetail, type NumberFormat } from '../format.ts'

/**
 * Writes the numbers of a data table: in their format for people, as they
 * are for a file (`ctx.plain`). One that is missing is a dash, or nothing.
 */
export function numberCell(
  format: NumberFormat | undefined,
  ctx: TableContext,
): (value: number | null | undefined) => string {
  const write = ctx.plain ? String : formatDetail(format, ctx.locale)
  const none = ctx.plain ? '' : '–'
  return (value) => (value != null && Number.isFinite(value) ? write(value) : none)
}
