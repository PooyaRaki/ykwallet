import { hexBytes } from '#src/testing/hex-bytes.ts';
import type { Recorded } from '#src/testing/testing.types.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';

/**
 * Builds a transmit that answers every APDU with the same response.
 *
 * @param {string} response - The raw response, as spaced hex.
 *
 * @returns {Recorded} The transmit function, the APDUs it received, and copies taken on receipt.
 */
export function answering(response: string): Recorded {
  const live: Buffer[] = [];
  const copies: Buffer[] = [];
  /**
   * Records the APDU (and a copy of it, to compare after zeroing) and answers.
   *
   * @param {Buffer} apdu - The command APDU.
   *
   * @returns {Promise<Buffer>} The fixed response.
   */
  const transmit: Transmit = (apdu: Buffer): Promise<Buffer> => {
    live.push(apdu);
    copies.push(Buffer.from(apdu));
    return Promise.resolve(hexBytes(response));
  };
  return { transmit, live, copies };
}
