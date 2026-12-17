import type { RenderElement } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { BAND, both, engine, MENU, measure, NOW, SURFACES } from './helpers'

test('the menu toggle turns the bar off and on', async ($, on) => {
  engine(on)
  mock.store(on)
  mock.clock(on)
  await $.session.start({ cwd: '/tmp' } as never)
  await $.session.measure(measure(10))

  for (const surface of SURFACES) {
    const menu = await $.ui.mount({ plugin: 'headroom', surface, ...MENU })
    expect((await menu.find({ key: 'toggle-usage-bar' }))?.props.label).toBe('ON ')
    await menu.press({ key: 'toggle-usage-bar' })
    expect((await menu.find({ key: 'toggle-usage-bar' }))?.props.label).toBe('OFF')

    const band = await $.ui.mount({ plugin: 'headroom', surface, ...BAND })
    expect(await band.find({ type: 'Text', text: /5-hour usage/ })).toBeUndefined()
    await menu.press({ key: 'toggle-usage-bar' })
    expect(await band.find({ type: 'Text', text: /5-hour usage/ })).toBeDefined()
    expect(await band.find({ type: 'Text', text: /^10%$/ })).toBeDefined()
    await band.unmount()
    await menu.unmount()
  }
})

test('the menu hides each row and switches to one compact line', async ($, on) => {
  engine(on)
  mock.store(on)
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)
  await $.session.measure(both(42, 18))

  for (const surface of SURFACES) {
    const menu = await $.ui.mount({ plugin: 'headroom', surface, ...MENU })
    const band = await $.ui.mount({ plugin: 'headroom', surface, ...BAND })

    await menu.press({ key: 'toggle-weekly' })
    expect((await menu.find({ key: 'toggle-weekly' }))?.props.label).toBe('OFF')
    expect(await band.find({ type: 'Text', text: /Weekly usage/ })).toBeUndefined()
    expect(await band.find({ type: 'Text', text: /5-hour usage/ })).toBeDefined()

    await menu.select({ key: 'layout', value: 'compact' })
    expect(await band.find({ type: 'Text', text: /5-hour usage/ })).toBeUndefined()
    expect(await band.find({ type: 'Text', text: /^42%$/ })).toBeDefined()

    await menu.select({ key: 'layout', value: 'full' })
    await menu.press({ key: 'toggle-weekly' })
    expect(await band.find({ type: 'Text', text: /Weekly usage/ })).toBeDefined()
    await band.unmount()
    await menu.unmount()
  }
})

test('stored context limits the menu does not offer fall back to Standard', async ($, on) => {
  engine(on)
  mock.store(on, { settings: { contextLimits: 3 } })
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)

  const menu = await $.ui.mount({ plugin: 'headroom', surface: 'terminal', ...MENU })
  expect((await menu.find({ key: 'context-limits' }))?.props.value).toBe('1')
  await menu.unmount()
})

test('alerts: once per window past 80%, and when the context turns Crowded', async ($, on) => {
  engine(on)
  const toasts: string[] = []
  on('ui.toast', ($, e) => {
    toasts.push(e.text)
    return { value: undefined }
  })
  mock.store(on)
  mock.clock(on, { now: NOW })
  await $.session.start({ cwd: '/tmp' } as never)

  await $.session.measure(both(85))
  await $.session.measure(both(86))
  expect(toasts).toEqual(['5-hour usage is at 85%, resets in 2h 0m'])

  await $.session.measure(measure(86, 150_000))
  expect(toasts[1]).toMatch(/^Context is Crowded at 150k/)

  const menu = await $.ui.mount({ plugin: 'headroom', surface: 'terminal', ...MENU })
  await menu.press({ key: 'toggle-alerts' })
  await $.session.measure(measure(86, 210_000))
  await $.session.measure(both(90, 95))
  expect(toasts.length).toBe(2)
  await menu.unmount()
})

test('the footer button keeps the mode labels drawn beneath it', async ($, on) => {
  on('ui.render', { component: 'SessionMode' }, ($, e) => {
    const { Text } = $.ui.resolve(e)
    return h(Text, { dimColor: true }, e.props.modes.join(' & ')) as RenderElement
  })

  for (const surface of SURFACES) {
    const footer = await $.ui.mount({ plugin: 'headroom', surface, component: 'SessionMode', props: { modes: ['focus'] } })
    expect(await footer.find({ type: 'Text', text: /^focus$/ })).toBeDefined()
    expect(await footer.find({ type: 'Text', text: / · / })).toBeDefined()
    expect(await footer.find({ key: 'open-menu' })).toBeDefined()
    await footer.unmount()
  }
})
