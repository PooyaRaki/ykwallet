import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import { isStillPending } from '#src/testing/is-still-pending.ts';
import type { FakeSetupCard } from '#src/testing/testing.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { runSetup, errorLines, cardInReader } from '#src/testing/setup-run.ts';
import { answerInstead, blockingOnWrongAdminPin } from '#src/testing/fake-transmits.ts';
import { fakeNewPin, fakeSerial, fakePublicKey, fakeReaderName } from '#src/testing/faker.ts';

const TERMINATE = '00E60000';
const ACTIVATE = '00440000';
const VERIFY_USER_PIN = '00200081';

/** The answers up to the admin PIN on an empty card: confirm the only key, then the seed origin. */
const UNTIL_ADMIN_PIN: readonly string[] = ['y\r', '1\r'];

/**
 * A random admin PIN of a valid length that is not the card's.
 *
 * @param {Buffer} adminPin - The card's admin PIN.
 *
 * @returns {string} Another admin PIN, with the Enter key.
 */
function wrongAdminPin(adminPin: Buffer): string {
  const pin = fakeNewPin('admin');
  return pin === adminPin.toString() ? wrongAdminPin(adminPin) : `${pin}\r`;
}

/**
 * A reader whose card does something else just before it is wiped.
 *
 * @param {FakeSetupCard} card - The card.
 * @param {() => void} onWipe - Called when TERMINATE DF arrives, before the card answers it.
 *
 * @returns {FakeReader} The reader.
 */
function readerWhenWiped(card: FakeSetupCard, onWipe: () => void): FakeReader {
  return new FakeReader(fakeReaderName(), {
    card: {
      transmit: (apdu: Buffer): Promise<Buffer> => {
        if (apdu.subarray(0, 4).toString('hex').toUpperCase() === TERMINATE) {
          onWipe();
        }
        return card.transmit(apdu);
      },
    },
  });
}

describe('runSetupCommand final admin PIN try', () => {
  it('starts with the warning when the card has 1 admin try left, and wipes it on a wrong PIN', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 1, publicKey: fakePublicKey() });
    const typed = ['y\r', 'overwrite\r', '1\r', wrongAdminPin(card.adminPin)];
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.cardReset}`]);
    expect(stderr.indexOf(SETUP_MESSAGES.wipeWarningTitle.lastTry)).toBeGreaterThanOrEqual(0);
    expect(stderr.indexOf(SETUP_MESSAGES.wipeWarningTitle.lastTry)).toBeLessThan(
      stderr.indexOf(CARD_MESSAGES.adminPinPrompt),
    );
    expect(card.state).toMatchObject({ publicKey: undefined, adminPinTries: 3, userPinTries: 3 });
    expect(stderr).not.toContain('Recovery phrase');
  });

  it('keeps the card when Ctrl+C is pressed at the final try', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ adminPinTries: 1, publicKey });
    const { exitCode } = await runSetup([], [[reader]], ['y\r', 'overwrite\r', '1\r', '\u0003']);
    expect(exitCode).toBe(130);
    expect(card.headers).not.toContain(TERMINATE);
    expect(card.state).toMatchObject({ publicKey, adminPinTries: 1 });
  });

  it('counts the tries on the card across runs', async () => {
    const { card, reader } = cardInReader();
    const wrong = [wrongAdminPin(card.adminPin), wrongAdminPin(card.adminPin)];
    const first = await runSetup([], [[reader]], [...UNTIL_ADMIN_PIN, ...wrong, '\u0003']);
    expect(first.exitCode).toBe(130);
    const again = new FakeReader(fakeReaderName(), { card });
    const second = await runSetup([], [[again]], [...UNTIL_ADMIN_PIN, '\u0003']);
    expect(second.stderr.indexOf(SETUP_MESSAGES.wipeWarningTitle.lastTry)).toBeGreaterThanOrEqual(0);
    expect(second.stderr.indexOf(SETUP_MESSAGES.wipeWarningTitle.lastTry)).toBeLessThan(
      second.stderr.indexOf(CARD_MESSAGES.adminPinPrompt),
    );
  });
});

describe('runSetupCommand admin PIN blocked without the warning', () => {
  it('asks before wiping when a card drops to 0 tries on a try that had no warning', async () => {
    const publicKey = fakePublicKey();
    const { card } = cardInReader({ publicKey });
    const reader = new FakeReader(fakeReaderName(), { card: { transmit: blockingOnWrongAdminPin(card) } });
    const typed = ['y\r', 'overwrite\r', '1\r', wrongAdminPin(card.adminPin), 'n\r'];
    const { exitCode, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(SETUP_MESSAGES.wipeWarningTitle.blocked);
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.aborted}`]);
    expect(card.headers).not.toContain(TERMINATE);
    expect(card.state.publicKey).toStrictEqual(publicKey);
  });

  it('wipes on y after the question', async () => {
    const { card } = cardInReader({ publicKey: fakePublicKey() });
    const reader = new FakeReader(fakeReaderName(), { card: { transmit: blockingOnWrongAdminPin(card) } });
    const typed = ['y\r', 'overwrite\r', '1\r', wrongAdminPin(card.adminPin), 'y\r'];
    const { exitCode, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.cardReset}`]);
    expect(card.state).toMatchObject({ publicKey: undefined, adminPinTries: 3 });
  });

  it('exits 130 and keeps the card on Ctrl+C at the wipe question', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey });
    const { exitCode } = await runSetup([], [[reader]], ['y\r', '\u0003']);
    expect(exitCode).toBe(130);
    expect(card.headers).not.toContain(TERMINATE);
    expect(card.state.publicKey).toStrictEqual(publicKey);
  });
});

describe('runSetupCommand admin PIN blocked at the start', () => {
  it('warns, and wipes the card on y', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], ['y\r', 'y\r']);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(SETUP_MESSAGES.wipeWarningTitle.blocked);
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.cardReset}`]);
    expect(card.state).toMatchObject({ publicKey: undefined, adminPinTries: 3, userPinTries: 3 });
  });

  it.each([
    ['n', 'n\r'],
    ['Enter', '\r'],
    ['another character', `${faker.helpers.arrayElement('abcdefghijklmopqrstuvwxz'.split(''))}\r`],
  ])('keeps the card and stops on %s', async (_name, answer) => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey });
    const { exitCode, stderr } = await runSetup([], [[reader]], ['y\r', answer]);
    expect(exitCode).toBe(1);
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.aborted}`]);
    expect(card.headers).not.toContain(TERMINATE);
    expect(card.state.publicKey).toStrictEqual(publicKey);
  });
});

describe('runSetupCommand interrupted while it wipes the card', () => {
  it('holds a Ctrl+C back until the card is blank and its configuration deleted, then exits 130', async () => {
    const { card } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const [signals, terminal] = [new FakeSignals(), new FakeTerminal()];
    const reader = readerWhenWiped(card, () => terminal.type('\u0003'));
    const files = fakeConfig({ serial: card.serial, config: {} });
    const run = runSetup([], [[reader]], ['y\r', 'y\r'], { signals, terminal, configSources: files.sources });
    expect([await signals.exited, files.text()]).toStrictEqual([130, undefined]);
    expect(await isStillPending(run)).toBe(true);
    expect(card.headers.lastIndexOf(ACTIVATE)).toBeGreaterThan(card.headers.indexOf(TERMINATE));
    expect(card.state).toMatchObject({ publicKey: undefined, adminPinTries: 3, userPinTries: 3 });
  });
});

describe('runSetupCommand wipe warning on a card with a Bitcoin key', () => {
  it.each([
    ['before the final admin PIN try', 1, ['y\r', 'overwrite\r', '1\r', '\u0003']],
    ['when the admin PIN is already blocked', 0, ['y\r', 'n\r']],
  ])('names the key %s', async (_name, adminPinTries, typed) => {
    const { reader } = cardInReader({ adminPinTries, publicKey: fakePublicKey(), authPublicKey: fakePublicKey() });
    const { stderr } = await runSetup([], [[reader]], typed);
    expect(stderr).toContain(SETUP_MESSAGES.wipeWarningItem.ethereumKey[0]);
    expect(stderr).toContain(SETUP_MESSAGES.wipeWarningItem.bitcoinKey[0]);
  });
});

describe('runSetupCommand reset of the configuration card', () => {
  it.each([
    ['the configuration card, and warns that its key is wiped', true],
    ['another card, and does not warn about the configuration', false],
  ])('wipes %s', async (_name, holdsConfigKey) => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const config = { serial: holdsConfigKey ? card.serial : fakeSerial(), config: {} };
    const { exitCode, stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { config });
    expect(exitCode).toBe(1);
    expect(stderr.includes(SETUP_MESSAGES.wipeWarningItem.configKey[0] ?? '')).toBe(holdsConfigKey);
  });

  it('deletes the configuration once the card is wiped, and says so', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const files = fakeConfig({ serial: card.serial, config: {} });
    const { stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { configSources: files.sources });
    expect(files.text()).toBeUndefined();
    expect(stderr).toContain(SETUP_MESSAGES.configDeleted);
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.cardReset}`]);
  });

  it('still reports the reset when the configuration cannot be deleted', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const files = fakeConfig({ serial: card.serial, config: {} });
    files.failNextRemoval();
    const { stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { configSources: files.sources });
    expect(files.text()).toBeDefined();
    expect(stderr).toContain(SETUP_MESSAGES.configNotDeleted(`EIO: rm ${files.configPath}`));
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.cardReset}`]);
  });

  it('keeps the configuration when the card is not wiped', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const files = fakeConfig({ serial: card.serial, config: {} });
    const text = files.text();
    await runSetup([], [[reader]], ['y\r', 'n\r'], { configSources: files.sources });
    expect(files.text()).toBe(text);
  });

  it('warns before the final admin PIN try of the configuration card', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 1, publicKey: fakePublicKey() });
    const config = { serial: card.serial, config: {} };
    const typed = ['y\r', 'overwrite\r', '1\r', 'n\r', '\u0003'];
    const { stderr } = await runSetup([], [[reader]], typed, { config });
    expect(stderr.indexOf(SETUP_MESSAGES.wipeWarningItem.configKey[0] ?? '')).toBeGreaterThanOrEqual(0);
    expect(stderr.indexOf(SETUP_MESSAGES.wipeWarningItem.configKey[0] ?? '')).toBeLessThan(
      stderr.indexOf(CARD_MESSAGES.adminPinPrompt),
    );
  });
});

describe('runSetupCommand reset that cannot delete the configuration', () => {
  it('keeps it when the reset stops before the wipe, as its key is still on the card', async () => {
    const { card } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const stopping = { transmit: answerInstead(card.transmit, { [VERIFY_USER_PIN]: '6A80' }) };
    const reader = new FakeReader(fakeReaderName(), { card: stopping });
    const files = fakeConfig({ serial: card.serial, config: {} });
    const text = files.text();
    const { stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { configSources: files.sources });
    expect(card.headers).not.toContain(TERMINATE);
    expect(stderr).toContain(SETUP_MESSAGES.resetStopped);
    expect(stderr).not.toContain(SETUP_MESSAGES.configDeleted);
    expect(files.text()).toBe(text);
  });

  it('deletes it although YKWALLET_API_KEY is malformed', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const environment = { YKWALLET_API_KEY: `${faker.lorem.word()} ${faker.lorem.word()}` };
    const files = fakeConfig({ serial: card.serial, config: {}, environment });
    const { stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { configSources: files.sources });
    expect(files.text()).toBeUndefined();
    expect(stderr).toContain(SETUP_MESSAGES.configDeleted);
  });

  it('warns when the file can no longer be read after the wipe', async () => {
    const { card } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const files = fakeConfig({ serial: card.serial, config: {} });
    const reader = readerWhenWiped(card, files.failNextRead);
    const { stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { configSources: files.sources });
    expect(stderr).toContain(SETUP_MESSAGES.configNotDeleted(`EIO: read ${files.configPath}`));
    expect(stderr).not.toContain(SETUP_MESSAGES.configDeleted);
    expect(files.text()).toBeDefined();
  });

  it('warns about a plain file, which stays', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const files = fakeConfig({ serial: card.serial, text: '{}' });
    const { stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { configSources: files.sources });
    expect(stderr).toContain(SETUP_MESSAGES.configNotDeleted(CONFIG_MESSAGES.configPlain(files.configPath)));
    expect(files.text()).toBe('{}');
  });

  it('says nothing about a configuration when there is none', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0, publicKey: fakePublicKey() });
    const files = fakeConfig({ serial: card.serial });
    const { stderr } = await runSetup([], [[reader]], ['y\r', 'y\r'], { configSources: files.sources });
    expect(stderr).not.toContain(SETUP_MESSAGES.configDeleted);
    expect(stderr).not.toContain(SETUP_MESSAGES.configNotDeleted(''));
  });
});
