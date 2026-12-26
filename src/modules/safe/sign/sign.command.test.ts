import type { Hex } from 'viem';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { char, escaped } from '#src/testing/unicode.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import { GUARD_MESSAGES } from '#src/core/guard/guard.messages.ts';
import { createGuardModule } from '#src/core/guard/guard.module.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { createSignRoute } from '#src/modules/safe/sign/sign.route.ts';
import { SIGN_MESSAGES } from '#src/modules/safe/sign/sign.messages.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { createSignModule } from '#src/modules/safe/sign/sign.module.ts';
import { createYubiKeyModule } from '#src/core/yubikey/yubikey.module.ts';
import type { Run, FakeCard, SafeTxFixture } from '#src/testing/testing.types.ts';
import { errorLine, maskedPrompt, visiblePrompt } from '#src/testing/screen-text.ts';
import { runSign, signerOf, areAllResetAndReleased } from '#src/testing/sign-run.ts';
import { SIGN_COMMANDS, CONFIG_KEY_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { parseSigningRequest } from '#src/modules/safe/sign/safe/safe-transaction.ts';
import { timing, CODE_POINT as CP, DISCOVERY_HEADERS } from '#src/testing/testing.constants.ts';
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

/**
 * Signs {@link txJson} with the only key connected, confirming it, typing "sign" and the PIN.
 *
 * @returns {Promise<{ run: Run; card: FakeCard; reader: FakeReader }>} The run, the card and its reader.
 */
async function signWithOnlyKey(): Promise<{ run: Run; card: FakeCard; reader: FakeReader }> {
  const card = fakeCard();
  const reader = new FakeReader(readerName, { card });
  const run = await runSign([txJson], [[reader]], ['y\r', `${pin}\r`, 'sign\r', `${pin}\r`]);
  return { run, card, reader };
}

/**
 * Builds two keys with different serials, in two readers.
 *
 * @returns {{ cards: [FakeCard, FakeCard]; readers: FakeReader[] }} The cards, and their readers in the same order.
 */
function twoKeys(): { cards: [FakeCard, FakeCard]; readers: FakeReader[] } {
  const first = fakeCard();
  const second = fakeCard({ serial: otherSerial(first.serial) });
  const [firstReader = '', secondReader = ''] = fakeReaderNames(2);
  return {
    cards: [first, second],
    readers: [new FakeReader(firstReader, { card: first }), new FakeReader(secondReader, { card: second })],
  };
}

describe('runSignCommand', () => {
  it('unlocks the only key, locks it for the review, unlocks it again to sign, and prints only the signature', async () => {
    const { run, card } = await signWithOnlyKey();
    expect(run.exitCode).toBe(0);
    expect(await signerOfHash(run.stdout)).toBe(card.address);
    const verifier = derivePinVerifier(Buffer.from(pin), card.kdf);
    expect(card.verifiedPins).toStrictEqual([verifier, verifier, verifier]);
    expect(card.headers).toStrictEqual([
      ...DISCOVERY_HEADERS,
      ...DISCOVERY_HEADERS,
      '00200082',
      ...DISCOVERY_HEADERS,
      ...DISCOVERY_HEADERS,
      '00200081',
      '00200082',
      '002A9E9A',
    ]);
    expect(run.allowlists).toStrictEqual([CONFIG_KEY_COMMANDS, SIGN_COMMANDS]);
  });

  it('asks for the PIN before the transaction, again after "sign", and never shows the PIN', async () => {
    const { run, card } = await signWithOnlyKey();
    const { stderr } = run;
    expect(stderr).toContain(`${visiblePrompt('Use this YubiKey? [y/N]: ')}y\n`);
    expect(stderr).toContain(
      `│   safeTxHash:      ${hash}\n│   Signer:          ${card.address}\n${EMOJI.success} Warnings: none\n`,
    );
    const [beforePin, review, afterReview] = stderr.split(`PIN tries left: 3\n${maskedPrompt('YubiKey user PIN: ')}\n`);
    expect(beforePin).not.toContain(hash);
    expect(review).toContain('Type "sign"');
    expect(afterReview).toContain('Touch your YubiKey');
    expect(stderr).not.toContain(pin);
  });

  it('restores the terminal and the signal handlers, and resets and releases the card after each session', async () => {
    const { run, reader } = await signWithOnlyKey();
    expect(run.signals.handlerCount()).toBe(0);
    expect(run.signals.exitCodes).toStrictEqual([]);
    expect(run.terminal.rawModes).toStrictEqual([true, false]);
    expect(run.terminal.listenerCount('data')).toBe(0);
    expect(run.contexts).toHaveLength(3);
    expect(reader.connectCount).toBe(3);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });
});

describe('runSignCommand key choice', () => {
  it('picks the key matching --signer without a selection prompt', async () => {
    const { cards, readers } = twoKeys();
    const pinned = await runSign([txJson, '--signer', cards[1].address], [readers], [`${pin}\r`, 'sign\r', `${pin}\r`]);
    expect(pinned.exitCode).toBe(0);
    expect(await signerOfHash(pinned.stdout)).toBe(cards[1].address);
    expect(pinned.stderr).not.toContain('Select a YubiKey');
  });

  it('lets the user pick a key without --signer', async () => {
    const { cards, readers } = twoKeys();
    const picked = await runSign([txJson], [readers], ['1\r', `${pin}\r`, 'sign\r', `${pin}\r`]);
    expect(picked.exitCode).toBe(0);
    expect(await signerOfHash(picked.stdout)).toBe(cards[0].address);
    expect(picked.stderr).toContain('Select a YubiKey [1-2]: 1\n');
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
    const { exitCode, stdout, stderr, contexts } = await runSign(
      [txJson],
      [[reader]],
      ['y\r', `${pin}\r`, 'sign\r', '12\u0003'],
    );
    expect(exitCode).toBe(130);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('YubiKey user PIN: \nPIN entry cancelled\n');
    expect(card.headers).not.toContain('00200081');
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });
});

describe('runSignCommand failures', () => {
  it('signs in the same run after a wrong PIN, without choosing the key or confirming again', async () => {
    const card = fakeCard({ wrongPins: 1 });
    const { exitCode, stderr } = await runSign(
      [txJson, '--signer', card.address],
      [[new FakeReader(readerName, { card })]],
      [`${fakePin()}\r`, `${pin}\r`, 'sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(0);
    expect(stderr).toContain(YUBIKEY_MESSAGES.wrongPin);
  });

  it('reports a blocked PIN on one line with exit code 1 after three wrong PINs', async () => {
    const card = fakeCard({ wrongPins: 3 });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr, contexts } = await runSign(
      [txJson, '--signer', card.address],
      [[reader]],
      [`${pin}\r`, `${pin}\r`, 'yes\r', `${pin}\r`],
    );
    expect(exitCode).toBe(1);
    expect(stderr).toEndWith(`Error: ${CARD_MESSAGES.pinBlocked}\n`);
    expect(stderr).not.toContain(hash);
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
  it('keeps the signature, and warns, when the card cannot be reset at the end', async () => {
    const card = fakeCard();
    const reader = new FakeReader(readerName, { card, disconnectError: new Error('reset failed') });
    const discovery = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runSign(
      [txJson, '--signer', card.address],
      [[discovery], [discovery], [reader]],
      [`${pin}\r`, 'sign\r', `${pin}\r`],
    );
    expect(exitCode).toBe(0);
    expect(await signerOfHash(stdout)).toBe(card.address);
    expect(stderr).toContain(GUARD_MESSAGES.closeFailed);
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
    const stdout = new FakeOutput();
    const yubiKey = createYubiKeyModule({
      createPcscContext: () => {
        throw thrown;
      },
      timing,
    });
    const io = { terminal, stdout, stderr: terminal.screen, signals: new FakeSignals() };
    const guards = createGuardModule({ ...io, yubiKey, config: boundConfig(fakeConfig()) });
    const module = createSignModule({ stdout, http: new FakeHttp([]).fetch });
    const exitCode = await createSignRoute(loaderOf(module), loaderOf(guards.signer)).run([txJson]);
    expect(exitCode).toBe(1);
    expect(terminal.screen.text).toBe(printed);
    expect(terminal.rawModes).toStrictEqual([true, false]);
  });
});
