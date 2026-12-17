/** The latest reading of one rate-limit window: percent used and when it resets. */
export type UsageReading = { percent: number; resetsAt: string | null }

/**
 * Points of the 5-hour limit each model took in the current window, by model
 * id, plus `desktop` (usage outside this mod's sessions) and `before`.
 */
export type ModelPoints = Record<string, number>

/** The live context window: tokens the last response was answered over, of the window. */
export type ContextReading = {
  tokens: number
  window: number
  percent: number
  /** Tokens at which auto-compaction runs, once the engine has said; null when it is off or unknown. */
  compactAt: number | null
}

/** The menu's choices, kept across sessions. */
export type MenuSettings = {
  showContext: boolean
  showUsage: boolean
  showWeekly: boolean
  /** One line of text in place of the bars. */
  isCompact: boolean
  /** A pop-up when usage passes 80% or the context turns Crowded. */
  hasAlerts: boolean
  /** Multiplies the context zones' token limits: 0.5 tighter, 1 standard, 2 looser. */
  contextLimits: number
}

declare module 'claude-code' {
  interface PluginState {
    headroom: {
      isUsageBarOn: boolean
      reading: UsageReading | null
      weekly: UsageReading | null
      points: ModelPoints
      context: ContextReading | null
      settings: MenuSettings
    }
  }
}
