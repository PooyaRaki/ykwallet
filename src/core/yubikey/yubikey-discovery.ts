import type { SlotIdentity } from '#src/core/card/card.types.ts';
import type { PcscFactory } from '#src/core/pcsc/pcsc-context.types.ts';
import { probeYubiKeyReaders } from '#src/core/yubikey/yubikey-probe.ts';
import { readKeyIdentity, readSlotIdentity } from '#src/core/card/card-identity.ts';
import type {
  CardCheck,
  ReaderTiming,
  DiscoveredYubiKey,
  ReaderProbeResult,
  SelectableYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';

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
