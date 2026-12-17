import { expect, test } from 'claude-code/testing'

import { clampPercent, formatPercent, formatPoints, formatTokens, resetsIn, severity } from '../hooks/core/format'
import { NOW, RESETS, WEEK_RESETS } from './helpers'

test('token counts read short', async () => {
  expect([850, 1_234, 45_000, 200_000, 1_000_000].map(formatTokens)).toEqual(['850', '1.2k', '45k', '200k', '1M'])
})

test('a count that rounds to 1000k reads as 1M', async () => {
  expect(formatTokens(999_600)).toBe('1M')
  expect(formatTokens(999_400)).toBe('999k')
})

test('percents read whole, points keep a decimal below 10', async () => {
  expect([formatPercent(23.5), formatPercent(42), formatPercent(0.4)]).toEqual(['24%', '42%', '0%'])
  expect([formatPoints(0.44), formatPoints(5), formatPoints(12.6)]).toEqual(['0.4', '5', '13'])
  expect([clampPercent(-3), clampPercent(42), clampPercent(130)]).toEqual([0, 42, 100])
})

test('severity climbs from green to amber to red', async () => {
  expect([severity(10), severity(60), severity(90)]).toEqual(['success', 'warning', 'error'])
})

test('resets read in days, hours or minutes', async () => {
  expect(resetsIn(WEEK_RESETS, NOW)).toBe('in 3d 4h')
  expect(resetsIn(RESETS, NOW)).toBe('in 2h 0m')
  expect(resetsIn(RESETS, Date.parse(RESETS) - 9 * 60_000)).toBe('in 9m')
  expect(resetsIn(RESETS, Date.parse(RESETS) + 1)).toBe('now')
  expect([resetsIn(null, NOW), resetsIn('not a date', NOW)]).toEqual([null, null])
})
