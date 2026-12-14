import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeNewPin, fakePassphrase } from '#src/testing/faker.ts';
import type { SettingsPlan } from '#src/modules/setup/setup.types.ts';
import { SETUP_MESSAGES } from '#src/modules/setup/setup.messages.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/core/openpgp/openpgp.constants.ts';
import { readNewPin, readPinPlan, askPassphrase } from '#src/modules/setup/setup-secrets.ts';
import { failureOf, runPrompt, successOf, areAllZeroed, withAllocations } from '#src/testing/prompt-run.ts';

const noSettings: SettingsPlan = { enableKdf: false, setTouchFixed: false, setPinOnce: false };
const kdfSettings: SettingsPlan = { ...noSettings, enableKdf: true };
const currentAdminPin = fakeNewPin('admin');

describe('readNewPin', () => {
  it.each([['user'], ['admin']] as const)(
    'returns the %s PIN typed twice, and zeroes every other buffer',
    async (reference) => {
      const pin = fakeNewPin(reference);
      const { value: result, buffers } = await withAllocations(() =>
        runPrompt([`${pin}\r`, `${pin}\r`], (io) => readNewPin(reference, io)),
      );
      const bytes = successOf(result);
      expect(bytes.toString()).toBe(pin);
      expect(result.screen).toContain(`New ${reference} PIN: `);
      expect(result.screen).not.toContain(pin);
      expect(buffers.filter((buffer) => buffer.some((byte) => byte !== 0))).toStrictEqual([bytes]);
    },
  );

  it('zeroes the first entry when the second prompt is cancelled', async () => {
    const pin = fakeNewPin('admin');
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${pin}\r`, '\u0003'], (io) => readNewPin('admin', io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('cancels on Ctrl+C at the first prompt', async () => {
    const result = await runPrompt(['\u0003'], (io) => readNewPin('user', io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

describe('readNewPin refusals', () => {
  it('rejects a mismatch without showing either entry, and zeroes everything', async () => {
    const first = fakeNewPin('admin');
    const second = `${first.slice(0, -1)}${first.endsWith('x') ? 'y' : 'x'}`;
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${first}\r`, `${second}\r`], (io) => readNewPin('admin', io)),
    );
    const error = asError(failureOf(result));
    expect(error.message).toBe('The two entries do not match');
    expect(error.message + result.screen).not.toContain(first);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it.each([
    ['user', 'short', 5, 'The new user PIN must be 6 to 127 bytes'],
    ['admin', 'short', 7, 'The new admin PIN must be 8 to 127 bytes'],
  ] as const)('rejects a too short %s PIN', async (reference, _label, length, message) => {
    const pin = fakePassphrase(length);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${pin}\r`, `${pin}\r`], (io) => readNewPin(reference, io)),
    );
    expect(asError(failureOf(result)).message).toBe(message);
    expect(areAllZeroed(buffers)).toBe(true);
  });

  it('rejects a too long PIN while it is typed', async () => {
    const result = await runPrompt([`${fakePassphrase(128)}\r`], (io) => readNewPin('user', io));
    expect(asError(failureOf(result)).message).toBe('New user PIN is longer than 127 bytes');
  });

  it.each([
    ['user', DEFAULT_USER_PIN],
    ['admin', DEFAULT_ADMIN_PIN],
  ] as const)('rejects the default %s PIN and zeroes everything', async (reference, defaultPin) => {
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${defaultPin}\r`, `${defaultPin}\r`], (io) => readNewPin(reference, io)),
    );
    expect(asError(failureOf(result)).message).toBe(`The new ${reference} PIN must not be the factory default`);
    expect(areAllZeroed(buffers)).toBe(true);
  });
});

describe('readPinPlan', () => {
  it('keeps both PINs when the admin PIN is not the default and the user declines both', async () => {
    const result = await runPrompt(['n\r', 'n\r'], (io) => readPinPlan(Buffer.from(currentAdminPin), noSettings, io));
    const plan = successOf(result);
    expect(plan.adminPin.toString()).toBe(currentAdminPin);
    expect(plan.newAdminPin).toBeUndefined();
    expect(plan.newUserPin).toBeUndefined();
    expect(result.screen).not.toContain(currentAdminPin);
  });

  it('asks for a new admin PIN (default yes) and reads it', async () => {
    const admin = fakeNewPin('admin');
    const result = await runPrompt(['\r', `${admin}\r`, `${admin}\r`, 'n\r'], (io) =>
      readPinPlan(Buffer.from(currentAdminPin), noSettings, io),
    );
    const plan = successOf(result);
    expect(plan.newAdminPin?.toString()).toBe(admin);
    expect(plan.newUserPin).toBeUndefined();
    expect(result.screen).toContain('Set a new admin PIN? (Y/n): ');
    expect(result.screen).not.toContain(admin);
  });

  it('asks for a new user PIN (default yes) and reads it', async () => {
    const user = fakeNewPin('user');
    const result = await runPrompt(['n\r', '\r', `${user}\r`, `${user}\r`], (io) =>
      readPinPlan(Buffer.from(currentAdminPin), noSettings, io),
    );
    const plan = successOf(result);
    expect(plan.newUserPin?.toString()).toBe(user);
    expect(plan.newAdminPin).toBeUndefined();
    expect(result.screen).toContain('Set a new user PIN? (Y/n): ');
  });
});

describe('readPinPlan forced new PINs', () => {
  it('forces a new admin PIN, without asking, when the default one was typed', async () => {
    const next = fakeNewPin('admin');
    const result = await runPrompt([`${next}\r`, `${next}\r`, 'n\r'], (io) =>
      readPinPlan(Buffer.from(DEFAULT_ADMIN_PIN), noSettings, io),
    );
    const plan = successOf(result);
    expect(plan.adminPin.toString()).toBe(DEFAULT_ADMIN_PIN);
    expect(plan.newAdminPin?.toString()).toBe(next);
    expect(plan.newUserPin).toBeUndefined();
    expect(result.screen).not.toContain('Set a new admin PIN?');
  });

  it('requires both new PINs, without asking, when the KDF is turned on', async () => {
    const admin = fakeNewPin('admin');
    const user = fakeNewPin('user');
    const result = await runPrompt([`${admin}\r`, `${admin}\r`, `${user}\r`, `${user}\r`], (io) =>
      readPinPlan(Buffer.from(currentAdminPin), kdfSettings, io),
    );
    const plan = successOf(result);
    expect(plan.newAdminPin?.toString()).toBe(admin);
    expect(plan.newUserPin?.toString()).toBe(user);
    expect(result.screen).not.toContain('Set a new admin PIN?');
    expect(result.screen).not.toContain('Set a new user PIN?');
  });
});

describe('readPinPlan zeroing on failure', () => {
  it('zeroes the admin PIN when the new admin PIN question is cancelled', async () => {
    const adminPin = Buffer.from(currentAdminPin);
    const result = await runPrompt(['\u0003'], (io) => readPinPlan(adminPin, noSettings, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(adminPin.every((byte) => byte === 0)).toBe(true);
  });

  it('zeroes the admin PIN when a new PIN is refused', async () => {
    const adminPin = Buffer.from(DEFAULT_ADMIN_PIN);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${DEFAULT_ADMIN_PIN}\r`, `${DEFAULT_ADMIN_PIN}\r`, '\u0003'], (io) =>
        readPinPlan(adminPin, noSettings, io),
      ),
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
      runPrompt([`${admin}\r`, `${admin}\r`, '\u0003'], (io) => readPinPlan(adminPin, kdfSettings, io)),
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
