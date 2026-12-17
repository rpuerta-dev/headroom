/**
 * How crowded the context window is, measured in tokens rather than percent.
 *
 * Context rot follows how much the model reads, not how big its window is:
 * 40% of a 1M window (400k) is far past where people on a 200k window see
 * Claude forget earlier decisions (around 100-130k). The zones below are
 * rules of thumb from those reports, not figures Anthropic publishes.
 */
import { ZONE_COLORS } from '../theme'
import { formatTokens } from './format'

type ZoneSpec = { from: number; color: string; label: string; advice: string }

export type ContextZone = Omit<ZoneSpec, 'from'> & { level: number }

/** Each zone's position in `CONTEXT_ZONES`, for code that needs to name one. */
export const ZONE = { CLEAN: 0, HEALTHY: 1, FILLING: 2, CROWDED: 3, CHAOTIC: 4 } as const

/** Where each zone begins, in tokens, at the Standard limits. */
export const CONTEXT_ZONES = [
  { from: 0, color: ZONE_COLORS.clean, label: 'Clean', advice: '' },
  { from: 50_000, color: ZONE_COLORS.healthy, label: 'Healthy', advice: '' },
  { from: 100_000, color: ZONE_COLORS.filling, label: 'Filling', advice: '/compact at a good stopping point' },
  { from: 140_000, color: ZONE_COLORS.crowded, label: 'Crowded', advice: '/compact now · /clear if the task is done' },
  { from: 200_000, color: ZONE_COLORS.chaotic, label: 'Chaotic', advice: '/clear and start fresh, or /compact' },
] as const satisfies readonly ZoneSpec[]

/** The menu's choices for the zones' limits: each multiplies every zone's `from`. */
export const CONTEXT_LIMITS = [
  { factor: 0.5, name: 'Tighter' },
  { factor: 1, name: 'Standard' },
  { factor: 2, name: 'Looser' },
] as const

export const DEFAULT_LIMITS_FACTOR = 1

/** Within 15% of auto-compaction the context counts as Crowded, within 5% as Chaotic. */
const NEAR_COMPACTION = 0.85
const AT_COMPACTION = 0.95

/** Whether `factor` is one of the menu's choices. */
export function isKnownLimitsFactor(factor: unknown): factor is number {
  return CONTEXT_LIMITS.some(limit => limit.factor === factor)
}

/** `Standard: 50k / 100k / 140k / 200k`: where Healthy, Filling, Crowded and Chaotic begin. */
export function contextLimitsLabel(name: string, factor: number): string {
  const limits = CONTEXT_ZONES.slice(1).map(zone => formatTokens(zone.from * factor))
  return `${name}: ${limits.join(' / ')}`
}

const hasCompaction = (compactAt: number | null): compactAt is number => compactAt !== null && compactAt > 0

/** The tokens where the bar is full: the Chaotic line, or auto-compaction if that comes first. */
export function contextScale(compactAt: number | null, factor = DEFAULT_LIMITS_FACTOR): number {
  const chaotic = CONTEXT_ZONES[ZONE.CHAOTIC].from * factor
  return hasCompaction(compactAt) ? Math.min(chaotic, compactAt) : chaotic
}

/**
 * The zone the context's tokens are in, raised to Crowded within 15% of
 * auto-compaction and to Chaotic within 5%, since compaction is about to
 * summarize whatever is there.
 */
export function contextZone(tokens: number, compactAt: number | null, factor = DEFAULT_LIMITS_FACTOR): ContextZone {
  let level: number = ZONE.CLEAN
  CONTEXT_ZONES.forEach((zone, i) => {
    if (tokens >= zone.from * factor) level = i
  })

  if (hasCompaction(compactAt)) {
    if (tokens >= compactAt * AT_COMPACTION) level = Math.max(level, ZONE.CHAOTIC)
    else if (tokens >= compactAt * NEAR_COMPACTION) level = Math.max(level, ZONE.CROWDED)
  }

  const { from: _from, ...zone } = CONTEXT_ZONES[level] ?? CONTEXT_ZONES[ZONE.CLEAN]
  return { ...zone, level }
}

export type ContextRun = { kind: 'fill' | 'empty' | 'mark'; cells: number }

/**
 * The context bar's cells as runs: filled up to `tokens` of `scale`, with a
 * one-cell marker at `markAt` tokens when it falls inside the scale. The
 * runs' cells always add up to `width`.
 */
export function contextCells(tokens: number, scale: number, width: number, markAt: number | null): ContextRun[] {
  const fraction = scale > 0 ? Math.min(1, Math.max(0, tokens / scale)) : 0
  const filled = Math.round(fraction * width)
  const isMarkInside = markAt !== null && markAt > 0 && markAt <= scale
  const mark = isMarkInside ? Math.min(width - 1, Math.round((markAt / scale) * width)) : -1

  const runs: ContextRun[] = []
  for (let i = 0; i < width; i++) {
    const kind = i === mark ? 'mark' : i < filled ? 'fill' : 'empty'
    const last = runs[runs.length - 1]
    if (last?.kind === kind) last.cells += 1
    else runs.push({ kind, cells: 1 })
  }
  return runs
}
