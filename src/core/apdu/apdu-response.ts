import { readByte } from '#src/shared/encoding/bytes.ts';
import { toPaddedHex } from '#src/shared/encoding/hex.ts';
import { APDU_MESSAGES } from '#src/core/apdu/apdu.messages.ts';
import { BYTE_MAX, BITS_PER_BYTE } from '#src/shared/encoding/encoding.constants.ts';
import type { ApduResponse, ApduStatusErrorOptions } from '#src/core/apdu/apdu.types.ts';
import {
  SW,
  STATUS_WORD_LENGTH,
  PIN_BLOCKED_STATUS_WORD,
  SECURITY_STATUS_NOT_SATISFIED,
} from '#src/core/apdu/apdu.constants.ts';

/**
 * Combines SW1 and SW2 into a 16-bit status word.
 *
 * @param {ApduResponse} response - The parsed card response.
 *
 * @returns {number} SW1 ‖ SW2, e.g. `0x9000`.
 */
function toStatusWord(response: ApduResponse): number {
  return (response.sw1 << BITS_PER_BYTE) | response.sw2;
}

/**
 * Formats a status word as four upper-case hex digits.
 *
 * @param {ApduResponse} response - The parsed card response.
 *
 * @returns {string} The status word, e.g. `6982`.
 */
function formatStatusWord(response: ApduResponse): string {
  return toPaddedHex(toStatusWord(response), STATUS_WORD_LENGTH).toUpperCase();
}

/**
 * Checks for a 63Cx status: the card refused the PIN and has x tries left.
 *
 * @param {number} sw1 - The first status word byte.
 * @param {number} sw2 - The second status word byte.
 *
 * @returns {boolean} `true` for 63C0 to 63CF.
 */
function isWrongPin(sw1: number, sw2: number): boolean {
  return sw1 === SW.VERIFY_FAILED && (sw2 & SW.HIGH_NIBBLE) === SW.RETRY_COUNTER_TAG;
}

/**
 * Describes a 63Cx "wrong PIN" status, if that is what the response carries.
 *
 * @param {ApduResponse} response - The parsed card response.
 *
 * @returns {string} A suffix such as `: wrong PIN, 2 tries left`, or an empty string.
 */
function describeRetryCounter(response: ApduResponse): string {
  return isWrongPin(response.sw1, response.sw2) ? APDU_MESSAGES.wrongPinTries(response.sw2 & SW.LOW_NIBBLE) : '';
}

/** A command failed with a non-9000 status word (the card answered, but rejected it). */
export class ApduStatusError extends Error {
  /** The status word, SW1 ‖ SW2, as a 16-bit integer. */
  readonly statusWord: number;

  /**
   * Creates the error for a rejected command.
   *
   * @param {string} message - Human-readable description, including the formatted status word.
   * @param {ApduStatusErrorOptions} options - The status word, and the error that caused this one, if any.
   */
  constructor(message: string, options: ApduStatusErrorOptions) {
    super(message, options);
    this.name = 'ApduStatusError';
    this.statusWord = options.statusWord;
  }
}

/**
 * Splits a raw card response into its data field and status word.
 *
 * @param {Buffer} raw - The bytes the card returned, status word last.
 *
 * @returns {ApduResponse} The data field (a view into `raw`, not a copy) and SW1/SW2.
 * @throws {Error} If the response is shorter than a status word.
 */
export function parseApduResponse(raw: Buffer): ApduResponse {
  const statusOffset = raw.length - STATUS_WORD_LENGTH;
  return {
    data: raw.subarray(0, Math.max(statusOffset, 0)),
    sw1: readByte(raw, statusOffset),
    sw2: readByte(raw, raw.length - 1),
  };
}

/**
 * Checks for status word 9000.
 *
 * @param {ApduResponse} response - The parsed card response.
 *
 * @returns {boolean} `true` when the command succeeded.
 */
export function isSuccess(response: ApduResponse): boolean {
  return response.sw1 === SW.OK_SW1 && response.sw2 === SW.OK_SW2;
}

/**
 * Checks for status word 61xx (more data available via GET RESPONSE).
 *
 * @param {ApduResponse} response - The parsed card response.
 *
 * @returns {boolean} `true` when the card has more data waiting; SW2 holds how many bytes.
 */
export function hasMoreData(response: ApduResponse): boolean {
  return response.sw1 === SW.MORE_DATA;
}

/**
 * Builds the error thrown for a non-9000 status word.
 *
 * @param {string} description - Name of the failed command, e.g. `VERIFY PIN`.
 * @param {ApduResponse} response - The response that carried the failing status word.
 *
 * @returns {ApduStatusError} An error whose message names the command, the status word and any PIN tries left.
 */
export function createStatusError(description: string, response: ApduResponse): ApduStatusError {
  return new ApduStatusError(
    APDU_MESSAGES.commandFailed(description, formatStatusWord(response), describeRetryCounter(response)),
    { statusWord: toStatusWord(response) },
  );
}

/**
 * Tells a refused PIN apart from every other failure of a VERIFY: the card answered `6982` (wrong PIN, on a YubiKey),
 * `63Cx` (wrong PIN, x tries left, on other cards) or `6983` (the PIN is blocked). Only for a VERIFY: any other command
 * answers `6982` when a PIN was not verified first.
 *
 * @param {unknown} error - What a VERIFY threw.
 *
 * @returns {boolean} `true` only for an {@link ApduStatusError} carrying one of those status words.
 */
export function isPinRefusal(error: unknown): boolean {
  if (!(error instanceof ApduStatusError)) {
    return false;
  }
  const { statusWord } = error;
  return (
    isWrongPin(statusWord >> BITS_PER_BYTE, statusWord & BYTE_MAX) ||
    statusWord === SECURITY_STATUS_NOT_SATISFIED ||
    statusWord === PIN_BLOCKED_STATUS_WORD
  );
}
