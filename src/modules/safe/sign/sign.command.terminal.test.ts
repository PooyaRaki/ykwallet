import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { cancelledAtTouch } from '#src/testing/cancelled-at-touch.ts';
import type { Run, FakeCard, SafeTxFixture } from '#src/testing/testing.types.ts';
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

/**
 * Runs a signing to the touch wait, where a signal arrives; the card fails once the process has exited.
 *
 * @param {string} signal - The signal to emit.
 *
 * @returns {Promise<{ run: Run; signals: FakeSignals; readers: FakeReader[]; handlersDuringTouch: number[]; rawModesAtExit: boolean[] }>}
 * The run, its signals, the discovery and session readers, the handlers installed during the touch wait, and the raw
 * modes set by the time of the exit.
 */
async function signalAtTouch(signal: string): Promise<{
  run: Run;
  signals: FakeSignals;
  readers: FakeReader[];
  handlersDuringTouch: number[];
  rawModesAtExit: boolean[];
}> {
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
  const readers = [new FakeReader(readerName, { card }), new FakeReader(readerName, { card })];
  const run = await runSign(
    [txJson, '--signer', card.address],
    readers.map((reader) => [reader]),
    [`${pin}\r`, 'sign\r', `${pin}\r`],
    { signals, terminal },
  );
  return { run, signals, readers, handlersDuringTouch, rawModesAtExit };
}

/**
 * Starts a signing and emits a signal while discovery still waits for a reader, before any card session.
 *
 * @param {string} signal - The signal to emit.
 *
 * @returns {Promise<{ signals: FakeSignals; handlersBeforeSession: number; rawModesAtExit: boolean[]; stdout: string }>}
 * The signals, the handlers installed when the signal came, the raw modes set by then, and what was printed.
 */
async function signalBeforeSession(signal: string): Promise<{
  signals: FakeSignals;
  handlersBeforeSession: number;
  rawModesAtExit: boolean[];
  stdout: string;
}> {
  const signals = new FakeSignals();
  const terminal = new FakeTerminal();
  const card = fakeCard();
  const pending = runSign([txJson, '--signer', card.address], [[new FakeReader(readerName, { card })]], [], {
    signals,
    terminal,
  });
  await terminal.opened;
  const handlersBeforeSession = signals.handlerCount();
  signals.emit(signal);
  const rawModesAtExit = [...terminal.rawModes];
  return { signals, handlersBeforeSession, rawModesAtExit, stdout: (await pending).stdout };
}

/**
 * Signs while keys are typed ahead: a wrong key choice and a PIN during discovery, and a PIN during the touch wait.
 *
 * @returns {Promise<{ run: Run; card: FakeCard; typedAhead: string[] }>} The run, the card, and the two PINs typed
 * ahead.
 */
async function signWithTypeAhead(): Promise<{ run: Run; card: FakeCard; typedAhead: string[] }> {
  const typedAhead = [fakePin(), fakePin()];
  const terminal = new FakeTerminal();
  const card = fakeCard({
    beforeSign: () => {
      terminal.type(`${typedAhead[1] ?? ''}\r`);
      return Promise.resolve();
    },
  });
  const readers = [new FakeReader(readerName, { card }), new FakeReader(readerName, { card })];
  const pending = runSign(
    [txJson],
    readers.map((reader) => [reader]),
    ['y\r', `${pin}\r`, 'sign\r', `${pin}\r`],
    { terminal },
  );
  await terminal.opened;
  terminal.type('n\r', 'sign\r', `${typedAhead[0] ?? ''}\r`);
  return { run: await pending, card, typedAhead };
}

describe('runSignCommand signals', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ])('on %s during the touch wait, resets the card and exits %d', async (signal, code) => {
    const { run, signals, readers } = await signalAtTouch(signal);
    expect(signals.exitCodes).toStrictEqual([code]);
    // Locked once for the review, once by the signal.
    expect(readers[1]?.disconnectCount).toBe(2);
    expect(areAllResetAndReleased(readers, run.contexts)).toBe(true);
    expect(run.stdout).toBe('');
  });

  it.each([['SIGINT'], ['SIGTERM'], ['SIGHUP']])(
    'on %s during the touch wait, restores the terminal and removes the handlers it installed',
    async (signal) => {
      const { signals, handlersDuringTouch, rawModesAtExit } = await signalAtTouch(signal);
      expect(handlersDuringTouch).toStrictEqual([3]);
      expect(rawModesAtExit).toStrictEqual([true, false]);
      expect(signals.handlerCount()).toBe(0);
    },
  );
});

describe('runSignCommand interactive-phase signals', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ])('on %s before the card session, restores the terminal and exits %d', async (signal, code) => {
    const { signals, handlersBeforeSession, rawModesAtExit, stdout } = await signalBeforeSession(signal);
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
      [`${pin}\r`, 'sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(0);
    expect(signals.handlerCount()).toBe(0);
  });
});

describe('runSignCommand terminal input', () => {
  it('discards keystrokes typed ahead during discovery: they never become the key choice or the PIN', async () => {
    const { run, card } = await signWithTypeAhead();
    expect(run.exitCode).toBe(0);
    expect(await signerOfHash(run.stdout)).toBe(card.address);
    const verifier = derivePinVerifier(Buffer.from(pin), card.kdf);
    expect(card.verifiedPins).toStrictEqual([verifier, verifier, verifier]);
  });

  it('never shows keystrokes typed ahead, and zeroes every chunk of input', async () => {
    const { run, typedAhead } = await signWithTypeAhead();
    expect(typedAhead.filter((keys) => run.stderr.includes(keys))).toStrictEqual([]);
    expect(run.terminal.chunks.every((chunk) => chunk.every((byte) => byte === 0))).toBe(true);
  });

  it('raises SIGINT on Ctrl+C typed while no prompt is shown, which resets the card and exits 130', async () => {
    const { signals, terminal, card } = cancelledAtTouch();
    const [discovery, session] = [new FakeReader(readerName, { card }), new FakeReader(readerName, { card })];
    const { stdout, contexts } = await runSign(
      [txJson, '--signer', card.address],
      [[discovery], [session]],
      [`${pin}\r`, 'sign\r', `${pin}\r`],
      { signals, terminal },
    );
    expect(signals.raised).toStrictEqual(['SIGINT']);
    expect(signals.exitCodes).toStrictEqual([130]);
    expect(session.disconnectCount).toBe(2);
    expect(areAllResetAndReleased([discovery, session], contexts)).toBe(true);
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(stdout).toBe('');
  });
});

describe('runSignCommand end of terminal input', () => {
  it.each([['end'], ['error']] as const)(
    'fails with exit 1 and resets the card when stdin emits %s during the second PIN prompt',
    async (event) => {
      const terminal = new FakeTerminal().willType(`${pin}\r`).willType('sign\r').willEmit(event);
      const card = fakeCard();
      const [discovery, session] = [new FakeReader(readerName, { card }), new FakeReader(readerName, { card })];
      const { exitCode, stdout, stderr, contexts } = await runSign(
        [txJson, '--signer', card.address],
        [[discovery], [session]],
        [],
        { terminal },
      );
      expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
      expect(stderr).toEndWith('Error: Terminal input closed\n');
      expect(card.verifiedPins).toHaveLength(1);
      expect(session.disconnectCount).toBe(2);
      expect(areAllResetAndReleased([discovery, session], contexts)).toBe(true);
      expect(terminal.rawModes).toStrictEqual([true, false]);
    },
  );
});
