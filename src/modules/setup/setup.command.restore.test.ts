import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { deriveSigningKey } from '#src/core/crypto/seed.ts';
import { wordIndices } from '#src/testing/mnemonic-words.ts';
import { CLEAR_SCREEN } from '#src/modules/setup/setup.constants.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { fakeBytes, fakePublicKey, fakePassphrase, fakeSeedPhrase, fakeInvalidSeedPhrase } from '#src/testing/faker.ts';
import {
  runSetup,
  errorLines,
  slotAddress,
  cardInReader,
  mnemonicRuns,
  restoreSetupAnswers,
} from '#src/testing/setup-run.ts';

/**
 * The address a seed phrase and passphrase restore to.
 *
 * @param {string} phrase - The words, separated by single spaces.
 * @param {string} passphrase - The passphrase.
 *
 * @returns {Promise<string>} The checksummed address of the key at `m/44'/60'/0'/0/0`.
 */
async function restoredAddress(phrase: string, passphrase: string): Promise<string> {
  const derived = await deriveSigningKey(wordIndices(phrase), Buffer.from(passphrase, 'ascii'), fakeBytes);
  derived.key.destroy();
  return addressOf(derived.publicKey);
}

describe('runSetupCommand restoring a seed phrase', () => {
  it('restores the key of a seed phrase and passphrase, and prints its address', async () => {
    const { card, reader } = cardInReader();
    const phrase = fakeSeedPhrase();
    const passphrase = fakePassphrase(faker.number.int({ min: 12, max: 64 }));
    const typed = restoreSetupAnswers(card.adminPin, phrase, passphrase);
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);

    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${await restoredAddress(phrase, passphrase)}\n`);
    expect(slotAddress(card)).toBe(await restoredAddress(phrase, passphrase));
    expect(mnemonicRuns(`${stdout}${stderr}`, phrase, 2)).toStrictEqual([]);
    expect(stderr).not.toContain(passphrase);
    expect(stderr).not.toContain(CLEAR_SCREEN);
    expect(stderr).not.toContain(SETUP_MESSAGES.seedDonePrompt);
    expect(stderr).toContain(SETUP_MESSAGES.safeOwnerNote.restore);
    expect(stderr).not.toContain(SETUP_MESSAGES.safeOwnerNote.seed);
  });

  it('stops before writing when the words fail the checksum, before asking for the passphrase', async () => {
    const { card, reader } = cardInReader();
    const phrase = fakeInvalidSeedPhrase();
    const typed = restoreSetupAnswers(card.adminPin, phrase, fakePassphrase());
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);

    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.invalidSeedPhrase}`]);
    expect(card.headers).not.toContain(SETUP_WRITE_HEADER.IMPORT);
    expect(card.state.publicKey).toBeUndefined();
    expect(stderr).not.toContain(SETUP_MESSAGES.passphraseTitle);
    expect(stderr).not.toContain('Destroy');
    expect(mnemonicRuns(stderr, phrase, 2)).toStrictEqual([]);
  });

  it('replaces the key in the slot with the restored one once the user types "overwrite"', async () => {
    const { card, reader } = cardInReader({ publicKey: fakePublicKey() });
    const phrase = fakeSeedPhrase();
    const passphrase = fakePassphrase();
    const [select = '', ...rest] = restoreSetupAnswers(card.adminPin, phrase, passphrase);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);

    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${await restoredAddress(phrase, passphrase)}\n`);
    expect(slotAddress(card)).toBe(await restoredAddress(phrase, passphrase));
  });
});
