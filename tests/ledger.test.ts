import { expect, test } from 'claude-code/testing'

import { attribute, BEFORE, DESKTOP, emptyLedger, PAUSE_MS, recordStep, weighTokens } from '../hooks/core/ledger'
import { at, HAIKU, MIN, OPUS, RESETS, round } from './helpers'

test('weighted tokens: output weighs 5x input, cache reads a twentieth', async () => {
  expect(
    weighTokens({ input_tokens: 100, output_tokens: 100, cache_creation_input_tokens: 0, cache_read_input_tokens: 1000 }),
  ).toBe(650)
  expect(weighTokens({ input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 400 })).toBe(500)
})

test('the first reading is what the window held before the bar', async () => {
  const { ledger } = attribute(emptyLedger(), {}, at(4), 0)
  expect(ledger.points).toEqual({ [BEFORE]: 4 })
})

test('10% of Opus here, a pause in Claude Desktop, 15% on return: about 5% is Desktop', async () => {
  let { ledger, rates } = attribute(emptyLedger(), {}, at(0), 0)
  ledger = recordStep(ledger, OPUS, 1000, 0, 1 * MIN)
  ledger = recordStep(ledger, OPUS, 1000, 2 * MIN, 3 * MIN)
  ;({ ledger, rates } = attribute(ledger, rates, at(10), 3 * MIN))
  expect(ledger.points).toEqual({ [OPUS]: 10 })

  // Away for half an hour, then one small request here.
  ledger = recordStep(ledger, OPUS, 20, 33 * MIN, 34 * MIN)
  ;({ ledger } = attribute(ledger, rates, at(15.1), 34 * MIN))
  expect(round(ledger.points[OPUS])).toBe(10.1)
  expect(round(ledger.points[DESKTOP])).toBe(5)
})

test('a pause before any rate is learned keeps the rise with the models used here', async () => {
  let { ledger, rates } = attribute(emptyLedger(), {}, at(0), 0)
  ledger = recordStep(ledger, OPUS, 500, 0, MIN)
  ledger = recordStep(ledger, HAIKU, 500, 20 * MIN, 21 * MIN)
  ;({ ledger, rates } = attribute(ledger, rates, at(2), 21 * MIN))
  expect(ledger.points).toEqual({ [OPUS]: 1, [HAIKU]: 1 })
  expect(rates).toEqual({})
})

test('a rise with no request here is all Desktop; a rolled window starts over', async () => {
  let { ledger, rates } = attribute(emptyLedger(), {}, at(4), 0)
  ;({ ledger, rates } = attribute(ledger, rates, at(7), PAUSE_MS))
  expect(ledger.points[DESKTOP]).toBe(3)

  const next = { percent: 2, resetsAt: '2026-10-08T01:00:00Z' }
  ;({ ledger } = attribute(ledger, rates, next, Date.parse(RESETS) + MIN))
  expect(ledger.points).toEqual({ [DESKTOP]: 2 })
})

test('a reading that does not move leaves the ledger as it was', async () => {
  let { ledger, rates } = attribute(emptyLedger(), {}, at(5), 0)
  ledger = recordStep(ledger, OPUS, 100, 0, MIN)
  const same = attribute(ledger, rates, at(5), MIN)
  expect(same.ledger).toEqual(ledger)
  expect(same.rates).toBe(rates)
})
