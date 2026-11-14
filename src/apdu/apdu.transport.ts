import { concatBytes } from '#src/utils/encoding/bytes.ts';
import { assertAllowedApdu } from '#src/apdu/apdu.allowlist.ts';
import { parseWith } from '#src/utils/validation/validation.ts';
import type { Transmit, ApduCommand, ApduResponse } from '#src/types/apdu.types.ts';
import {
  CLA,
  LE_MAX,
  INS_GET_RESPONSE,
  GET_RESPONSE_PARAMS,
  MAX_CHAINED_RESPONSES,
  MAX_TOTAL_RESPONSE_BYTES,
} from '#src/apdu/apdu.constants.ts';
import { byteSchema, apduCommandSchema, rawApduResponseSchema } from '#src/apdu/apdu.schemas.ts';
import { isSuccess, hasMoreData, createStatusError, parseApduResponse } from '#src/apdu/apdu.response.ts';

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
  const { ins, params, data, expectResponse = false } = parseWith(apduCommandSchema, command, 'APDU command');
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
    parseWith(byteSchema, length, 'GET RESPONSE length'),
  );
}

/**
 * Checks an APDU against the allowlist, sends it, and parses the response.
 * Every APDU, including GET RESPONSE, goes through here, so nothing outside the allowlist reaches the card.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {Buffer} apdu - The encoded command APDU.
 *
 * @returns {Promise<ApduResponse>} The card's response, split into data and status word.
 * @throws {Error} If the APDU is not on the allowlist (nothing is transmitted).
 */
async function exchange(transmit: Transmit, apdu: Buffer): Promise<ApduResponse> {
  assertAllowedApdu(apdu);
  return parseApduResponse(parseWith(rawApduResponseSchema, await transmit(apdu), 'card response'));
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
  let totalBytes = response.data.length;
  let followUps = 0;
  while (hasMoreData(response)) {
    if (followUps >= MAX_CHAINED_RESPONSES) {
      throw new Error(`Card response chain exceeds ${MAX_CHAINED_RESPONSES} GET RESPONSE follow-ups`);
    }
    followUps += 1;
    // biome-ignore lint/performance/noAwaitInLoops: GET RESPONSE chaining is inherently sequential.
    response = await exchange(transmit, encodeGetResponse(response.sw2));
    chunks.push(response.data);
    totalBytes += response.data.length;
    if (totalBytes > MAX_TOTAL_RESPONSE_BYTES) {
      throw new Error(`Card response exceeds ${MAX_TOTAL_RESPONSE_BYTES} bytes`);
    }
  }
  return { ...response, data: Buffer.concat(chunks) };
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
 * @throws {Error} If the command is not on the allowlist.
 */
export async function sendCommand(transmit: Transmit, command: ApduCommand): Promise<Buffer> {
  const apdu = encodeCommand(command);
  let firstResponse: ApduResponse;
  try {
    firstResponse = await exchange(transmit, apdu);
  } finally {
    if (command.sensitive === true) {
      apdu.fill(0);
    }
  }
  const response = await collectChainedResponse(transmit, firstResponse);
  if (!isSuccess(response)) {
    throw createStatusError(command.description, response);
  }
  return response.data;
}
