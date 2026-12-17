import { expect, test } from 'claude-code/testing'

import { CONTEXT_ZONES, contextCells, contextLimitsLabel, contextScale, contextZone } from '../hooks/core/context'

test('context zones follow tokens, not the window: 150k is Crowded on 200k and on 1M alike', async () => {
  const zoneAt = (tokens: number, compactAt: number | null = null) => contextZone(tokens, compactAt).label
  expect([20_000, 70_000, 120_000, 150_000, 250_000].map(t => zoneAt(t))).toEqual([
    'Clean',
    'Healthy',
    'Filling',
    'Crowded',
    'Chaotic',
  ])
  expect(zoneAt(150_000, 967_000)).toBe('Crowded')
  expect(zoneAt(400_000, 967_000)).toBe('Chaotic')
  expect(new Set(CONTEXT_ZONES.map(z => z.color)).size).toBe(CONTEXT_ZONES.length)
  expect(contextZone(250_000, null).advice).toMatch(/\/clear/)
})

test('nearing auto-compaction raises the zone whatever the tokens', async () => {
  expect(contextZone(90_000, 100_000).label).toBe('Crowded')
  expect(contextZone(96_000, 100_000).label).toBe('Chaotic')
  expect([contextScale(null), contextScale(967_000), contextScale(120_000)]).toEqual([200_000, 200_000, 120_000])
})

test('a compaction threshold of 0 is ignored rather than dividing by zero', async () => {
  expect(contextScale(0)).toBe(200_000)
  const runs = contextCells(100_000, contextScale(0), 40, 0)
  expect(runs).toEqual([
    { kind: 'fill', cells: 20 },
    { kind: 'empty', cells: 20 },
  ])
})

test('context cells always add up to the width and mark the compaction point inside the scale', async () => {
  const cases = [
    [0, null],
    [90_000, 160_000],
    [300_000, 160_000],
    [100_000, 967_000],
  ] as const
  for (const [tokens, mark] of cases) {
    const runs = contextCells(tokens, 200_000, 40, mark)
    expect(runs.reduce((n, r) => n + r.cells, 0)).toBe(40)
    expect(runs.some(r => r.kind === 'mark')).toBe(mark !== null && mark <= 200_000)
  }
})

test('context limits scale every zone', async () => {
  expect(contextZone(60_000, null, 0.5).label).toBe('Filling')
  expect(contextZone(150_000, null, 2).label).toBe('Healthy')
  expect([contextScale(null, 2), contextScale(300_000, 2)]).toEqual([400_000, 300_000])
  expect(contextLimitsLabel('Standard', 1)).toBe('Standard: 50k / 100k / 140k / 200k')
})
