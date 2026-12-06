import type { Hex } from 'viem';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { char, escaped } from '#src/testing/unicode.ts';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { derivePinVerifier } from '#src/protocol/openpgp/kdf.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { runSignCommand } from '#src/features/sign/sign-command.ts';
import { CODE_POINT as CP } from '#src/testing/testing.constants.ts';
import { parseSigningRequest } from '#src/features/sign/safe/safe-transaction.ts';
import { runSign, signerOf, allResetAndReleased } from '#src/testing/sign-run.ts';
import { errorLine, maskedPrompt, visiblePrompt } from '#src/testing/screen-text.ts';
import { fakePin, fakeBytes, fakeSerial, fakeReaderName, fakeReaderNames } from '#src/testing/faker.ts';

const txJson = JSON.stringify(transactionJson());
const { hash } = parseSigningRequest(txJson);
const readerName = fakeReaderName();
const pin = fakePin();

/**
 * A random serial different from the given one.
 *
 * @param {string} serial - The serial to avoid.
 *
 * @returns {string} Another 8-digit serial.
 */
function otherSerial(serial: string): string {
  const other = fakeSerial();
  return other === serial ? otherSerial(serial) : other;
}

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

describe('runSignCommand', () => {
  it('discovers, confirms the only key, checks it again, reads the PIN and prints only the signature', async () => {
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, terminal, contexts, signals } = await runSign(
      [txJson],
      [[reader]],
      ['y\r', 'sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(0);
    expect(signals.handlerCount()).toBe(0);
    expect(signals.exitCodes).toEqual([]);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain(`${visiblePrompt('Use this YubiKey? [y/N]: ')}y\n`);
    expect(stderr).toContain(
      `│   safeTxHash:      ${hash}\n│   Signer:          ${card.address}\n${EMOJI.success} Warnings: none\n`,
    );
    expect(stderr.indexOf('Type "sign"')).toBeLessThan(
      stderr.indexOf(`PIN tries left: 3\n${maskedPrompt('YubiKey user PIN: ')}\n`),
    );
    expect(stderr).toContain('Touch your YubiKey');
    expect(stderr).not.toContain(pin);
    expect(card.verifiedPins).toEqual([derivePinVerifier(Buffer.from(pin), card.kdf)]);
    expect(terminal.rawModes).toEqual([true, false]);
    expect(terminal.listenerCount('data')).toBe(0);
    expect(contexts).toHaveLength(2);
    expect(reader.shareModes).toEqual([reader.SCARD_SHARE_EXCLUSIVE, reader.SCARD_SHARE_EXCLUSIVE]);
    expect(allResetAndReleased([reader], contexts)).toBe(true);
    const discovery = ['00A40400', '00CA004F', '00F10000', '00CA00D6', '00CA00C4', '00CA00F9', '00CA006E', '00478100'];
    expect(card.headers).toEqual([...discovery, ...discovery, '00200081', '002A9E9A']);
  });

  it('picks the key matching --signer without a selection prompt, and lets the user pick otherwise', async () => {
    const cardA = fakeCard();
    const cardB = fakeCard({ serial: otherSerial(cardA.serial) });
    const [readerA = '', readerB = ''] = fakeReaderNames(2);
    const readers = [new FakeReader(readerA, { card: cardA }), new FakeReader(readerB, { card: cardB })];

    const pinned = await runSign([txJson, '--signer', cardB.address], [readers], ['sign\r', `${pin}\r`]);
    expect(pinned.exitCode).toBe(0);
    expect(await signerOfHash(pinned.stdout)).toBe(cardB.address);
    expect(pinned.stderr).not.toContain('Select a YubiKey');

    const picked = await runSign([txJson], [readers], ['1\r', 'sign\r', `${pin}\r`]);
    expect(picked.exitCode).toBe(0);
    expect(await signerOfHash(picked.stdout)).toBe(cardA.address);
    expect(picked.stderr).toContain('Select a YubiKey [1-2]: 1\n');
  });
});

describe('runSignCommand card policy', () => {
  it('refuses a card that violates the policy before asking for the PIN', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, terminal, contexts } = await runSign(
      [txJson, '--signer', card.address],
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
    const reader = new FakeReader(readerName, { card });
    const args = [txJson, '--signer', card.address, '--i-accept-insecure-card'];
    const { exitCode, stdout, stderr } = await runSign(args, [[reader]], ['sign\r', `${pin}\r`]);
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain(`${EMOJI.alert} WARNING`);
  });
});

describe('runSignCommand without the KDF', () => {
  const kdfOff: Buffer = hexBytes('81 01 00');

  it('refuses a card without the KDF before asking for the PIN', async () => {
    const card = fakeCard({ kdfDo: kdfOff });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign([txJson, '--signer', card.address], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain('Policy violation: PIN hashing (KDF) is off');
    expect(card.headers).not.toContain('00200081');
  });

  it('signs a card without the KDF when the override is given, sending the raw PIN', async () => {
    const card = fakeCard({ kdfDo: kdfOff });
    const reader = new FakeReader(readerName, { card });
    const args = [txJson, '--signer', card.address, '--i-accept-insecure-card'];
    const { exitCode, stdout, stderr } = await runSign(args, [[reader]], ['sign\r', `${pin}\r`]);
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain(`${EMOJI.alert} WARNING`);
    expect(card.verifiedPins).toEqual([Buffer.from(pin)]);
  });
});

describe('runSignCommand refusals', () => {
  it('aborts when the key in the chosen reader changed after selection', async () => {
    const card = fakeCard();
    const swapped = new FakeReader(readerName, { card: fakeCard({ serial: card.serial }) });
    const original = new FakeReader(readerName, { card });
    const { exitCode, stderr, contexts } = await runSign([txJson, '--signer', card.address], [[original], [swapped]]);
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith(
      `Error: The YubiKey in reader "${readerName}" is not the one selected (serial or address changed); ` +
        'refusing to sign\n',
    );
    expect(allResetAndReleased([original, swapped], contexts)).toBe(true);
  });

  it('aborts when the serial changed after selection', async () => {
    const privateKey = fakeBytes(32);
    const card = fakeCard({ privateKey });
    const swapped = new FakeReader(readerName, { card: fakeCard({ privateKey, serial: otherSerial(card.serial) }) });
    const original = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runSign([txJson, '--signer', card.address], [[original], [swapped]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('is not the one selected');
  });

  it('exits 130 without a stack trace when PIN entry is cancelled, still resetting the card', async () => {
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, contexts } = await runSign([txJson], [[reader]], ['y\r', 'sign\r', '12\u0003']);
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
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr, contexts } = await runSign(
      [txJson, '--signer', card.address],
      [[reader]],
      ['sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith('Error: PIN failed (SW=63C2: wrong PIN, 2 tries left)\n');
    expect(allResetAndReleased([reader], contexts)).toBe(true);
  });

  it('rejects bad arguments before touching PC/SC or the terminal, on a single line', async () => {
    const { exitCode, stderr, contexts, terminal } = await runSign([txJson, txJson], []);
    expect(exitCode).toBe(1);
    expect(stderr).toStartWith(`${EMOJI.error} Error: Expected exactly one transaction JSON argument. Usage: `);
    expect(stderr.split('\n')).toEqual([expect.any(String), '']);
    expect(contexts).toEqual([]);
    expect(terminal.rawModes).toEqual([]);
  });

  it('fails fast on a non-TTY stdin, before discovery', async () => {
    const { exitCode, stderr, contexts } = await runSign([txJson], [], [], { terminal: new FakeTerminal(false) });
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine('This command must be run on an interactive terminal (stdin is not a TTY)'));
    expect(contexts).toEqual([]);
  });
});

describe('runSignCommand reset failures', () => {
  it('fails when the signing session cannot reset the card', async () => {
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign(
      [txJson, '--signer', card.address],
      [[discovery], [reader]],
      ['sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('Error: reset failed\n');
  });

  it('reports the original error when the reset also fails', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader(readerName, { card, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runSign([txJson, '--signer', card.address], [[discovery], [reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Error: The card does not meet the signing policy');
    expect(stderr).not.toContain('reset failed');
  });

  it.each([
    ['non-Error', 'PC/SC unavailable', errorLine('PC/SC unavailable')],
    [
      'hostile',
      new Error(`PC/SC${char(CP.ESC)}[2J down\n${char(CP.RIGHT_TO_LEFT_OVERRIDE)}now`),
      errorLine(`PC/SC${escaped(CP.ESC)}[2J down ${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}now`),
    ],
  ])('describes %s failures on one printable line', async (_name, thrown, printed) => {
    const terminal = new FakeTerminal();
    const exitCode = await runSignCommand({
      args: [txJson],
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
      const reader = new FakeReader(readerName, { card });
      const { exitCode, stdout, stderr, contexts } = await runSign([txJson, ...extra], [[reader]], ['y\r']);
      expect(exitCode).toBe(1);
      expect(stderr).toEndWith(
        'Use this YubiKey? [y/N]: y\n' +
          errorLine('The user PIN is blocked; unblock it with the reset code or admin PIN (outside this tool)'),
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
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign([txJson], [[reader]], ['y\r', 'sign\r', 'yes\r', `${pin}\r`]);
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain(`PIN tries left: 1\n${visiblePrompt('Only 1 PIN try left')}`);
    expect(card.verifiedPins).toEqual([derivePinVerifier(Buffer.from(pin), card.kdf)]);
  });

  it('aborts on the last try without "yes", sending no VERIFY', async () => {
    const card = fakeCard({ pwStatus: '00 7F 7F 7F 01 00 03' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runSign([txJson], [[reader]], ['y\r', 'sign\r', 'ye\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith('Error: PIN entry aborted by user\n');
    expect(card.headers).not.toContain('00200081');
  });
});
