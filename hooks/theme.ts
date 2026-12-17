/**
 * Every color and glyph Headroom draws with, in one place.
 *
 * Hex colors are mid tones, so each reads on a light theme's background as
 * well as a dark one's. Named colors (`success`, `inactive`, ...) are the
 * Claude Code theme's own, so they follow whatever theme the person uses.
 */

/** One color per model family, used for its part of the bar, its legend dot and its hover label. */
export const MODEL_COLORS = {
  opus: '#F26A2E',
  sonnet: '#3B82F6',
  haiku: '#16A660',
  fable: '#A855F7',
  /** A model id that matches no known family. */
  other: '#C99400',
  /** Usage this session cannot account for (Claude Desktop, claude.ai, another terminal). */
  desktop: '#E0479E',
  /** What the window already held the first time Headroom saw it. */
  before: '#7A8494',
} as const

/** The context bar's colors, from Clean to Chaotic. */
export const ZONE_COLORS = {
  clean: '#16A660',
  healthy: '#7FA800',
  filling: '#D99400',
  crowded: '#EA6A1F',
  chaotic: '#E5484D',
} as const

/** Headroom's own accent: the footer button and its sparkle. */
export const ACCENT = '#E0479E'

/** The menu title's letters cycle through these. */
export const RAINBOW = ['#FF5F6D', '#FF9F43', '#FFD93D', '#6BCB77', '#4D96FF', '#9B5DE5', '#F15BB5'] as const

/** Theme colors for each row's title. */
export const ROW_COLORS = {
  context: 'suggestion',
  usage: 'permission',
  weekly: 'ide',
} as const

export const ICONS = {
  context: '🧠',
  usage: '⚡',
  weekly: '📅',
  sparkle: '✦',
} as const

/** The terminal draws a bar out of these characters. */
export const BAR_GLYPHS = {
  fill: '█',
  empty: '░',
  mark: '┃',
} as const

/** The text's letters, each with the next color of the rainbow (spaces skip a color). */
export function rainbow(text: string): { ch: string; color: string }[] {
  let n = 0
  return [...text].map(ch => {
    const color = RAINBOW[n % RAINBOW.length] ?? '#FFFFFF'
    if (ch !== ' ') n += 1
    return { ch, color }
  })
}
