import { faker } from '@faker-js/faker';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { runAddress } from '#src/testing/address-run.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import { DISCOVERY_HEADERS } from '#src/testing/testing.constants.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { cancelledAtTouch } from '#src/testing/cancelled-at-touch.ts';
import { ADDRESS_PATH } from '#src/modules/address/address.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { errorLine, maskedPrompt, visiblePrompt } from '#src/testing/screen-text.ts';
import { fakePin, fakeFlag, fakeBytes, fakeReaderName } from '#src/testing/faker.ts';

const readerName = fakeReaderName();
const pin = fakePin();

/**
 * Runs the address command to the end over one fake card, recording each length the random source is asked for.
 *
 * @returns {Promise<{ run: Run; card: FakeCard; reader: FakeReader; lengths: number[] }>} The run, the card, its
 * reader, and the lengths asked for.
 */
async function proveAddress(): Promise<{ run: Run; card: FakeCard; reader: FakeReader; lengths: number[] }> {
  const card = fakeCard();
  const reader = new FakeReader(readerName, { card });
  const lengths: number[] = [];
  /**
   * Records each requested length and returns faker bytes.
   *
   * @param {number} length - Bytes requested.
   *
   * @returns {Buffer} That many random bytes.
   */
  function random(length: number): Buffer {
    lengths.push(length);
    return fakeBytes(length);
  }
  const run = await runAddress([], [[reader]], ['y\r', `${pin}\r`], { random });
  return { run, card, reader, lengths };
}

describe('runAddressCommand', () => {
  it('has the card sign a fresh random challenge with the user PIN, then prints only the address', async () => {
    const { run, card, lengths } = await proveAddress();
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${card.address}\n`);
    expect(lengths).toStrictEqual([32]);
    expect(card.verifiedPins).toStrictEqual([derivePinVerifier(Buffer.from(pin), card.kdf)]);
    expect(card.headers).toStrictEqual([...DISCOVERY_HEADERS, ...DISCOVERY_HEADERS, '00200081', '002A9E9A']);
    expect(run.allowlists).toStrictEqual([SIGN_COMMANDS]);
  });

  it('asks to use the key, explains the proof, asks for the PIN and the touch, and never shows the PIN', async () => {
    const { stderr } = (await proveAddress()).run;
    expect(stderr).toContain(`${visiblePrompt('Use this YubiKey? [y/N]: ')}y\n`);
    expect(stderr).toContain(
      `PIN tries left: 3\n${maskedPrompt('YubiKey user PIN: ')}\n${EMOJI.key} ${ADDRESS_MESSAGES.proofNotice}\n`,
    );
    expect(stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(stderr).toContain('Touch your YubiKey');
    expect(stderr).toEndWith(`${EMOJI.success} ${ADDRESS_MESSAGES.proven}\n`);
    expect(stderr).not.toContain(pin);
  });

  it('restores the terminal, removes its signal handlers, and resets and releases the card', async () => {
    const { run, reader } = await proveAddress();
    expect(run.terminal.rawModes).toStrictEqual([true, false]);
    expect(run.signals.handlerCount()).toBe(0);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });

  it('refuses any argument before touching a card or the terminal', async () => {
    const { exitCode, stdout, stderr, terminal, contexts } = await runAddress([faker.string.alpha(8)], [[]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('Error: ykwallet address takes no arguments. Usage: ykwallet address\n');
    expect(terminal.rawModes).toStrictEqual([]);
    expect(contexts).toStrictEqual([]);
  });
});

describe('runAddressCommand option refusals', () => {
  it('refuses an option, pointing to the help of address', async () => {
    const flag = fakeFlag();
    const { exitCode, stderr, contexts } = await runAddress([flag], [[]]);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, ADDRESS_PATH)));
    expect(contexts).toStrictEqual([]);
  });
});

describe('runAddressCommand refusals', () => {
  it('prints no address when the card signs with another key than the one it reports', async () => {
    const card = fakeCard({ signingKey: fakeBytes(32) });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, contexts } = await runAddress([], [[reader]], ['y\r', `${pin}\r`]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith('Error: Signature does not recover to the YubiKey address\n');
    expect(stderr).not.toContain(ADDRESS_MESSAGES.proven);
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });

  it('prints no address and does not sign when the card refuses the PIN', async () => {
    const card = fakeCard({ wrongPins: 3 });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr } = await runAddress(
      [],
      [[reader]],
      ['y\r', `${pin}\r`, `${pin}\r`, 'yes\r', `${pin}\r`],
    );
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(CARD_MESSAGES.pinBlocked);
    expect(stderr).not.toContain(ADDRESS_MESSAGES.proofNotice);
    expect(card.headers).not.toContain('002A9E9A');
  });
});

describe('runAddressCommand card policy', () => {
  it.each([
    ['a blocked user PIN', { pwStatus: '00 7F 7F 7F 00 00 03' }, 'unavailable: The user PIN is blocked'],
    ['a blocked admin PIN', { adminPinTries: 0 }, 'unavailable: The admin PIN is blocked'],
    ['PIN hashing (KDF) off', { kdfDo: hexBytes('81 01 00') }, 'unavailable: card policy: PIN hashing (KDF) is off'],
    ['touch off', { uif: '00 20' }, 'unavailable: card policy: Signature touch policy is off'],
  ])('refuses a card with %s at discovery, before any prompt', async (_name, options, listed) => {
    const card = fakeCard(options);
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, contexts } = await runAddress([], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(listed);
    expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.noCompliantKey));
    expect(stderr).not.toContain('Use this YubiKey?');
    expect(contexts).toHaveLength(1);
    expect(card.verifiedPins).toStrictEqual([]);
  });

  it('refuses old firmware at discovery, without offering an override', async () => {
    const card = fakeCard({ firmware: '05 04 03' });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stderr } = await runAddress([], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toContain('unavailable: card policy: Firmware 5.4.3 is vulnerable to EUCLEAK');
    expect(stderr).not.toContain('--i-accept-old-firmware');
  });

  it('aborts when the key in the chosen reader changed after selection', async () => {
    const card = fakeCard();
    const original = new FakeReader(readerName, { card });
    const swapped = new FakeReader(readerName, { card: fakeCard({ serial: card.serial }) });
    const { exitCode, stdout, stderr, contexts } = await runAddress([], [[original], [swapped]], ['y\r']);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith(`Error: ${YUBIKEY_MESSAGES.keyChanged(readerName)}\n`);
    expect(stderr).not.toContain('YubiKey user PIN');
    expect(areAllResetAndReleased([original, swapped], contexts)).toBe(true);
  });
});

describe('runAddressCommand signals', () => {
  it('raises SIGINT on Ctrl+C during the touch wait, resets the card, exits 130 and prints no address', async () => {
    const { signals, terminal, card } = cancelledAtTouch();
    const discovery = new FakeReader(readerName, { card });
    const session = new FakeReader(readerName, { card });
    const { stdout, contexts } = await runAddress([], [[discovery], [session]], ['y\r', `${pin}\r`], {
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
