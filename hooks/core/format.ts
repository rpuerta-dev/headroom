/**
 * How numbers read on the bars: token counts, percents, points of the limit
 * and the time left before a window resets. Pure functions.
 */

export type Severity = 'success' | 'warning' | 'error'

/** The theme's own green while there is room, amber past half, red past 80%. */
export function severity(percent: number): Severity {
  if (percent >= 80) return 'error'
  if (percent >= 50) return 'warning'
  return 'success'
}

/** Token counts as the bar shows them: `850`, `1.2k`, `45k`, `200k`, `1M`. */
export function formatTokens(tokens: number): string {
  const thousands = Math.round(tokens / 1000)
  // 999,600 rounds to 1000k: show it as 1M instead.
  if (tokens >= 1_000_000 || thousands >= 1000) return `${Math.round(tokens / 100_000) / 10}M`
  if (tokens >= 10_000) return `${thousands}k`
  if (tokens >= 1000) return `${Math.round(tokens / 100) / 10}k`
  return String(tokens)
}

/** A usage percent as every row shows it: whole numbers, `24%`. */
export function formatPercent(percent: number): string {
  return `${Math.round(percent)}%`
}

/** Points of the limit as the legend shows them: `0.4`, `5`, `12`. */
export function formatPoints(points: number): string {
  return points < 10 ? String(Math.round(points * 10) / 10) : String(Math.round(points))
}

/** `in 3d 4h`, `in 2h 14m`, `in 9m`, or `now` once past; null when unknown. */
export function resetsIn(resetsAt: string | null, now: number): string | null {
  if (!resetsAt) return null
  const ms = Date.parse(resetsAt) - now
  if (Number.isNaN(ms)) return null
  if (ms <= 0) return 'now'

  const minutes = Math.ceil(ms / 60_000)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)
  if (days > 0) return `in ${days}d ${hours % 24}h`
  if (hours > 0) return `in ${hours}h ${minutes % 60}m`
  return `in ${minutes}m`
}

/** Keeps a percent between 0 and 100. */
export function clampPercent(percent: number): number {
  return Math.min(100, Math.max(0, percent))
}
