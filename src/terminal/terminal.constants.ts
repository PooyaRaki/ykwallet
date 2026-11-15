import type { TerminationSignal } from '#src/terminal/terminal.types.ts';
/** Keystroke bytes the raw terminal readers act on. */
export const KEY = {
  CARRIAGE_RETURN: 0x0d,
  LINE_FEED: 0x0a,
  BACKSPACE: 0x08,
  DELETE: 0x7f,
  CTRL_C: 0x03,
  CTRL_D: 0x04,
} as const;

/** Printable ASCII range accepted by the visible line reader. */
export const PRINTABLE_ASCII = { FIRST: 0x20, LAST: 0x7e } as const;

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

/** Accepted answers of the single-key confirmation (`y` proceeds, the others decline). */
export const YES_NO_ANSWERS: readonly string[] = ['y', 'Y', 'n', 'N'];

/** Echoed, on a visible prompt, for each character that does not keep the text a prefix of an accepted answer. */
export const OVERFLOW_ECHO = '*';

/** How long input is discarded before each prompt is written, so type-ahead never becomes an answer. */
export const TYPE_AHEAD_DRAIN_MS = 25;

/** Why a prompt fails when stdin ends or fails: no answer can ever arrive. */
export const INPUT_CLOSED_MESSAGE = 'Terminal input closed';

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
