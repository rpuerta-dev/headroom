/**
 * Model ids as the usage bar shows them: a short label, a family color, and
 * each model's share of the bar's filled cells.
 */
import type { ModelPoints } from '../../types'
import { MODEL_COLORS } from '../theme'
import { BEFORE, DESKTOP } from './ledger'

type Family = { match: RegExp; name: string; color: string }

const FAMILIES: Family[] = [
  { match: /opus/i, name: 'Opus', color: MODEL_COLORS.opus },
  { match: /sonnet/i, name: 'Sonnet', color: MODEL_COLORS.sonnet },
  { match: /haiku/i, name: 'Haiku', color: MODEL_COLORS.haiku },
  { match: /fable/i, name: 'Fable', color: MODEL_COLORS.fable },
]

/** The ledger's own entries, which are not model ids. */
const SPECIAL: Record<string, { name: string; color: string }> = {
  [DESKTOP]: { name: 'Claude Desktop', color: MODEL_COLORS.desktop },
  [BEFORE]: { name: 'Before this bar', color: MODEL_COLORS.before },
}

/**
 * A one- or two-digit major version and an optional minor one, never part of
 * a longer number: `5-5` in `claude-opus-5-5[1m]`, `4-1` in
 * `claude-opus-4-1-20250805`, and `4` alone in `claude-sonnet-4-20250514`.
 */
const VERSION = /(?<!\d)(\d{1,2})(?:[-.](\d{1,2}))?(?!\d)/

const familyOf = (model: string) => FAMILIES.find(family => family.match.test(model))

/** `claude-opus-5-5[1m]` → `Opus 5.5`; an unknown id is shown as it is. */
export function modelLabel(model: string): string {
  const special = SPECIAL[model]
  if (special) return special.name

  const family = familyOf(model)
  if (!family) return model

  const version = model.match(VERSION)
  if (!version) return family.name
  const [, major, minor] = version
  return minor === undefined ? `${family.name} ${major}` : `${family.name} ${major}.${minor}`
}

/** The model family's color; every version of a family shares it. */
export function modelColor(model: string): string {
  return SPECIAL[model]?.color ?? familyOf(model)?.color ?? MODEL_COLORS.other
}

export type Segment = {
  model: string
  label: string
  color: string
  cells: number
  /** The model's points of the limit, as a percent of it. */
  share: number
}

/**
 * Splits `filled` cells between models by the points of the limit each took,
 * biggest share first. Leftover cells go to the largest remainders, so the
 * cells always add up to `filled`. Models too small for one cell are left out.
 */
export function segments(points: ModelPoints, filled: number): Segment[] {
  if (filled <= 0) return []
  const entries = Object.entries(points).filter(([, n]) => n > 0)
  const total = entries.reduce((sum, [, n]) => sum + n, 0)
  if (total === 0) return []

  const parts = entries
    .sort((a, b) => b[1] - a[1])
    .map(([model, n]) => {
      const exact = (n / total) * filled
      const cells = Math.floor(exact)
      return { model, label: modelLabel(model), color: modelColor(model), cells, share: n, remainder: exact - cells }
    })

  let left = filled - parts.reduce((sum, part) => sum + part.cells, 0)
  for (const part of [...parts].sort((a, b) => b.remainder - a.remainder)) {
    if (left <= 0) break
    part.cells += 1
    left -= 1
  }

  return parts.filter(part => part.cells > 0).map(({ remainder: _remainder, ...segment }) => segment)
}
