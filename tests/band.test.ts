import { expect, mock, test } from 'claude-code/testing'

import { contextZone } from '../hooks/core/context'
import { severity } from '../hooks/core/format'
import { DESKTOP, emptyLedger } from '../hooks/core/ledger'
import { BAND, both, engine, measure, NOW, OPUS, RESETS, SONNET, SURFACES } from './helpers'

test('the usage bar shows the reading with a hover label per model and Claude Desktop', async ($, on) => {
  engine(on)
  const ledger = { ...emptyLedger(), resetsAt: RESETS, lastPercent: 42, points: { [OPUS]: 30, [SONNET]: 10, [DESKTOP]: 2 } }
  mock.store(on, { ledger })
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)
  await $.session.measure(measure(42))

  for (const surface of SURFACES) {
    const band = await $.ui.mount({ plugin: 'headroom', surface, ...BAND })
    expect(await band.find({ type: 'Text', text: /5-hour usage/ })).toBeDefined()
    expect((await band.find({ type: 'Text', text: /^42%$/ }))?.props.color).toBe(severity(42))
    expect(await band.find({ type: 'Text', text: /resets in 2h 0m/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /Opus 5\.5 · 30%/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /Claude Desktop · 2%/ })).toBeDefined()
    await band.unmount()
  }
})

test('a reading with a decimal reads the same in the header and at the bar', async ($, on) => {
  engine(on)
  mock.store(on)
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)
  await $.session.measure(measure(23.5))

  const band = await $.ui.mount({ plugin: 'headroom', surface: 'terminal', ...BAND })
  expect(await band.find({ type: 'Text', text: /^24%$/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /23\.5/ })).toBeUndefined()
  await band.unmount()
})

test('the usage bar is filled even before the ledger has split anything', async ($, on) => {
  engine(on)
  // A ledger that has seen this window but holds no points: nothing to split by.
  const ledger = { ...emptyLedger(), resetsAt: RESETS, lastPercent: 50, points: {} }
  mock.store(on, { ledger })
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)
  await $.session.measure(measure(50))

  const band = await $.ui.mount({ plugin: 'headroom', surface: 'terminal', ...BAND })
  // Half of the bar's 54 cells drawn, in the reading's own color.
  const fill = await band.find({ type: 'Text', text: /^█+$/ })
  expect(fill?.text).toBe('█'.repeat(27))
  expect(fill?.props.color).toBe(severity(50))
  await band.unmount()
})

test('the context bar sits above the usage bar and follows the window', async ($, on) => {
  engine(on)
  mock.store(on)
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)

  const band = await $.ui.mount({ plugin: 'headroom', surface: 'terminal', ...BAND })
  expect(await band.find({ type: 'Text', text: /Context: waiting/ })).toBeDefined()

  await $.session.measure(measure(42, 90_000))
  expect((await band.find({ type: 'Text', text: /90k · Healthy/ }))?.props.color).toBe(contextZone(90_000, null).color)
  expect(await band.find({ type: 'Text', text: /45% of 200k/ })).toBeDefined()
  expect(await band.find({ type: 'Text', text: /5-hour usage/ })).toBeDefined()
  await band.unmount()
})

test('the weekly row shows the 7-day reading, and only once there is one', async ($, on) => {
  engine(on)
  mock.store(on)
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)
  await $.session.measure(both(42))

  for (const surface of SURFACES) {
    const band = await $.ui.mount({ plugin: 'headroom', surface, ...BAND })
    expect(await band.find({ type: 'Text', text: /Weekly usage/ })).toBeUndefined()
    await band.unmount()
  }

  await $.session.measure(both(42, 18))
  for (const surface of SURFACES) {
    const band = await $.ui.mount({ plugin: 'headroom', surface, ...BAND })
    expect(await band.find({ type: 'Text', text: /Weekly usage/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /^18%$/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /resets in 3d 4h/ })).toBeDefined()
    await band.unmount()
  }
})

test('a compaction setting change asks for the compaction point again', async ($, on) => {
  let threshold = 160_000
  on('session.start', ($, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: {} }) as never)
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: {
        window: 200_000,
        tokens: 90_000,
        percent: 45,
        breakdown: { isAutoCompactEnabled: true, autoCompactThreshold: threshold },
      },
      rateLimits: [],
    } as never,
  }))
  on('session.measure', ($, e) => ({ changed: e.changed }))
  on('config.set', ($, e) => ({ value: e.value }))
  on('ui.render', ($, e) => {
    const { Box } = $.ui.resolve(e)
    return h(Box, {}) as never
  })
  mock.store(on)
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)

  const band = await $.ui.mount({ plugin: 'headroom', surface: 'terminal', ...BAND })
  expect(await band.find({ type: 'Text', text: /auto-compact at 160k/ })).toBeDefined()

  // The point is asked once per window size, not on every reading.
  threshold = 120_000
  await $.session.measure(measure(10, 90_000))
  expect(await band.find({ type: 'Text', text: /auto-compact at 160k/ })).toBeDefined()

  // The person turning auto-compaction back on in /config.
  await $.config.set({
    key: 'autoCompact',
    value: true,
    previous: false,
    provider: { plugin: 'engine', tier: 'core' },
    origin: { kind: 'composer' },
  } as never)
  expect(await band.find({ type: 'Text', text: /auto-compact at 120k/ })).toBeDefined()
  await band.unmount()
})
