import type { InspectColor } from 'node:util';
import type { StyleRole, TerminationSignal } from '#src/core/terminal/terminal.types.ts';

/** Keystroke bytes the raw terminal readers act on. */
export const KEY = {
  CARRIAGE_RETURN: 0x0d,
  LINE_FEED: 0x0a,
  BACKSPACE: 0x08,
  DELETE: 0x7f,
  CTRL_C: 0x03,
  CTRL_D: 0x04,
} as const;

/** Masks and patterns for walking back over a UTF-8 character on backspace. */
export const UTF8 = {
  /** Mask selecting the two top bits of a byte. */
  TOP_BITS_MASK: 0xc0,
  /** Top bits of a continuation byte (10xxxxxx). */
  CONTINUATION: 0x80,
  /** Lead bytes of multi-byte sequences are at least this (11xxxxxx). */
  MIN_LEAD: 0xc0,
} as const;

/** A key number as typed: decimal digits without a leading zero. */
export const KEY_CHOICE_PATTERN = /^[1-9]\d*$/u;

/** Echoed, on a visible prompt, for each character that does not keep the text a prefix of an accepted answer. */
export const OVERFLOW_ECHO = '*';

/** How long input is discarded before each prompt is written, so type-ahead never becomes an answer. */
export const TYPE_AHEAD_DRAIN_MS = 25;

/** Terminal sequence that erases the last echoed character. */
export const ERASE_CHARACTER = '\b \b';

/** Process exit codes. */
export const EXIT_CODE = {
  SUCCESS: 0,
  FAILURE: 1,
  /** The user cancelled with Ctrl+C or Ctrl+D, or SIGINT arrived (128 + SIGINT). */
  CANCELLED: 130,
  /** SIGTERM arrived (128 + SIGTERM). */
  TERMINATED: 143,
  /** SIGHUP arrived: the terminal went away (128 + SIGHUP). */
  HANGUP: 129,
} as const;

/** How long a signal handler waits for the card reset before exiting anyway. */
export const SIGNAL_CLOSE_TIMEOUT_MS = 2000;

/** Exit code per handled signal (128 + signal number). */
export const EXIT_CODE_BY_SIGNAL: ReadonlyMap<TerminationSignal, number> = new Map([
  ['SIGINT', EXIT_CODE.CANCELLED],
  ['SIGTERM', EXIT_CODE.TERMINATED],
  ['SIGHUP', EXIT_CODE.HANGUP],
]);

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
