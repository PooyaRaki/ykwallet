import { describe, expect, test as it } from 'bun:test';
import { type Hex, recoverAddress } from 'viem';
import { runSignCommand } from './sign-command.ts';
import type { PcscFactory } from '../types/yubikey.types.ts';
import { FakeOutput } from '../testing/fake-output.ts';
import { FakeReader } from '../testing/fake-reader.ts';
import { FakeContext } from '../testing/fake-context.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import { FakeSignals } from '../testing/fake-signals.ts';
import { fakeCard } from '../testing/fake-card.ts';

const hash: Hex = `0x${'ab'.repeat(32)}`;
const timing = { timeoutMs: 60, settleMs: 5 } as const;

/** Result of one CLI run. */
interface Run {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly terminal: FakeTerminal;
  readonly contexts: FakeContext[];
  readonly signals: FakeSignals;
}

/**
 * Builds a PC/SC factory; each call creates a context announcing the next set of readers (the last set repeats).
 *
 * @param readerSets - Readers per context: the first for discovery, the second for the signing session.
 * @returns The factory and the contexts it created.
 */
function fakePcsc(...readerSets: FakeReader[][]): { factory: PcscFactory; contexts: FakeContext[] } {
  const contexts: FakeContext[] = [];
  const factory: PcscFactory = () => {
    const context = new FakeContext();
    const readers = readerSets[Math.min(contexts.length, readerSets.length - 1)] ?? [];
    contexts.push(context);
    queueMicrotask(() => {
      for (const reader of readers) {
        context.attach(reader);
      }
    });
    return context;
  };
  return { factory, contexts };
}

/**
 * Runs the sign command with fakes.
 *
 * @param args - Command-line arguments.
 * @param readerSets - Readers per PC/SC context.
 * @param typed - Keystrokes for each prompt, in order.
 * @returns What happened.
 */
async function run(
  args: readonly string[],
  readerSets: FakeReader[][],
  typed: readonly string[] = [],
  signals = new FakeSignals(),
): Promise<Run> {
  const terminal = new FakeTerminal();
  for (const keys of typed) {
    terminal.willType(keys);
  }
  const stdout = new FakeOutput();
  const stderr = new FakeOutput();
  const { factory, contexts } = fakePcsc(...readerSets);
  const exitCode = await runSignCommand({
    args,
    terminal,
    stdout,
    stderr,
    signals,
    createPcscContext: factory,
    timing,
  });
  return { exitCode, stdout: stdout.text, stderr: stderr.text, terminal, contexts, signals };
}

const signatureLine = /^0x[0-9a-f]{130}\n$/u;

/**
 * Checks that every connection ended with a reset and every context was released exactly once.
 *
 * @param readers - Readers used.
 * @param contexts - Contexts created.
 * @returns True if so.
 */
function allResetAndReleased(readers: readonly FakeReader[], contexts: readonly FakeContext[]): boolean {
  return (
    readers.every((reader) => reader.dispositions.length === reader.shareModes.length) &&
    readers.every((reader) => reader.dispositions.every((disposition) => disposition === reader.SCARD_RESET_CARD)) &&
    contexts.every((context) => context.closeCount === 1)
  );
}

/**
 * Recovers the signer of the signature printed on stdout.
 *
 * @param stdout - Captured stdout.
 * @returns The recovered address, or undefined if stdout is not exactly one signature line.
 */
async function signerOf(stdout: string): Promise<Hex | undefined> {
  return signatureLine.test(stdout) ? await recoverAddress({ hash, signature: stdout.trim() as Hex }) : undefined;
}

describe('runSignCommand', () => {
  it('discovers, confirms the only key, checks it again, reads the PIN and prints only the signature', async () => {
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr, terminal, contexts, signals } = await run(
      [hash],
      [[reader]],
      ['y\r', '123456\r'],
    );
    expect(exitCode).toBe(0);
    expect(signals.handlerCount()).toBe(0);
    expect(signals.exitCodes).toEqual([]);
    expect(await signerOf(stdout)).toBe(card.address);
    expect(stderr).toContain('Use this YubiKey? [y/N]: y\n');
    expect(stderr).toContain(`Signer:     ${card.address}\nsafeTxHash: ${hash}\n`);
    expect(stderr).toContain('YubiKey user PIN: \n');
    expect(stderr).toContain('Touch your YubiKey');
    expect(stderr).not.toContain('123456');
    expect(card.verifiedPins).toEqual([Buffer.from('123456')]);
    expect(terminal.rawModes).toEqual([true, false, true, false]);
    expect(contexts).toHaveLength(2);
    expect(reader.shareModes).toEqual([reader.SCARD_SHARE_EXCLUSIVE, reader.SCARD_SHARE_EXCLUSIVE]);
    expect(allResetAndReleased([reader], contexts)).toBe(true);
    const discovery = ['00A40400', '00CA004F', '00F10000', '00CA00D6', '00CA00C4', '00CA00F9', '00478100'];
    expect(card.headers).toEqual([...discovery, ...discovery, '00200081', '002A9E9A']);
  });

  it('picks the key matching --signer without a selection prompt, and lets the user pick otherwise', async () => {
    const cardA = fakeCard({ serial: '00000001' });
    const cardB = fakeCard({ serial: '00000002', keyByte: 0x22 });
    const readers = [
      new FakeReader('Yubico YubiKey 0', { card: cardA }),
      new FakeReader('Yubico YubiKey 1', { card: cardB }),
    ];

    const pinned = await run([hash, '--signer', cardB.address], [readers], ['123456\r']);
    expect(pinned.exitCode).toBe(0);
    expect(await signerOf(pinned.stdout)).toBe(cardB.address);
    expect(pinned.terminal.rawModes).toEqual([true, false]);

    const picked = await run([hash], [readers], ['1\r', '123456\r']);
    expect(picked.exitCode).toBe(0);
    expect(await signerOf(picked.stdout)).toBe(cardA.address);
    expect(picked.stderr).toContain('Select a YubiKey [1-2]: 1\n');
  });
});

describe('runSignCommand card policy', () => {
  it('refuses a card that violates the policy before asking for the PIN', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr, terminal, contexts } = await run([hash, '--signer', card.address], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('Policy violation: Signature touch policy is off');
    expect(stderr).toEndWith(
      'Error: The card does not meet the signing policy; refusing to sign (override with --i-accept-insecure-card)\n',
    );
    expect(terminal.rawModes).toEqual([]);
    expect(card.headers).not.toContain('00200081');
    expect(allResetAndReleased([reader], contexts)).toBe(true);
  });

  it('signs with a loud warning when the override is given', async () => {
    const card = fakeCard({ firmware: '05 04 03' });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const args = [hash, '--signer', card.address, '--i-accept-insecure-card'];
    const { exitCode, stdout, stderr } = await run(args, [[reader]], ['123456\r']);
    expect(exitCode).toBe(0);
    expect(await signerOf(stdout)).toBe(card.address);
    expect(stderr).toContain('!!! WARNING: --i-accept-insecure-card given');
  });
});

describe('runSignCommand refusals', () => {
  it('aborts when the key in the chosen reader changed after selection', async () => {
    const card = fakeCard();
    const swapped = new FakeReader('Yubico YubiKey 0', { card: fakeCard({ keyByte: 0x22 }) });
    const original = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr, contexts } = await run([hash, '--signer', card.address], [[original], [swapped]]);
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith(
      'Error: The YubiKey in reader "Yubico YubiKey 0" is not the one selected (serial or address changed); ' +
        'refusing to sign\n',
    );
    expect(allResetAndReleased([original, swapped], contexts)).toBe(true);
  });

  it('aborts when the serial changed after selection', async () => {
    const card = fakeCard();
    const swapped = new FakeReader('Yubico YubiKey 0', { card: fakeCard({ serial: '99999999' }) });
    const original = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr } = await run([hash, '--signer', card.address], [[original], [swapped]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('is not the one selected');
  });

  it('exits 130 without a stack trace when PIN entry is cancelled, still resetting the card', async () => {
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr, contexts } = await run([hash], [[reader]], ['y\r', '12\u0003']);
    expect(exitCode).toBe(130);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('YubiKey user PIN: \nPIN entry cancelled\n');
    expect(card.headers).not.toContain('00200081');
    expect(allResetAndReleased([reader], contexts)).toBe(true);
  });
});

describe('runSignCommand failures', () => {
  it('reports a wrong PIN on one line with exit code 1', async () => {
    const card = fakeCard({ verifyResponse: '63 C2' });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr, contexts } = await run([hash, '--signer', card.address], [[reader]], ['123456\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith('Error: PIN failed (SW=63C2: wrong PIN, 2 tries left)\n');
    expect(allResetAndReleased([reader], contexts)).toBe(true);
  });

  it('rejects bad arguments before touching PC/SC, on a single line', async () => {
    const { exitCode, stderr, contexts } = await run(['0x12'], []);
    expect(exitCode).toBe(1);
    expect(stderr).toStartWith('Error: Invalid safeTxHash: ');
    expect(stderr.split('\n')).toEqual([expect.any(String), '']);
    expect(contexts).toEqual([]);
  });
});

describe('runSignCommand reset failures', () => {
  it('fails when the signing session cannot reset the card', async () => {
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr } = await run(
      [hash, '--signer', card.address],
      [[discovery], [reader]],
      ['123456\r'],
    );
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('Error: reset failed\n');
  });

  it('reports the original error when the reset also fails', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader('Yubico YubiKey 0', { card, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr } = await run([hash, '--signer', card.address], [[discovery], [reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Error: The card does not meet the signing policy');
    expect(stderr).not.toContain('reset failed');
  });

  it('describes non-Error failures', async () => {
    const terminal = new FakeTerminal();
    const stderr = new FakeOutput();
    const exitCode = await runSignCommand({
      args: [hash],
      terminal,
      stdout: new FakeOutput(),
      stderr,
      signals: new FakeSignals(),
      createPcscContext: () => {
        // biome-ignore lint/style/useThrowOnlyError: tests a non-Error throw.
        throw 'PC/SC unavailable';
      },
    });
    expect(exitCode).toBe(1);
    expect(stderr.text).toBe('Error: PC/SC unavailable\n');
  });
});

describe('runSignCommand signals', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ])('on %s during the touch wait, resets the card, exits %d and removes the handlers', async (signal, code) => {
    const signals = new FakeSignals();
    const handlersDuringTouch: number[] = [];
    const card = fakeCard({
      beforeSign: async () => {
        handlersDuringTouch.push(signals.handlerCount());
        signals.emit(signal);
        await signals.exited;
        throw new Error('Card Reader not connected');
      },
    });
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const session = new FakeReader('Yubico YubiKey 0', { card });
    const { stdout, contexts } = await run(
      [hash, '--signer', card.address],
      [[discovery], [session]],
      ['123456\r'],
      signals,
    );
    expect(handlersDuringTouch).toEqual([2]);
    expect(signals.exitCodes).toEqual([code]);
    expect(session.dispositions).toEqual([session.SCARD_RESET_CARD]);
    expect(allResetAndReleased([discovery, session], contexts)).toBe(true);
    expect(signals.handlerCount()).toBe(0);
    expect(stdout).toBe('');
  });
});
