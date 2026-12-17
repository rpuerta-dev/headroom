/**
 * The band above the prompt: a row per gauge (context, 5-hour usage, weekly
 * usage), or all three on one line in the compact layout.
 */
import type { EngineInterface, RenderElement, RenderInput } from 'claude-code'

import type { ContextReading, ModelPoints, UsageReading } from '../../types'
import { contextCells, contextScale, contextZone } from '../core/context'
import { clampPercent, formatPercent, formatPoints, formatTokens, resetsIn, severity } from '../core/format'
import { segments } from '../core/models'
import { readContext, readFiveHour, readIsUsageBarOn, readPoints, readSettings, readWeekly } from '../state'
import { ICONS, ROW_COLORS } from '../theme'
import { barWidth, drawBar, levelRuns } from './bar'
import type { BarRun, Ui } from './bar'

/** What every row needs to know about where it is drawn. */
type View = {
  ui: Ui
  isTerminal: boolean
  /** A full bar's cells. */
  width: number
  now: number
  limitsFactor: number
}

/** The band, or null when there is nothing to draw (the bar is off, every row is hidden, or a survey holds the band). */
export async function drawBand($: EngineInterface, e: RenderInput<'AbovePrompt'>): Promise<RenderElement | null> {
  if (e.props.hasSurvey || !(await readIsUsageBarOn($))) return null

  const s = await readSettings($)
  const contextReading = s.showContext ? await readContext($) : null
  const usageReading = s.showUsage ? await readFiveHour($) : null
  // The weekly row shows only once there is a reading: not every plan has a weekly limit.
  const weeklyReading = s.showWeekly ? await readWeekly($) : null
  if (!s.showContext && !s.showUsage && !weeklyReading) return null

  const isTerminal = e.surface === 'terminal'
  const view: View = {
    ui: $.ui.resolve(e),
    isTerminal,
    width: barWidth(isTerminal, e.props.bodyColumns),
    now: await $.clock.now(),
    limitsFactor: s.contextLimits,
  }

  const rows: RenderElement[] = []
  if (s.showContext) {
    rows.push(s.isCompact ? contextCompact(view, contextReading) : contextRow(view, contextReading))
  }
  if (s.showUsage) {
    rows.push(s.isCompact ? usageCompact(view, usageReading) : usageRow(view, usageReading, await readPoints($)))
  }
  if (weeklyReading) {
    rows.push(s.isCompact ? weeklyCompact(view, weeklyReading) : weeklyRow(view, weeklyReading))
  }

  const { Box } = view.ui
  return s.isCompact ? joinCompact(view.ui, rows) : <Box flexDirection="column">{rows}</Box>
}

// ── Context ─────────────────────────────────────────────────────────────────

function contextRow({ ui, isTerminal, width, limitsFactor }: View, reading: ContextReading | null): RenderElement {
  const { Box, Text } = ui
  if (!reading) {
    return (
      <Text key="context" dimColor>
        Context: waiting for the first response
      </Text>
    )
  }

  const zone = contextZone(reading.tokens, reading.compactAt, limitsFactor)
  const scale = contextScale(reading.compactAt, limitsFactor)
  const runColors = { fill: zone.color, mark: 'text', empty: 'inactive' }
  const runs: BarRun[] = contextCells(reading.tokens, scale, width, reading.compactAt).map((run, i) => ({
    key: `ctx-${i}`,
    cells: run.cells,
    kind: run.kind,
    color: runColors[run.kind],
  }))

  return (
    <Box key="context" flexDirection="column">
      <Box>
        <Text color={ROW_COLORS.context} bold>
          {`${ICONS.context} Context `}
        </Text>
        <Text color={zone.color} bold>
          {formatTokens(reading.tokens)} · {zone.label}
        </Text>
        <Text dimColor>
          {' '}· {reading.percent}% of {formatTokens(reading.window)}
          {reading.compactAt !== null && ` · auto-compact at ${formatTokens(reading.compactAt)}`}
        </Text>
        {zone.advice !== '' && <Text color={zone.color}> · {zone.advice}</Text>}
      </Box>
      {drawBar(ui, { key: 'context-bar', isTerminal, runs, label: formatTokens(scale).padStart(4), labelColor: zone.color })}
    </Box>
  )
}

function contextCompact({ ui, limitsFactor }: View, reading: ContextReading | null): RenderElement {
  const { Box, Text } = ui
  if (!reading) {
    return (
      <Text key="context" dimColor>
        {`${ICONS.context} waiting`}
      </Text>
    )
  }

  const zone = contextZone(reading.tokens, reading.compactAt, limitsFactor)
  return (
    <Box key="context">
      <Text color={ROW_COLORS.context} bold>
        {`${ICONS.context} `}
      </Text>
      <Text color={zone.color} bold>
        {formatTokens(reading.tokens)} {zone.label}
      </Text>
    </Box>
  )
}

// ── 5-hour usage ────────────────────────────────────────────────────────────

function usageRow({ ui, isTerminal, width, now }: View, reading: UsageReading | null, split: ModelPoints): RenderElement {
  const { Box, Text } = ui
  if (!reading) {
    return (
      <Text key="usage" dimColor>
        Usage bar: waiting for the first 5-hour usage reading
      </Text>
    )
  }

  const percent = clampPercent(reading.percent)
  const color = severity(percent)
  const when = resetsIn(reading.resetsAt, now)
  const filled = Math.round((percent / 100) * width)
  const parts = segments(split, filled)

  const fillRuns: BarRun[] = parts.map(part => ({
    key: `seg-${part.model}`,
    cells: part.cells,
    kind: 'fill',
    color: part.color,
    tip: ` ${part.label} · ${formatPoints(part.share)}% `,
  }))
  // No split yet (the ledger has not accounted for any reading): fill the bar in one color.
  if (fillRuns.length === 0 && filled > 0) fillRuns.push({ key: 'seg-fill', cells: filled, kind: 'fill', color })
  const drawn = fillRuns.reduce((sum, run) => sum + run.cells, 0)
  const runs: BarRun[] = [...fillRuns, { key: 'seg-empty', cells: width - drawn, kind: 'empty', color: 'inactive' }]

  return (
    <Box key="usage" flexDirection="column">
      <Box>
        <Text color={ROW_COLORS.usage} bold>
          {`${ICONS.usage} 5-hour usage `}
        </Text>
        <Text color={color} bold>
          {formatPercent(percent)}
        </Text>
        {when && <Text dimColor> · resets {when}</Text>}
        {parts.map(part => (
          <Text key={`legend-${part.model}`} color={part.color}>
            {`  ● ${part.label} ${formatPoints(part.share)}%`}
          </Text>
        ))}
      </Box>
      {drawBar(ui, { key: 'usage-bar', isTerminal, runs, label: formatPercent(percent).padStart(4), labelColor: color })}
    </Box>
  )
}

function usageCompact({ ui, now }: View, reading: UsageReading | null): RenderElement {
  const { Box, Text } = ui
  if (!reading) {
    return (
      <Text key="usage" dimColor>
        {`${ICONS.usage} waiting`}
      </Text>
    )
  }

  const percent = clampPercent(reading.percent)
  const when = resetsIn(reading.resetsAt, now)
  return (
    <Box key="usage">
      <Text color={ROW_COLORS.usage} bold>
        {`${ICONS.usage} `}
      </Text>
      <Text color={severity(percent)} bold>
        {formatPercent(percent)}
      </Text>
      {when && <Text dimColor> {when}</Text>}
    </Box>
  )
}

// ── Weekly usage ────────────────────────────────────────────────────────────

function weeklyRow({ ui, isTerminal, width, now }: View, reading: UsageReading): RenderElement {
  const { Box, Text } = ui
  const percent = clampPercent(reading.percent)
  const color = severity(percent)
  const when = resetsIn(reading.resetsAt, now)

  return (
    <Box key="weekly" flexDirection="column">
      <Box>
        <Text color={ROW_COLORS.weekly} bold>
          {`${ICONS.weekly} Weekly usage `}
        </Text>
        <Text color={color} bold>
          {formatPercent(percent)}
        </Text>
        {when && <Text dimColor> · resets {when}</Text>}
      </Box>
      {drawBar(ui, {
        key: 'weekly-bar',
        isTerminal,
        runs: levelRuns('week', percent, width, color),
        label: formatPercent(percent).padStart(4),
        labelColor: color,
      })}
    </Box>
  )
}

function weeklyCompact({ ui }: View, reading: UsageReading): RenderElement {
  const { Box, Text } = ui
  const percent = clampPercent(reading.percent)
  return (
    <Box key="weekly">
      <Text color={ROW_COLORS.weekly} bold>
        {`${ICONS.weekly} `}
      </Text>
      <Text color={severity(percent)} bold>
        {formatPercent(percent)}
      </Text>
      <Text dimColor> week</Text>
    </Box>
  )
}

/** The compact layout: the rows side by side, a dim dot between each. */
function joinCompact({ Box, Text }: Ui, parts: RenderElement[]): RenderElement {
  const line = parts.flatMap((part, i) =>
    i === 0
      ? [part]
      : [
          <Text key={`sep-${i}`} dimColor>
            {'  ·  '}
          </Text>,
          part,
        ],
  )
  return <Box key="compact">{line}</Box>
}
