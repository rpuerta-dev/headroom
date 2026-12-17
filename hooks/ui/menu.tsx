/**
 * The Headroom pane, opened with /headroom or the footer button: a switch per
 * row, alerts, the layout, and how strict the context zones are.
 */
import type { EngineInterface, RenderElement, RenderInput } from 'claude-code'

import type { MenuSettings } from '../../types'
import { CONTEXT_LIMITS, contextLimitsLabel, DEFAULT_LIMITS_FACTOR } from '../core/context'
import { PANE_ID, TITLE, changeSettings, readIsUsageBarOn, readSettings, toggleUsageBar } from '../state'
import { ICONS, rainbow } from '../theme'
import { ALERT_USAGE_PERCENT } from '../tracking/alerts'
import type { Ui } from './bar'

type Switch = keyof Pick<MenuSettings, 'showContext' | 'showUsage' | 'showWeekly' | 'hasAlerts'>

type ToggleRow = {
  key: string
  isOn: boolean
  label: string
  hint: string
  onPress: () => void
  autoFocus?: boolean
}

/** The rows under the main switch, each turning one gauge on or off. */
const GAUGE_SWITCHES: { key: string; setting: Switch; label: string; hint: string }[] = [
  {
    key: 'toggle-context',
    setting: 'showContext',
    label: 'Context',
    hint: 'how full the context is, by tokens: clean to chaotic',
  },
  {
    key: 'toggle-usage',
    setting: 'showUsage',
    label: '5-hour usage',
    hint: 'colored by model; usage elsewhere shows as Claude Desktop',
  },
  {
    key: 'toggle-weekly',
    setting: 'showWeekly',
    label: 'Weekly usage',
    hint: 'the 7-day limit, when your plan has one',
  },
]

const LAYOUTS = [
  { value: 'full', label: 'Full: a bar for each' },
  { value: 'compact', label: 'Compact: one line of text' },
]

export function openMenu($: EngineInterface) {
  return $.ui.open({ id: PANE_ID, title: TITLE, focus: true, closeOnEscape: true })
}

export async function drawMenu($: EngineInterface, e: RenderInput<'Pane'>): Promise<RenderElement> {
  const ui = $.ui.resolve(e)
  const { Box, Select } = ui
  const isOn = await readIsUsageBarOn($)
  const s = await readSettings($)
  const flip = (setting: Switch) => () => changeSettings($, was => ({ ...was, [setting]: !was[setting] }))

  return (
    <Box flexDirection="column">
      {title(ui)}

      {toggleRow(ui, {
        key: 'toggle-usage-bar',
        isOn,
        label: 'Usage bar',
        hint: 'all of the bars above the prompt',
        onPress: () => toggleUsageBar($),
        autoFocus: true,
      })}
      <Box flexDirection="column" marginLeft={2}>
        {GAUGE_SWITCHES.map(({ key, setting, label, hint }) =>
          toggleRow(ui, { key, isOn: s[setting], label, hint, onPress: flip(setting) }),
        )}
      </Box>

      <Box marginTop={1}>
        {toggleRow(ui, {
          key: 'toggle-alerts',
          isOn: s.hasAlerts,
          label: 'Alerts',
          hint: `a pop-up at ${ALERT_USAGE_PERCENT}% usage and when the context turns Crowded`,
          onPress: flip('hasAlerts'),
        })}
      </Box>

      <Box marginTop={1} flexDirection="column">
        <Select
          key="layout"
          label="Layout"
          options={LAYOUTS}
          value={s.isCompact ? 'compact' : 'full'}
          onSelect={value => changeSettings($, was => ({ ...was, isCompact: value === 'compact' }))}
        />
        <Select
          key="context-limits"
          label="Context limits (Healthy / Filling / Crowded / Chaotic)"
          options={CONTEXT_LIMITS.map(limit => ({
            value: String(limit.factor),
            label: contextLimitsLabel(limit.name, limit.factor),
          }))}
          value={String(s.contextLimits)}
          onSelect={value =>
            changeSettings($, was => ({ ...was, contextLimits: Number(value) || DEFAULT_LIMITS_FACTOR }))
          }
        />
      </Box>
    </Box>
  )
}

/** `✦ Headroom ✦`, the name in rainbow letters. */
function title({ Box, Text }: Ui): RenderElement {
  return (
    <Box marginBottom={1}>
      <Text>{`${ICONS.sparkle} `}</Text>
      {rainbow(TITLE).map(({ ch, color }, i) => (
        <Text key={`title-${i}`} color={color} bold>
          {ch}
        </Text>
      ))}
      <Text>{` ${ICONS.sparkle}`}</Text>
    </Box>
  )
}

/** `● ON  Label  hint`: a dot, an ON/OFF button, the row's name and what it does. */
function toggleRow({ Box, Text, Button }: Ui, row: ToggleRow): RenderElement {
  return (
    <Box key={`${row.key}-row`}>
      <Text color={row.isOn ? 'success' : 'error'}>{row.isOn ? '● ' : '○ '}</Text>
      <Button
        key={row.key}
        autoFocus={row.autoFocus || undefined}
        variant={row.isOn ? 'primary' : 'secondary'}
        label={row.isOn ? 'ON ' : 'OFF'}
        onPress={row.onPress}
      />
      <Text color="suggestion" bold>
        {` ${row.label} `}
      </Text>
      <Text dimColor>{row.hint}</Text>
    </Box>
  )
}
