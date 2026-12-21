import { expect, describe, test as it } from 'vitest';
import { fakePublicKey } from '#src/testing/faker.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SEED_GRID_LINE, SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import {
  runSetup,
  errorLines,
  setupOutput,
  cardInReader,
  writeHeaders,
  cardSetupAnswers,
} from '#src/testing/setup-run.ts';

const {
  PUT_KDF,
  RESET_PW1,
  CHANGE_PW3,
  VERIFY_PW3,
  PUT_ATTRIBUTES,
  GENERATE,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
  PUT_UIF,
  PUT_AUTH_UIF,
  PUT_PW_STATUS,
  PUT_AUTH_ATTRIBUTES,
  PUT_AUTH_FINGERPRINT,
  PUT_AUTH_GENERATION_TIME,
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

describe('runSetupCommand with a key generated on the card', () => {
  it('generates the key on the card and prints only its address, with no seed and no passphrase', async () => {
    const { card, reader } = cardInReader();
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(card.state.publicKey).toBeDefined();
    expect(stdout).toBe(setupOutput(card));
    expect(writeHeaders(card.headers)).toStrictEqual([
      VERIFY_PW3,
      VERIFY_PW3,
      PUT_KDF,
      VERIFY_PW3,
      RESET_PW1,
      CHANGE_PW3,
      VERIFY_PW3,
      PUT_ATTRIBUTES,
      PUT_AUTH_ATTRIBUTES,
      GENERATE,
      GENERATE,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_AUTH_FINGERPRINT,
      PUT_AUTH_GENERATION_TIME,
      PUT_UIF,
      PUT_AUTH_UIF,
      PUT_PW_STATUS,
    ]);
    expect(stderr).not.toContain(SETUP_MESSAGES.passphraseTitle);
    expect(stderr).not.toContain(SETUP_MESSAGES.seedNote);
    expect(stderr).not.toMatch(SEED_GRID_LINE);
    expect(stderr).toContain(SETUP_MESSAGES.safeOwnerNote.card);
  });

  it('replaces the key in the slot once the user types "overwrite"', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey });
    const [select = '', ...rest] = cardSetupAnswers(card.adminPin);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);
    expect(exitCode).toBe(0);
    expect(card.state.publicKey).not.toStrictEqual(publicKey);
    expect(stdout).toBe(setupOutput(card));
  });

  it('prints no address when the key read back is not the one the card generated', async () => {
    const { card, reader } = cardInReader({ readBackPublicKey: fakePublicKey() });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.keyMismatch.card}`]);
  });
});

describe('runSetupCommand with a key generated on the card, stopped or retried', () => {
  it('stops with nothing written when the no-backup question is declined', async () => {
    const { card, reader } = cardInReader();
    const typed = cardSetupAnswers(card.adminPin).with(-1, 'n\r');
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toStrictEqual(['Error: Setup aborted by user']);
    expect(writeHeaders(card.headers)).toStrictEqual([VERIFY_PW3]);
  });

  it.each([
    ['the origin question', 1, []],
    ['the no-backup question', 6, [VERIFY_PW3]],
  ])('exits 130 with nothing written on Ctrl+C at %s', async (_name, index, checks) => {
    const { card, reader } = cardInReader();
    const typed = cardSetupAnswers(card.adminPin).with(index, '\u0003');
    const { exitCode, stdout } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(130);
    expect(stdout).toBe('');
    expect(writeHeaders(card.headers)).toStrictEqual(checks);
  });

  it('generates the key on a retry, without asking, and prints its address', async () => {
    const { card, reader } = cardInReader({ failOn: GENERATE, failTimes: 1 });
    const { exitCode, stdout } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(card.headers.filter((header) => header === GENERATE)).toHaveLength(3);
    expect(stdout).toBe(setupOutput(card));
  });

  it('says the generation did not finish once every attempt fails', async () => {
    const { card, reader } = cardInReader({ failOn: GENERATE });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.keyAbandoned.card}`]);
    expect(stderr.split(SETUP_MESSAGES.keyOriginOptions)[1]).not.toContain('seed phrase');
  });
});
