import { describe, expect, test as it } from 'bun:test';
import type { Hex } from 'viem';
import { FakeReader } from '../testing/fake-reader.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import { FakeSignals } from '../testing/fake-signals.ts';
import { fakeCard } from '../testing/fake-card.ts';
import { allResetAndReleased, runSign, signerOf } from '../testing/sign-run.ts';
import { loadSigningRequest } from '../safe/safe-transaction.ts';
import { transactionJson, writeTempFile } from '../testing/safe-tx-fixture.ts';

const txFile = await writeTempFile(JSON.stringify(transactionJson()));
const { hash } = await loadSigningRequest(txFile);

/**
 * Recovers the signer of the signature printed on stdout, for {@link hash}.
 *
 * @param stdout - Captured stdout.
 * @returns The recovered address, or undefined.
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
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const session = new FakeReader('Yubico YubiKey 0', { card });
    const { stdout, contexts } = await runSign(
      [txFile, '--signer', card.address],
      [[discovery], [session]],
      ['sign\r', '123456\r'],
      { signals, terminal },
    );
    expect(handlersDuringTouch).toEqual([3]);
    expect(rawModesAtExit).toEqual([true, false]);
    expect(signals.exitCodes).toEqual([code]);
    expect(session.dispositions).toEqual([session.SCARD_RESET_CARD]);
    expect(allResetAndReleased([discovery, session], contexts)).toBe(true);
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
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const pending = runSign([txFile, '--signer', card.address], [[discovery]], [], { signals, terminal });
    const handlersBeforeSession = signals.handlerCount();
    signals.emit(signal);
    const rawModesAtExit = [...terminal.rawModes];
    const { stdout } = await pending;
    expect(handlersBeforeSession).toBe(3);
    expect(signals.exitCodes).toEqual([code]);
    expect(rawModesAtExit).toEqual([true, false]);
    expect(signals.handlerCount()).toBe(0);
    expect(stdout).toBe('');
  });

  it('removes the interactive handlers after a successful run', async () => {
    const card = fakeCard();
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const session = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, signals } = await runSign(
      [txFile, '--signer', card.address],
      [[discovery], [session]],
      ['sign\r', '123456\r'],
    );
    expect(exitCode).toBe(0);
    expect(signals.handlerCount()).toBe(0);
  });
});

describe('runSignCommand terminal input', () => {
  it('discards keystrokes typed ahead during discovery: they never become the key choice or the PIN', async () => {
    const terminal = new FakeTerminal();
    const card = fakeCard({
      beforeSign: () => {
        terminal.type('987654\r');
        return Promise.resolve();
      },
    });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const discovery = new FakeReader('Yubico YubiKey 0', { card: fakeCard() });
    const pending = runSign([txFile], [[discovery], [reader]], ['y\r', 'sign\r', '123456\r'], { terminal });
    terminal.type('n\r', 'sign\r', '999999\r');
    const { exitCode, stdout, stderr } = await pending;
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(card.verifiedPins).toEqual([Buffer.from('123456')]);
    expect(stderr).not.toContain('999999');
    expect(stderr).not.toContain('987654');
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
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const session = new FakeReader('Yubico YubiKey 0', { card });
    const args = [txFile, '--signer', card.address];
    const { stdout, contexts } = await runSign(args, [[discovery], [session]], ['sign\r', '123456\r'], {
      signals,
      terminal,
    });
    expect(signals.raised).toEqual(['SIGINT']);
    expect(signals.exitCodes).toEqual([130]);
    expect(session.dispositions).toEqual([session.SCARD_RESET_CARD]);
    expect(allResetAndReleased([discovery, session], contexts)).toBe(true);
    expect(terminal.rawModes).toEqual([true, false]);
    expect(stdout).toBe('');
  });
});

describe('runSignCommand end of terminal input', () => {
  it.each([['end'], ['error']] as const)(
    'fails with exit 1 and resets the card when stdin emits %s during the PIN prompt',
    async (event) => {
      const terminal = new FakeTerminal();
      const card = fakeCard();
      const discovery = new FakeReader('Yubico YubiKey 0', { card });
      const session = new FakeReader('Yubico YubiKey 0', { card });
      terminal.willType('sign\r').willEmit(event);
      const { exitCode, stdout, stderr, contexts } = await runSign(
        [txFile, '--signer', card.address],
        [[discovery], [session]],
        [],
        { terminal },
      );
      expect(exitCode).toBe(1);
      expect(stderr).toEndWith('Error: Terminal input closed\n');
      expect(card.verifiedPins).toEqual([]);
      expect(session.dispositions).toEqual([session.SCARD_RESET_CARD]);
      expect(allResetAndReleased([discovery, session], contexts)).toBe(true);
      expect(terminal.rawModes).toEqual([true, false]);
      expect(stdout).toBe('');
    },
  );
});
