/**
 * Headroom: gauges above the prompt for how much room is left.
 *
 * This file only wires Claude Code's events to Headroom's handlers:
 *   tracking/  follows the context window and the rate limits
 *   ui/        draws the band, the menu pane and the footer button
 *   core/      the pure logic both of them use
 */
import type { Register } from 'claude-code'

import { loadPreferences } from './state'
import { refreshCompaction, showContext } from './tracking/context'
import { beginStep, endStep, recordStepUsage, showRateLimits, showStoredPoints } from './tracking/usage'
import { drawBand } from './ui/band'
import { drawFooterButton } from './ui/footer-button'
import { drawMenu, openMenu } from './ui/menu'

export const register: Register = on => {
  // Startup: the /headroom command, the saved preferences and the first readings.
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'headroom', description: 'Open Headroom' })
    await loadPreferences($)

    const usage = await $.session.usage()
    await showContext($, usage.context)
    await showRateLimits($, usage.rateLimits)
    await showStoredPoints($)

    return next(e)
  })

  on('command.run', { command: 'headroom' }, async $ => {
    await openMenu($)

    return { text: 'Headroom opened.' }
  })

  // Every response brings new context and rate-limit readings.
  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('context')) await showContext($, e.context)
    if (e.changed.includes('rateLimits')) await showRateLimits($, e.rateLimits)

    return next(e)
  })

  // Turning auto-compaction on or off moves the compaction point: ask for it again.
  // The setting stands whatever happens here, even if this hook fails.
  on('config.set', async ($, e, next) => {
    const result = await next(e)
    if (/compact/i.test(e.key) && !result.deny) await refreshCompaction($)

    return result
  }).catch(($, e, next) => next(e))

  // Every model request, main thread and subagents alike, waits in the ledger
  // for the next reading to say how much of the 5-hour limit it took.
  on('turn.step', async function* ($, e, next) {
    const startedAt = await beginStep($)
    try {
      const result = yield* next(e)
      await recordStepUsage($, result.usage, startedAt)

      return result
    } finally {
      await endStep($)
    }
  })

  on('ui.render', { component: 'SessionMode' }, async ($, e, next) => drawFooterButton($, e, await next(e)))

  // 'headroom' is PANE_ID: written out so `claude plugin validate` can read the matcher.
  on('ui.render', { component: 'Pane', requestId: 'headroom' }, ($, e) => drawMenu($, e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => (await drawBand($, e)) ?? next(e))
}
