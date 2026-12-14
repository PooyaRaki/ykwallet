import type { Hex } from 'viem';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { char, escaped } from '#src/testing/unicode.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { runSignCommand } from '#src/modules/safe/sign/sign.command.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import { timing, CODE_POINT as CP } from '#src/testing/testing.constants.ts';
import { errorLine, maskedPrompt, visiblePrompt } from '#src/testing/screen-text.ts';
import { runSign, signerOf, areAllResetAndReleased } from '#src/testing/sign-run.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import {
  fakePin,
  fakeBytes,
  fakeSerial,
  fakeReaderName,
  fakeReaderNames,
  fakeSafeTxFixture,
} from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const txJson = JSON.stringify(transactionJson(fixture));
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
    expect(signals.exitCodes).toStrictEqual([]);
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
    expect(card.verifiedPins).toStrictEqual([derivePinVerifier(Buffer.from(pin), card.kdf)]);
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(terminal.listenerCount('data')).toBe(0);
    expect(contexts).toHaveLength(2);
    expect(reader.connectCount).toBe(2);
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
    const discovery = ['00A40400', '00CA004F', '00F10000', '00CA00D6', '00CA00C4', '00CA00F9', '00CA006E', '00478100'];
    expect(card.headers).toStrictEqual([...discovery, ...discovery, '00200081', '002A9E9A']);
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
  it('refuses a card that violates the policy at discovery, listing why, without opening a session', async () => {
    const card = fakeCard({ uif: '00 20' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, terminal, contexts } = await runSign(
      [txJson, '--signer', card.address],
      [[reader]],
    );
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(`  -) ${EMOJI.unavailable} unavailable: card policy: Signature touch policy is off`);
    expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.noCompliantKey));
    expect(terminal.rawModes).toStrictEqual([true, false]);
    expect(stderr).not.toContain('YubiKey user PIN');
    expect(contexts).toHaveLength(1);
    expect(card.headers).not.toContain('00200081');
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });

  it('refuses old firmware at discovery without the override, naming it', async () => {
    const card = fakeCard({ firmware: '05 04 03' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runSign([txJson], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('Firmware 5.4.3 is vulnerable to EUCLEAK');
    expect(stderr).toContain('(override with --i-accept-old-firmware)');
    expect(stderr).not.toContain(`${EMOJI.alert} WARNING`);
  });

  it('signs old firmware with a loud warning when the override is given', async () => {
    const card = fakeCard({ firmware: '05 04 03' });
    const reader = new FakeReader(readerName, { card });
    const args = [txJson, '--signer', card.address, '--i-accept-old-firmware'];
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
    expect(stderr).toContain('unavailable: card policy: PIN hashing (KDF) is off');
    expect(card.headers).not.toContain('00200081');
  });

  it('refuses a card without the KDF even with the old-firmware override, sending no PIN', async () => {
    const card = fakeCard({ kdfDo: kdfOff });
    const reader = new FakeReader(readerName, { card });
    const args = [txJson, '--signer', card.address, '--i-accept-old-firmware'];
    const { exitCode, stdout, stderr } = await runSign(args, [[reader]], ['sign\r', `${pin}\r`]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.noCompliantKey));
    expect(card.verifiedPins).toStrictEqual([]);
  });
});

describe('runSignCommand refusals', () => {
  it('aborts when the key in the chosen reader changed after selection', async () => {
    const card = fakeCard();
    const swapped = new FakeReader(readerName, { card: fakeCard({ serial: card.serial }) });
    const original = new FakeReader(readerName, { card });
    const { exitCode, stderr, contexts } = await runSign([txJson, '--signer', card.address], [[original], [swapped]]);
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith(`Error: ${YUBIKEY_MESSAGES.keyChanged(readerName)}\n`);
    expect(areAllResetAndReleased([original, swapped], contexts)).toBe(true);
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
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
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
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });

  it('rejects bad arguments before touching PC/SC or the terminal, on a single line', async () => {
    const { exitCode, stderr, contexts, terminal } = await runSign([txJson, txJson], []);
    expect(exitCode).toBe(1);
    expect(stderr).toStartWith(`${EMOJI.error} Error: ${SIGN_MESSAGES.oneTransaction(SIGN_MESSAGES.usage)}`);
    expect(stderr.split('\n')).toStrictEqual([expect.any(String), '']);
    expect(contexts).toStrictEqual([]);
    expect(terminal.rawModes).toStrictEqual([]);
  });

  it('fails fast on a non-TTY stdin, before discovery', async () => {
    const { exitCode, stderr, contexts } = await runSign([txJson], [], [], { terminal: new FakeTerminal(false) });
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine('This command must be run on an interactive terminal (stdin is not a TTY)'));
    expect(contexts).toStrictEqual([]);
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
    const card = fakeCard();
    const swapped = fakeCard({ serial: card.serial });
    const reader = new FakeReader(readerName, { card: swapped, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runSign([txJson, '--signer', card.address], [[discovery], [reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('is not the one selected');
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
    const yubiKey = createYubiKeyModule({
      createPcscContext: () => {
        throw thrown;
      },
      timing,
    });
    const deps = {
      terminal,
      stdout: new FakeOutput(),
      stderr: terminal.screen,
      signals: new FakeSignals(),
      yubiKey,
      config: createConfigModule(fakeConfig().sources),
      http: new FakeHttp([]).fetch,
    };
    const exitCode = await runSignCommand([txJson], deps);
    expect(exitCode).toBe(1);
    expect(terminal.screen.text).toBe(printed);
    expect(terminal.rawModes).toStrictEqual([true, false]);
  });
});
