import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { vi, expect, describe, type Mock, test as it } from 'vitest';
import { withKeySession } from '#src/core/yubikey/yubikey-session.ts';
import type { SessionGuard } from '#src/core/terminal/terminal.types.ts';
import { select, remainingListeners } from '#src/testing/pcsc-test-helpers.ts';
import { fakeSerial, fakeVersion, fakeReaderNames } from '#src/testing/faker.ts';
import type { SessionWork, SelectableYubiKey } from '#src/core/yubikey/yubikey.types.ts';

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
  it('connects exclusively to the named reader only, and resets the card once at the end', async () => {
    const other = new FakeReader(readerA, { card: fakeCard() });
    const chosen = new FakeReader(readerB, { card: fakeCard() });
    let listenersDuringWork = -1;
    const { context, session, guard } = startSession(readerB, async (transmit) => {
      listenersDuringWork = remainingListeners(context, [other, chosen]);
      expect(context.closeCount).toBe(0);
      return await select(transmit);
    });
    context.attach(other);
    context.attach(chosen);
    expect(await session).toBe('9000');
    expect(listenersDuringWork).toBe(0);
    expect(chosen.shareModes).toEqual([chosen.SCARD_SHARE_EXCLUSIVE]);
    expect(other.shareModes).toEqual([]);
    expect(() => other.emit('error', new Error('SCardGetStatusChange failed'))).not.toThrow();

    const close = guard.mock.calls[0]?.[0];
    await Promise.all([close?.(), close?.()]);
    expect(chosen.dispositions).toEqual([chosen.SCARD_RESET_CARD]);
    expect(context.closeCount).toBe(1);
    expect([other.closeCount, chosen.closeCount]).toEqual([1, 1]);
    expect(guard.mock.results[0]?.value).toHaveBeenCalledOnce();
  });

  it('propagates transmit errors, and still closes the session', async () => {
    const reader = new FakeReader(readerA);
    const { context, session } = startSession(readerA, (transmit) => transmit(hexBytes('00 CA 00 4F')));
    context.attach(reader);
    await expect(session).rejects.toThrow('Card Reader not connected');
    expect(reader.dispositions).toEqual([reader.SCARD_RESET_CARD]);
    expect(context.closeCount).toBe(1);
  });

  it('propagates errors from the card', async () => {
    const { context, session } = startSession(readerA, (transmit) => transmit(hexBytes('00 C0 00 00')));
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
    expect(reader.shareModes).toEqual([]);
    expect(context.closeCount).toBe(1);
  });

  it('times out when the chosen reader is gone', async () => {
    const { context, session } = startSession(readerB, select);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    await expect(session).rejects.toThrow(`The YubiKey in reader "${readerB}" is no longer connected`);
    expect(context.closeCount).toBe(1);
  });
});
