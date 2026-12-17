import type { TurnUsage } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import { BAND, engine, measure, NOW, OPUS } from './helpers'

/** 100 input and 100 output tokens: 600 weighted tokens. */
const OPUS_USAGE: TurnUsage = {
  model: OPUS,
  input_tokens: 100,
  output_tokens: 100,
  cache_read_input_tokens: 0,
  cache_creation_input_tokens: 0,
}

const stepResult = (usage: TurnUsage | null) => ({
  turnId: 't1',
  index: 0,
  answer: 'done',
  toolUses: [],
  stopReason: 'end_turn' as const,
  usage,
})

/** Runs one model request through the plugin and resolves to its result. */
async function runStep($: Engine) {
  const stream = $.turn.step({ turnId: 't1', index: 0, model: OPUS, messageCount: 1 })
  let step = await stream.next()
  while (!step.done) step = await stream.next()
  return step.value
}

test('a reading that arrives during a request waits for it, then goes to its model', async ($, on) => {
  engine(on)
  mock.store(on)
  mock.clock(on, { now: NOW })
  on('turn.step', async function* () {
    // The response's reading arrives before the request has ended.
    await $.session.measure(measure(12))
    return stepResult(OPUS_USAGE)
  })
  await $.session.start({ cwd: '/tmp' } as never)
  await $.session.measure(measure(10))

  expect((await runStep($)).answer).toBe('done')

  const band = await $.ui.mount({ plugin: 'headroom', surface: 'terminal', ...BAND })
  expect(await band.find({ type: 'Text', text: /Opus 5\.5 2%/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /Claude Desktop/ })).toBeUndefined()
  await band.unmount()
})
