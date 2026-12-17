/**
 * What Headroom keeps: the session state its drawings read, and the values it
 * stores across sessions.
 *
 * Claude Code reads from a mod's source which values it keeps, and accepts
 * `read` and `update` only on an atom declared in the same file. So this file
 * is the one place that touches the session state: everything else calls the
 * small functions below.
 *
 * The store keys and atom keys are part of every existing install's saved
 * data: renaming one silently drops what people have stored.
 */
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'

import type { ContextReading, MenuSettings, ModelPoints, UsageReading } from '../types'
import { DEFAULT_LIMITS_FACTOR, isKnownLimitsFactor } from './core/context'

export const TITLE = 'Headroom'
/** The pane's id. register.tsx spells it out in its matcher, so `claude plugin validate` can read it. */
export const PANE_ID = 'headroom'

/** Keys in `$.store`, kept across sessions. */
export const STORE = {
  isOn: 'isUsageBarOn',
  settings: 'settings',
  ledger: 'ledger',
  rates: 'rates',
  alerted: 'alerted',
} as const

export const DEFAULT_SETTINGS: MenuSettings = {
  showContext: true,
  showUsage: true,
  showWeekly: true,
  isCompact: false,
  hasAlerts: true,
  contextLimits: DEFAULT_LIMITS_FACTOR,
}

// ── Session state ───────────────────────────────────────────────────────────
// A write through `update` redraws every drawing that read the value.

const isUsageBarOn = atom({ plugin: 'headroom', key: 'isUsageBarOn' } as const, true)
const settings = atom({ plugin: 'headroom', key: 'settings' } as const, DEFAULT_SETTINGS)
const context = atom({ plugin: 'headroom', key: 'context' } as const, null)
const fiveHour = atom({ plugin: 'headroom', key: 'reading' } as const, null)
const weekly = atom({ plugin: 'headroom', key: 'weekly' } as const, null)
const points = atom({ plugin: 'headroom', key: 'points' } as const, {})

export function readIsUsageBarOn($: EngineInterface) {
  return read($, isUsageBarOn)
}

export function readSettings($: EngineInterface) {
  return read($, settings)
}

export function readContext($: EngineInterface) {
  return read($, context)
}

export function readFiveHour($: EngineInterface) {
  return read($, fiveHour)
}

export function readWeekly($: EngineInterface) {
  return read($, weekly)
}

export function readPoints($: EngineInterface) {
  return read($, points)
}

export async function setContext($: EngineInterface, reading: ContextReading | null): Promise<void> {
  await update($, context, () => reading)
}

export async function setFiveHour($: EngineInterface, reading: UsageReading): Promise<void> {
  await update($, fiveHour, () => reading)
}

export async function setWeekly($: EngineInterface, reading: UsageReading): Promise<void> {
  await update($, weekly, () => reading)
}

export async function setPoints($: EngineInterface, split: ModelPoints): Promise<void> {
  await update($, points, () => split)
}

// ── Preferences ─────────────────────────────────────────────────────────────

/** Reads the stored switch and settings into the session, filling in what is missing or out of range. */
export async function loadPreferences($: EngineInterface): Promise<void> {
  const isOn = await $.store.get(STORE.isOn)
  await update($, isUsageBarOn, () => isOn !== false)

  const stored = (await $.store.get(STORE.settings)) as Partial<MenuSettings> | undefined
  const merged = { ...DEFAULT_SETTINGS, ...stored }
  if (!isKnownLimitsFactor(merged.contextLimits)) merged.contextLimits = DEFAULT_LIMITS_FACTOR
  await update($, settings, () => merged)
}

/** Changes the settings for this session and stores them for the next. */
export async function changeSettings($: EngineInterface, change: (was: MenuSettings) => MenuSettings): Promise<void> {
  const now = await update($, settings, change)
  await $.store.set(STORE.settings, now)
}

/** Turns every bar on or off, and remembers it. */
export async function toggleUsageBar($: EngineInterface): Promise<void> {
  const now = await update($, isUsageBarOn, was => !was)
  await $.store.set(STORE.isOn, now)
}
