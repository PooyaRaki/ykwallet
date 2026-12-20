import type { Hex } from 'viem';
import { toPrintable } from '#src/shared/text/printable.ts';
import type { CardInfo } from '#src/core/card/card.types.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { READ_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { waitForReaders } from '#src/core/yubikey/reader-wait.ts';
import { createTransmit } from '#src/core/yubikey/card-channel.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { BitcoinNetwork } from '#src/shared/bitcoin/bitcoin.types.ts';
import type { PcscReader, PcscFactory } from '#src/core/pcsc/pcsc.types.ts';
import { READER_NAME_PATTERN } from '#src/core/yubikey/yubikey.constants.ts';
import { readKeyIdentity, readSlotIdentity, readBitcoinIdentity } from '#src/core/card/card-identity.ts';
import type {
  CardCheck,
  ReaderTiming,
  BitcoinYubiKey,
  DiscoveredYubiKey,
  ReaderProbeResult,
  SelectableYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Checks whether a PC/SC reader belongs to a YubiKey.
 *
 * @param {PcscReader} reader - The announced reader.
 *
 * @returns {boolean} `true` when the reader name matches a YubiKey.
 */
function isYubiKeyReader(reader: PcscReader): boolean {
  return READER_NAME_PATTERN.test(reader.name);
}

/**
 * Turns a failure into a one-line, printable reason (PC/SC and card errors are untrusted text).
 *
 * @param {unknown} error - Whatever the probe threw.
 *
 * @returns {string} The first line of the message, made printable.
 */
function describeFailure(error: unknown): string {
  const message = errorMessage(error);
  return toPrintable(message.split('\n', 1)[0] ?? message);
}

/**
 * Connects exclusively to one reader, runs the probe and disconnects with a reset, whatever happens.
 *
 * @param {PcscReader} reader - The reader to probe.
 * @param {(transmit: Transmit) => Promise<T>} probe - Read-only card exchange.
 *
 * @returns {Promise<ReaderProbeResult<T>>} The probe's value, or why the reader is unavailable. Never rejects.
 */
async function probeReader<T>(
  reader: PcscReader,
  probe: (transmit: Transmit) => Promise<T>,
): Promise<ReaderProbeResult<T>> {
  const readerName = reader.name;
  try {
    await reader.connect();
    let value: T;
    try {
      value = await probe(createTransmit(reader, READ_COMMANDS));
    } finally {
      await reader.disconnect();
    }
    return { readerName, available: true, value };
  } catch (error) {
    return { readerName, available: false, reason: describeFailure(error) };
  }
}

/**
 * Describes a card that was read as a key the user can choose.
 *
 * @param {string} readerName - The reader the card is in.
 * @param {CardInfo} info - What the card reported.
 * @param {A} address - The signer address, or `undefined` for an empty signature slot.
 *
 * @returns {SelectableYubiKey & { readonly address: A }} The key, with the address as given.
 */
function toSelectable<A extends Hex | undefined>(
  readerName: string,
  info: CardInfo,
  address: A,
): SelectableYubiKey & { readonly address: A } {
  return { available: true, readerName, serial: info.serial, firmwareVersion: info.firmwareVersion, address };
}

/**
 * Finds every YubiKey reader with a card and runs a read-only probe on each, one at a time, each in its own
 * exclusive connection that ends with a card reset. Readers that cannot be used are reported, not fatal.
 *
 * @param {PcscFactory} createContext - Creates a PC/SC context.
 * @param {(transmit: Transmit) => Promise<T>} probe - Read-only card exchange run on each reader.
 * @param {ReaderTiming} timing - How long to wait for readers, and how long to collect more after the first.
 *
 * @returns {Promise<ReaderProbeResult<T>[]>} One result per reader, sorted by reader name.
 * @throws {Error} If no YubiKey with a card shows up in time, or PC/SC fails while waiting.
 */
export async function probeYubiKeyReaders<T>(
  createContext: PcscFactory,
  probe: (transmit: Transmit) => Promise<T>,
  timing: ReaderTiming,
): Promise<ReaderProbeResult<T>[]> {
  const pcsc = createContext();
  try {
    const readers = await waitForReaders(pcsc, {
      accept: isYubiKeyReader,
      timing,
      notFoundMessage: YUBIKEY_MESSAGES.notFound,
    });
    const results: ReaderProbeResult<T>[] = [];
    for (const reader of readers) {
      results.push(await probeReader(reader, probe));
    }
    return results;
  } finally {
    pcsc.close();
  }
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
  return results.map((result) =>
    result.available ? toSelectable(result.readerName, result.value.info, result.value.address) : result,
  );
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
    return toSelectable(result.readerName, info, address);
  });
}

/**
 * Discovers every connected YubiKey with a Bitcoin key, read-only: serial, firmware, the authentication public key and
 * its native SegWit address. Each card is read in its own exclusive connection that ends with a reset; readers that
 * cannot be read, cards without a Bitcoin key, and cards that `check` refuses are listed as unavailable.
 *
 * @param {PcscFactory} createContext - Creates a PC/SC context.
 * @param {ReaderTiming} timing - How long to wait for readers, and how long to collect more after the first.
 * @param {CardCheck} check - Refuses a card that was read (the Bitcoin card policy); a refused card is marked `refused`.
 * @param {BitcoinNetwork} network - The network whose address labels each key.
 *
 * @returns {Promise<DiscoveredYubiKey<BitcoinYubiKey>[]>} The YubiKeys, sorted by reader name.
 * @throws {Error} If no YubiKey with a card shows up in time.
 */
export async function discoverBitcoinKeys(
  createContext: PcscFactory,
  timing: ReaderTiming,
  check: CardCheck,
  network: BitcoinNetwork,
): Promise<DiscoveredYubiKey<BitcoinYubiKey>[]> {
  const results = await probeYubiKeyReaders(createContext, readBitcoinIdentity, timing);
  return results.map((result): DiscoveredYubiKey<BitcoinYubiKey> => {
    if (!result.available) {
      return result;
    }
    const { readerName } = result;
    const { info, publicKey } = result.value;
    const refusal = check(info);
    if (refusal !== undefined) {
      return { available: false, readerName, reason: refusal, refused: true };
    }
    const { serial, firmwareVersion } = info;
    return {
      available: true,
      readerName,
      serial,
      firmwareVersion,
      address: p2wpkhAddress(publicKey, network),
      publicKey,
    };
  });
}
