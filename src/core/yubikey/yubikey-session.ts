import { isAddressEqual } from 'viem';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { PcscReader } from '#src/core/pcsc/pcsc.types.ts';
import type { KeyIdentity } from '#src/core/card/card.types.ts';
import { readKeyIdentity } from '#src/core/card/card-identity.ts';
import { waitForReaders } from '#src/core/yubikey/reader-wait.ts';
import { closePcscContext } from '#src/core/yubikey/pcsc-context.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { createTransmit, connectExclusive, disconnectWithReset } from '#src/core/yubikey/card-channel.ts';
import type {
  SessionWork,
  SessionAccess,
  AvailableYubiKey,
  SelectableYubiKey,
  YubiKeyConnection,
  VerifiedSessionWork,
  YubiKeyModuleDependencies,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Opens one exclusive connection to the card in the named reader.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing (the settle delay is not used).
 * @param {string} readerName - The reader chosen during discovery.
 * @param {SessionAccess['allowlist']} allowlist - The only commands the connection's transmit will send.
 *
 * @returns {Promise<YubiKeyConnection>} The connection; the caller must await `close()`.
 * @throws {Error} If the reader does not show up with a card in time, or the connection fails.
 */
async function connect(
  deps: YubiKeyModuleDependencies,
  readerName: string,
  allowlist: SessionAccess['allowlist'],
): Promise<YubiKeyConnection> {
  const goneMessage = YUBIKEY_MESSAGES.gone(readerName);
  const pcsc = deps.createPcscContext();
  try {
    const [reader] = await waitForReaders(pcsc, {
      accept: (candidate: PcscReader): boolean => candidate.name === readerName,
      timing: { timeoutMs: deps.timing.timeoutMs, settleMs: 0 },
      notFoundMessage: goneMessage,
    });
    if (reader === undefined) {
      throw new Error(goneMessage);
    }
    const protocol = await connectExclusive(reader);
    let closing: Promise<void> | undefined;
    return {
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
 * Runs `work` in one exclusive session to the selected key, and always closes it: the card is reset (dropping any PIN
 * verification) and PC/SC released. The access guard is installed as soon as the session is open and released after
 * it is closed. If `work` fails, its error is reported even if closing fails too; if only closing fails, that error is
 * thrown.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 * @param {SelectableYubiKey} key - The key chosen during discovery; its reader is opened.
 * @param {SessionAccess} access - The commands the session may send, and its signal guard.
 * @param {SessionWork<T>} work - What to do with the open card.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If opening, `work` or closing fails.
 */
export async function withKeySession<T>(
  deps: YubiKeyModuleDependencies,
  key: SelectableYubiKey,
  access: SessionAccess,
  work: SessionWork<T>,
): Promise<T> {
  const connection = await connect(deps, key.readerName, access.allowlist);
  const release = access.guard(connection.close);
  try {
    let result: T;
    try {
      result = await work(connection.transmit);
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

/**
 * As {@link withKeySession}, once the card in the session is checked to be the selected key: a card can be swapped in
 * between discovery and the session.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 * @param {AvailableYubiKey} key - The key chosen during discovery.
 * @param {SessionAccess} access - The commands the session may send, and its signal guard.
 * @param {VerifiedSessionWork<T>} work - What to do with the verified card and what it reports.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If the card's serial or address changed, or opening, `work` or closing fails.
 */
export async function withVerifiedKeySession<T>(
  deps: YubiKeyModuleDependencies,
  key: AvailableYubiKey,
  access: SessionAccess,
  work: VerifiedSessionWork<T>,
): Promise<T> {
  return await withKeySession(deps, key, access, async (transmit: Transmit): Promise<T> => {
    const identity: KeyIdentity = await readKeyIdentity(transmit);
    if (identity.info.serial !== key.serial || !isAddressEqual(identity.address, key.address)) {
      throw new Error(YUBIKEY_MESSAGES.keyChanged(key.readerName));
    }
    return await work(transmit, identity);
  });
}
