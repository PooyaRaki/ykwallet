import type { PcscReader } from '#src/device/yubikey.types.ts';
import { MAX_RESPONSE_LENGTH } from '#src/device/yubikey.constants.ts';
import { assertAllowedApdu } from '#src/protocol/apdu/apdu-allowlist.ts';
import type { Transmit, AllowedCommand } from '#src/protocol/apdu/apdu.types.ts';

/**
 * Connects to the card in a reader with exclusive access.
 *
 * @param {PcscReader} reader - The reader holding the card.
 *
 * @returns {Promise<number>} The negotiated PC/SC protocol.
 * @throws {Error} If PC/SC refuses the connection (e.g. another process holds the card).
 */
export function connectExclusive(reader: PcscReader): Promise<number> {
  return new Promise((resolve, reject) => {
    // biome-ignore lint/style/useNamingConvention: option name is defined by @pokusew/pcsclite.
    reader.connect({ share_mode: reader.SCARD_SHARE_EXCLUSIVE }, (error, protocol) => {
      if (error) {
        reject(error);
      } else {
        resolve(protocol);
      }
    });
  });
}

/**
 * Disconnects from the card, resetting it so any PIN verification is dropped.
 *
 * @param {PcscReader} reader - The connected reader.
 *
 * @throws {Error} If PC/SC fails to disconnect.
 */
export function disconnectWithReset(reader: PcscReader): Promise<void> {
  return new Promise((resolve, reject) => {
    reader.disconnect(reader.SCARD_RESET_CARD, (error) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Creates a promise-based transmit function for a connected card. Every APDU is checked against `allowlist` before
 * it reaches PC/SC.
 *
 * @param {PcscReader} reader - The connected reader.
 * @param {number} protocol - The protocol returned by {@link connectExclusive}.
 * @param {readonly AllowedCommand[]} allowlist - The commands this session may send.
 *
 * @returns {Transmit} Sends one raw APDU and resolves with the raw response; rejects on a PC/SC error or when the APDU is not on the allowlist (nothing is transmitted).
 */
export function createTransmit(reader: PcscReader, protocol: number, allowlist: readonly AllowedCommand[]): Transmit {
  return (apdu: Buffer): Promise<Buffer> =>
    new Promise((resolve, reject) => {
      assertAllowedApdu(apdu, allowlist);
      reader.transmit(apdu, MAX_RESPONSE_LENGTH, protocol, (error, response) => {
        if (error) {
          reject(error);
        } else {
          resolve(response);
        }
      });
    });
}
