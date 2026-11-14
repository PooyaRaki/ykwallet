import { describe, expect, test as it } from 'bun:test';
import type { Hex } from 'viem';
import { runSignCommand } from './sign-command.ts';
import { FakeOutput } from '../testing/fake-output.ts';
import { FakeReader } from '../testing/fake-reader.ts';
import { FakeTerminal } from '../testing/fake-terminal.ts';
import { FakeSignals } from '../testing/fake-signals.ts';
import { fakeCard } from '../testing/fake-card.ts';
import { allResetAndReleased, runSign, signerOf } from '../testing/sign-run.ts';
import { loadSigningRequest } from '../safe/safe-transaction.ts';
import { transactionJson, writeTempFile } from '../testing/safe-tx-fixture.ts';
import { CODE_POINT as CP, char, escaped } from '../testing/unicode.ts';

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

describe('runSignCommand', () => {
  it('discovers, confirms the only key, checks it again, reads the PIN and prints only the signature', async () => {
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr, terminal, contexts, signals } = await runSign(
      [txFile],
      [[reader]],
      ['y\r', 'sign\r', '123456\r'],
    );
    expect(exitCode).toBe(0);
    expect(signals.handlerCount()).toBe(0);
    expect(signals.exitCodes).toEqual([]);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain('Use this YubiKey? [y/N]: y\n');
    expect(stderr).toContain(`  safeTxHash:      ${hash}\n  Signer:          ${card.address}\nWarnings: none\n`);
    expect(stderr.indexOf('Type "sign"')).toBeLessThan(stderr.indexOf('PIN tries left: 3\nYubiKey user PIN: \n'));
    expect(stderr).toContain('Touch your YubiKey');
    expect(stderr).not.toContain('123456');
    expect(card.verifiedPins).toEqual([Buffer.from('123456')]);
    expect(terminal.rawModes).toEqual([true, false]);
    expect(terminal.listenerCount('data')).toBe(0);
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

    const pinned = await runSign([txFile, '--signer', cardB.address], [readers], ['sign\r', '123456\r']);
    expect(pinned.exitCode).toBe(0);
    expect(await signerOfHash(pinned.stdout)).toBe(cardB.address);
    expect(pinned.stderr).not.toContain('Select a YubiKey');

    const picked = await runSign([txFile], [readers], ['1\r', 'sign\r', '123456\r']);
    expect(picked.exitCode).toBe(0);
    expect(await signerOfHash(picked.stdout)).toBe(cardA.address);
    expect(picked.stderr).toContain('Select a YubiKey [1-2]: 1\n');
  });
});

describe('runSignCommand card policy', () => {
  it('refuses a card that violates the policy before asking for the PIN', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr, terminal, contexts } = await runSign(
      [txFile, '--signer', card.address],
      [[reader]],
    );
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('Policy violation: Signature touch policy is off');
    expect(stderr).toEndWith(
      'Error: The card does not meet the signing policy; refusing to sign (override with --i-accept-insecure-card)\n',
    );
    expect(terminal.rawModes).toEqual([true, false]);
    expect(stderr).not.toContain('YubiKey user PIN');
    expect(card.headers).not.toContain('00200081');
    expect(allResetAndReleased([reader], contexts)).toBe(true);
  });

  it('signs with a loud warning when the override is given', async () => {
    const card = fakeCard({ firmware: '05 04 03' });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const args = [txFile, '--signer', card.address, '--i-accept-insecure-card'];
    const { exitCode, stdout, stderr } = await runSign(args, [[reader]], ['sign\r', '123456\r']);
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain('!!! WARNING: --i-accept-insecure-card given');
  });
});

describe('runSignCommand refusals', () => {
  it('aborts when the key in the chosen reader changed after selection', async () => {
    const card = fakeCard();
    const swapped = new FakeReader('Yubico YubiKey 0', { card: fakeCard({ keyByte: 0x22 }) });
    const original = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr, contexts } = await runSign([txFile, '--signer', card.address], [[original], [swapped]]);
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
    const { exitCode, stderr } = await runSign([txFile, '--signer', card.address], [[original], [swapped]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('is not the one selected');
  });

  it('exits 130 without a stack trace when PIN entry is cancelled, still resetting the card', async () => {
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr, contexts } = await runSign([txFile], [[reader]], ['y\r', 'sign\r', '12\u0003']);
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
    const { exitCode, stderr, contexts } = await runSign(
      [txFile, '--signer', card.address],
      [[reader]],
      ['sign\r', '123456\r'],
    );
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith('Error: PIN failed (SW=63C2: wrong PIN, 2 tries left)\n');
    expect(allResetAndReleased([reader], contexts)).toBe(true);
  });

  it('rejects bad arguments before touching PC/SC or the terminal, on a single line', async () => {
    const { exitCode, stderr, contexts, terminal } = await runSign([txFile, txFile], []);
    expect(exitCode).toBe(1);
    expect(stderr).toStartWith('Error: Expected exactly one transaction file argument. Usage: ');
    expect(stderr.split('\n')).toEqual([expect.any(String), '']);
    expect(contexts).toEqual([]);
    expect(terminal.rawModes).toEqual([]);
  });

  it('fails fast on a non-TTY stdin, before discovery', async () => {
    const { exitCode, stderr, contexts } = await runSign([txFile], [], [], { terminal: new FakeTerminal(false) });
    expect(exitCode).toBe(1);
    expect(stderr).toBe('Error: This command must be run on an interactive terminal (stdin is not a TTY)\n');
    expect(contexts).toEqual([]);
  });
});

describe('runSignCommand reset failures', () => {
  it('fails when the signing session cannot reset the card', async () => {
    const card = fakeCard();
    const reader = new FakeReader('Yubico YubiKey 0', { card, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr } = await runSign(
      [txFile, '--signer', card.address],
      [[discovery], [reader]],
      ['sign\r', '123456\r'],
    );
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('Error: reset failed\n');
  });

  it('reports the original error when the reset also fails', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader('Yubico YubiKey 0', { card, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr } = await runSign([txFile, '--signer', card.address], [[discovery], [reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Error: The card does not meet the signing policy');
    expect(stderr).not.toContain('reset failed');
  });

  it.each([
    ['non-Error', 'PC/SC unavailable', 'Error: PC/SC unavailable\n'],
    [
      'hostile',
      new Error(`PC/SC${char(CP.ESC)}[2J down\n${char(CP.RIGHT_TO_LEFT_OVERRIDE)}now`),
      `Error: PC/SC${escaped(CP.ESC)}[2J down ${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}now\n`,
    ],
  ])('describes %s failures on one printable line', async (_name, thrown, printed) => {
    const terminal = new FakeTerminal();
    const exitCode = await runSignCommand({
      args: [txFile],
      terminal,
      stdout: new FakeOutput(),
      stderr: terminal.screen,
      signals: new FakeSignals(),
      createPcscContext: () => {
        throw thrown;
      },
    });
    expect(exitCode).toBe(1);
    expect(terminal.screen.text).toBe(printed);
    expect(terminal.rawModes).toEqual([true, false]);
  });
});

describe('runSignCommand PIN tries', () => {
  it.each([[[]], [['--i-accept-insecure-card']]])(
    'refuses a blocked PIN right after the card info read, before the transaction and the confirmation (%p)',
    async (extra) => {
      const card = fakeCard({ pwStatus: '00 7F 7F 7F 00 00 03' });
      const reader = new FakeReader('Yubico YubiKey 0', { card });
      const { exitCode, stdout, stderr, contexts } = await runSign([txFile, ...extra], [[reader]], ['y\r']);
      expect(exitCode).toBe(1);
      expect(stderr).toEndWith(
        'Use this YubiKey? [y/N]: y\n' +
          'Error: The user PIN is blocked; unblock it with the reset code or admin PIN (outside this tool)\n',
      );
      expect(stderr).not.toContain('Safe transaction to sign');
      expect(stderr).not.toContain('Type "sign"');
      expect(card.headers).not.toContain('00200081');
      expect(allResetAndReleased([reader], contexts)).toBe(true);
      expect(stdout).toBe('');
    },
  );

  it('signs on the last try only after "yes"', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 01 00 03' });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stdout, stderr } = await runSign([txFile], [[reader]], ['y\r', 'sign\r', 'yes\r', '123456\r']);
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain('PIN tries left: 1\nOnly 1 PIN try left');
    expect(card.verifiedPins).toEqual([Buffer.from('123456')]);
  });

  it('aborts on the last try without "yes", sending no VERIFY', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 01 00 03' });
    const reader = new FakeReader('Yubico YubiKey 0', { card });
    const { exitCode, stderr } = await runSign([txFile], [[reader]], ['y\r', 'sign\r', 'ye\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith('Error: PIN entry aborted by user\n');
    expect(card.headers).not.toContain('00200081');
  });
});
