import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { fakePin, fakeReaderName, fakeSafeTxFixture } from '#src/testing/faker.ts';
import { runSign, signerOf, areAllResetAndReleased } from '#src/testing/sign-run.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const txJson = JSON.stringify(transactionJson(fixture));
const { hash } = parseSigningRequest(txJson);
const readerName = fakeReaderName();
const pin = fakePin();

/**
 * Recovers the signer of the signature printed on stdout, for {@link hash}.
 *
 * @param {string} stdout - What the command printed on stdout.
 *
 * @returns {Promise<Hex | undefined>} The recovered address, or undefined.
 */
function signerOfHash(stdout: string): Promise<Hex | undefined> {
  return signerOf(stdout, hash);
}

describe('runSignCommand signals', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ])('on %s during the touch wait, resets the card, exits %d and removes the handlers', async (signal, code) => {
    const signals = new FakeSignals();
    const terminal = new FakeTerminal();
    const rawModesAtExit: boolean[] = [];
    const handlersDuringTouch: number[] = [];
    const card = fakeCard({
      beforeSign: async () => {
        handlersDuringTouch.push(signals.handlerCount());
        signals.emit(signal);
        await signals.exited;
        rawModesAtExit.push(...terminal.rawModes);
        throw new Error('Card Reader not connected');
      },
    });
    const discovery = new FakeReader(readerName, { card });
    const session = new FakeReader(readerName, { card });
    const { stdout, contexts } = await runSign(
      [txJson, '--signer', card.address],
      [[discovery], [session]],
      ['sign\r', `${pin}\r`],
      { signals, terminal },
    );
    expect(handlersDuringTouch).toStrictEqual([3]);
    expect(rawModesAtExit).toStrictEqual([true, false]);
    expect(signals.exitCodes).toStrictEqual([code]);
    expect(session.disconnectCount).toBe(1);
    expect(areAllResetAndReleased([discovery, session], contexts)).toBe(true);
    expect(signals.handlerCount()).toBe(0);
    expect(stdout).toBe('');
  });
});

describe('runSignCommand interactive-phase signals', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ])('on %s before the card session, restores the terminal and exits %d', async (signal, code) => {
    const signals = new FakeSignals();
    const terminal = new FakeTerminal();
    const card = fakeCard();
    const discovery = new FakeReader(readerName, { card });
    const pending = runSign([txJson, '--signer', card.address], [[discovery]], [], { signals, terminal });
    const handlersBeforeSession = signals.handlerCount();
    signals.emit(signal);
    const rawModesAtExit = [...terminal.rawModes];
    const { stdout } = await pending;
    expect(handlersBeforeSession).toBe(3);
    expect(signals.exitCodes).toStrictEqual([code]);
    expect(rawModesAtExit).toStrictEqual([true, false]);
    expect(signals.handlerCount()).toBe(0);
    expect(stdout).toBe('');
  });

  it('removes the interactive handlers after a successful run', async () => {
    const card = fakeCard();
    const discovery = new FakeReader(readerName, { card });
    const session = new FakeReader(readerName, { card });
    const { exitCode, signals } = await runSign(
      [txJson, '--signer', card.address],
      [[discovery], [session]],
      ['sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(0);
    expect(signals.handlerCount()).toBe(0);
  });
});

describe('runSignCommand terminal input', () => {
  it('discards keystrokes typed ahead during discovery: they never become the key choice or the PIN', async () => {
    const [earlyTypeAhead, lateTypeAhead] = [fakePin(), fakePin()];
    const terminal = new FakeTerminal();
    const card = fakeCard({
      beforeSign: () => {
        terminal.type(`${lateTypeAhead}\r`);
        return Promise.resolve();
      },
    });
    const reader = new FakeReader(readerName, { card });
    const discovery = new FakeReader(readerName, { card });
    const pending = runSign([txJson], [[discovery], [reader]], ['y\r', 'sign\r', `${pin}\r`], { terminal });
    terminal.type('n\r', 'sign\r', `${earlyTypeAhead}\r`);
    const { exitCode, stdout, stderr } = await pending;
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(card.verifiedPins).toStrictEqual([derivePinVerifier(Buffer.from(pin), card.kdf)]);
    expect(stderr).not.toContain(earlyTypeAhead);
    expect(stderr).not.toContain(lateTypeAhead);
    expect(terminal.chunks.every((chunk) => chunk.every((byte) => byte === 0))).toBe(true);
  });

  it('raises SIGINT on Ctrl+C typed while no prompt is shown, which resets the card and exits 130', async () => {
    const signals = new FakeSignals();
    const terminal = new FakeTerminal();
    const card = fakeCard({
      beforeSign: async () => {
        terminal.type('\u0003');
        await signals.exited;
        throw new Error('Card Reader not connected');
      },
    });
    const discovery = new FakeReader(readerName, { card });
    const session = new FakeReader(readerName, { card });
    const args = [txJson, '--signer', card.address];
    const { stdout, contexts } = await runSign(args, [[discovery], [session]], ['sign\r', `${pin}\r`], {
      signals,
      terminal,
    });
    expect(signals.raised).toStrictEqual(['SIGINT']);
    expect(signals.exitCodes).toStrictEqual([130]);
    expect(session.disconnectCount).toBe(1);
    expect(areAllResetAndReleased([discovery, session], contexts)).toBe(true);
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(stdout).toBe('');
  });
});

describe('runSignCommand end of terminal input', () => {
  it.each([['end'], ['error']] as const)(
    'fails with exit 1 and resets the card when stdin emits %s during the PIN prompt',
    async (event) => {
      const terminal = new FakeTerminal();
      const card = fakeCard();
      const discovery = new FakeReader(readerName, { card });
      const session = new FakeReader(readerName, { card });
      terminal.willType('sign\r').willEmit(event);
      const { exitCode, stdout, stderr, contexts } = await runSign(
        [txJson, '--signer', card.address],
        [[discovery], [session]],
        [],
        { terminal },
      );
      expect(exitCode).toBe(1);
      expect(stderr).toEndWith('Error: Terminal input closed\n');
      expect(card.verifiedPins).toStrictEqual([]);
      expect(session.disconnectCount).toBe(1);
      expect(areAllResetAndReleased([discovery, session], contexts)).toBe(true);
      expect(terminal.rawModes).toStrictEqual([true, false]);
      expect(stdout).toBe('');
    },
  );
});
