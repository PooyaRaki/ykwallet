import { toPrintable } from '#src/shared/text/printable.ts';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { READ_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { waitForReaders } from '#src/core/yubikey/reader-wait.ts';
import { closePcscContext } from '#src/core/yubikey/pcsc-context.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { READER_NAME_PATTERN } from '#src/core/yubikey/yubikey.constants.ts';
import type { PcscReader, PcscFactory } from '#src/core/pcsc/pcsc-context.types.ts';
import type { ReaderTiming, ReaderProbeResult } from '#src/core/yubikey/yubikey.types.ts';
import { createTransmit, connectExclusive, disconnectWithReset } from '#src/core/yubikey/card-channel.ts';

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
    const protocol = await connectExclusive(reader);
    let value: T;
    try {
      value = await probe(createTransmit(reader, protocol, READ_COMMANDS));
    } finally {
      await disconnectWithReset(reader);
    }
    return { readerName, available: true, value };
  } catch (error) {
    return { readerName, available: false, reason: describeFailure(error) };
  }
}

/**
 * Finds every YubiKey reader with a card and runs a read-only probe on each, one at a time, each in its own
 * exclusive connection that ends with SCARD_RESET_CARD. Readers that cannot be used are reported, not fatal.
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
    closePcscContext(pcsc);
  }
}
