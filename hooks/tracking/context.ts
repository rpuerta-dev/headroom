/**
 * Follows the context window: how many tokens the last response was answered
 * over, where auto-compaction will run, and a pop-up when it turns Crowded.
 */
import type { EngineInterface, SessionContextUsage } from 'claude-code'

import type { ContextReading } from '../../types'
import { contextZone } from '../core/context'
import { formatTokens } from '../core/format'
import { readSettings, setContext } from '../state'
import { ALERT_CONTEXT_LEVEL, showAlert } from './alerts'

/**
 * The auto-compaction point, from the engine's local (free) summary
 * breakdown. It moves with the window size or the settings, so it is asked
 * once per window size, and again when a setting about compaction changes.
 */
let compactAt: { window: number; tokens: number | null } | null = null

/** The zone the last pop-up was for. It falls with the context, so a later rise alerts again. */
let alertedLevel = 0

/** Shows the context's new size, and raises a pop-up when it has just turned Crowded or worse. */
export async function showContext($: EngineInterface, usage: SessionContextUsage): Promise<void> {
  const reading = await measureContext($, usage)
  await setContext($, reading)
  await alertContext($, reading)
}

/** Asks for the auto-compaction point again (after a setting about compaction changed), then redraws. */
export async function refreshCompaction($: EngineInterface): Promise<void> {
  compactAt = null
  try {
    const usage = await $.session.usage()
    await showContext($, usage.context)
  } catch {
    // The next reading tries again.
  }
}

/** The context as the bar draws it; null until the window's first response (a fresh or just-compacted session). */
async function measureContext($: EngineInterface, usage: SessionContextUsage): Promise<ContextReading | null> {
  if (usage.tokens === undefined) return null

  if (compactAt?.window !== usage.window) {
    const detail = (await $.session.usage({ breakdown: 'summary' })).context.breakdown
    const tokens = detail?.isAutoCompactEnabled ? (detail.autoCompactThreshold ?? null) : null
    compactAt = { window: usage.window, tokens }
  }

  return {
    tokens: usage.tokens,
    window: usage.window,
    percent: usage.percent ?? Math.round((usage.tokens / usage.window) * 100),
    compactAt: compactAt.tokens,
  }
}

async function alertContext($: EngineInterface, reading: ContextReading | null): Promise<void> {
  if (!reading) {
    alertedLevel = 0
    return
  }

  const { hasAlerts, contextLimits } = await readSettings($)
  const zone = contextZone(reading.tokens, reading.compactAt, contextLimits)
  const wasLevel = alertedLevel
  alertedLevel = zone.level

  const hasRisen = zone.level >= ALERT_CONTEXT_LEVEL && zone.level > wasLevel
  if (!hasAlerts || !hasRisen) return
  await showAlert($, `Context is ${zone.label} at ${formatTokens(reading.tokens)}: ${zone.advice}`)
}
