import { publicKeyToAddress } from 'viem/accounts';
import { bufferToHex } from '../utils/hex.ts';
import type { Transmit } from '../types/apdu.types.ts';
import { readCardInfo } from '../openpgp/card-info.ts';
import { probeYubiKeyReaders } from './yubikey.connection.ts';
import { readSignaturePublicKey, selectOpenPgp } from '../openpgp/openpgp.commands.ts';
import type { KeyIdentity, PcscFactory, ReaderTiming, DiscoveredYubiKey } from '../types/yubikey.types.ts';

/**
 * Reads what identifies the signing key on a card: SELECT, card info, then the signature public key. Read-only.
 *
 * @param transmit - Card transport.
 * @returns The card info and the address of the signature key.
 * @throws If the card is not an OpenPGP YubiKey or returns malformed data.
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
 * @param createContext - Creates the PC/SC context.
 * @param timing - Reader wait timings.
 * @returns The YubiKeys, sorted by reader name.
 * @throws If no YubiKey with a card shows up in time.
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
