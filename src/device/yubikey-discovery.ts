import { publicKeyToAddress } from 'viem/accounts';
import { readCardInfo } from '#src/device/card-info.ts';
import { bufferToHex } from '#src/shared/encoding/hex.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import { probeYubiKeyReaders } from '#src/device/yubikey-probe.ts';
import { ApduStatusError } from '#src/protocol/apdu/apdu-response.ts';
import { DATA_OBJECT_TAG } from '#src/protocol/openpgp/card.constants.ts';
import { parseSignatureFingerprint } from '#src/protocol/openpgp/card-data.ts';
import { getData, selectOpenPgp, readSignaturePublicKey } from '#src/protocol/openpgp/openpgp-commands.ts';
import type {
  CardCheck,
  KeyIdentity,
  PcscFactory,
  ReaderTiming,
  SlotIdentity,
  DiscoveredYubiKey,
  ReaderProbeResult,
  SelectableYubiKey,
} from '#src/device/yubikey.types.ts';

/**
 * Turns one probe result into a discovered key.
 *
 * @param {ReaderProbeResult<SlotIdentity>} result - What probing one reader returned.
 *
 * @returns {DiscoveredYubiKey<SelectableYubiKey>} The card with its address (or `undefined`), or the unavailable reader.
 */
function toDiscovered(result: ReaderProbeResult<SlotIdentity>): DiscoveredYubiKey<SelectableYubiKey> {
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
}

/**
 * Reads the signature public key. The slot counts as empty only when no fingerprint was written AND the card refuses
 * the read with a status word: a key imported without a fingerprint is still a key.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 * @param {boolean} hasNoFingerprint - Whether the signature fingerprint (first 20 bytes of DO C5) is all zero.
 *
 * @returns {Promise<Buffer | undefined>} The 65-byte public key, or `undefined` for an empty slot.
 * @throws {Error} If the read fails while a fingerprint is set, or fails other than with a card status word.
 */
async function readSlotPublicKey(transmit: Transmit, hasNoFingerprint: boolean): Promise<Buffer | undefined> {
  try {
    return await readSignaturePublicKey(transmit);
  } catch (error) {
    if (hasNoFingerprint && error instanceof ApduStatusError) {
      return undefined;
    }
    throw error;
  }
}

/**
 * Reads the card and its signature slot: SELECT, card info, the fingerprints (DO 6E), then the signature public key.
 * Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<SlotIdentity>} The card info, and the signer address or `undefined` for an empty slot (an all-zero
 * fingerprint and a public key the card refuses to read).
 * @throws {Error} If the card is not an OpenPGP YubiKey or returns malformed data.
 */
export async function readSlotIdentity(transmit: Transmit): Promise<SlotIdentity> {
  await selectOpenPgp(transmit);
  const info = await readCardInfo(transmit);
  const fingerprint = parseSignatureFingerprint(await getData(transmit, DATA_OBJECT_TAG.APPLICATION_RELATED));
  const publicKey = await readSlotPublicKey(
    transmit,
    fingerprint.every((byte) => byte === 0),
  );
  return { info, address: publicKey === undefined ? undefined : publicKeyToAddress(bufferToHex(publicKey)) };
}

/**
 * Reads what identifies the signing key on a card. Read-only.
 *
 * @param {Transmit} transmit - Sends one raw APDU to the card.
 *
 * @returns {Promise<KeyIdentity>} The card info and the signer address derived from the public key.
 * @throws {Error} If the card is not an OpenPGP YubiKey, returns malformed data, or its signature slot is empty.
 */
export async function readKeyIdentity(transmit: Transmit): Promise<KeyIdentity> {
  const { info, address } = await readSlotIdentity(transmit);
  if (address === undefined) {
    throw new Error(YUBIKEY_MESSAGES.emptySlot);
  }
  return { info, address };
}

/**
 * Discovers every connected YubiKey for setup, read-only: cards with an empty signature slot are listed with
 * `address: undefined`. Each card is read in its own exclusive connection that ends with a reset.
 *
 * @param {PcscFactory} createContext - Creates a PC/SC context.
 * @param {ReaderTiming} timing - How long to wait for readers, and how long to collect more after the first.
 *
 * @returns {Promise<DiscoveredYubiKey<SelectableYubiKey>[]>} The YubiKeys, sorted by reader name.
 * @throws {Error} If no YubiKey with a card shows up in time.
 */
export async function discoverSetupCandidates(
  createContext: PcscFactory,
  timing: ReaderTiming,
): Promise<DiscoveredYubiKey<SelectableYubiKey>[]> {
  const results = await probeYubiKeyReaders(createContext, readSlotIdentity, timing);
  return results.map(toDiscovered);
}

/**
 * Discovers every connected YubiKey, read-only: serial, firmware and signer address. Each card is read in its own
 * exclusive connection that ends with a reset; readers that cannot be read, and cards that `check` refuses, are listed
 * as unavailable.
 *
 * @param {PcscFactory} createContext - Creates a PC/SC context.
 * @param {ReaderTiming} timing - How long to wait for readers, and how long to collect more after the first.
 * @param {CardCheck} check - Refuses a card that was read (the card policy); a refused card is marked `refused`.
 *
 * @returns {Promise<DiscoveredYubiKey[]>} The YubiKeys, sorted by reader name.
 * @throws {Error} If no YubiKey with a card shows up in time.
 */
export async function discoverYubiKeys(
  createContext: PcscFactory,
  timing: ReaderTiming,
  check: CardCheck,
): Promise<DiscoveredYubiKey[]> {
  const results = await probeYubiKeyReaders(createContext, readKeyIdentity, timing);
  return results.map((result): DiscoveredYubiKey => {
    if (!result.available) {
      return result;
    }
    const { info, address } = result.value;
    const refusal = check(info);
    if (refusal !== undefined) {
      return { available: false, readerName: result.readerName, reason: refusal, refused: true };
    }
    return {
      available: true,
      readerName: result.readerName,
      serial: info.serial,
      firmwareVersion: info.firmwareVersion,
      address,
    };
  });
}
