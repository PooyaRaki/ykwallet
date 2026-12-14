import { faker } from '@faker-js/faker';
import { validateMnemonic } from '@scure/bip39';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { deriveSigningKey } from '#src/core/crypto/seed.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { wordIndices } from '#src/testing/mnemonic-words.ts';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import { SETUP_PATH } from '#src/modules/setup/setup.constants.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import type { Run, FakeSetupCard } from '#src/testing/testing.types.ts';
import { SEED_GRID_LINE, SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { fakeFlag, fakeBytes, fakeNewPin, fakePublicKey, fakePassphrase } from '#src/testing/faker.ts';
import {
  runSetup,
  afterClear,
  errorLines,
  slotAddress,
  cardInReader,
  mnemonicRuns,
  seedOnScreen,
  writeHeaders,
  plainSetupAnswers,
} from '#src/testing/setup-run.ts';

const {
  IMPORT,
  PUT_KDF,
  PUT_UIF,
  RESET_PW1,
  CHANGE_PW3,
  VERIFY_PW3,
  PUT_ATTRIBUTES,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

/**
 * Sets up an empty card with every setting, new PINs and a new seed with a passphrase.
 *
 * @returns {Promise<{ run: Run; card: FakeSetupCard; reader: FakeReader; passphrase: string; secrets: string[] }>}
 * The run, the card and its reader, the passphrase, and every secret typed (the PINs and the passphrase).
 */
async function setUpEmptyCard(): Promise<{
  run: Run;
  card: FakeSetupCard;
  reader: FakeReader;
  passphrase: string;
  secrets: string[];
}> {
  const { card, reader } = cardInReader();
  const [newAdminPin, newUserPin] = [fakeNewPin('admin'), fakeNewPin('user')];
  const passphrase = fakePassphrase(faker.number.int({ min: 12, max: 64 }));
  const answers = ['y', '1', 'y', 'y', card.adminPin, newAdminPin, newAdminPin, newUserPin, newUserPin];
  const typed = [...answers, passphrase, passphrase, 'done'].map((answer) => `${answer}\r`);
  const run = await runSetup([], [[reader]], typed);
  return { run, card, reader, passphrase, secrets: [card.adminPin.toString(), newAdminPin, newUserPin, passphrase] };
}

describe('runSetupCommand', () => {
  it('sets up an empty card with a new seed and prints only the address, which the seed on screen backs up', async () => {
    const { run, card, passphrase } = await setUpEmptyCard();
    expect(run.exitCode).toBe(0);
    const address = slotAddress(card);
    expect(run.stdout).toBe(`${address}\n`);
    const backup = await deriveSigningKey(wordIndices(seedOnScreen(run.stderr)), Buffer.from(passphrase), fakeBytes);
    expect(address).toBe(addressOf(backup.publicKey));
    backup.key.destroy();
  });

  it('shows the address and the Safe owner note once the screen is cleared, and never shows a secret', async () => {
    const { run, card, secrets } = await setUpEmptyCard();
    const shown = afterClear(run.stderr);
    expect(shown).toContain(`${EMOJI.party} ${SETUP_MESSAGES.addressTitle}`);
    expect(shown).toContain(`│   ${slotAddress(card)}   │`);
    expect(shown).toContain(`${EMOJI.safe} ${SETUP_MESSAGES.safeOwnerNote.seed}`);
    expect(run.stderr).not.toContain(SETUP_MESSAGES.policyReminder(''));
    expect(secrets.filter((secret) => run.stderr.includes(secret))).toStrictEqual([]);
  });

  it('turns on touch and the PIN policy, restores the terminal, and resets and releases the card', async () => {
    const { run, card, reader } = await setUpEmptyCard();
    expect(card.state.uif).toStrictEqual(Buffer.from([0x02, 0x20]));
    expect(card.state.pinValidity).toBe(0);
    expect(run.terminal.rawModes).toStrictEqual([true, false]);
    expect(run.signals.handlerCount()).toBe(0);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });

  it('reminds of the sign policy item left off, and writes the key and the touch policy', async () => {
    const { card, reader } = cardInReader();
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    expect(stderr.split(SETUP_MESSAGES.policyReminder(''))).toHaveLength(2);
    expect(card.state.uif).toStrictEqual(Buffer.from([0x02, 0x20]));
    expect(writeHeaders(card.headers)).toStrictEqual([
      VERIFY_PW3,
      VERIFY_PW3,
      PUT_KDF,
      VERIFY_PW3,
      RESET_PW1,
      CHANGE_PW3,
      VERIFY_PW3,
      PUT_ATTRIBUTES,
      IMPORT,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_UIF,
    ]);
  });
});

describe('runSetupCommand on a card with the KDF on', () => {
  it('keeps the KDF, requires a new admin PIN in place of the factory one and offers a new user PIN', async () => {
    const { card, reader } = cardInReader({ kdfDo: createKdfDo(fakeBytes).encoded });
    const newAdminPin = fakeNewPin('admin');
    const passphrase = fakePassphrase();
    const typed = ['y', '1', 'n', card.adminPin, newAdminPin, newAdminPin, 'n', passphrase, passphrase, 'done'];
    const { exitCode, stdout, stderr } = await runSetup(
      [],
      [[reader]],
      typed.map((answer) => `${answer}\r`),
    );
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    expect(stderr).toContain(SETUP_MESSAGES.kdfAlreadyOn);
    expect(writeHeaders(card.headers).filter((header) => header === PUT_KDF || header === RESET_PW1)).toStrictEqual([]);
  });

  it('keeps the KDF and the PINs when the admin PIN is not the factory one, offering both new PINs', async () => {
    const adminPin = Buffer.from(fakeNewPin('admin'));
    const { card, reader } = cardInReader({ kdfDo: createKdfDo(fakeBytes).encoded, adminPin });
    const passphrase = fakePassphrase();
    const typed = ['y\r', '1\r', 'n\r', `${adminPin}\r`, 'n\r', 'n\r', `${passphrase}\r`, `${passphrase}\r`, 'done\r'];
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: `${slotAddress(card)}\n` });
    expect(stderr).toContain(SETUP_MESSAGES.kdfAlreadyOn);
    expect(stderr).not.toContain(adminPin.toString());
    expect(
      writeHeaders(card.headers).filter(
        (header) => header === PUT_KDF || header === RESET_PW1 || header === CHANGE_PW3,
      ),
    ).toStrictEqual([]);
  });
});

describe('runSetupCommand with a key in the slot', () => {
  it('aborts with nothing written when the slot holds a key and the answer is not "overwrite"', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(addressOf(publicKey));
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('asks for "overwrite" when the slot holds a key whose fingerprint is all zero', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey, fingerprint: Buffer.alloc(20) });
    const { exitCode, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(SETUP_MESSAGES.overwritePrompt);
    expect(stderr).toContain(addressOf(publicKey));
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('replaces the key in the slot once the user types "overwrite"', async () => {
    const { card, reader } = cardInReader({ publicKey: fakePublicKey() });
    const [select = '', ...rest] = plainSetupAnswers(card.adminPin);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
  });
});

describe('runSetupCommand refusals before any write', () => {
  it('refuses any argument with the usage line, before touching PC/SC', async () => {
    const { reader } = cardInReader();
    const { exitCode, stdout, stderr, contexts } = await runSetup([faker.lorem.word()], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(errorLine(`${SETUP_MESSAGES.usage}`));
    expect(contexts).toStrictEqual([]);
  });

  it('refuses an option, pointing to the help of setup, before touching PC/SC', async () => {
    const { reader } = cardInReader();
    const flag = fakeFlag();
    const { exitCode, stderr, contexts } = await runSetup([flag], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, SETUP_PATH)));
    expect(contexts).toStrictEqual([]);
  });

  it('refuses firmware older than 5.7.0 before asking anything after the selection', async () => {
    const { card, reader } = cardInReader({ firmware: '05 04 03' });
    const { exitCode, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stderr).not.toContain(SETUP_MESSAGES.settingsTitle);
    const [line] = errorLines(stderr);
    expect(line).toContain('5.4.3');
    expect(line).toContain('5.7.0');
    expect(stderr).not.toContain(SETUP_MESSAGES.adminPinPrompt);
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('asks again at once after a wrong admin PIN, before the seed, and sets the card up', async () => {
    const { card, reader } = cardInReader();
    const typed = plainSetupAnswers(card.adminPin).toSpliced(3, 0, `${fakeNewPin('admin')}\r`);
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    expect(stderr.indexOf('Wrong admin PIN')).toBeLessThan(stderr.indexOf('Recovery phrase'));
    expect(card.state.adminPinTries).toBe(3);
  });
});

describe('runSetupCommand seed display', () => {
  it('refuses to start when stderr is not a terminal, before it talks to any card', async () => {
    const { card, reader } = cardInReader();
    const terminal = new FakeTerminal();
    terminal.screen.isTTY = false;
    const { exitCode, stdout, stderr, contexts } = await runSetup([], [[reader]], [], { terminal });
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(errorLine(SETUP_MESSAGES.stderrRedirected));
    expect(contexts).toStrictEqual([]);
    expect(card.headers).toStrictEqual([]);
    expect(terminal.rawModes).toStrictEqual([]);
  });

  it('exits 130 with nothing written on Ctrl+C at the seed confirmation, and clears the screen', async () => {
    const { card, reader } = cardInReader();
    const typed = plainSetupAnswers(card.adminPin).with(-1, '\u0003');
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(130);
    expect(stdout).toBe('');
    expect(writeHeaders(card.headers)).toStrictEqual([VERIFY_PW3]);
    expect(afterClear(stderr)).not.toContain(seedOnScreen(stderr));
  });

  it.each([
    ['succeeds', {}],
    ['fails at the fingerprint', { failOn: PUT_FINGERPRINT }],
  ])('never shows the seed after the screen is cleared, nor on stdout, when the run %s', async (_, options) => {
    const { card, reader } = cardInReader(options);
    const { stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    const mnemonic = seedOnScreen(stderr);
    expect(validateMnemonic(mnemonic, wordlist)).toBe(true);
    expect(stdout).not.toBe('');
    expect(afterClear(stderr)).not.toBe('');
    expect(mnemonicRuns(stdout, mnemonic, 3)).toStrictEqual([]);
    expect(mnemonicRuns(afterClear(stderr), mnemonic, 3)).toStrictEqual([]);
    expect(afterClear(stderr)).not.toMatch(SEED_GRID_LINE);
  });
});
