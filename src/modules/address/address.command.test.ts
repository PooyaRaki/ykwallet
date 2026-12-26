import { faker } from '@faker-js/faker';
import { fakeCard } from '#src/testing/fake-card.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { configCard } from '#src/testing/config-card.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { runAddress } from '#src/testing/address-run.ts';
import { derivePinVerifier } from '#src/core/openpgp/kdf.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import type { Run, FakeCard } from '#src/testing/testing.types.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { DISCOVERY_HEADERS } from '#src/testing/testing.constants.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { cancelledAtTouch } from '#src/testing/cancelled-at-touch.ts';
import { ADDRESS_PATH } from '#src/modules/address/address.constants.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { ADDRESS_MESSAGES } from '#src/modules/address/address.messages.ts';
import { errorLine, maskedPrompt, visiblePrompt } from '#src/testing/screen-text.ts';
import { SIGN_COMMANDS, CONFIG_KEY_COMMANDS, BITCOIN_SIGN_COMMANDS } from '#src/core/apdu/apdu.constants.ts';
import { fakePin, fakeFlag, fakeWord, fakeBytes, fakeScalar, fakeSerial, fakeReaderName } from '#src/testing/faker.ts';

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
  it('has each key sign a fresh random challenge after one user PIN, then prints only the addresses', async () => {
    const { run, card, lengths } = await proveAddress();
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${card.address}\n${p2wpkhAddress(card.bitcoinPublicKey, 'mainnet')}\n`);
    expect(lengths).toStrictEqual([32, 32]);
    const verifier = derivePinVerifier(Buffer.from(pin), card.kdf);
    expect(card.verifiedPins).toStrictEqual([verifier, verifier]);
    const readBothKeys = [...DISCOVERY_HEADERS, '00CA006E', '00478100'];
    expect(card.headers).toStrictEqual([
      ...readBothKeys,
      ...readBothKeys,
      '00200081',
      '00200082',
      '002A9E9A',
      '00880000',
    ]);
    expect(run.allowlists).toStrictEqual([SIGN_COMMANDS, CONFIG_KEY_COMMANDS, BITCOIN_SIGN_COMMANDS]);
  });

  it('asks to use the key, explains the proof, asks for one PIN and two touches, and never shows the PIN', async () => {
    const { stderr } = (await proveAddress()).run;
    expect(stderr).toContain(`${visiblePrompt('Use this YubiKey? [y/N]: ')}y\n`);
    expect(stderr).toContain(
      `PIN tries left: 3\n${maskedPrompt('YubiKey user PIN: ')}\n${EMOJI.key} ${ADDRESS_MESSAGES.ethereumProofNotice}\n`,
    );
    expect(stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(stderr.split(YUBIKEY_MESSAGES.touchRequest)).toHaveLength(3);
    expect(stderr).toContain(
      `${EMOJI.success} ${ADDRESS_MESSAGES.ethereumProven}\n${ADDRESS_MESSAGES.networkNotice('mainnet')}\n${EMOJI.key} ${ADDRESS_MESSAGES.bitcoinProofNotice}\n`,
    );
    expect(stderr).toEndWith(`${EMOJI.success} ${ADDRESS_MESSAGES.bitcoinProven}\n`);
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

describe('runAddressCommand and the Bitcoin address', () => {
  it('is on the network the configuration sets', async () => {
    const { card, config } = configCard({ bitcoin: { network: 'signet' } });
    const reader = new FakeReader(readerName, { card });
    const run = await runAddress([], [[reader]], ['y\r', `${pin}\r`], { configSources: config.sources });
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${card.address}\n${p2wpkhAddress(card.bitcoinPublicKey, 'signet')}\n`);
    expect(run.stderr).toContain(ADDRESS_MESSAGES.networkNotice('signet'));
    expect(card.headers).not.toContain('00DA0103');
  });

  it.each([
    ['holds no Bitcoin key', { emptyAuthSlot: true }, CARD_MESSAGES.emptyBitcoinSlot],
    ['holds another key in its place', { foreignAuthKey: true }, CARD_MESSAGES.notBitcoinKey],
    ['lets the Bitcoin key sign without a touch', { authUif: '00 20' }, CARD_MESSAGES.authenticationTouchPolicy('off')],
  ])('is left out, saying why, when the card %s', async (_case, options, reason) => {
    const card = fakeCard(options);
    const reader = new FakeReader(readerName, { card });
    const run = await runAddress([], [[reader]], ['y\r', `${pin}\r`]);
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${card.address}\n`);
    expect(run.stderr).toContain(reason);
    expect(run.stderr.split(YUBIKEY_MESSAGES.touchRequest)).toHaveLength(2);
    expect(card.headers).not.toContain('00880000');
  });

  it('is not printed, unlike the proven Ethereum one, when the card signs with another Bitcoin key than it reports', async () => {
    const card = fakeCard({ authSigningKey: fakeScalar() });
    const reader = new FakeReader(readerName, { card });
    const { exitCode, stdout, stderr, contexts } = await runAddress([], [[reader]], ['y\r', `${pin}\r`]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe(`${card.address}\n`);
    expect(stderr).toEndWith(errorLine(CARD_MESSAGES.bitcoinSignatureMismatch));
    expect(stderr).not.toContain(ADDRESS_MESSAGES.bitcoinProven);
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });
});

describe('runAddressCommand without a configuration it can use', () => {
  it('uses mainnet on a machine that has no file, though the card holds a key for one', async () => {
    const { card } = configCard({ bitcoin: { network: 'signet' } });
    const run = await runAddress([], [[new FakeReader(readerName, { card })]], ['y\r', `${pin}\r`]);
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${card.address}\n${p2wpkhAddress(card.bitcoinPublicKey, 'mainnet')}\n`);
    expect(run.stderr).not.toContain(EMOJI.alert);
  });

  it.each([
    ['was encrypted with a key the card lost', { config: { bitcoin: { network: 'signet' } } }, 'holds no key'],
    ['is plain', { text: JSON.stringify({ bitcoin: { network: 'signet' } }) }, 'is not encrypted'],
    ['is not JSON', { text: fakeWord() }, 'is not valid JSON'],
    ['comes with a malformed API key', { environment: { YKWALLET_API_KEY: 'a b' } }, 'without spaces'],
  ])('uses mainnet, saying why, when the configuration %s', async (_case, options, reason) => {
    const serial = fakeSerial();
    const card = fakeCard({ serial });
    const { sources } = fakeConfig({ serial, ...options });
    const reader = new FakeReader(readerName, { card });
    const run = await runAddress([], [[reader]], ['y\r', `${pin}\r`], { configSources: sources });
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${card.address}\n${p2wpkhAddress(card.bitcoinPublicKey, 'mainnet')}\n`);
    expect(run.stderr).toContain(`${EMOJI.alert} ${ADDRESS_MESSAGES.defaultNetwork('mainnet', '')}`);
    expect(run.stderr).toContain(reason);
  });
});

describe('runAddressCommand and a card without a usable Ethereum key', () => {
  it.each([
    ['holds none', { emptySlot: true }, CARD_MESSAGES.emptySlot],
    ['holds another key in its place', { foreignKey: true }, CARD_MESSAGES.notEthereumKey],
  ])('prints only the Bitcoin address, saying why, when the card %s', async (_case, options, reason) => {
    const card = fakeCard(options);
    const run = await runAddress([], [[new FakeReader(readerName, { card })]], ['y\r', `${pin}\r`]);
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${p2wpkhAddress(card.bitcoinPublicKey, 'mainnet')}\n`);
    expect(run.stderr).toContain(ADDRESS_MESSAGES.noEthereumAddress(reason));
    expect(card.headers).not.toContain('002A9E9A');
  });

  it('refuses a card with neither key at discovery', async () => {
    const card = fakeCard({ emptySlot: true, emptyAuthSlot: true });
    const run = await runAddress([], [[new FakeReader(readerName, { card })]]);
    expect(run.exitCode).toBe(1);
    expect(run.stdout).toBe('');
    expect(run.stderr).toContain(CARD_MESSAGES.emptySlot);
    expect(card.verifiedPins).toStrictEqual([]);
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
    expect(stderr).not.toContain(ADDRESS_MESSAGES.ethereumProven);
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
    expect(stderr).not.toContain(ADDRESS_MESSAGES.ethereumProofNotice);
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

describe('runAddressCommand and a changed Bitcoin key', () => {
  it('aborts before the PIN when only the Bitcoin key changed after selection', async () => {
    const keys = { serial: fakeSerial(), privateKey: fakeScalar() };
    const original = new FakeReader(readerName, { card: fakeCard(keys) });
    const swapped = new FakeReader(readerName, { card: fakeCard(keys) });
    const { exitCode, stdout, stderr } = await runAddress([], [[original], [swapped]], ['y\r']);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toEndWith(errorLine(YUBIKEY_MESSAGES.keyChanged(readerName)));
  });
});

describe('runAddressCommand signals', () => {
  it('keeps the Ethereum address it printed when Ctrl+C comes during the second touch wait', async () => {
    const { signals, terminal, card } = cancelledAtTouch(2);
    const reader = new FakeReader(readerName, { card });
    const { stdout, contexts } = await runAddress([], [[reader]], ['y\r', `${pin}\r`], { signals, terminal });
    expect(signals.exitCodes).toStrictEqual([130]);
    expect(stdout).toBe(`${card.address}\n`);
    expect(areAllResetAndReleased([reader], contexts)).toBe(true);
  });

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
