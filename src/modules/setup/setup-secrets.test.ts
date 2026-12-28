import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeNewPin, fakePassphrase } from '#src/testing/faker.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { readPinPlan, askPassphrase } from '#src/modules/setup/setup-secrets.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/core/openpgp/openpgp.constants.ts';
import { failureOf, runPrompt, successOf, areAllZeroed, withAllocations } from '#src/testing/prompt-run.ts';

const currentAdminPin = fakeNewPin('admin');

describe('readPinPlan', () => {
  it.each([
    ['the factory admin PIN', DEFAULT_ADMIN_PIN],
    ['another admin PIN', currentAdminPin],
  ])('requires both new PINs, without asking, when the card had %s', async (_name, adminPin) => {
    const admin = fakeNewPin('admin');
    const user = fakeNewPin('user');
    const result = await runPrompt([`${admin}\r`, `${admin}\r`, `${user}\r`, `${user}\r`], (io) =>
      readPinPlan(Buffer.from(adminPin), io),
    );
    const plan = successOf(result);
    expect(plan.adminPin.toString()).toBe(adminPin);
    expect(plan.newAdminPin.toString()).toBe(admin);
    expect(plan.newUserPin.toString()).toBe(user);
    expect(result.screen).not.toContain('(Y/n)');
    expect([adminPin, admin, user].filter((pin) => result.screen.includes(pin))).toStrictEqual([]);
  });

  it('refuses the factory user PIN', async () => {
    const admin = fakeNewPin('admin');
    const typed = [`${admin}\r`, `${admin}\r`, `${DEFAULT_USER_PIN}\r`, `${DEFAULT_USER_PIN}\r`, '\u0003'];
    const result = await runPrompt(typed, (io) => readPinPlan(Buffer.from(currentAdminPin), io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('The new user PIN must not be the factory default');
  });
});

describe('readPinPlan zeroing on failure', () => {
  it('zeroes the admin PIN when the new admin PIN prompt is cancelled', async () => {
    const adminPin = Buffer.from(currentAdminPin);
    const result = await runPrompt(['\u0003'], (io) => readPinPlan(adminPin, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(adminPin.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the admin PIN when a new PIN is refused', async () => {
    const adminPin = Buffer.from(DEFAULT_ADMIN_PIN);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${DEFAULT_ADMIN_PIN}\r`, `${DEFAULT_ADMIN_PIN}\r`, '\u0003'], (io) => readPinPlan(adminPin, io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('The new admin PIN must not be the factory default');
    expect(adminPin.every((byte) => byte === 0)).toBe(true);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('zeroes the admin PIN and the new admin PIN when the user PIN step is cancelled', async () => {
    const admin = fakeNewPin('admin');
    const adminPin = Buffer.from(currentAdminPin);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${admin}\r`, `${admin}\r`, '\u0003'], (io) => readPinPlan(adminPin, io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(adminPin.every((byte) => byte === 0)).toBe(true);
    expect(areAllZeroed(buffers)).toBe(true);
  });
});

describe('askPassphrase', () => {
  it('explains, and reads the passphrase without asking whether to add one', async () => {
    const passphrase = fakePassphrase();
    const result = await runPrompt([`${passphrase}\r`, `${passphrase}\r`], (io) => askPassphrase('seed', io));
    expect(successOf(result).toString()).toBe(passphrase);
    expect(result.screen).toContain(SETUP_MESSAGES.passphraseExplanation.seed);
    expect(result.screen).not.toContain('(y/N)');
  });

  it('explains a restore as the passphrase used when the key was made', async () => {
    const passphrase = fakePassphrase();
    const result = await runPrompt([`${passphrase}\r`, `${passphrase}\r`], (io) => askPassphrase('restore', io));
    expect(successOf(result).toString()).toBe(passphrase);
    expect(result.screen).toContain(SETUP_MESSAGES.passphraseExplanation.restore);
    expect(result.screen).not.toContain(SETUP_MESSAGES.passphraseExplanation.seed);
  });

  it('returns the passphrase typed twice and zeroes the rest', async () => {
    const passphrase = fakePassphrase(faker.number.int({ min: 12, max: 64 }));
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${passphrase}\r`, `${passphrase}\r`], (io) => askPassphrase('seed', io)),
    );
    const bytes = successOf(result);
    expect(bytes.toString()).toBe(passphrase);
    expect(result.screen).not.toContain(passphrase);
    expect(buffers.filter((buffer) => buffer.some((byte) => byte !== 0))).toStrictEqual([bytes]);
  });

  it('rejects a mismatch and zeroes everything', async () => {
    const passphrase = fakePassphrase(faker.number.int({ min: 1, max: 255 }));
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${passphrase}\r`, `${passphrase}x\r`, '\u0003'], (io) => askPassphrase('seed', io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('The two entries do not match');
    expect(areAllZeroed(buffers)).toBe(true);
  });
});

describe('askPassphrase refusals', () => {
  it('refuses a byte outside printable ASCII (0x80) and zeroes everything', async () => {
    const bad = Buffer.from([...Buffer.from(fakePassphrase(3)), 0x80, 0x0d]);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([bad, bad, '\u0003'], (io) => askPassphrase('seed', io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('printable ASCII');
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('refuses an empty passphrase', async () => {
    const result = await runPrompt(['\r', '\r', '\u0003'], (io) => askPassphrase('seed', io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('The passphrase must be 1 to 256 bytes');
  });

  it('accepts 256 bytes and refuses 257', async () => {
    const longest = fakePassphrase(256);
    const accepted = await runPrompt([`${longest}\r`, `${longest}\r`], (io) => askPassphrase('seed', io));
    expect(successOf(accepted)).toHaveLength(256);
    const refused = await runPrompt([`${fakePassphrase(257)}\r`, '\u0003'], (io) => askPassphrase('seed', io));
    expect(failureOf(refused)).toBeInstanceOf(InputCancelledError);
    expect(refused.screen).toContain('Passphrase is longer than 256 bytes');
  });

  it('cancels on Ctrl+C at the passphrase prompt', async () => {
    const result = await runPrompt(['\u0003'], (io) => askPassphrase('seed', io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});
