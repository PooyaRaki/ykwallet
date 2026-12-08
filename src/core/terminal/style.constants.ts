import type { InspectColor } from 'node:util';
import type { StyleRole } from '#src/core/terminal/style.types.ts';

/** The `util.styleText` format of each role. */
export const STYLE_FORMAT: Readonly<Record<StyleRole, readonly InspectColor[]>> = {
  heading: ['bold', 'cyan'],
  success: ['bold', 'green'],
  warning: ['yellow'],
  danger: ['bold', 'red'],
  prompt: ['bold', 'magenta'],
  muted: ['dim'],
  value: ['bold', 'white'],
};

/**
 * The emoji of each kind of line. Each is one code point with default emoji presentation (no U+FE0F), so every
 * terminal draws it two columns wide and boxes stay aligned.
 */
export const EMOJI = {
  search: '🔍',
  card: '💳',
  unavailable: '🚫',
  answer: '👉',
  secret: '🔒',
  tries: '🔢',
  error: '🛑',
  alert: '🚨',
  hint: '💡',
  success: '✅',
  touch: '👆',
  transaction: '📜',
  key: '🔑',
  passphrase: '🔐',
  seed: '📝',
  settings: '🔧',
  write: '💾',
  step: '⏳',
  party: '🎉',
  safe: '🏦',
} as const;

/** Box-drawing characters of a rounded box and of a section rule. */
export const BOX = {
  topLeft: '╭',
  topRight: '╮',
  bottomLeft: '╰',
  bottomRight: '╯',
  horizontal: '─',
  vertical: '│',
} as const;

/** Display width of a section heading rule, in columns. */
export const HEADING_WIDTH = 64;

/** Matches a code point that terminals draw two columns wide: an emoji with default emoji presentation. */
export const WIDE_CODE_POINT = /\p{Emoji_Presentation}/u;
