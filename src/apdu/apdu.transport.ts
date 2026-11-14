import { concatBytes } from '../utils/bytes.ts';
import { parseWith } from '../utils/validation.ts';
import type { Transmit, ApduCommand, ApduResponse } from '../types/apdu.types.ts';
import { CLA, LE_MAX, INS_GET_RESPONSE, GET_RESPONSE_PARAMS } from './apdu.constants.ts';
import { byteSchema, apduCommandSchema, rawApduResponseSchema } from './apdu.schemas.ts';
import { isSuccess, hasMoreData, createStatusError, parseApduResponse } from './apdu.response.ts';

/**
 * Encodes a short-form command APDU: CLA INS P1 P2 Lc data [Le].
 *
 * @param command - Command to encode.
 * @returns The encoded APDU.
 */
function encodeCommand(command: ApduCommand): Buffer {
  const { ins, params, data, expectResponse = false } = parseWith(apduCommandSchema, command, 'APDU command');
  const expectedLength = expectResponse ? Buffer.from([LE_MAX]) : Buffer.alloc(0);
  return concatBytes(CLA, ins, ...params, data.length, data, expectedLength);
}

/**
 * Encodes a GET RESPONSE APDU.
 *
 * @param length - Number of bytes to fetch (SW2 of the preceding 61xx response).
 * @returns The encoded APDU.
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
 * Sends an APDU and parses the response.
 *
 * @param transmit - Card transport.
 * @param apdu - Encoded APDU.
 * @returns The parsed response.
 */
async function exchange(transmit: Transmit, apdu: Buffer): Promise<ApduResponse> {
  return parseApduResponse(parseWith(rawApduResponseSchema, await transmit(apdu), 'card response'));
}

/**
 * Follows 61xx chaining by issuing GET RESPONSE until the card has no more data.
 *
 * @param transmit - Card transport.
 * @param firstResponse - Response to the original command.
 * @returns The final response, with the data of every chunk concatenated.
 */
async function collectChainedResponse(transmit: Transmit, firstResponse: ApduResponse): Promise<ApduResponse> {
  let response = firstResponse;
  const chunks = [response.data];
  while (hasMoreData(response)) {
    // biome-ignore lint/performance/noAwaitInLoops: GET RESPONSE chaining is inherently sequential.
    response = await exchange(transmit, encodeGetResponse(response.sw2));
    chunks.push(response.data);
  }
  return { ...response, data: Buffer.concat(chunks) };
}

/**
 * Sends a short APDU, follows 61xx GET RESPONSE chaining, and checks the final status word.
 *
 * @param transmit - Card transport.
 * @param command - Command to send.
 * @returns The complete response data.
 * @throws If the card returns any status other than 9000.
 */
export async function sendCommand(transmit: Transmit, command: ApduCommand): Promise<Buffer> {
  const firstResponse = await exchange(transmit, encodeCommand(command));
  const response = await collectChainedResponse(transmit, firstResponse);
  if (!isSuccess(response)) {
    throw createStatusError(command.description, response);
  }
  return response.data;
}
