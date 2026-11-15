import { fakePublicKey } from '#src/testing/faker.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { spyOn, expect, afterAll, describe, beforeEach, test as it } from 'bun:test';
import { KEY_MISMATCH_MESSAGE, KEY_ABANDONED_MESSAGE } from '#src/setup/setup.constants.ts';
import { runSetup, errorLines, slotAddress, cardInReader, plainSetupAnswers } from '#src/testing/setup-run.ts';
import {
  SAFE_OWNER_NOTE,
  FAILED_STEP_ADVICE,
  SETTING_NOT_ON_SUFFIX,
  POLICY_REMINDER_PREFIX,
} from '#src/cli/setup.constants.ts';

const { PUT_ATTRIBUTES, IMPORT, PUT_FINGERPRINT, PUT_GENERATION_TIME, PUT_UIF }: typeof SETUP_WRITE_HEADER =
  SETUP_WRITE_HEADER;

describe('runSetupCommand when a write after the import fails', () => {
  it.each([
    [PUT_FINGERPRINT, 'fingerprint'],
    [PUT_GENERATION_TIME, 'generation time'],
  ] as const)(
    'prints the address, then one error line naming the step and what to do, when %s fails after the import',
    async (header, name) => {
      const { card, reader } = cardInReader({ failOn: header });
      const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
      expect(exitCode).toBe(1);
      expect(stdout).toBe(`${slotAddress(card)}\n`);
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
    expect(stdout).toBe(`${slotAddress(card)}\n`);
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
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    const [line, ...others] = errorLines(stderr);
    expect(others).toEqual([]);
    expect(line).toContain(`touch policy ${SETTING_NOT_ON_SUFFIX}`);
    expect(stderr).not.toContain(SAFE_OWNER_NOTE);
  });
});

describe('runSetupCommand key write', () => {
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
    expect(stdout).toBe(`${slotAddress(card)}\n`);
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
});

describe('runSetupCommand sealed key', () => {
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
