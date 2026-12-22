import { fakePublicKey } from '#src/testing/faker.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { readCardInfo } from '#src/core/card/card-info.ts';
import { SealedSecret } from '#src/shared/secrets/sealed-secret.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { SETUP_WRITE_HEADER } from '#src/testing/testing.constants.ts';
import { bitcoinSettingViolations } from '#src/core/card/card-policy.ts';
import { runSetup, errorLines, setupOutput, cardInReader, plainSetupAnswers } from '#src/testing/setup-run.ts';

const {
  IMPORT,
  PUT_UIF,
  PUT_AUTH_UIF,
  PUT_PW_STATUS,
  PUT_ATTRIBUTES,
  PUT_FINGERPRINT,
  PUT_GENERATION_TIME,
}: typeof SETUP_WRITE_HEADER = SETUP_WRITE_HEADER;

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
      expect(stdout).toBe(setupOutput(card));
      const [line, ...others] = errorLines(stderr);
      expect(others).toStrictEqual([]);
      expect(line).toContain(SETUP_MESSAGES.writeStep[step].name);
      expect(line).toContain(SETUP_MESSAGES.failedStepAdvice[step]);
      expect(stderr).not.toContain(SETUP_MESSAGES.addressNote.seed);
    },
  );

  it('leaves every security setting on after a failed fingerprint', async () => {
    const { card, reader } = cardInReader({ failOn: PUT_FINGERPRINT });
    const { exitCode } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(bitcoinSettingViolations(await readCardInfo(card.transmit))).toStrictEqual([]);
  });

  it.each([
    [PUT_UIF, 'touch'],
    [PUT_AUTH_UIF, 'authTouch'],
    [PUT_PW_STATUS, 'pinOnce'],
  ] as const)('prints no address, only one error, when the write %s does not take effect', async (header, step) => {
    const { card, reader } = cardInReader({ ignoreWrite: header });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 1, stdout: '' });
    const { name } = SETUP_MESSAGES.writeStep[step];
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.settingNotOn(name)}`]);
    expect(stderr).not.toContain(SETUP_MESSAGES.addressTitle);
  });
});

describe('runSetupCommand key write', () => {
  it('prints no address when the key read back is not the generated one', async () => {
    const { card, reader } = cardInReader({ readBackPublicKey: fakePublicKey() });
    const { exitCode, stdout, stderr } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(1);
    expect(stdout).toBe('');
    expect(errorLines(stderr)).toStrictEqual([`Error: ${SETUP_MESSAGES.keyMismatch.seed}`]);
  });

  it('tries a failed key import again without asking', async () => {
    const { card, reader } = cardInReader({ failOn: IMPORT, failTimes: 1 });
    const { exitCode, stdout } = await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
    expect(exitCode).toBe(0);
    expect(stdout).toBe(setupOutput(card));
    expect(card.headers.filter((header) => header === IMPORT)).toHaveLength(3);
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

describe('runSetupCommand sealed keys', () => {
  it.each([
    ['succeeds', {}],
    ['fails at the fingerprint', { failOn: PUT_FINGERPRINT }],
    ['reads back another key', { readBackPublicKey: fakePublicKey() }],
    ['stops after every import attempt fails', { failOn: IMPORT }],
  ])('are each destroyed once (Ethereum and Bitcoin) when the run %s', async (_, options) => {
    const { card, reader } = cardInReader(options);
    const destroy = vi.spyOn(SealedSecret.prototype, 'destroy');
    try {
      await runSetup([], [[reader]], plainSetupAnswers(card.adminPin));
      expect(destroy).toHaveBeenCalledTimes(2);
    } finally {
      destroy.mockRestore();
    }
  });
});
