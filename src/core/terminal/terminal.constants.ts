import type { InspectColor } from 'node:util';
import type { CoinRole, StyleRole, TerminationSignal } from '#src/core/terminal/terminal.types.ts';

/** Keystroke bytes the raw terminal readers act on. */
export const KEY = {
  CARRIAGE_RETURN: 0x0d,
  LINE_FEED: 0x0a,
  BACKSPACE: 0x08,
  DELETE: 0x7f,
  CTRL_C: 0x03,
  CTRL_D: 0x04,
} as const;

/** The bytes after ESC of the arrow keys, in normal (`ESC [`) and application (`ESC O`) cursor mode. */
export const ARROW = {
  ESCAPE: 0x1b,
  /** `[` or `O`: what follows ESC in an arrow key's sequence. */
  INTRODUCERS: [0x5b, 0x4f],
  /** `A`: the up arrow's final byte. */
  UP: 0x41,
  /** `B`: the down arrow's final byte. */
  DOWN: 0x42,
} as const;

/** The final bytes of a control sequence (`ESC [ … <final>`), such as the arrow keys' `A` to `D`. */
export const SEQUENCE_FINAL = { FIRST: 0x40, LAST: 0x7e } as const;

/** The widest value a form or a field prompt shows whole, in characters. */
export const MAX_SHOWN_VALUE_LENGTH = 46;

/** How much of a value too long to show whole is shown, in characters. */
export const SHOWN_VALUE_START = 40;

/** Echoed after the visible start of an entry longer than its echo limit. */
export const ECHO_ELLIPSIS = '…';

/** Terminal sequences a form redraws itself in place with. */
export const CURSOR = {
  /** Starts a control sequence; `<rows>A` after it moves the cursor up that many rows. */
  introducer: '\u001b[',
  /** Ends the sequence that moves the cursor up. */
  up: 'A',
  /** Moves to the start of the line, then clears from there to the end of the screen. */
  clearBelow: '\r\u001b[J',
  /** What the cursor sits on in a form. */
  marker: '›',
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

/**
 * Echoed in place of a character: on a visible prompt when it does not keep the text a prefix of an accepted answer,
 * and on a masked prompt that shows the length of the entry.
 */
export const MASK_ECHO = '*';

/** How long input is discarded before each prompt is written, so type-ahead never becomes an answer. */
export const TYPE_AHEAD_DRAIN_MS = 25;

/** Terminal sequence that erases the last echoed character. */
export const ERASE_CHARACTER = '\b \b';

/** How many times a refused PIN or passphrase entry may be typed in all before the command stops. */
export const MAX_ENTRY_ATTEMPTS = 3;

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
  bitcoin: ['bold', 'yellow'],
  ethereum: ['bold', 'blueBright'],
};

/** How many colours a true colour terminal shows. */
export const TRUE_COLOR_COUNT = 16_777_216;

/** The brand colour of each coin, for a true colour terminal; others show the one in {@link STYLE_FORMAT}. */
export const BRAND_COLOR: Readonly<Record<CoinRole, `#${string}`>> = {
  bitcoin: '#f7931a',
  ethereum: '#627eea',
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
  safe: '🏦',
} as const;

/** The symbol of each coin. They are text, one column wide: Unicode has no emoji for them. */
export const COIN_SYMBOL: Readonly<Record<CoinRole, string>> = {
  bitcoin: '₿',
  ethereum: 'Ξ',
};

/** Box-drawing characters of a rounded box and of a section rule. */
export const BOX = {
  topLeft: '╭',
  topRight: '╮',
  bottomLeft: '╰',
  bottomRight: '╯',
  horizontal: '─',
  vertical: '│',
} as const;

/** The mark of a bulleted item and the indent of its lines. */
export const BULLET = {
  /** Starts an item's first line. */
  mark: '•',
  /** Indents every line of an item; continuation lines get one more, to sit under the text. */
  indent: '  ',
} as const;

/** Display width of a section heading rule, in columns. */
export const HEADING_WIDTH = 64;

/** Matches a code point that terminals draw two columns wide: an emoji with default emoji presentation. */
export const WIDE_CODE_POINT = /\p{Emoji_Presentation}/u;
