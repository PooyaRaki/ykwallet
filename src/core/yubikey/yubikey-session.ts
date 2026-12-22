import { isAddressEqual } from 'viem';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import { waitForReaders } from '#src/core/yubikey/reader-wait.ts';
import { createTransmit } from '#src/core/yubikey/card-channel.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { PcscReader, PcscContext } from '#src/core/pcsc/pcsc.types.ts';
import type { KeyIdentity, BitcoinKeyIdentity } from '#src/core/card/card.types.ts';
import { readKeyIdentity, readSlotIdentity, readBitcoinIdentity } from '#src/core/card/card-identity.ts';
import type {
  SessionWork,
  SessionAccess,
  BitcoinYubiKey,
  AvailableYubiKey,
  ChoosableYubiKey,
  VerifiedCardWork,
  SelectableYubiKey,
  YubiKeyConnection,
  VerifiedSessionWork,
  YubiKeyModuleDependencies,
  VerifiedBitcoinSessionWork,
} from '#src/core/yubikey/yubikey.types.ts';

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
 * @param {SessionAccess['allowlist']} allowlist - The only commands the connection's transmit will send.
 *
 * @returns {Promise<YubiKeyConnection>} The connection; `close()` disconnects once, however often it is called.
 * @throws {Error} If the connection fails.
 */
async function openConnection(
  reader: PcscReader,
  pcsc: PcscContext,
  allowlist: SessionAccess['allowlist'],
): Promise<YubiKeyConnection> {
  await reader.connect();
  let closing: Promise<void> | undefined;
  return {
    transmit: createTransmit(reader, allowlist),
    close: (): Promise<void> => {
      closing ??= disconnect(reader, pcsc);
      return closing;
    },
  };
}

/**
 * Runs `work` on an open connection and closes it. If `work` fails, its error is thrown even if closing fails too;
 * if only closing fails, that error is thrown.
 *
 * @param {YubiKeyConnection} connection - The open connection.
 * @param {SessionWork<T>} work - What to do with the open card.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If `work` or closing fails.
 */
async function runThenClose<T>(connection: YubiKeyConnection, work: SessionWork<T>): Promise<T> {
  let result: T;
  try {
    result = await work(connection.transmit);
  } catch (error) {
    try {
      await connection.close();
    } catch {
      // The error of `work` is the one to report; a failed close after it adds nothing.
    }
    throw error;
  }
  await connection.close();
  return result;
}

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
    return await openConnection(reader, pcsc, allowlist);
  } catch (error) {
    pcsc.close();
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
 * @param {ChoosableYubiKey} key - The key chosen during discovery; its reader is opened.
 * @param {SessionAccess} access - The commands the session may send, and its signal guard.
 * @param {SessionWork<T>} work - What to do with the open card.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If opening, `work` or closing fails.
 */
export async function withKeySession<T>(
  deps: YubiKeyModuleDependencies,
  key: ChoosableYubiKey,
  access: SessionAccess,
  work: SessionWork<T>,
): Promise<T> {
  const connection = await connect(deps, key.readerName, access.allowlist);
  const release = access.guard(connection.close);
  try {
    return await runThenClose(connection, work);
  } finally {
    release();
  }
}

/**
 * As {@link withKeySession}, once the card in the session is checked to be the selected one, by its serial and its
 * signature slot, which may be empty: a card can be swapped in between discovery and the session.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 * @param {SelectableYubiKey} key - The card chosen during discovery.
 * @param {SessionAccess} access - The commands the session may send, and its signal guard.
 * @param {VerifiedCardWork<T>} work - What to do with the verified card and what it reports.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If the card's serial or address changed, or opening, `work` or closing fails.
 */
export async function withVerifiedCardSession<T>(
  deps: YubiKeyModuleDependencies,
  key: SelectableYubiKey,
  access: SessionAccess,
  work: VerifiedCardWork<T>,
): Promise<T> {
  return await withKeySession(deps, key, access, async (transmit: Transmit): Promise<T> => {
    const { info, address } = await readSlotIdentity(transmit);
    if (info.serial !== key.serial || address !== key.address) {
      throw new Error(YUBIKEY_MESSAGES.keyChanged(key.readerName));
    }
    return await work(transmit, info);
  });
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

/**
 * As {@link withKeySession}, once the card in the session is checked to hold the selected Bitcoin key: same serial and
 * same authentication public key as discovery listed. A card can be swapped in between discovery and the session.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 * @param {BitcoinYubiKey} key - The key chosen during discovery.
 * @param {SessionAccess} access - The commands the session may send, and its signal guard.
 * @param {VerifiedBitcoinSessionWork<T>} work - What to do with the verified card and what it reports.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If the card's serial or Bitcoin key changed, or opening, `work` or closing fails.
 */
export async function withVerifiedBitcoinKeySession<T>(
  deps: YubiKeyModuleDependencies,
  key: BitcoinYubiKey,
  access: SessionAccess,
  work: VerifiedBitcoinSessionWork<T>,
): Promise<T> {
  return await withKeySession(deps, key, access, async (transmit: Transmit): Promise<T> => {
    const identity: BitcoinKeyIdentity = await readBitcoinIdentity(transmit);
    if (identity.info.serial !== key.serial || !identity.publicKey.equals(key.publicKey)) {
      throw new Error(YUBIKEY_MESSAGES.keyChanged(key.readerName));
    }
    return await work(transmit, identity);
  });
}
