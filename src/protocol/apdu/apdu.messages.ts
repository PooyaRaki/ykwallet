import { localize } from '#src/shared/i18n/localize.ts';
import {
  STATUS_WORD_LENGTH,
  MAX_CHAINED_RESPONSES,
  MAX_TOTAL_RESPONSE_BYTES,
  MAX_SHORT_COMMAND_DATA_LENGTH,
  MAX_SHORT_RESPONSE_DATA_LENGTH,
} from '#src/protocol/apdu/apdu.constants.ts';

/** The English text of the APDU layer: the reference every other locale follows. */
const EN = {
  /** An APDU off the allowlist; its formatted header follows. */
  notAllowed: (header: string): string => `APDU not allowed: ${header}`,
  /** An allowed header with command data the allowlist does not accept; its formatted header follows. */
  dataNotAllowed: (header: string): string => `APDU not allowed: ${header} (command data not allowed)`,
  /** A command the card rejected: its description, its status word in hex and any PIN tries note. */
  commandFailed: (description: string, statusWord: string, retryNote: string): string =>
    `${description} failed (SW=${statusWord}${retryNote})`,
  /** Follows the status word of a 63Cx answer: how many PIN tries are left. */
  wrongPinTries: (tries: number): string => `: wrong PIN, ${tries} tries left`,
  /** A card that chains more GET RESPONSE follow-ups than allowed. */
  chainTooLong: `Card response chain exceeds ${MAX_CHAINED_RESPONSES} GET RESPONSE follow-ups`,
  /** A card response, chained chunks included, larger than allowed. */
  responseTooLarge: `Card response exceeds ${MAX_TOTAL_RESPONSE_BYTES} bytes`,
  /** What `parseWith` validates before an APDU is encoded. */
  commandContext: 'APDU command',
  /** What `parseWith` validates before a GET RESPONSE is encoded. */
  getResponseLengthContext: 'GET RESPONSE length',
  /** What `parseWith` validates when the card answers. */
  responseContext: 'card response',
  /** Command data longer than a short APDU holds. */
  commandDataTooLong: `command data must be at most ${MAX_SHORT_COMMAND_DATA_LENGTH} bytes`,
  /** A raw response shorter than a status word or longer than a short response. */
  responseLength: `response must be ${STATUS_WORD_LENGTH}–${MAX_SHORT_RESPONSE_DATA_LENGTH + STATUS_WORD_LENGTH} bytes`,
  /** A BER tag with more bytes than allowed. */
  tagTooLong: 'BER tag too long in card response',
  /** A TLV element whose value runs past the end of the response. */
  truncatedElement: 'Truncated TLV element in card response',
  /** A BER length in the indefinite form. */
  indefiniteLength: 'Unsupported indefinite BER length in card response',
  /** A BER length with more bytes than allowed. */
  lengthTooLong: 'BER length too long in card response',
  /** A TLV walk that did not move forward. */
  noProgress: 'Malformed TLV in card response (no progress)',
};

/** The text of the APDU layer, in the locale of the environment. */
export const APDU_MESSAGES: typeof EN = localize<typeof EN>({ en: EN });
