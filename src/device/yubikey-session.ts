import { waitForReaders } from '#src/device/reader-wait.ts';
import { closePcscContext } from '#src/device/pcsc-context.ts';
import { YUBIKEY_MESSAGES } from '#src/device/yubikey.messages.ts';
import type { AllowedCommand } from '#src/protocol/apdu/apdu.types.ts';
import { createTransmit, connectExclusive, disconnectWithReset } from '#src/device/card-channel.ts';
import type {
  PcscReader,
  PcscFactory,
  ReaderTiming,
  SessionOptions,
  YubiKeyConnection,
} from '#src/device/yubikey.types.ts';

/**
 * Opens one exclusive session to the card in the named reader, for the whole signing flow.
 *
 * @param {PcscFactory} createContext - Creates a PC/SC context.
 * @param {string} readerName - The reader chosen during discovery.
 * @param {ReaderTiming} timing - How long to wait for the reader (the settle delay is not used).
 * @param {readonly AllowedCommand[]} allowlist - The only commands the session's transmit will send.
 *
 * @returns {Promise<YubiKeyConnection>} The connection; the caller must await `close()` in `finally`.
 * @throws {Error} If the reader does not show up with a card in time, or the connection fails.
 */
export async function openYubiKeySession(
  createContext: PcscFactory,
  readerName: string,
  timing: ReaderTiming,
  allowlist: readonly AllowedCommand[],
): Promise<YubiKeyConnection> {
  const goneMessage = YUBIKEY_MESSAGES.gone(readerName);
  const pcsc = createContext();
  try {
    const [reader] = await waitForReaders(pcsc, {
      accept: (candidate: PcscReader) => candidate.name === readerName,
      timing: { timeoutMs: timing.timeoutMs, settleMs: 0 },
      notFoundMessage: goneMessage,
    });
    if (reader === undefined) {
      throw new Error(goneMessage);
    }
    const protocol = await connectExclusive(reader);
    let closing: Promise<void> | undefined;
    return {
      readerName,
      transmit: createTransmit(reader, protocol, allowlist),
      close: (): Promise<void> => {
        closing ??= disconnectWithReset(reader).finally(() => closePcscContext(pcsc));
        return closing;
      },
    };
  } catch (error) {
    closePcscContext(pcsc);
    throw error;
  }
}

/**
 * Runs `work` in one exclusive session to the named reader and always closes it (disconnect with reset, release
 * the context). The guard is installed as soon as the session is open and released after it is closed. If `work`
 * fails, its error is reported even if closing fails too; if only closing fails, that error is thrown.
 *
 * @param {SessionOptions} session - The PC/SC factory, reader name, timing, allowlist and signal guard.
 * @param {(connection: YubiKeyConnection) => Promise<T>} work - What to do with the open card.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If opening, `work` or closing fails.
 */
export async function withYubiKeySession<T>(
  session: SessionOptions,
  work: (connection: YubiKeyConnection) => Promise<T>,
): Promise<T> {
  const connection = await openYubiKeySession(
    session.createContext,
    session.readerName,
    session.timing,
    session.allowlist,
  );
  const release = session.guard(connection.close);
  try {
    let result: T;
    try {
      result = await work(connection);
    } catch (error) {
      await connection.close().catch(() => undefined);
      throw error;
    }
    await connection.close();
    return result;
  } finally {
    release();
  }
}
