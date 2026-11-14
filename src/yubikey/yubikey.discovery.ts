import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '#src/utils/encoding/hex.ts';
import type { Transmit } from '#src/types/apdu.types.ts';
import { readCardInfo } from '#src/yubikey/card-info.ts';
import { probeYubiKeyReaders } from '#src/yubikey/yubikey.probe.ts';
import { readSignaturePublicKey, selectOpenPgp } from '#src/openpgp/openpgp.commands.ts';
import type { KeyIdentity, PcscFactory, ReaderTiming, DiscoveredYubiKey } from '#src/types/yubikey.types.ts';

/**
 * Reads what identifies the signing key on a card: SELECT, card info, then the signature public key. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<KeyIdentity>} The card info and the signer address derived from the public key.
 * @throws {Error} If the card is not an OpenPGP YubiKey or returns malformed data.
 */
export async function readKeyIdentity(transmit: Transmit): Promise<KeyIdentity> {
  await selectOpenPgp(transmit);
  const info = await readCardInfo(transmit);
  const publicKey = await readSignaturePublicKey(transmit);
  return { info, address: publicKeyToAddress(bufferToHex(publicKey)) };
}

/**
 * Discovers every connected YubiKey, read-only: serial, firmware and signer address. Each card is read in its own
 * exclusive connection that ends with a reset; readers that cannot be read are listed as unavailable.
 *
 * @param {PcscFactory} createContext - Creates a PC/SC context.
 * @param {ReaderTiming} timing - How long to wait for readers, and how long to collect more after the first.
 *
 * @returns {Promise<DiscoveredYubiKey[]>} The YubiKeys, sorted by reader name.
 * @throws {Error} If no YubiKey with a card shows up in time.
 */
export async function discoverYubiKeys(createContext: PcscFactory, timing: ReaderTiming): Promise<DiscoveredYubiKey[]> {
  const results = await probeYubiKeyReaders(createContext, readKeyIdentity, timing);
  return results.map((result): DiscoveredYubiKey => {
    if (!result.available) {
      return result;
    }
    const { info, address } = result.value;
    return {
      available: true,
      readerName: result.readerName,
      serial: info.serial,
      firmwareVersion: info.firmwareVersion,
      address,
    };
  });
}
