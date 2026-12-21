import type { Hex } from 'viem';
import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { char, escaped } from '#src/testing/unicode.ts';
import { emojiTitle } from '#src/core/terminal/layout.ts';
import { lowerCaseHex } from '#src/shared/encoding/hex.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { resultOrError } from '#src/testing/result-or-error.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { RawTerminal } from '#src/core/terminal/raw-terminal.ts';
import { selectYubiKey } from '#src/core/yubikey/key-selection.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { CODE_POINT as CP } from '#src/testing/testing.constants.ts';
import { heading, visiblePrompt } from '#src/testing/screen-text.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { BITCOIN_NETWORK } from '#src/shared/bitcoin/bitcoin.constants.ts';
import { fakePin, fakeSerial, fakeAddress, fakeReaderNames, fakeCompressedPublicKey } from '#src/testing/faker.ts';
import type {
  BitcoinYubiKey,
  ChoosableYubiKey,
  DiscoveredYubiKey,
  SelectableYubiKey,
} from '#src/core/yubikey/yubikey.types.ts';

const addressA: Hex = fakeAddress();
const addressB: Hex = fakeAddress();
const [readerA = '', readerBusy = '', readerB = ''] = fakeReaderNames(3);

const keyA: DiscoveredYubiKey = {
  available: true,
  readerName: readerA,
  serial: fakeSerial(),
  firmwareVersion: { major: 5, minor: 7, patch: 2 },
  address: addressA,
};
const keyB: DiscoveredYubiKey = {
  available: true,
  readerName: readerB,
  serial: fakeSerial(),
  firmwareVersion: { major: 5, minor: 4, patch: 3 },
  address: addressB,
};
const busy: DiscoveredYubiKey = { available: false, readerName: readerBusy, reason: 'Sharing violation' };

const listA = `  1) ${EMOJI.card} serial ${keyA.serial}  firmware 5.7.2  ${YUBIKEY_MESSAGES.keyOnCardLabel}  (${readerA})`;
const listBusy = `  -) ${EMOJI.unavailable} unavailable: Sharing violation  (${readerBusy})`;
const listB = `  2) ${EMOJI.card} serial ${keyB.serial}  firmware 5.4.3  ${YUBIKEY_MESSAGES.keyOnCardLabel}  (${readerB})`;
const discovered = heading(`${EMOJI.search} Discovered YubiKeys`);

/**
 * Runs the selection with scripted keystrokes.
 *
 * @param {readonly DiscoveredYubiKey<K>[]} keys - The discovered keys.
 * @param {Hex | undefined} signer - The `--signer` address, if any.
 * @param {string} [typed] - What the user types at the prompt.
 *
 * @returns {Promise<{ outcome: unknown; stderr: string }>} The chosen key or the error, and everything shown.
 */
async function select<K extends ChoosableYubiKey>(
  keys: readonly DiscoveredYubiKey<K>[],
  signer: Hex | undefined,
  typed?: string,
): Promise<{ outcome: unknown; stderr: string }> {
  const terminal = new FakeTerminal();
  if (typed !== undefined) {
    terminal.willType(typed);
  }
  const raw = RawTerminal.open(terminal, { onInterrupt: () => undefined, drainMs: 0 });
  const outcome = await resultOrError(selectYubiKey(keys, signer, { terminal: raw, stderr: terminal.screen }));
  raw.close();
  return { outcome, stderr: terminal.screen.text };
}

describe('selectYubiKey with --signer', () => {
  it('picks the one key whose address matches, case-insensitively, without prompting', async () => {
    const { outcome, stderr } = await select([keyA, busy, keyB], lowerCaseHex(addressB));
    expect(outcome).toBe(keyB);
    expect(stderr).toBe(
      `${heading(emojiTitle(EMOJI.card, 'Using YubiKey'))}  *) ${EMOJI.card} serial ${keyB.serial}  firmware 5.4.3  ${YUBIKEY_MESSAGES.keyOnCardLabel}  (${readerB})\n`,
    );
  });

  it('aborts with the discovered list when no key matches', async () => {
    const other: Hex = fakeAddress();
    const { outcome, stderr } = await select([keyA, busy], other);
    expect(asError(outcome).message).toBe(`No discovered YubiKey has the signer address ${other}`);
    expect(stderr).toBe(`${discovered}${listA}\n${listBusy}\n`);
  });
});

describe('selectYubiKey duplicate identities', () => {
  const duplicateMessage =
    'Two connected devices report the same serial or address; refusing (possible counterfeit device)';

  it.each([
    ['address', { ...keyB, address: lowerCaseHex(addressA) }],
    ['serial', { ...keyB, serial: keyA.serial }],
  ])('refuses two usable keys with the same %s, with or without --signer', async (_name, twin) => {
    for (const signer of [addressA, undefined]) {
      const { outcome, stderr } = await select([keyA, busy, twin], signer, '1\r');
      expect(asError(outcome).message).toBe(duplicateMessage);
      expect(stderr).not.toContain('Select a YubiKey');
    }
  });

  it('does not count an unavailable reader as a duplicate', async () => {
    const { outcome } = await select([keyA, { ...busy, readerName: keyA.readerName }], undefined, 'y\r');
    expect(outcome).toBe(keyA);
  });
});

describe('selectYubiKey without --signer', () => {
  it('lists the keys and takes the number typed', async () => {
    const { outcome, stderr } = await select([keyA, busy, keyB], undefined, '2\r');
    expect(outcome).toBe(keyB);
    expect(stderr).toBe(
      `${discovered}${listA}\n${listBusy}\n${listB}\n${visiblePrompt('Select a YubiKey [1-2]: ')}2\n`,
    );
  });

  it.each(['0', '3', '1x', '01', ''])('rejects the choice %p', async (typed) => {
    const { outcome } = await select([keyA, keyB], undefined, `${typed}\r`);
    expect(asError(outcome).message).toStartWith('Invalid YubiKey choice: ');
  });

  it.each(['y', 'Y'])('asks to confirm a single key and accepts %p', async (typed) => {
    const { outcome, stderr } = await select([keyA, busy], undefined, `${typed}\r`);
    expect(outcome).toBe(keyA);
    expect(stderr).toBe(`${discovered}${listA}\n${listBusy}\n${visiblePrompt('Use this YubiKey? [y/N]: ')}${typed}\n`);
  });

  it.each(['n', 'N', ''])('aborts when a single key is not confirmed (%p)', async (typed) => {
    const { outcome } = await select([keyA], undefined, `${typed}\r`);
    expect(asError(outcome).message).toBe('No YubiKey selected');
  });

  const pin = fakePin();
  it.each([
    [pin, '*'.repeat(pin.length)],
    ['yes', 'y**'],
  ])('masks and rejects %p at the confirmation of a single key', async (typed, echo) => {
    const { outcome, stderr } = await select([keyA], undefined, `${typed}\r`);
    expect(asError(outcome).message).toBe('Invalid YubiKey choice: not an accepted answer');
    expect(stderr).toEndWith(`Use this YubiKey? [y/N]: ${echo}\n`);
  });

  it('masks every character that is not a prefix of a listed key number', async () => {
    const { outcome, stderr } = await select([keyA, keyB], undefined, '123456\r');
    expect(asError(outcome).message).toBe('Invalid YubiKey choice: not an accepted answer');
    expect(stderr).toEndWith('Select a YubiKey [1-2]: 1*****\n');
  });

  it('names the card policy when it refused the only card that was read', async () => {
    const refused: DiscoveredYubiKey = { ...busy, reason: faker.lorem.sentence(), refused: true };
    const { outcome } = await select([refused, busy], undefined);
    expect(asError(outcome).message).toBe(YUBIKEY_MESSAGES.noCompliantKey);
  });

  it('fails with a hint when no key is usable', async () => {
    const { outcome, stderr } = await select([busy], undefined);
    expect(asError(outcome).message).toBe('No usable YubiKey found. If gpg is running, run: gpgconf --kill scdaemon');
    expect(stderr).toBe(`${discovered}${listBusy}\n`);
  });
});

describe('selectYubiKey display safety', () => {
  it('escapes control characters in reader names and failure reasons', async () => {
    const hostile: DiscoveredYubiKey = {
      ...keyA,
      readerName: `Yubico YubiKey${char(CP.ESC)}[2J${char(CP.RIGHT_TO_LEFT_OVERRIDE)}0`,
    };
    const failing: DiscoveredYubiKey = {
      available: false,
      readerName: 'Yubico\rYubiKey 1',
      reason: `card says ${char(CP.ESC)}]0;pwned${char(CP.BEL)}`,
    };
    const { stderr } = await select([hostile, failing], undefined, 'y\r');
    const escapedName = `Yubico YubiKey${escaped(CP.ESC)}[2J${escaped(CP.RIGHT_TO_LEFT_OVERRIDE)}0`;
    expect(stderr).toContain(
      `  1) ${EMOJI.card} serial ${keyA.serial}  firmware 5.7.2  ${YUBIKEY_MESSAGES.keyOnCardLabel}  (${escapedName})`,
    );
    expect(stderr).toContain(
      `  -) ${EMOJI.unavailable} unavailable: card says ${escaped(CP.ESC)}]0;pwned${escaped(CP.BEL)}  (Yubico${escaped(CP.CR)}YubiKey 1)`,
    );
    expect(stderr).not.toContain(char(CP.ESC));
  });
});

describe('selectYubiKey with empty candidates', () => {
  const emptyA: DiscoveredYubiKey<SelectableYubiKey> = { ...keyA, address: undefined };
  const emptyB: DiscoveredYubiKey<SelectableYubiKey> = { ...keyB, address: undefined };

  it('prints an empty candidate as an empty signature slot', async () => {
    const { outcome, stderr } = await select([emptyA], undefined, 'y\r');
    expect(outcome).toBe(emptyA);
    expect(stderr).toContain(
      `  1) ${EMOJI.card} serial ${keyA.serial}  firmware 5.7.2  empty signature slot  (${readerA})`,
    );
  });

  it('does not call two empty candidates with different serials duplicates', async () => {
    const { outcome } = await select([emptyA, emptyB], undefined, '2\r');
    expect(outcome).toBe(emptyB);
  });

  it('still refuses two empty candidates with the same serial', async () => {
    const { outcome } = await select([emptyA, { ...emptyB, serial: keyA.serial }], undefined, '1\r');
    expect(asError(outcome).message).toBe(YUBIKEY_MESSAGES.duplicateIdentity);
  });

  it('matches --signer only against defined addresses', async () => {
    const { outcome } = await select([emptyA, keyB], addressB);
    expect(outcome).toBe(keyB);
  });
});

describe('selectYubiKey with bitcoin keys', () => {
  const publicKey = fakeCompressedPublicKey();
  const bitcoinKey: BitcoinYubiKey = {
    available: true,
    readerName: readerA,
    serial: keyA.serial,
    firmwareVersion: { major: 5, minor: 7, patch: 2 },
    address: p2wpkhAddress(publicKey, BITCOIN_NETWORK.MAINNET),
    publicKey,
  };

  it('lists a bitcoin key without its bc1q address', async () => {
    const { outcome, stderr } = await select([bitcoinKey], undefined, 'y\r');
    expect(outcome).toBe(bitcoinKey);
    expect(stderr).toContain(
      `  1) ${EMOJI.card} serial ${keyA.serial}  firmware 5.7.2  ${YUBIKEY_MESSAGES.keyOnCardLabel}  (${readerA})`,
    );
    expect(stderr).not.toContain(bitcoinKey.address);
  });

  it('refuses two bitcoin keys with the same address', async () => {
    const twin: BitcoinYubiKey = { ...bitcoinKey, readerName: readerB, serial: keyB.serial };
    const { outcome } = await select([bitcoinKey, twin], undefined, '1\r');
    expect(asError(outcome).message).toBe(YUBIKEY_MESSAGES.duplicateIdentity);
  });
});
