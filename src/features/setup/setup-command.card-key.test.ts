import { expect, describe, test as it } from 'vitest';
import { fakePublicKey } from '#src/testing/faker.ts';
import { SEED_GRID_LINE, SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import {
  runSetup,
  errorLines,
  slotAddress,
  cardInReader,
  writeHeaders,
  cardSetupAnswers,
} from '#src/testing/setup-run.ts';
import {
  SEED_NOTE,
  SAFE_OWNER_NOTE,
  RETRY_KEY_QUESTION,
  KEY_MISMATCH_MESSAGE,
  KEY_ABANDONED_MESSAGE,
  PASSPHRASE_EXPLANATION,
} from '#src/features/setup/setup.constants.ts';

const {
  VERIFY_PW3,
  PUT_ATTRIBUTES,
  GENERATE,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
  PUT_UIF,
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

describe('runSetupCommand with a key generated on the card', () => {
  it('generates the key on the card and prints only its address, with no seed and no passphrase', async () => {
    const { card, reader } = cardInReader();
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(card.state.publicKey).toBeDefined();
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    expect(writeHeaders(card.headers)).toEqual([
      VERIFY_PW3,
      PUT_ATTRIBUTES,
      GENERATE,
      PUT_FINGERPRINT,
      PUT_GENERATION_TIME,
      PUT_UIF,
    ]);
    expect(stderr).not.toContain(PASSPHRASE_EXPLANATION);
    expect(stderr).not.toContain(SEED_NOTE);
    expect(stderr).not.toMatch(SEED_GRID_LINE);
    expect(stderr).toContain(SAFE_OWNER_NOTE);
  });

  it('replaces the key in the slot once the user types "overwrite"', async () => {
    const publicKey = fakePublicKey();
    const { card, reader } = cardInReader({ publicKey });
    const [select = '', ...rest] = cardSetupAnswers(card.adminPin);
    const { exitCode, stdout } = await runSetup([], [[reader]], [select, 'overwrite\r', ...rest]);
    expect(exitCode).toBe(0);
    expect(card.state.publicKey).not.toEqual(publicKey);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
  });

  it('prints no address when the key read back is not the one the card generated', async () => {
    const { card, reader } = cardInReader({ readBackPublicKey: fakePublicKey() });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], cardSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toEqual([`Error: ${KEY_MISMATCH_MESSAGE.card}`]);
  });
});

describe('runSetupCommand with a key generated on the card, stopped or retried', () => {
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
    expect(stdout).toBe(`${slotAddress(card)}\n`);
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
});
