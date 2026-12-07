import { fakePublicKey } from '#src/testing/faker.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { SETUP_MESSAGES } from '#src/features/setup/setup.messages.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { vi, expect, afterAll, describe, beforeEach, test as it } from 'vitest';
import { runSetup, errorLines, slotAddress, cardInReader, plainSetupAnswers } from '#src/testing/setup-run.ts';

const { PUT_ATTRIBUTES, IMPORT, PUT_FINGERPRINT, PUT_GENERATION_TIME, PUT_UIF }: typeof SETUP_WRITE_HEADER =
  SETUP_WRITE_HEADER;

describe('runSetupCommand when a write after the import fails', () => {
  it.each([
    [PUT_FINGERPRINT, 'fingerprint'],
    [PUT_GENERATION_TIME, 'generationTime'],
  ] as const)(
    'prints the address, then one error line naming the step and what to do, when %s fails after the import',
    async (header, step) => {
      const { card, reader } = cardInReader({ failOn: header });
      const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
      expect(exitCode).toBe(1);
      expect(stdout).toBe(`${slotAddress(card)}\n`);
      const [line, ...others] = errorLines(stderr);
      expect(others).toEqual([]);
      expect(line).toContain(SETUP_MESSAGES.writeStep[step].name);
      expect(line).toContain(SETUP_MESSAGES.failedStepAdvice[step]);
      expect(stderr).not.toContain(SETUP_MESSAGES.safeOwnerNote.seed);
    },
  );

  it('after a failed fingerprint, reminds of the touch and the chosen PIN setting it never wrote', async () => {
    const { card, reader } = cardInReader({ failOn: PUT_FINGERPRINT });
    const typed = plainSetupAnswers(card.adminPin).with(2, 'y\r');
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], typed);
    expect(exitCode).toBe(1);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    expect(stderr.split(SETUP_MESSAGES.policyReminder(''))).toHaveLength(3);
    const [line, ...others] = errorLines(stderr);
    expect(others).toEqual([]);
    expect(stderr.endsWith(`${line}\n`)).toBe(true);
  });

  it('prints the address, then one error line naming the setting, when a chosen setting reads back off', async () => {
    const { card, reader } = cardInReader({ ignoreWrite: PUT_UIF });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    const [line, ...others] = errorLines(stderr);
    expect(others).toEqual([]);
    expect(line).toContain(SETUP_MESSAGES.settingNotOn(SETUP_MESSAGES.writeStep.touch.name));
    expect(stderr).not.toContain(SETUP_MESSAGES.safeOwnerNote.seed);
  });
});

describe('runSetupCommand key write', () => {
  it('prints no address when the key read back is not the generated one', async () => {
    const { card, reader } = cardInReader({ readBackPublicKey: fakePublicKey() });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toEqual([`Error: ${SETUP_MESSAGES.keyMismatch.seed}`]);
  });

  it('tries a failed key import again without asking', async () => {
    const { card, reader } = cardInReader({ failOn: IMPORT, failTimes: 1 });
    const { exitCode, stdout } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${slotAddress(card)}\n`);
    expect(card.headers.filter((header) => header === IMPORT)).toHaveLength(2);
  });

  it('tells the user no key was written when every attempt fails', async () => {
    const { card, reader } = cardInReader({ failOn: PUT_ATTRIBUTES });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(stderr.endsWith(`Error: ${SETUP_MESSAGES.keyAbandoned.seed}\n`)).toBe(true);
    expect(card.state.publicKey).toBeUndefined();
  });
});

describe('runSetupCommand sealed key', () => {
  const destroy = vi.spyOn(SealedSecret.prototype, 'destroy');
  beforeEach(() => {
    destroy.mockClear();
  });
  afterAll(() => {
    destroy.mockRestore();
  });

  it.each([
    ['succeeds', {}],
    ['fails at the fingerprint', { failOn: PUT_FINGERPRINT }],
    ['reads back another key', { readBackPublicKey: fakePublicKey() }],
    ['stops after every import attempt fails', { failOn: IMPORT }],
  ])('is destroyed once when the run %s', async (_, options) => {
    const { card, reader } = cardInReader(options);
    await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});
