/**
 * One bar, drawn the way each surface draws best: character cells on the
 * terminal, a thin colored track of whole-percent widths everywhere else.
 */
import type { ElementTable, RenderElement } from 'claude-code'

import { BAR_GLYPHS } from '../theme'

/** The elements of the surface being drawn on, from `$.ui.resolve(e)`. */
export type Ui = ElementTable

/** One run of a bar. `cells` are character cells on the terminal, whole percents elsewhere. */
export type BarRun = {
  key: string
  cells: number
  kind: 'fill' | 'empty' | 'mark'
  color: string
  /** Shown above the run while the pointer is over it. */
  tip?: string
}

export type Bar = {
  key: string
  isTerminal: boolean
  runs: BarRun[]
  /** Printed at the bar's right: ` 42%`, `200k`. */
  label: string
  labelColor: string
}

/** How many cells a full bar has: the band's width on the terminal, less room for the label; 100 percent elsewhere. */
export function barWidth(isTerminal: boolean, bodyColumns: number): number {
  return isTerminal ? Math.max(10, bodyColumns - 6) : 100
}

/** A bar filled to `percent` in one color. */
export function levelRuns(key: string, percent: number, width: number, color: string): BarRun[] {
  const filled = Math.round((percent / 100) * width)
  return [
    { key: `${key}-fill`, cells: filled, kind: 'fill', color },
    { key: `${key}-empty`, cells: width - filled, kind: 'empty', color: 'inactive' },
  ]
}

export function drawBar(ui: Ui, bar: Bar): RenderElement {
  return bar.isTerminal ? terminalBar(ui, bar) : graphicalBar(ui, bar)
}

function terminalBar(ui: Ui, { key, runs, label, labelColor }: Bar): RenderElement {
  const { Box, Text } = ui
  const glyphs = (run: BarRun) => BAR_GLYPHS[run.kind].repeat(Math.max(0, run.cells))

  return (
    <Box key={key}>
      {runs.map(run =>
        run.tip ? (
          <Box key={run.key}>
            <Text color={run.color}>{glyphs(run)}</Text>
            {hoverTip(ui, run)}
          </Box>
        ) : (
          <Text key={run.key} color={run.color}>
            {glyphs(run)}
          </Text>
        ),
      )}
      <Text color={labelColor} bold>
        {' '}
        {label}
      </Text>
    </Box>
  )
}

function graphicalBar(ui: Ui, { key, runs, label, labelColor }: Bar): RenderElement {
  const { Box, Text } = ui

  return (
    <Box key={key} flexDirection="row" gap="xs">
      <Box flexDirection="row" flexGrow={1} height={0.3} backgroundColor="promptBorder">
        {runs.map(run => (
          <Box
            key={run.key}
            width={`${Math.max(0, run.cells)}%`}
            height="100%"
            backgroundColor={run.kind === 'empty' ? undefined : run.color}
          >
            {hoverTip(ui, run)}
          </Box>
        ))}
      </Box>
      <Text color={labelColor} bold>
        {label}
      </Text>
    </Box>
  )
}

/** The run's label, held by the run's own keyed Box and shown while the pointer is over it. */
function hoverTip({ Box, Text }: Ui, run: BarRun): RenderElement | null {
  if (!run.tip) return null
  return (
    <Box position="absolute" top={-1} left={0} display="none" hover={{ display: 'flex' }}>
      <Text backgroundColor={run.color} color="#000000" bold>
        {run.tip}
      </Text>
    </Box>
  )
}
