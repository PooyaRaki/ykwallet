import { connectTo } from '#src/core/yubikey/yubikey-connection.ts';
import type {
  SessionWork,
  SessionAccess,
  ChoosableYubiKey,
  YubiKeyConnection,
  YubiKeyModuleDependencies,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Runs `work` on an open connection and closes it. If `work` fails, its error is thrown even if closing fails too;
 * if only closing fails, that error is thrown.
 *
 * @param {YubiKeyConnection} connection - The open connection.
 * @param {SessionAccess['allowlist']} allowlist - The only commands `work` may send.
 * @param {SessionWork<T>} work - What to do with the open card.
 *
 * @returns {Promise<T>} Whatever `work` returns.
 * @throws {Error} If `work` or closing fails.
 */
async function runThenClose<T>(
  connection: YubiKeyConnection,
  allowlist: SessionAccess['allowlist'],
  work: SessionWork<T>,
): Promise<T> {
  let result: T;
  try {
    result = await work(connection.transmitWith(allowlist));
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
  const connection = await connectTo(deps, key.readerName);
  const release = access.guard(connection.close);
  try {
    return await runThenClose(connection, access.allowlist, work);
  } finally {
    release();
  }
}
