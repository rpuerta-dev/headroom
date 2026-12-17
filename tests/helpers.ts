/** Shared fixtures for Headroom's tests: a stand-in engine and readings to feed it. */
import type { On, RenderElement } from 'claude-code'

export const OPUS = 'claude-opus-5-5'
export const SONNET = 'claude-sonnet-5-5'
export const HAIKU = 'claude-haiku-5-5'

export const MIN = 60_000
export const NOW = Date.parse('2026-10-07T18:00:00Z')
/** The 5-hour window's reset: 2 hours after NOW. */
export const RESETS = '2026-10-07T20:00:00Z'
/** The weekly window's reset: 3 days 4 hours after NOW. */
export const WEEK_RESETS = '2026-10-10T22:00:00Z'

export const SURFACES = ['terminal', 'desktop'] as const

/** The band above the prompt, as the engine mounts it. */
export const BAND = {
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 60,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

/** The Headroom pane, as the engine mounts it. */
export const MENU = {
  component: 'Pane',
  requestId: 'headroom',
  props: {
    title: 'Headroom',
    isFocused: true,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

/** The engine beneath the plugin: what session start and measure lean on. */
export function engine(on: On): void {
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: {} }) as never)
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200_000 }, rateLimits: [] } }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e)
    return h(Box, {}) as RenderElement
  })
}

/** A 5-hour reading, with the context's tokens when given. */
export function measure(percentUsed: number, tokens?: number) {
  const hasContext = tokens !== undefined
  return {
    context: hasContext ? { window: 200_000, tokens, percent: Math.round((tokens / 200_000) * 100) } : { window: 200_000 },
    rateLimits: [{ kind: 'five_hour', percentUsed, resetsAt: RESETS }],
    changed: hasContext ? ['rateLimits' as const, 'context' as const] : ['rateLimits' as const],
  }
}

/** A reading of both windows, the weekly one only when given. */
export function both(fiveHour: number, week?: number) {
  return {
    context: { window: 200_000 },
    rateLimits: [
      { kind: 'five_hour', percentUsed: fiveHour, resetsAt: RESETS },
      ...(week === undefined ? [] : [{ kind: 'seven_day', percentUsed: week, resetsAt: WEEK_RESETS }]),
    ],
    changed: ['rateLimits' as const],
  }
}

/** A 5-hour reading as the ledger takes it. */
export const at = (percent: number) => ({ percent, resetsAt: RESETS })

export const round = (n: number | undefined) => Math.round((n ?? 0) * 100) / 100
