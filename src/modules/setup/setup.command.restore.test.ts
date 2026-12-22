import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { readCardInfo } from '#src/core/card/card-info.ts';
import { deriveSigningKeys } from '#src/core/crypto/seed.ts';
import { wordIndices } from '#src/testing/mnemonic-words.ts';
import { p2wpkhAddress } from '#src/core/crypto/bitcoin-address.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { bitcoinSettingViolations } from '#src/core/card/card-policy.ts';
import { CLEAR_SCREEN, TOUCH_FIXED_UIF } from '#src/modules/setup/setup.constants.ts';
import {
  fakeBytes,
  fakeNewPin,
  fakePublicKey,
  fakePassphrase,
  fakeSeedPhrase,
  fakeInvalidSeedPhrase,
} from '#src/testing/faker.ts';
import {
  runSetup,
  errorLines,
  setupOutput,
  slotAddress,
  cardInReader,
  mnemonicRuns,
  restoreSetupAnswers,
} from '#src/testing/setup-run.ts';

/**
 * The addresses a seed phrase and passphrase restore to, as setup prints them on stdout.
 *
 * @param {string} phrase - The words, separated by single spaces.
 * @param {string} passphrase - The passphrase.
 *
 * @returns {Promise<string>} The checksummed address of the key at `m/44'/60'/0'/0/0`, then the mainnet address of the
 * key at `m/84'/0'/0'/0/0`, each on its own line.
 */
async function restoredOutput(phrase: string, passphrase: string): Promise<string> {
  const { ethereum, bitcoin } = await deriveSigningKeys(
    wordIndices(phrase),
    Buffer.from(passphrase, 'ascii'),
    fakeBytes,
  );
  ethereum.key.destroy();
  bitcoin.key.destroy();
  return `${addressOf(ethereum.publicKey)}\n${p2wpkhAddress(bitcoin.publicKey, 'mainnet')}\n`;
}

/** A mainnet native SegWit (P2WPKH) address. */
const MAINNET_P2WPKH = /^bc1q[02-9ac-hj-np-z]{38}$/u;

describe('runSetupCommand restoring a seed phrase', () => {
  it('restores the key of a seed phrase and passphrase, and prints its address', async () => {
    const { card, reader } = cardInReader();
    const phrase = fakeSeedPhrase();
    const passphrase = fakePassphrase(faker.number.int({ min: 12, max: 64 }));
    const { exitCode, stdout, stderr } = await runSetup(
      [],
      [[reader]],
      restoreSetupAnswers(card.adminPin, phrase, passphrase),
    );

    expect(exitCode).toBe(0);
    expect(stdout).toBe(await restoredOutput(phrase, passphrase));
    expect(stdout).toBe(setupOutput(card));
    expect(mnemonicRuns(`${stdout}${stderr}`, phrase, 2)).toStrictEqual([]);
    expect(stderr).toContain(SETUP_MESSAGES.addressNote.restore);
    expect(
      [passphrase, CLEAR_SCREEN, SETUP_MESSAGES.seedDonePrompt, SETUP_MESSAGES.addressNote.seed].filter((text) =>
        stderr.includes(text),
      ),
    ).toStrictEqual([]);
  });

  it('stops before writing when the words fail the checksum, before asking for the passphrase', async () => {
    const { card, reader } = cardInReader();
    const phrase = fakeInvalidSeedPhrase();
    const typed = restoreSetupAnswers(card.adminPin, phrase, fakePassphrase());
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);

    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.invalidSeedPhrase}`]);
    expect(card.headers).not.toContain(SETUP_WRITE_HEADER.IMPORT);
    expect(card.state.publicKey).toBeUndefined();
    expect([SETUP_MESSAGES.passphraseTitle, 'Destroy'].filter((text) => stderr.includes(text))).toStrictEqual([]);
    expect(mnemonicRuns(stderr, phrase, 2)).toStrictEqual([]);
  });

  it('replaces the key in the slot with the restored one once the user types "overwrite"', async () => {
    const { card, reader } = cardInReader({ publicKey: fakePublicKey() });
    const phrase = fakeSeedPhrase();
    const passphrase = fakePassphrase();
    const [select = '', ...rest] = restoreSetupAnswers(card.adminPin, phrase, passphrase);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);

    expect(exitCode).toBe(0);
    expect(stdout).toBe(await restoredOutput(phrase, passphrase));
    expect(stdout).toBe(setupOutput(card));
  });
});

describe('runSetupCommand restoring both keys', () => {
  it('restores both addresses from one phrase', async () => {
    const { card, reader } = cardInReader();
    const phrase = fakeSeedPhrase();
    const passphrase = fakePassphrase();
    const { exitCode, stdout } = await runSetup([], [[reader]], restoreSetupAnswers(card.adminPin, phrase, passphrase));
    expect(exitCode).toBe(0);
    const [ethereum, bitcoin] = stdout.split('\n');
    expect(ethereum).toBe(slotAddress(card));
    expect(bitcoin).toMatch(MAINNET_P2WPKH);
    expect(stdout).toBe(await restoredOutput(phrase, passphrase));
  });
});

describe('runSetupCommand restoring onto a card that is already set up', () => {
  it('sets touch to fixed again for both keys, since replacing the keys turned it off', async () => {
    const adminPin = Buffer.from(fakeNewPin('admin'));
    const { card, reader } = cardInReader({
      adminPin,
      publicKey: fakePublicKey(),
      authPublicKey: fakePublicKey(),
      kdfDo: createKdfDo(fakeBytes).encoded,
      uif: TOUCH_FIXED_UIF,
      authUif: TOUCH_FIXED_UIF,
      pinOnce: true,
    });
    const [select = '', ...rest] = restoreSetupAnswers(adminPin, fakeSeedPhrase(), fakePassphrase());
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);

    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: setupOutput(card) });
    expect(bitcoinSettingViolations(await readCardInfo(card.transmit))).toStrictEqual([]);
    expect(card.state.uif).toStrictEqual(TOUCH_FIXED_UIF);
    expect(card.state.authUif).toStrictEqual(TOUCH_FIXED_UIF);
  });
});
