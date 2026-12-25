import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import type { FakeCard } from '#src/testing/testing.types.ts';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { vi, expect, describe, type Mock, test as it } from 'vitest';
import { fakeScalar, fakeBitcoinNetwork } from '#src/testing/faker.ts';
import type { BitcoinYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import type { SessionGuard } from '#src/core/terminal/terminal.types.ts';
import { BITCOIN_SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { select, remainingListeners } from '#src/testing/pcsc-test-helpers.ts';
import { fakeSerial, fakeVersion, fakeReaderNames } from '#src/testing/faker.ts';
import type { SessionWork, SelectableYubiKey } from '#src/core/yubikey/yubikey.types.ts';
import { withKeySession, withVerifiedBitcoinKeySession } from '#src/core/yubikey/yubikey-session.ts';

const timing = { timeoutMs: 60, settleMs: 10 } as const;
/** Two YubiKey reader names; readerA sorts before readerB. */
const [readerA = '', readerB = ''] = fakeReaderNames(2);

/**
 * Runs `work` in a session to the key in `readerName`, over a fake context whose readers the caller attaches.
 *
 * @param {string} readerName - The reader of the chosen key.
 * @param {SessionWork<T>} work - What to do with the open card.
 *
 * @returns {{ context: FakeContext; session: Promise<T>; guard: Mock<SessionGuard> }} The context to attach
 * readers to, the session, and the guard it installs.
 */
function startSession<T>(
  readerName: string,
  work: SessionWork<T>,
): { context: FakeContext; session: Promise<T>; guard: Mock<SessionGuard> } {
  const context = new FakeContext();
  const release = vi.fn();
  const guard = vi.fn<SessionGuard>(() => release);
  const key: SelectableYubiKey = {
    available: true,
    readerName,
    serial: fakeSerial(),
    firmwareVersion: fakeVersion(),
    address: undefined,
  };
  const deps = { createPcscContext: (): FakeContext => context, timing };
  const session = withKeySession(deps, key, { allowlist: SIGN_COMMANDS, guard }, work);
  return { context, session, guard };
}

describe('withKeySession', () => {
  it('connects exclusively to the named reader only', async () => {
    const other = new FakeReader(readerA, { card: fakeCard() });
    const chosen = new FakeReader(readerB, { card: fakeCard() });
    let listenersDuringWork = -1;
    const { context, session } = startSession(readerB, async (transmit) => {
      listenersDuringWork = remainingListeners(context, [other, chosen]);
      expect(context.closeCount).toBe(0);
      return await select(transmit);
    });
    context.attach(other);
    context.attach(chosen);
    expect(await session).toBe('9000');
    expect(listenersDuringWork).toBe(0);
    expect([other.connectCount, chosen.connectCount]).toStrictEqual([0, 1]);
    expect(() => other.emit('error', new Error('SCardGetStatusChange failed'))).not.toThrow();
  });

  it('resets the card once at the end, however often the session is closed', async () => {
    const chosen = new FakeReader(readerB, { card: fakeCard() });
    const { context, session, guard } = startSession(readerB, select);
    context.attach(chosen);
    await session;
    const close = guard.mock.calls[0]?.[0];
    await Promise.all([close?.(), close?.()]);
    expect(chosen.disconnectCount).toBe(1);
    expect(context.closeCount).toBe(1);
    expect(guard.mock.results[0]?.value).toHaveBeenCalledTimes(1);
  });

  it('propagates transmit errors, and still closes the session', async () => {
    const reader = new FakeReader(readerA);
    const { context, session } = startSession(readerA, (transmit) => transmit(hexBytes('00 CA 00 4F')));
    context.attach(reader);
    await expect(session).rejects.toThrow('Card Reader not connected');
    expect(reader.disconnectCount).toBe(1);
    expect(context.closeCount).toBe(1);
  });

  it('propagates errors from the card', async () => {
    const { context, session } = startSession(readerA, async (transmit) => {
      await select(transmit);
      return await transmit(hexBytes('00 C0 00 00'));
    });
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    await expect(session).rejects.toThrow('unexpected 00C00000');
  });
});

describe('withKeySession failures', () => {
  it('releases the context and rejects when the disconnect fails', async () => {
    const { context, session } = startSession(readerA, select);
    context.attach(new FakeReader(readerA, { card: fakeCard(), disconnectError: new Error('reset failed') }));
    await expect(session).rejects.toThrow('reset failed');
    expect(context.closeCount).toBe(1);
  });

  it('reports the error of the work when the disconnect fails too', async () => {
    const { context, session } = startSession(readerA, () => Promise.reject(new Error('work failed')));
    context.attach(new FakeReader(readerA, { card: fakeCard(), disconnectError: new Error('reset failed') }));
    await expect(session).rejects.toThrow('work failed');
  });

  it('releases the context when the connect fails, before any guard is installed', async () => {
    const { context, session, guard } = startSession(readerA, select);
    context.attach(new FakeReader(readerA, { connectError: new Error('Sharing violation') }));
    await expect(session).rejects.toThrow('Sharing violation');
    expect(context.closeCount).toBe(1);
    expect(guard).not.toHaveBeenCalled();
  });

  it('fails when the card is removed while connecting', async () => {
    const reader = new FakeReader(readerA, { card: fakeCard() });
    const { context, session } = startSession(readerA, select);
    context.attach(reader);
    reader.setCardPresent(false);
    await expect(session).rejects.toThrow(`The YubiKey in reader "${readerA}" is no longer connected`);
    expect(reader.connectCount).toBe(0);
    expect(context.closeCount).toBe(1);
  });

  it('times out when the chosen reader is gone', async () => {
    const { context, session } = startSession(readerB, select);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    await expect(session).rejects.toThrow(`The YubiKey in reader "${readerB}" is no longer connected`);
    expect(context.closeCount).toBe(1);
  });
});

/**
 * The Bitcoin key discovery would list for a card.
 *
 * @param {FakeCard} card - The card discovery read.
 * @param {string} readerName - Its reader.
 *
 * @returns {BitcoinYubiKey} The listed key.
 */
function listedBitcoinKey(card: FakeCard, readerName: string): BitcoinYubiKey {
  return {
    available: true,
    readerName,
    serial: card.serial,
    firmwareVersion: { major: 5, minor: 7, patch: 2 },
    address: p2wpkhAddress(card.bitcoinPublicKey, fakeBitcoinNetwork()),
    publicKey: card.bitcoinPublicKey,
  };
}

/**
 * Opens a verified Bitcoin session to `listed` over a reader holding `inReader`, recording whether the work ran.
 *
 * @param {BitcoinYubiKey} listed - The key discovery listed.
 * @param {FakeCard} inReader - The card actually in the reader when the session opens.
 *
 * @returns {Promise<{ session: Promise<string>; ran: () => boolean }>} The session and whether its work ran.
 */
function startBitcoinSession(
  listed: BitcoinYubiKey,
  inReader: FakeCard,
): { session: Promise<string>; ran: () => boolean } {
  const context = new FakeContext();
  let didRun = false;
  const deps = { createPcscContext: (): FakeContext => context, timing };
  const session = withVerifiedBitcoinKeySession(
    deps,
    listed,
    { allowlist: BITCOIN_SIGN_COMMANDS, guard: () => (): void => undefined },
    (_transmit, identity) => {
      didRun = true;
      return Promise.resolve(identity.info.serial);
    },
  );
  context.attach(new FakeReader(listed.readerName, { card: inReader }));
  return { session, ran: (): boolean => didRun };
}

describe('withVerifiedBitcoinKeySession', () => {
  it('runs the work when the card is the listed one', async () => {
    const card = fakeCard();
    const { session, ran } = startBitcoinSession(listedBitcoinKey(card, readerA), card);

    expect(await session).toBe(card.serial);
    expect(ran()).toBe(true);
  });

  it('refuses a bitcoin session when the auth key changed', async () => {
    const listed = fakeCard();
    const swapped = fakeCard({ serial: listed.serial });
    const { session, ran } = startBitcoinSession(listedBitcoinKey(listed, readerA), swapped);

    await expect(session).rejects.toThrow(YUBIKEY_MESSAGES.keyChanged(readerA));
    expect(ran()).toBe(false);
  });

  it('refuses a bitcoin session when the serial changed', async () => {
    const authPrivateKey = fakeScalar();
    const listed = fakeCard({ authPrivateKey });
    const swapped = fakeCard({ authPrivateKey });
    const { session, ran } = startBitcoinSession(listedBitcoinKey(listed, readerA), swapped);

    await expect(session).rejects.toThrow(YUBIKEY_MESSAGES.keyChanged(readerA));
    expect(ran()).toBe(false);
  });
});
