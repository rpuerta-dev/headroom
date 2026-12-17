/**
 * The pop-ups Headroom raises: when 5-hour or weekly usage passes 80%, and
 * when the context turns Crowded. Both can be turned off in the menu.
 */
import type { EngineInterface } from 'claude-code'

import { ZONE } from '../core/context'

/** Usage at or past this percent raises a pop-up, once per window. */
export const ALERT_USAGE_PERCENT = 80
/** A rise of the context to this zone, or past it, raises a pop-up. */
export const ALERT_CONTEXT_LEVEL = ZONE.CROWDED
/** How long a pop-up stays up. */
const ALERT_MS = 8000

export async function showAlert($: EngineInterface, text: string): Promise<void> {
  await $.ui.toast(text, { timeoutMs: ALERT_MS })
}
