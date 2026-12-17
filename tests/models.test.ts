import { expect, test } from 'claude-code/testing'

import { BEFORE, DESKTOP } from '../hooks/core/ledger'
import { modelColor, modelLabel, segments } from '../hooks/core/models'
import { OPUS, SONNET } from './helpers'

test('model ids read as family and version', async () => {
  expect(modelLabel(OPUS)).toBe('Opus 5.5')
  expect(modelLabel('claude-haiku-5-5[1m]')).toBe('Haiku 5.5')
  expect(modelLabel('claude-3-5-sonnet-20241022')).toBe('Sonnet 3.5')
  expect(modelLabel(DESKTOP)).toBe('Claude Desktop')
  expect(modelLabel(BEFORE)).toBe('Before this bar')
  expect(modelLabel('some-other-model')).toBe('some-other-model')
})

test('a date in the model id is not read as a version', async () => {
  expect(modelLabel('claude-sonnet-4-20250514')).toBe('Sonnet 4')
  expect(modelLabel('claude-opus-4-1-20250805')).toBe('Opus 4.1')
  expect(modelLabel('claude-3-opus-20240229')).toBe('Opus 3')
  expect(modelLabel('claude-sonnet-20250514')).toBe('Sonnet')
})

test('one distinct color per family and for Claude Desktop', async () => {
  const colors = [OPUS, SONNET, 'claude-haiku-5-5', 'claude-fable-5-1', 'some-other-model', DESKTOP].map(modelColor)
  expect(new Set(colors).size).toBe(colors.length)
  expect(modelColor(OPUS)).toBe(modelColor('claude-opus-4-6'))
})

test('segments split the filled cells by points and always add up', async () => {
  const parts = segments({ [OPUS]: 30, [SONNET]: 10 }, 10)
  expect(parts.map(p => p.label)).toEqual(['Opus 5.5', 'Sonnet 5.5'])
  expect(parts.map(p => p.cells)).toEqual([8, 2])
  expect(segments({ a: 1, b: 1, c: 1 }, 7).reduce((n, p) => n + p.cells, 0)).toBe(7)
  expect([segments({}, 10), segments({ [OPUS]: 5 }, 0)]).toEqual([[], []])
})
