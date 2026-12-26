import { READ_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { connectTo } from '#src/core/yubikey/yubikey-connection.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import type { Transmit, AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type {
  OpenCard,
  SameCardCheck,
  IdentifiedCard,
  CheckedConnection,
  YubiKeyConnection,
  YubiKeyModuleDependencies,
} from '#src/core/yubikey/yubikey.types.ts';

/**
 * Closes a connection whose user already has an error to report: a failed close adds nothing to it.
 *
 * @param {YubiKeyConnection} connection - The connection.
 */
async function closeQuietly(connection: YubiKeyConnection): Promise<void> {
  try {
    await connection.close();
  } catch {
    // The error that made the caller give up is the one to report.
  }
}

/**
 * Connects to a reader and checks which card is in it.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 * @param {string} readerName - The reader.
 * @param {SameCardCheck<I>} check - Reads who the card is and refuses another one.
 *
 * @returns {Promise<CheckedConnection<I>>} The connection and who the card is; the caller must close it.
 * @throws {Error} If the reader is gone, the connection fails, or another card is in the reader.
 */
async function connectChecked<I extends IdentifiedCard>(
  deps: YubiKeyModuleDependencies,
  readerName: string,
  check: SameCardCheck<I>,
): Promise<CheckedConnection<I>> {
  const connection = await connectTo(deps, readerName);
  try {
    return { connection, identity: await check(connection.transmitWith(READ_COMMANDS)) };
  } catch (error) {
    await closeQuietly(connection);
    throw error;
  }
}

/**
 * Opens one exclusive session to the chosen card, to hold for a whole command. The card remembers a verified PIN until
 * the session is reset or closed; nothing here ever sees the PIN.
 *
 * @param {YubiKeyModuleDependencies} deps - The PC/SC factory and reader timing.
 * @param {string} readerName - The reader of the card chosen during discovery.
 * @param {SameCardCheck<I>} check - Reads who the card is and refuses another one; it runs again after each reset.
 *
 * @returns {Promise<OpenCard<I>>} The session; the caller must await `close()`.
 * @throws {Error} If the reader is gone, the connection fails, or another card is in the reader.
 */
export async function openCardSession<I extends IdentifiedCard>(
  deps: YubiKeyModuleDependencies,
  readerName: string,
  check: SameCardCheck<I>,
): Promise<OpenCard<I>> {
  const first = await connectChecked(deps, readerName, check);
  const session: { live: CheckedConnection<I>; isClosed: boolean; resetting?: Promise<void> } = {
    live: first,
    isClosed: false,
  };

  /**
   * Takes over a connection whose card was just checked.
   *
   * @param {CheckedConnection<I>} next - The connection, now the session's to close.
   *
   * @throws {Error} If the session was closed meanwhile, so that whoever waits for the check stops.
   */
  function replaceConnection(next: CheckedConnection<I>): void {
    session.live = next;
    if (session.isClosed) {
      throw new Error(YUBIKEY_MESSAGES.gone(readerName));
    }
  }

  /**
   * Closes the connection, which resets the card, then connects again and checks the card is still the same one.
   *
   * @throws {Error} If the reader is gone, another card is in it, or the session was closed meanwhile.
   */
  async function reconnect(): Promise<void> {
    await session.live.connection.close();
    replaceConnection(await connectChecked(deps, readerName, check));
  }

  return {
    get identity(): I {
      return session.live.identity;
    },
    transmitWith:
      (allowlist: readonly AllowedCommand[]): Transmit =>
      (apdu: Buffer): Promise<Buffer> =>
        session.live.connection.transmitWith(allowlist)(apdu),
    reset: (): Promise<void> => {
      session.resetting = reconnect();
      return session.resetting;
    },
    recheck: async (): Promise<void> => {
      const { connection } = session.live;
      replaceConnection({ connection, identity: await check(connection.transmitWith(READ_COMMANDS)) });
    },
    close: async (): Promise<void> => {
      session.isClosed = true;
      try {
        // A reset under way may be about to connect again: what it opens is closed too.
        await session.resetting;
      } catch {
        // Reported by the reset.
      }
      await session.live.connection.close();
    },
  };
}
