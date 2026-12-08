import type { PcscReader } from '#src/core/pcsc/pcsc.types.ts';
import { assertAllowedApdu } from '#src/core/apdu/apdu-allowlist.ts';
import type { Transmit, AllowedCommand } from '#src/core/apdu/apdu.types.ts';

/**
 * Creates the transmit function of a connected card. Every APDU is checked against `allowlist` before it reaches PC/SC.
 *
 * @param {PcscReader} reader - The connected reader.
 * @param {readonly AllowedCommand[]} allowlist - The commands this session may send.
 *
 * @returns {Transmit} Sends one raw APDU and resolves with the raw response; rejects on a PC/SC error, or when the APDU
 * is not on the allowlist (nothing is transmitted then).
 */
export function createTransmit(reader: PcscReader, allowlist: readonly AllowedCommand[]): Transmit {
  return async (apdu: Buffer): Promise<Buffer> => {
    assertAllowedApdu(apdu, allowlist);
    return await reader.transmit(apdu);
  };
}
