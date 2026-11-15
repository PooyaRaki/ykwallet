import { toPrintable } from '#src/shared/text/printable.ts';
import { waitForReaders } from '#src/device/reader-wait.ts';
import { closePcscContext } from '#src/device/pcsc-context.ts';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import { errorMessage } from '#src/shared/text/error-message.ts';
import { READ_COMMANDS } from '#src/protocol/apdu/apdu.constants.ts';
import { NOT_FOUND_MESSAGE, READER_NAME_PATTERN } from '#src/device/yubikey.constants.ts';
import { createTransmit, connectExclusive, disconnectWithReset } from '#src/device/card-channel.ts';
import type { PcscReader, PcscFactory, ReaderTiming, ReaderProbeResult } from '#src/device/yubikey.types.ts';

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
      notFoundMessage: NOT_FOUND_MESSAGE,
    });
    const results: ReaderProbeResult<T>[] = [];
    for (const reader of readers) {
      // biome-ignore lint/performance/noAwaitInLoops: cards are probed one at a time on purpose.
      results.push(await probeReader(reader, probe));
    }
    return results;
  } finally {
    closePcscContext(pcsc);
  }
}
