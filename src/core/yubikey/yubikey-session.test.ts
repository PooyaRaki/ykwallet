import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeContext } from '#src/testing/fake-context.ts';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { openYubiKeySession } from '#src/core/yubikey/yubikey-session.ts';
import { select, remainingListeners } from '#src/testing/pcsc-test-helpers.ts';

const timing = { timeoutMs: 60, settleMs: 10 } as const;
/** Two YubiKey reader names; readerA sorts before readerB. */
const [readerA = '', readerB = ''] = fakeReaderNames(2);

describe('openYubiKeySession', () => {
  it('connects exclusively to the named reader only', async () => {
    const context = new FakeContext();
    const other = new FakeReader(readerA, { card: fakeCard() });
    const chosen = new FakeReader(readerB, { card: fakeCard() });
    const pending = openYubiKeySession(() => context, readerB, timing, SIGN_COMMANDS);
    context.attach(other);
    context.attach(chosen);
    const session = await pending;
    expect(session.readerName).toBe(readerB);
    expect(await select(session.transmit)).toBe('9000');
    expect(chosen.shareModes).toEqual([chosen.SCARD_SHARE_EXCLUSIVE]);
    expect(other.shareModes).toEqual([]);
    expect(remainingListeners(context, [other, chosen])).toBe(0);
    expect(context.closeCount).toBe(0);
    expect(() => other.emit('error', new Error('SCardGetStatusChange failed'))).not.toThrow();

    await Promise.all([session.close(), session.close()]);
    await session.close();
    expect(chosen.dispositions).toEqual([chosen.SCARD_RESET_CARD]);
    expect(context.closeCount).toBe(1);
    expect([other.closeCount, chosen.closeCount]).toEqual([1, 1]);
  });

  it('propagates transmit errors', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing, SIGN_COMMANDS);
    context.attach(new FakeReader(readerA));
    const session = await pending;
    await expect(session.transmit(hexBytes('00 CA 00 4F'))).rejects.toThrow('Card Reader not connected');
    await session.close();
  });

  it('propagates errors from the card', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing, SIGN_COMMANDS);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    const session = await pending;
    await expect(session.transmit(hexBytes('00 C0 00 00'))).rejects.toThrow('unexpected 00C00000');
    await session.close();
  });
});

describe('openYubiKeySession failures', () => {
  it('releases the context and rejects when the disconnect fails', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing, SIGN_COMMANDS);
    context.attach(new FakeReader(readerA, { card: fakeCard(), disconnectError: new Error('reset failed') }));
    const session = await pending;
    await expect(session.close()).rejects.toThrow('reset failed');
    expect(context.closeCount).toBe(1);
  });

  it('releases the context when the connect fails', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerA, timing, SIGN_COMMANDS);
    context.attach(new FakeReader(readerA, { connectError: new Error('Sharing violation') }));
    await expect(pending).rejects.toThrow('Sharing violation');
    expect(context.closeCount).toBe(1);
  });

  it('fails when the card is removed while connecting', async () => {
    const context = new FakeContext();
    const reader = new FakeReader(readerA, { card: fakeCard() });
    const pending = openYubiKeySession(() => context, readerA, timing, SIGN_COMMANDS);
    context.attach(reader);
    reader.setCardPresent(false);
    await expect(pending).rejects.toThrow(`The YubiKey in reader "${readerA}" is no longer connected`);
    expect(reader.shareModes).toEqual([]);
    expect(context.closeCount).toBe(1);
  });

  it('times out when the chosen reader is gone', async () => {
    const context = new FakeContext();
    const pending = openYubiKeySession(() => context, readerB, timing, SIGN_COMMANDS);
    context.attach(new FakeReader(readerA, { card: fakeCard() }));
    await expect(pending).rejects.toThrow(`The YubiKey in reader "${readerB}" is no longer connected`);
    expect(context.closeCount).toBe(1);
  });
});
