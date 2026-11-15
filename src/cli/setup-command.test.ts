import { afterAll, beforeEach, describe, expect, spyOn, test as it } from 'bun:test';
import { addressOf as addressOfKey } from '#src/testing/address-of.ts';
import { faker } from '@faker-js/faker';
import { validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english';
import {
  ADMIN_PIN_PROMPT,
  FAILED_STEP_ADVICE,
  OVERWRITE_PROMPT,
  PASSPHRASE_EXPLANATION,
  POLICY_REMINDER_PREFIX,
  RETRY_KEY_QUESTION,
  SAFE_OWNER_NOTE,
  SEED_NOTE,
  SETTINGS_INTRO,
  SETTING_NOT_ON_SUFFIX,
  SETUP_USAGE,
} from '#src/cli/setup.constants.ts';
import {
  KEY_ABANDONED_MESSAGE,
  KEY_MISMATCH_MESSAGE,
  PINS_UNCHANGED_NOTE,
  WRITE_STEP,
} from '#src/setup/setup.constants.ts';
import { deriveSigningKey } from '#src/setup/seed.ts';
import { SealedSecret } from '#src/secrets/sealed-secret.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { fakeSetupCard } from '#src/testing/fake-setup-card.ts';
import { fakeBytes, fakeNewPin, fakePassphrase, fakePublicKey, fakeReaderName } from '#src/testing/faker.ts';
import { allResetAndReleased } from '#src/testing/sign-run.ts';
import {
  afterClear,
  cardSetupAnswers,
  mnemonicRuns,
  plainSetupAnswers,
  runSetup,
  seedOnScreen,
  writeHeaders,
} from '#src/testing/setup-run.ts';
import { SEED_GRID_LINE, SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import type { FakeSetupCard, FakeSetupCardOptions } from '#src/types/testing.types.ts';

const { VERIFY_PW3, PUT_ATTRIBUTES, IMPORT, GENERATE, PUT_FINGERPRINT, PUT_GENERATION_TIME, PUT_UIF } =
  SETUP_WRITE_HEADER;

/**
 * A setup card behind one reader, used for both discovery and the session.
 *
 * @param {FakeSetupCardOptions} [options] - The card settings.
 *
 * @returns {{ card: FakeSetupCard; reader: FakeReader }} The card and its reader.
 */
function cardInReader(options: FakeSetupCardOptions = {}): { card: FakeSetupCard; reader: FakeReader } {
  const card = fakeSetupCard(options);
  return { card, reader: new FakeReader(fakeReaderName(), { card }) };
}

/**
 * The `Error:` lines of a run.
 *
 * @param {string} stderr - Everything written to stderr.
 *
 * @returns {string[]} The lines that start with `Error:`.
 */
function errorLines(stderr: string): string[] {
  return stderr.split('\n').filter((line) => line.startsWith('Error:'));
}

/**
 * The address of a public key.
 *
 * @param {Buffer | undefined} publicKey - A 65-byte uncompressed public key, or `undefined` for an empty slot.
 *
 * @returns {string} The checksummed address, or an empty string for an empty slot.
 */
function addressOf(publicKey: Buffer | undefined): string {
  return publicKey === undefined ? '' : addressOfKey(publicKey);
}

describe('runSetupCommand', () => {
  it('sets up an empty card with every setting, new PINs and a passphrase, and prints only the address', async () => {
    const { card, reader } = cardInReader();
    const newAdminPin = fakeNewPin('admin');
    const newUserPin = fakeNewPin('user');
    const passphrase = fakePassphrase(faker.number.int({ min: 12, max: 64 }));
    const typed = ['y\r', '1\r', 'y\r', 'y\r', 'y\r', `${card.adminPin}\r`];
    typed.push(`${newAdminPin}\r`, `${newAdminPin}\r`, `${newUserPin}\r`, `${newUserPin}\r`);
    typed.push('y\r', `${passphrase}\r`, `${passphrase}\r`, 'done\r');
    const { exitCode, stdout, stderr, terminal, contexts, signals } = await runSetup([], [[reader]], typed);

    expect(exitCode).toBe(0);
    const address = addressOf(card.state.publicKey);
    expect(stdout).toBe(`${address}\n`);
    const backup = deriveSigningKey(seedOnScreen(stderr), Buffer.from(passphrase), fakeBytes);
    expect(address).toBe(addressOfKey(backup.publicKey));
    backup.key.destroy();
    expect(afterClear(stderr)).toContain(SAFE_OWNER_NOTE);
    expect(stderr).not.toContain(POLICY_REMINDER_PREFIX);
    for (const secret of [card.adminPin.toString(), newAdminPin, newUserPin, passphrase]) {
      expect(stderr).not.toContain(secret);
    }
    expect(card.state.uif).toEqual(Buffer.from([0x02, 0x20]));
    expect(card.state.pinValidity).toBe(0);
    expect(terminal.rawModes).toEqual([true, false]);
    expect(signals.handlerCount()).toBe(0);
    expect(allResetAndReleased([reader], contexts)).toBe(true);
  });

  it('reminds of the sign policy items left off, and writes only the key', async () => {
    const { card, reader } = cardInReader();
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
    expect(stderr.split(POLICY_REMINDER_PREFIX)).toHaveLength(3);
    expect(writeHeaders(card.headers)).toEqual([
      VERIFY_PW3,
      PUT_ATTRIBUTES,
      IMPORT,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
    ]);
  });

  it('aborts with nothing written when the slot holds a key and the answer is not "overwrite"', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(addressOf(publicKey));
    expect(writeHeaders(card.headers)).toEqual([]);
  });

  it('asks for "overwrite" when the slot holds a key whose fingerprint is all zero', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey, fingerprint: Buffer.alloc(20) });
    const { exitCode, stderr } = await runSetup([], [[reader]], ['y\r', 'n\r']);
    expect(exitCode).toBe(1);
    expect(stderr).toContain(OVERWRITE_PROMPT);
    expect(stderr).toContain(addressOf(publicKey));
    expect(writeHeaders(card.headers)).toEqual([]);
  });

  it('replaces the key in the slot once the user types "overwrite"', async () => {
    const { card, reader } = cardInReader({ publicKey: fakePublicKey() });
    const [select = '', ...rest] = plainSetupAnswers(card.adminPin);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
  });

  it('exits 130 with nothing written on Ctrl+C at the seed confirmation, and clears the screen', async () => {
    const { card, reader } = cardInReader();
    const typed = plainSetupAnswers(card.adminPin).with(-1, '\u0003');
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(130);
    expect(stdout).toBe('');
    expect(writeHeaders(card.headers)).toEqual([]);
    expect(afterClear(stderr)).not.toContain(seedOnScreen(stderr));
  });

  it('stops after a wrong admin PIN with one error line giving the tries left, and no PUT DATA', async () => {
    const { card, reader } = cardInReader();
    const typed = plainSetupAnswers(Buffer.from(fakeNewPin('admin')));
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    const [line, ...others] = errorLines(stderr);
    expect(others).toEqual([]);
    expect(line).toBe(
      `Error: Setup stopped at the ${WRITE_STEP.verifyAdminPin.name}: Admin PIN failed (SW=63C2: wrong PIN, 2 tries ` +
        `left). ${PINS_UNCHANGED_NOTE}`,
    );
    expect(writeHeaders(card.headers)).toEqual([VERIFY_PW3]);
  });

  it('refuses a blocked admin PIN before asking anything after the selection', async () => {
    const { card, reader } = cardInReader({ adminPinTries: 0 });
    const { exitCode, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stderr).not.toContain(SETTINGS_INTRO);
    expect(stderr).not.toContain(ADMIN_PIN_PROMPT);
    expect(errorLines(stderr)).toEqual([
      'Error: The admin PIN is blocked; the card can only be reset (outside this tool)',
    ]);
    expect(writeHeaders(card.headers)).toEqual([]);
  });

  it('refuses firmware older than 5.7.0 before asking anything after the selection', async () => {
    const { card, reader } = cardInReader({ firmware: '05 04 03' });
    const { exitCode, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stderr).not.toContain(SETTINGS_INTRO);
    const [line] = errorLines(stderr);
    expect(line).toContain('5.4.3');
    expect(line).toContain('5.7.0');
    expect(stderr).not.toContain(ADMIN_PIN_PROMPT);
    expect(writeHeaders(card.headers)).toEqual([]);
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
    expect(mnemonicRuns(stdout, mnemonic, 3)).toEqual([]);
    expect(mnemonicRuns(afterClear(stderr), mnemonic, 3)).toEqual([]);
    expect(afterClear(stderr)).not.toMatch(SEED_GRID_LINE);
  });

  it.each([
    [PUT_FINGERPRINT, 'fingerprint'],
    [PUT_GENERATION_TIME, 'generation time'],
  ] as const)(
    'prints the address, then one error line naming the step and what to do, when %s fails after the import',
    async (header, name) => {
      const { card, reader } = cardInReader({ failOn: header });
      const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
      expect(exitCode).toBe(1);
      expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
      const [line, ...others] = errorLines(stderr);
      expect(others).toEqual([]);
      expect(line).toContain(name);
      expect(line).toContain(FAILED_STEP_ADVICE[name]);
      expect(stderr).not.toContain(SAFE_OWNER_NOTE);
    },
  );

  it('after a failed fingerprint, reminds of the chosen touch and PIN settings it never wrote', async () => {
    const { card, reader } = cardInReader({ failOn: PUT_FINGERPRINT });
    const typed = plainSetupAnswers(card.adminPin).with(3, 'y\r').with(4, 'y\r');
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
    expect(stderr.split(POLICY_REMINDER_PREFIX)).toHaveLength(3);
    const [line, ...others] = errorLines(stderr);
    expect(others).toEqual([]);
    expect(stderr.endsWith(`${line}\n`)).toBe(true);
  });

  it('prints the address, then one error line naming the setting, when a chosen setting reads back off', async () => {
    const { card, reader } = cardInReader({ ignoreWrite: PUT_UIF });
    const typed = plainSetupAnswers(card.adminPin).with(3, 'y\r');
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
    const [line, ...others] = errorLines(stderr);
    expect(others).toEqual([]);
    expect(line).toContain(`touch policy ${SETTING_NOT_ON_SUFFIX}`);
    expect(stderr).not.toContain(SAFE_OWNER_NOTE);
  });

  it('prints no address when the key read back is not the generated one', async () => {
    const { card, reader } = cardInReader({ readBackPublicKey: fakePublicKey() });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toEqual([`Error: ${KEY_MISMATCH_MESSAGE.seed}`]);
  });

  it('retries a failed key import when the user says yes', async () => {
    const { card, reader } = cardInReader({ failOn: IMPORT, failTimes: 1 });
    const typed = [...plainSetupAnswers(card.adminPin), 'y\r'];
    const { exitCode, stdout } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
    expect(card.headers.filter((header) => header === IMPORT)).toHaveLength(2);
  });

  it.each([
    ['declined', 'n\r', 1, `Error: ${KEY_ABANDONED_MESSAGE.seed}`],
    ['cancelled', '\u0003', 130, KEY_ABANDONED_MESSAGE.seed],
  ])('tells the user no key was written when the retry is %s', async (_, answer, code, line) => {
    const { card, reader } = cardInReader({ failOn: PUT_ATTRIBUTES });
    const typed = [...plainSetupAnswers(card.adminPin), answer];
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(code);
    expect(stdout).toBe('');
    expect(stderr.endsWith(`${line}\n`)).toBe(true);
    expect(card.state.publicKey).toBeUndefined();
  });

  describe('the sealed key', () => {
    const destroy = spyOn(SealedSecret.prototype, 'destroy');
    beforeEach(() => destroy.mockClear());
    afterAll(() => destroy.mockRestore());

    it.each([
      ['succeeds', {}, []],
      ['fails at the fingerprint', { failOn: PUT_FINGERPRINT }, []],
      ['reads back another key', { readBackPublicKey: fakePublicKey() }, []],
      ['stops after a declined import retry', { failOn: IMPORT }, ['n\r']],
    ])('is destroyed once when the run %s', async (_, options, more) => {
      const { card, reader } = cardInReader(options);
      await runSetup([], [[reader]], [...plainSetupAnswers(card.adminPin), ...more]);
      expect(destroy).toHaveBeenCalledTimes(1);
    });
  });

  it('refuses any argument with the usage line, before touching PC/SC', async () => {
    const { reader } = cardInReader();
    const { exitCode, stdout, stderr, contexts } = await runSetup([faker.lorem.word()], [[reader]]);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toBe(`Error: ${SETUP_USAGE}\n`);
    expect(contexts).toEqual([]);
  });
});

describe('runSetupCommand with a key generated on the card', () => {
  it('generates the key on the card and prints only its address, with no seed and no passphrase', async () => {
    const { card, reader } = cardInReader();
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(card.state.publicKey).toBeDefined();
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
    expect(writeHeaders(card.headers)).toEqual([
      VERIFY_PW3,
      PUT_ATTRIBUTES,
      GENERATE,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
    ]);
    expect(stderr).not.toContain(PASSPHRASE_EXPLANATION);
    expect(stderr).not.toContain(SEED_NOTE);
    expect(stderr).not.toMatch(SEED_GRID_LINE);
    expect(stderr).toContain(SAFE_OWNER_NOTE);
  });

  it('stops with nothing written when the no-backup question is declined', async () => {
    const { card, reader } = cardInReader();
    const typed = cardSetupAnswers(card.adminPin).with(-1, 'n\r');
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toEqual(['Error: Setup aborted by user']);
    expect(writeHeaders(card.headers)).toEqual([]);
  });

  it.each([
    ['the origin question', 1],
    ['the no-backup question', 7],
  ])('exits 130 with nothing written on Ctrl+C at %s', async (_name, index) => {
    const { card, reader } = cardInReader();
    const typed = cardSetupAnswers(card.adminPin).with(index, '\u0003');
    const { exitCode, stdout } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(130);
    expect(stdout).toBe('');
    expect(writeHeaders(card.headers)).toEqual([]);
  });

  it('generates the key on a retry answered "yes", and prints its address', async () => {
    const { card, reader } = cardInReader({ failOn: GENERATE, failTimes: 1 });
    const typed = [...cardSetupAnswers(card.adminPin), 'y\r'];
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(0);
    expect(stderr).toContain(RETRY_KEY_QUESTION.card);
    expect(card.headers.filter((header) => header === GENERATE)).toHaveLength(2);
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
  });

  it('asks to retry the generation, and on "no" says it did not finish', async () => {
    const { card, reader } = cardInReader({ failOn: GENERATE });
    const typed = [...cardSetupAnswers(card.adminPin), 'n\r'];
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr).toContain(RETRY_KEY_QUESTION.card);
    expect(errorLines(stderr)).toEqual([`Error: ${KEY_ABANDONED_MESSAGE.card}`]);
    expect(stderr).not.toContain('seed phrase');
  });

  it('replaces the key in the slot once the user types "overwrite"', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey });
    const [select = '', ...rest] = cardSetupAnswers(card.adminPin);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);
    expect(exitCode).toBe(0);
    expect(card.state.publicKey).not.toEqual(publicKey);
    expect(stdout).toBe(`${addressOf(card.state.publicKey)}\n`);
  });

  it('prints no address when the key read back is not the one the card generated', async () => {
    const { card, reader } = cardInReader({ readBackPublicKey: fakePublicKey() });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toEqual([`Error: ${KEY_MISMATCH_MESSAGE.card}`]);
  });
});
