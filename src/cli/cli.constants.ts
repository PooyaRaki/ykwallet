import type { TerminationSignal } from '#src/types/cli.types.ts';
import type { PinTriesCopy } from '#src/types/setup.types.ts';
import type { PinReference } from '#src/types/card.types.ts';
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

/** Refusal when two usable keys report the same serial or address. */
export const DUPLICATE_IDENTITY_MESSAGE =
  'Two connected devices report the same serial or address; refusing (possible counterfeit device)';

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

/** Usage line. */
export const USAGE = "Usage: bun sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-insecure-card]";

/** Refusal when the PW1 retry counter is 0. */
export const PIN_BLOCKED_MESSAGE =
  'The user PIN is blocked; unblock it with the reset code or admin PIN (outside this tool)';

/** Extra prompt before the PIN when only one try is left. */
export const LAST_PIN_TRY_PROMPT =
  'Only 1 PIN try left: a wrong PIN blocks the PIN. Type "yes" to enter the PIN (anything else aborts): ';

/** The only answer to {@link LAST_PIN_TRY_PROMPT} that proceeds to the PIN prompt. */
export const LAST_PIN_TRY_ANSWER = 'yes';

/** The tries check's wording per PIN. */
export const PIN_TRIES_COPY: Readonly<Record<PinReference, PinTriesCopy>> = {
  user: { triesLabel: 'PIN tries left', blockedMessage: PIN_BLOCKED_MESSAGE, lastTryPrompt: LAST_PIN_TRY_PROMPT },
  admin: {
    triesLabel: 'Admin PIN tries left',
    blockedMessage: 'The admin PIN is blocked; the card can only be reset (outside this tool)',
    lastTryPrompt:
      'Only 1 admin PIN try left: a wrong PIN blocks the admin PIN. Type "yes" to enter the PIN (anything else aborts): ',
  },
};

/** Prompt for the user PIN. */
export const PIN_PROMPT = 'YubiKey user PIN: ';

/** Prompt for the explicit confirmation of the transaction. */
export const CONFIRM_PROMPT = 'Type "sign" to sign this transaction with the YubiKey (anything else aborts): ';

/** The only confirmation that proceeds to the PIN prompt. */
export const CONFIRM_ANSWER = 'sign';

/** Exit code per handled signal (128 + signal number). */
export const EXIT_CODE_BY_SIGNAL: ReadonlyMap<TerminationSignal, number> = new Map([
  ['SIGINT', EXIT_CODE.CANCELLED],
  ['SIGTERM', EXIT_CODE.TERMINATED],
  ['SIGHUP', EXIT_CODE.HANGUP],
]);
