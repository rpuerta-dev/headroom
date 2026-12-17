/**
 * The 5-hour ledger: which model took how much of the 5-hour limit.
 *
 * Claude Code only reports the window's total percent. Headroom splits each
 * rise of that percent between the models this session called, by their
 * weighted tokens, and learns from uninterrupted use how many points of the
 * limit a token of each model costs. After a pause, a rise those rates cannot
 * explain was spent elsewhere (Claude Desktop, claude.ai, another terminal).
 *
 * Every function here is pure: it takes a ledger and returns a new one.
 */
import type { ModelPoints, UsageReading } from '../../types'

/** Where a rise goes when this session's requests do not account for it. */
export const DESKTOP = 'desktop'
/** What the window already held the first time Headroom saw it. */
export const BEFORE = 'before'
/** A pause between requests longer than this leaves room for usage elsewhere. */
export const PAUSE_MS = 5 * 60_000

/** How much a learned rate keeps of its old value when a new reading teaches it. */
const RATE_MEMORY = 0.7
const RATE_LEARNING = 0.3

/**
 * The 5-hour window as Headroom accounts for it: the points of the limit each
 * model (and Claude Desktop) took, and the requests not yet accounted for.
 */
export type Ledger = {
  resetsAt: string | null
  lastPercent: number | null
  points: ModelPoints
  /** Weighted tokens per model since the reading last moved. */
  pending: Record<string, number>
  /** The longest pause before or between those requests, in milliseconds. */
  longestPause: number
  /** When the last request ended. */
  lastActiveAt: number | null
}

/** Points of the 5-hour limit one weighted token of each model costs, learned from uninterrupted use. */
export type Rates = Record<string, number>

export const emptyLedger = (): Ledger => ({
  resetsAt: null,
  lastPercent: null,
  points: {},
  pending: {},
  longestPause: 0,
  lastActiveAt: null,
})

/**
 * What each kind of token weighs against the limit, an input token being 1:
 * the ratios of Claude's API prices (output 5×, cache writes 1.25×, cache
 * reads 0.05×). An estimate, since Anthropic does not say how the limit
 * counts them. Rates are learned per model, so only the mix matters here.
 */
export const TOKEN_WEIGHTS = { input: 1, output: 5, cacheWrite: 1.25, cacheRead: 0.05 } as const

export type TokenUsage = {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens?: number | null
  cache_read_input_tokens?: number | null
}

/** One request's tokens as weighted input tokens. */
export function weighTokens(usage: TokenUsage): number {
  return (
    usage.input_tokens * TOKEN_WEIGHTS.input +
    usage.output_tokens * TOKEN_WEIGHTS.output +
    (usage.cache_creation_input_tokens ?? 0) * TOKEN_WEIGHTS.cacheWrite +
    (usage.cache_read_input_tokens ?? 0) * TOKEN_WEIGHTS.cacheRead
  )
}

/** Adds one model request's weighted tokens to what the next reading must account for. */
export function recordStep(ledger: Ledger, model: string, tokens: number, startedAt: number, endedAt: number): Ledger {
  const pause = ledger.lastActiveAt === null ? 0 : Math.max(0, startedAt - ledger.lastActiveAt)
  return {
    ...ledger,
    pending: { ...ledger.pending, [model]: (ledger.pending[model] ?? 0) + tokens },
    longestPause: Math.max(ledger.longestPause, pause),
    lastActiveAt: endedAt,
  }
}

/**
 * Accounts for a new reading of the 5-hour window:
 *
 * - The first reading ever goes to `before`: Headroom did not see it happen.
 * - A rise with no request of this session behind it is Claude Desktop's.
 * - A rise during uninterrupted use is this session's, split by tokens, and
 *   teaches each model's rate. Before any rate is learned, a rise across a
 *   pause is also all this session's.
 * - A rise across a pause is this session's only as far as the learned rates
 *   explain it; the rest is Claude Desktop's.
 */
export function attribute(
  ledger: Ledger,
  rates: Rates,
  reading: UsageReading,
  now: number,
): { ledger: Ledger; rates: Rates } {
  const current = followWindow(ledger, reading, now)

  if (current.lastPercent === null) {
    const points = addPoints({}, BEFORE, reading.percent)
    return { ledger: settle(current, reading.percent, points), rates }
  }

  const rise = reading.percent - current.lastPercent
  if (rise === 0) return { ledger: current, rates }
  if (rise < 0) return { ledger: { ...current, lastPercent: reading.percent }, rates }

  const used = Object.entries(current.pending).filter(([, n]) => n > 0)
  const tokens = sum(used)
  const isUninterrupted = current.longestPause < PAUSE_MS
  const hasRates = Object.keys(rates).length > 0

  if (tokens === 0) {
    const points = addPoints(current.points, DESKTOP, rise)
    return { ledger: settle(current, reading.percent, points), rates }
  }

  if (isUninterrupted || !hasRates) {
    const split = splitByTokens(current.points, rates, used, rise, isUninterrupted)
    return { ledger: settle(current, reading.percent, split.points), rates: split.rates }
  }

  const points = splitByRates(current.points, rates, used, rise)
  return { ledger: settle(current, reading.percent, points), rates }
}

/** Starts the ledger over when the window has rolled, and follows a moved reset time otherwise. */
function followWindow(ledger: Ledger, reading: UsageReading, now: number): Ledger {
  if (ledger.resetsAt === reading.resetsAt) return ledger
  const hasRolled = ledger.resetsAt !== null && Date.parse(ledger.resetsAt) <= now
  return hasRolled
    ? { ...ledger, resetsAt: reading.resetsAt, lastPercent: 0, points: {} }
    : { ...ledger, resetsAt: reading.resetsAt }
}

/** The ledger once a reading is accounted for: its points, and nothing pending. */
function settle(ledger: Ledger, percent: number, points: ModelPoints): Ledger {
  return { ...ledger, lastPercent: percent, points, pending: {}, longestPause: 0 }
}

/** The whole rise is this session's, split by each model's tokens; `learn` teaches the rates too. */
function splitByTokens(
  points: ModelPoints,
  rates: Rates,
  used: [string, number][],
  rise: number,
  learn: boolean,
): { points: ModelPoints; rates: Rates } {
  const tokens = sum(used)
  const rate = rise / tokens
  let split = points
  let learned = rates
  for (const [model, n] of used) {
    split = addPoints(split, model, (rise * n) / tokens)
    if (learn) learned = { ...learned, [model]: blendRate(learned[model], rate) }
  }
  return { points: split, rates: learned }
}

/** This session's share is what its learned rates explain (models with no rate use the average); the rest is Claude Desktop's. */
function splitByRates(points: ModelPoints, rates: Rates, used: [string, number][], rise: number): ModelPoints {
  const known = Object.values(rates)
  const averageRate = known.reduce((a, b) => a + b, 0) / known.length
  const expected = used.map(([model, n]): [string, number] => [model, n * (rates[model] ?? averageRate)])
  const explained = sum(expected)
  const ours = Math.min(rise, explained)

  let split = points
  for (const [model, n] of expected) split = addPoints(split, model, explained > 0 ? (ours * n) / explained : 0)
  return addPoints(split, DESKTOP, rise - ours)
}

function blendRate(was: number | undefined, rate: number): number {
  return was === undefined ? rate : was * RATE_MEMORY + rate * RATE_LEARNING
}

function addPoints(points: ModelPoints, model: string, n: number): ModelPoints {
  return n > 0 ? { ...points, [model]: (points[model] ?? 0) + n } : points
}

function sum(entries: [string, number][]): number {
  return entries.reduce((total, [, n]) => total + n, 0)
}
