/**
 * Follows the 5-hour and weekly rate-limit windows, and keeps the 5-hour
 * ledger (see `core/ledger.ts`) up to date as model requests finish.
 */
import type { EngineInterface, SessionRateLimit, TurnUsage } from 'claude-code'

import type { UsageReading } from '../../types'
import { formatPercent, resetsIn } from '../core/format'
import { attribute, emptyLedger, recordStep, weighTokens } from '../core/ledger'
import type { Ledger, Rates } from '../core/ledger'
import { STORE, readSettings, setFiveHour, setPoints, setWeekly } from '../state'
import { ALERT_USAGE_PERCENT, showAlert } from './alerts'

type WindowKind = 'five_hour' | 'seven_day'

const WINDOW_NAMES: Record<WindowKind, string> = { five_hour: '5-hour', seven_day: 'Weekly' }

/** Shows the latest 5-hour and weekly readings, from the engine's rate limits. */
export async function showRateLimits($: EngineInterface, limits: readonly SessionRateLimit[]): Promise<void> {
  await showFiveHour($, windowReading(limits, 'five_hour'))
  await showWeekly($, windowReading(limits, 'seven_day'))
}

/** Shows the stored ledger's split, before any new reading arrives. */
export function showStoredPoints($: EngineInterface): Promise<void> {
  return withLedger(async () => {
    const ledger = await loadLedger($)
    await setPoints($, ledger.points)
  })
}

// ── Model requests ──────────────────────────────────────────────────────────
//
// A reading arrives with the response that moved it, before that request's
// tokens are recorded. So while any request is under way the reading waits,
// and the last request to finish accounts for it. Main-thread requests and
// subagents' requests count alike.

let inFlight = 0
let waiting: UsageReading | null = null

/** A model request starts; resolves to when it started. */
export async function beginStep($: EngineInterface): Promise<number> {
  const startedAt = await $.clock.now()
  inFlight += 1
  return startedAt
}

/** A model request answered: its weighted tokens wait in the ledger for the next reading. */
export async function recordStepUsage($: EngineInterface, usage: TurnUsage | null, startedAt: number): Promise<void> {
  if (!usage) return
  try {
    const tokens = weighTokens(usage)
    const endedAt = await $.clock.now()
    await withLedger(async () => {
      const ledger = recordStep(await loadLedger($), usage.model, tokens, startedAt, endedAt)
      await $.store.set(STORE.ledger, ledger)
    })
  } catch {
    // The bars must never break a turn: a lost step only makes the next split less exact.
  }
}

/** A model request ended, answered or not: once none is under way, the waiting reading is accounted for. */
export async function endStep($: EngineInterface): Promise<void> {
  inFlight -= 1
  const due = waiting
  if (inFlight > 0 || !due) return

  waiting = null
  try {
    await account($, due)
  } catch {
    // The ledger keeps its last percent, so the next reading accounts for this rise too.
  }
}

// ── Readings ────────────────────────────────────────────────────────────────

function windowReading(limits: readonly SessionRateLimit[], kind: WindowKind): UsageReading | null {
  const window = limits.find(limit => limit.kind === kind)
  return window ? { percent: window.percentUsed, resetsAt: window.resetsAt ?? null } : null
}

async function showFiveHour($: EngineInterface, reading: UsageReading | null): Promise<void> {
  if (!reading) return
  await setFiveHour($, reading)
  await alertUsage($, 'five_hour', reading)

  if (inFlight > 0) {
    waiting = reading
    return
  }
  await account($, reading)
}

async function showWeekly($: EngineInterface, reading: UsageReading | null): Promise<void> {
  if (!reading) return
  await setWeekly($, reading)
  await alertUsage($, 'seven_day', reading)
}

/** One pop-up per window past 80%, remembered in the store by the window's reset time, so across sessions too. */
async function alertUsage($: EngineInterface, kind: WindowKind, reading: UsageReading): Promise<void> {
  if (reading.percent < ALERT_USAGE_PERCENT) return
  if (!(await readSettings($)).hasAlerts) return

  const alerted = ((await $.store.get(STORE.alerted)) as Partial<Record<WindowKind, string>> | undefined) ?? {}
  const windowId = reading.resetsAt ?? 'unknown'
  if (alerted[kind] === windowId) return
  await $.store.set(STORE.alerted, { ...alerted, [kind]: windowId })

  const when = resetsIn(reading.resetsAt, await $.clock.now())
  await showAlert($, `${WINDOW_NAMES[kind]} usage is at ${formatPercent(reading.percent)}${when ? `, resets ${when}` : ''}`)
}

// ── The ledger ──────────────────────────────────────────────────────────────
//
// The store holds the one copy of the ledger, so a /clear or a restart loses
// nothing. Its read-change-write runs one at a time, so a finished request
// and a new reading never cross.

let queue: Promise<unknown> = Promise.resolve()

function withLedger<T>(work: () => Promise<T>): Promise<T> {
  const run = queue.then(work)
  queue = run.catch(() => undefined)
  return run
}

async function loadLedger($: EngineInterface): Promise<Ledger> {
  return ((await $.store.get(STORE.ledger)) as Ledger | undefined) ?? emptyLedger()
}

async function loadRates($: EngineInterface): Promise<Rates> {
  return ((await $.store.get(STORE.rates)) as Rates | undefined) ?? {}
}

/** Splits a reading's rise between models, learns their rates, and shows the new split. */
function account($: EngineInterface, reading: UsageReading): Promise<void> {
  return withLedger(async () => {
    const result = attribute(await loadLedger($), await loadRates($), reading, await $.clock.now())
    await $.store.set(STORE.ledger, result.ledger)
    await $.store.set(STORE.rates, result.rates)
    await setPoints($, result.ledger.points)
  })
}
