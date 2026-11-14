import { readByte } from '../utils/bytes.ts';
import { toPaddedHex } from '../utils/hex.ts';
import type { ApduResponse } from '../types/apdu.types.ts';
import { SW, STATUS_WORD_LENGTH } from './apdu.constants.ts';
import { BITS_PER_BYTE } from '../utils/encoding.constants.ts';

/**
 * Combines SW1 and SW2 into a 16-bit status word.
 *
 * @param response - Parsed response.
 * @returns The status word.
 */
function toStatusWord(response: ApduResponse): number {
  return (response.sw1 << BITS_PER_BYTE) | response.sw2;
}

/**
 * Formats a status word as four upper-case hex digits, e.g. `6982`.
 *
 * @param response - Parsed response.
 * @returns The formatted status word.
 */
function formatStatusWord(response: ApduResponse): string {
  return toPaddedHex(toStatusWord(response), STATUS_WORD_LENGTH).toUpperCase();
}

/**
 * Describes a 63Cx "wrong PIN" status, if that is what the response carries.
 *
 * @param response - Parsed response.
 * @returns A suffix such as `: wrong PIN, 2 tries left`, or an empty string.
 */
function describeRetryCounter(response: ApduResponse): string {
  const isRetryCounter = response.sw1 === SW.VERIFY_FAILED && (response.sw2 & SW.HIGH_NIBBLE) === SW.RETRY_COUNTER_TAG;
  return isRetryCounter ? `: wrong PIN, ${response.sw2 & SW.LOW_NIBBLE} tries left` : '';
}

/** A command failed with a non-9000 status word (the card answered, but rejected it). */
export class ApduStatusError extends Error {
  /** The status word, SW1 ‖ SW2, as a 16-bit integer. */
  readonly statusWord: number;

  /**
   * @param message - Human-readable description.
   * @param statusWord - The status word returned by the card.
   */
  constructor(message: string, statusWord: number) {
    super(message);
    this.name = 'ApduStatusError';
    this.statusWord = statusWord;
  }
}

/**
 * Splits a raw card response into its data field and status word.
 *
 * @param raw - Raw response bytes (data ‖ SW1 SW2).
 * @returns The parsed response.
 * @throws If the response is shorter than a status word.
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
 * @param response - Parsed response.
 * @returns True if the command succeeded.
 */
export function isSuccess(response: ApduResponse): boolean {
  return response.sw1 === SW.OK_SW1 && response.sw2 === SW.OK_SW2;
}

/**
 * Checks for status word 61xx (more data available via GET RESPONSE).
 *
 * @param response - Parsed response.
 * @returns True if more response data is waiting on the card.
 */
export function hasMoreData(response: ApduResponse): boolean {
  return response.sw1 === SW.MORE_DATA;
}

/**
 * Builds the error thrown for a non-9000 status word.
 *
 * @param description - Human-readable name of the failed command.
 * @param response - The failing response.
 * @returns An error describing the failure.
 */
export function createStatusError(description: string, response: ApduResponse): ApduStatusError {
  return new ApduStatusError(
    `${description} failed (SW=${formatStatusWord(response)}${describeRetryCounter(response)})`,
    toStatusWord(response),
  );
}
