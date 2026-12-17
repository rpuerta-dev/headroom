/**
 * The ✦ Headroom button at the right of the prompt footer, beside the mode
 * labels. Whatever the engine and other mods draw there stays, ahead of it.
 */
import type { EngineInterface, RenderElement, RenderInput } from 'claude-code'

import { TITLE } from '../state'
import { ACCENT, ICONS } from '../theme'
import { openMenu } from './menu'

export function drawFooterButton(
  $: EngineInterface,
  e: RenderInput<'SessionMode'>,
  beneath: RenderElement,
): RenderElement {
  const { Box, Text, Button } = $.ui.resolve(e)
  const hasModes = e.props.modes.length > 0

  return (
    <Box key="menu-button">
      {beneath}
      {hasModes && <Text dimColor> · </Text>}
      <Text color={ACCENT}>{`${ICONS.sparkle} `}</Text>
      <Button key="open-menu" plain label={TITLE} hover={{ color: ACCENT, bold: true }} onPress={() => openMenu($)} />
    </Box>
  )
}
