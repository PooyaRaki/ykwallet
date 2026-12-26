import { waitForReaders } from '#src/core/yubikey/reader-wait.ts';
import { createTransmit } from '#src/core/yubikey/card-channel.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { PcscReader, PcscContext } from '#src/core/pcsc/pcsc.types.ts';
import type { Transmit, AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type { YubiKeyConnection, YubiKeyModuleDependencies } from '#src/core/yubikey/yubikey.types.ts';

/**
 * Disconnects from the card, then releases the PC/SC context, also when disconnecting fails.
 *
 * @param {PcscReader} reader - The reader holding the card.
 * @param {PcscContext} pcsc - The PC/SC context to release.
 *
 * @throws {Error} If disconnecting fails.
 */
async function disconnect(reader: PcscReader, pcsc: PcscContext): Promise<void> {
  try {
    await reader.disconnect();
  } finally {
    pcsc.close();
  }
}

/**
 * Connects to the card in a reader found with a card.
 *
 * @param {PcscReader} reader - The reader holding the card.
 * @param {PcscContext} pcsc - The PC/SC context, released when the connection closes.
 *
 * @returns {Promise<YubiKeyConnection>} The connection; `close()` disconnects once, however often it is called.
 * @throws {Error} If the connection fails.
 */
async function openConnection(reader: PcscReader, pcsc: PcscContext): Promise<YubiKeyConnection> {
  await reader.connect();
  let closing: Promise<void> | undefined;
  return {
    transmitWith: (allowlist: readonly AllowedCommand[]): Transmit => createTransmit(reader, allowlist),
    close: (): Promise<void> => {
      closing ??= disconnect(reader, pcsc);
      return closing;
    },
  };
}

/**
 * Opens one exclusive connection to the card in the named reader.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 * @param {string} readerName - The reader chosen during discovery.
 *
 * @returns {Promise<YubiKeyConnection>} The connection; the caller must await `close()`.
 * @throws {Error} If the reader does not show up with a card in time, or the connection fails.
 */
export async function connectTo(deps: YubiKeyModuleDependencies, readerName: string): Promise<YubiKeyConnection> {
  const goneMessage = YUBIKEY_MESSAGES.gone(readerName);
  const pcsc = deps.createPcscContext();
  try {
    const [reader] = await waitForReaders(pcsc, {
      accept: (candidate: PcscReader): boolean => candidate.name === readerName,
      timing: deps.timing,
      notFoundMessage: goneMessage,
    });
    if (reader === undefined) {
      throw new Error(goneMessage);
    }
    return await openConnection(reader, pcsc);
  } catch (error) {
    pcsc.close();
    throw error;
  }
}
