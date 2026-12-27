import { faker } from '@faker-js/faker';
import { validateMnemonic } from '@scure/bip39';
import { expect, describe, test as it } from 'vitest';
import { addressOf } from '#src/testing/address-of.ts';
import { createKdfDo } from '#src/core/openpgp/kdf.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { painterFor } from '#src/core/terminal/painter.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { deriveSigningKeys } from '#src/core/crypto/seed.ts';
import { wordIndices } from '#src/testing/mnemonic-words.ts';
import { wordlist } from '@scure/bip39/wordlists/english.js';
import type { FakeReader } from '#src/testing/fake-reader.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { areAllResetAndReleased } from '#src/testing/sign-run.ts';
import { FakeColorOutput } from '#src/testing/fake-color-output.ts';
import type { StyleRole } from '#src/core/terminal/terminal.types.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import type { Run, FakeSetupCard } from '#src/testing/testing.types.ts';
import { SETUP_PATH, CLEAR_SCREEN } from '#src/modules/setup/setup.constants.ts';
import { SEED_GRID_LINE, SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { fakeFlag, fakeBytes, fakeNewPin, fakeSerial, fakePassphrase } from '#src/testing/faker.ts';
import {
  runSetup,
  afterClear,
  errorLines,
  setupOutput,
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
  PUT_AUTH_UIF,
  PUT_PW_STATUS,
  PUT_GENERATION_TIME,
  PUT_AUTH_ATTRIBUTES,
  PUT_AUTH_FINGERPRINT,
  PUT_AUTH_GENERATION_TIME,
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
  const answers = ['y', '1', card.adminPin, newAdminPin, newAdminPin, newUserPin, newUserPin];
  const typed = [...answers, passphrase, passphrase, 'done'].map((answer) => `${answer}\r`);
  const run = await runSetup([], [[reader]], typed);
  return { run, card, reader, passphrase, secrets: [card.adminPin.toString(), newAdminPin, newUserPin, passphrase] };
}

/**
 * Paints a symbol without its closing escape codes, which change inside other painted text.
 *
 * @param {string} symbol - The symbol.
 * @param {StyleRole} role - Its colour.
 *
 * @returns {string} The opening codes and the symbol.
 */
function openPainted(symbol: string, role: StyleRole): string {
  const [opening = ''] = painterFor(new FakeColorOutput())(symbol, role).split(symbol);
  return `${opening}${symbol}`;
}

describe('runSetupCommand', () => {
  it('sets up an empty card with a new seed and prints only both addresses, which the seed on screen backs up', async () => {
    const { run, card, passphrase } = await setUpEmptyCard();
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(setupOutput(card));
    const backup = await deriveSigningKeys(wordIndices(seedOnScreen(run.stderr)), Buffer.from(passphrase), fakeBytes);
    expect(slotAddress(card)).toBe(addressOf(backup.ethereum.publicKey));
    expect(card.state.authPublicKey).toStrictEqual(backup.bitcoin.publicKey);
    backup.ethereum.key.destroy();
    backup.bitcoin.key.destroy();
  });

  it('shows the address and the address note once the screen is cleared, and never shows a secret', async () => {
    const { run, card, secrets } = await setUpEmptyCard();
    const shown = afterClear(run.stderr);
    expect(shown).toContain(`╭─ Ξ ${SETUP_MESSAGES.addressTitle} ─`);
    expect(shown).toContain(`│   ${slotAddress(card)}   │`);
    expect(shown).toContain(`╭─ ₿ ${SETUP_MESSAGES.bitcoinAddressTitle} ─`);
    expect(shown).toContain(setupOutput(card).split('\n')[1]);
    expect(shown).toContain(`${EMOJI.safe} ${SETUP_MESSAGES.addressNote.seed}`);
    expect(secrets.filter((secret) => run.stderr.includes(secret))).toStrictEqual([]);
  });

  it('shows each address once, in its box only, when stdout is a terminal too', async () => {
    const { card, reader } = cardInReader();
    const typed = plainSetupAnswers(card.adminPin);
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed, { isStdoutTty: true });
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: '' });
    const [ethereum = '', bitcoin = ''] = setupOutput(card).split('\n');
    expect(stderr.split(ethereum)).toHaveLength(2);
    expect(stderr.split(bitcoin)).toHaveLength(2);
  });

  it('calls the address an Ethereum address, in the title of its box and in the address note', () => {
    expect(SETUP_MESSAGES.addressTitle).toBe('Your Ethereum address');
    for (const note of Object.values(SETUP_MESSAGES.addressNote)) {
      expect(note).toContain('your Ethereum address');
    }
  });

  it('turns on touch and the PIN policy, restores the terminal, and resets and releases the card', async () => {
    const { run, card, reader } = await setUpEmptyCard();
    expect(card.state.uif).toStrictEqual(Buffer.from([0x02, 0x20]));
    expect(card.state.pinValidity).toBe(0);
    expect(run.terminal.rawModes).toStrictEqual([true, false]);
    expect(run.signals.handlerCount()).toBe(0);
    expect(areAllResetAndReleased([reader], run.contexts)).toBe(true);
  });
});

describe('runSetupCommand on a card with the KDF on', () => {
  it.each([
    ['the factory admin PIN', undefined],
    ['another admin PIN', Buffer.from(fakeNewPin('admin'))],
  ])('keeps the KDF and requires both new PINs when the card has %s', async (_name, adminPin) => {
    const { card, reader } = cardInReader({ kdfDo: createKdfDo(fakeBytes).encoded, ...(adminPin && { adminPin }) });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: setupOutput(card) });
    expect(stderr).toContain(SETUP_MESSAGES.kdfAlreadyOn);
    expect(stderr).not.toContain('(Y/n)');
    expect(card.headers).not.toContain(PUT_KDF);
    expect(card.headers).toContain(RESET_PW1);
    expect(card.headers).toContain(CHANGE_PW3);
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
    expect(stderr).not.toContain(CARD_MESSAGES.adminPinPrompt);
    expect(writeHeaders(card.headers)).toStrictEqual([]);
  });

  it('asks again at once after a wrong admin PIN, before the seed, and sets the card up', async () => {
    const { card, reader } = cardInReader();
    const typed = plainSetupAnswers(card.adminPin).toSpliced(2, 0, `${fakeNewPin('admin')}\r`);
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(setupOutput(card));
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

describe('runSetupCommand without being asked about settings', () => {
  it('writes the key, the touch policy and the PIN once', async () => {
    const { card, reader } = cardInReader();
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(stdout).toBe(setupOutput(card));
    expect(stderr).not.toContain('(y/N)');
    expect(card.state.uif).toStrictEqual(Buffer.from([0x02, 0x20]));
    expect(card.state.pinValidity).toBe(0);
    expect(card.state.adminPinTries).toBe(3);
    expect(writeHeaders(card.headers)).toStrictEqual([
      VERIFY_PW3,
      VERIFY_PW3,
      PUT_KDF,
      VERIFY_PW3,
      RESET_PW1,
      CHANGE_PW3,
      VERIFY_PW3,
      PUT_PW_STATUS,
      PUT_ATTRIBUTES,
      PUT_AUTH_ATTRIBUTES,
      IMPORT,
      IMPORT,
      PUT_UIF,
      PUT_AUTH_UIF,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_AUTH_FINGERPRINT,
      PUT_AUTH_GENERATION_TIME,
    ]);
  });
});

describe('runSetupCommand coin symbols', () => {
  it('paints each coin symbol in its own colour', async () => {
    const { card, reader } = cardInReader();
    const terminal = new FakeTerminal();
    // The fake user answers plain prompts only, so colour starts after the last one, when the screen is cleared.
    Object.assign(terminal.screen, { hasColors: (): boolean => terminal.screen.text.includes(CLEAR_SCREEN) });
    const { exitCode, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin), { terminal });
    expect(exitCode).toBe(0);
    expect(stderr).toContain(openPainted('Ξ', 'ethereum'));
    expect(stderr).toContain(openPainted('₿', 'bitcoin'));
  });
});

describe('runSetupCommand Bitcoin network', () => {
  it('prints the mainnet address and says so below it when there is a configuration, without asking to unlock it', async () => {
    const { card, reader } = cardInReader();
    const fakes = { config: { serial: card.serial, config: { bitcoin: { network: 'signet' } } } };
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin), fakes);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(setupOutput(card));
    const [beforeAddress, afterAddress] = stderr.split(SETUP_MESSAGES.bitcoinAddressTitle);
    expect(beforeAddress).not.toContain(SETUP_MESSAGES.mainnetAddress);
    expect(afterAddress).toContain(SETUP_MESSAGES.mainnetAddress);
  });

  it.each([
    ['there is no configuration', {}],
    ['only another card has one', { config: { serial: fakeSerial(), config: { bitcoin: { network: 'signet' } } } }],
  ])('says nothing about the network when %s', async (_name, fakes) => {
    const { card, reader } = cardInReader();
    const { exitCode, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin), fakes);
    expect(exitCode).toBe(0);
    expect(stderr).not.toContain(SETUP_MESSAGES.mainnetAddress);
  });
});
