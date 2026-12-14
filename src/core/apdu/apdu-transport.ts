import { concatBytes } from '#src/shared/encoding/bytes.ts';
import { APDU_MESSAGES } from '#src/core/apdu/apdu.messages.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import type { Transmit, ApduCommand, ApduResponse } from '#src/core/apdu/apdu.types.ts';
import { byteSchema, apduCommandSchema, rawApduResponseSchema } from '#src/core/apdu/apdu.schemas.ts';
import { isSuccess, hasMoreData, createStatusError, parseApduResponse } from '#src/core/apdu/apdu-response.ts';
import {
  CLA,
  LE_MAX,
  INS_GET_RESPONSE,
  GET_RESPONSE_PARAMS,
  MAX_CHAINED_RESPONSES,
  MAX_TOTAL_RESPONSE_BYTES,
} from '#src/core/apdu/apdu.constants.ts';

/**
 * Encodes a short-form command APDU (ISO 7816-3 cases 1–4): CLA INS P1 P2 [Lc data] [Le].
 * Lc is omitted when there is no data, so case 1 is the bare header and case 2 is the header plus Le.
 *
 * @param {ApduCommand} command - The command to encode; validated before encoding.
 *
 * @returns {Buffer} The encoded APDU. For a sensitive command the caller zeroes it after use.
 * @throws {Error} If the command fails schema validation.
 */
function encodeCommand(command: ApduCommand): Buffer {
  const {
    ins,
    params,
    data,
    expectResponse = false,
  } = parseWith(apduCommandSchema, command, APDU_MESSAGES.commandContext);
  // Lc and data are spread straight into the final buffer, so a sensitive payload is never copied into an
  // intermediate buffer that would escape zeroing.
  const body = data.length > 0 ? [data.length, data] : [];
  const expectedLength = expectResponse ? [LE_MAX] : [];
  return concatBytes(CLA, ins, ...params, ...body, ...expectedLength);
}

/**
 * Encodes a GET RESPONSE APDU.
 *
 * @param {number} length - Number of bytes to fetch (SW2 of the preceding 61xx response).
 *
 * @returns {Buffer} The encoded GET RESPONSE APDU.
 * @throws {Error} If `length` is not a byte.
 */
function encodeGetResponse(length: number): Buffer {
  return concatBytes(
    CLA,
    INS_GET_RESPONSE,
    ...GET_RESPONSE_PARAMS,
    parseWith(byteSchema, length, APDU_MESSAGES.getResponseLengthContext),
  );
}

/**
 * Sends an APDU and parses the response. Every APDU, including GET RESPONSE, goes through here; the
 * transmit function enforces the session's allowlist.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} apdu - The encoded command APDU.
 *
 * @returns {Promise<ApduResponse>} The card's response, split into data and status word.
 * @throws {Error} If transmit rejects the APDU or the response is malformed.
 */
async function exchange(transmit: Transmit, apdu: Buffer): Promise<ApduResponse> {
  return parseApduResponse(parseWith(rawApduResponseSchema, await transmit(apdu), APDU_MESSAGES.responseContext));
}

/**
 * Follows 61xx chaining by issuing GET RESPONSE until the card has no more data.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {ApduResponse} firstResponse - The response to the original command.
 *
 * @returns {Promise<ApduResponse>} The final response, with the data of every chunk concatenated.
 * @throws {Error} If the card chains more than `MAX_CHAINED_RESPONSES` follow-ups or more than `MAX_TOTAL_RESPONSE_BYTES` bytes.
 */
async function collectChainedResponse(transmit: Transmit, firstResponse: ApduResponse): Promise<ApduResponse> {
  let response = firstResponse;
  const chunks = [response.data];
  while (hasMoreData(response)) {
    if (chunks.length > MAX_CHAINED_RESPONSES) {
      throw new Error(APDU_MESSAGES.chainTooLong);
    }
    response = await exchange(transmit, encodeGetResponse(response.sw2));
    chunks.push(response.data);
    if (chunks.reduce((total: number, chunk: Buffer): number => total + chunk.length, 0) > MAX_TOTAL_RESPONSE_BYTES) {
      throw new Error(APDU_MESSAGES.responseTooLarge);
    }
  }
  return { ...response, data: Buffer.concat(chunks) };
}

/**
 * Sends a command's first APDU. For a `sensitive` command, the encoded APDU is zeroed once the exchange ends, whether
 * it succeeded or not.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {ApduCommand} command - The command to send.
 *
 * @returns {Promise<ApduResponse>} The card's first response, before any chaining.
 * @throws {Error} If transmit rejects the APDU or the response is malformed.
 */
async function exchangeCommand(transmit: Transmit, command: ApduCommand): Promise<ApduResponse> {
  const apdu = encodeCommand(command);
  try {
    return await exchange(transmit, apdu);
  } finally {
    if (command.sensitive === true) {
      apdu.fill(0);
    }
  }
}

/**
 * Sends a short APDU, follows 61xx GET RESPONSE chaining, and checks the final status word.
 * For a `sensitive` command, the encoded APDU is zeroed once the exchange ends, whether it succeeded or not.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {ApduCommand} command - The command to send.
 *
 * @returns {Promise<Buffer>} The response data, without the status word.
 * @throws {ApduStatusError} If the card returns any status other than 9000.
 * @throws {Error} If `transmit` refuses the command (not on the session's allowlist).
 */
export async function sendCommand(transmit: Transmit, command: ApduCommand): Promise<Buffer> {
  const firstResponse = await exchangeCommand(transmit, command);
  const response = await collectChainedResponse(transmit, firstResponse);
  if (!isSuccess(response)) {
    throw createStatusError(command.description, response);
  }
  return response.data;
}
