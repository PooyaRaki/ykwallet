import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { fakeCardInfo } from '#src/testing/fake-card-info.ts';
import { fakeNewPin, fakePassphrase } from '#src/testing/faker.ts';
import type { SettingsPlan } from '#src/features/setup/setup.types.ts';
import { InputCancelledError } from '#src/terminal/input-cancelled-error.ts';
import { readNewPin, readPinPlan, askPassphrase } from '#src/features/setup/setup-secrets.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/protocol/openpgp/openpgp.constants.ts';
import { ADMIN_PIN_PROMPT, ADMIN_PIN_LENGTH_MESSAGE } from '#src/features/setup/setup.constants.ts';
import { allZeroed, failureOf, runPrompt, successOf, withAllocations } from '#src/testing/prompt-run.ts';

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
      expect(buffers.filter((buffer) => buffer.some((byte) => byte !== 0))).toEqual([bytes]);
    },
  );

  it('zeroes the first entry when the second prompt is cancelled', async () => {
    const pin = fakeNewPin('admin');
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${pin}\r`, '\u0003'], (io) => readNewPin('admin', io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(allZeroed(buffers)).toBe(true);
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
    expect(allZeroed(buffers)).toBe(true);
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
    expect(allZeroed(buffers)).toBe(true);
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
    expect(allZeroed(buffers)).toBe(true);
  });
});

describe('readPinPlan', () => {
  it('keeps both PINs when the admin PIN is not the default and the user declines both', async () => {
    const result = await runPrompt([`${currentAdminPin}\r`, 'n\r', 'n\r'], (io) =>
      readPinPlan(fakeCardInfo({ adminPinTriesLeft: 3 }), noSettings, io),
    );
    const plan = successOf(result);
    expect(plan.adminPin.toString()).toBe(currentAdminPin);
    expect(plan.newAdminPin).toBeUndefined();
    expect(plan.newUserPin).toBeUndefined();
    expect(result.screen).toStartWith(`${EMOJI.tries} Admin PIN tries left: 3\n`);
    expect(result.screen).not.toContain(currentAdminPin);
  });

  it('asks for a new admin PIN (default yes) and reads it', async () => {
    const admin = fakeNewPin('admin');
    const result = await runPrompt([`${currentAdminPin}\r`, '\r', `${admin}\r`, `${admin}\r`, 'n\r'], (io) =>
      readPinPlan(fakeCardInfo(), noSettings, io),
    );
    const plan = successOf(result);
    expect(plan.newAdminPin?.toString()).toBe(admin);
    expect(plan.newUserPin).toBeUndefined();
    expect(result.screen).toContain('Set a new admin PIN? (Y/n): ');
    expect(result.screen).not.toContain(admin);
  });

  it('asks for a new user PIN (default yes) and reads it', async () => {
    const user = fakeNewPin('user');
    const result = await runPrompt([`${currentAdminPin}\r`, 'n\r', '\r', `${user}\r`, `${user}\r`], (io) =>
      readPinPlan(fakeCardInfo(), noSettings, io),
    );
    const plan = successOf(result);
    expect(plan.newUserPin?.toString()).toBe(user);
    expect(plan.newAdminPin).toBeUndefined();
    expect(result.screen).toContain('Set a new user PIN? (Y/n): ');
  });
});

describe('readPinPlan forced new PINs', () => {
  it('forces a new admin PIN, without asking, when the default one is typed', async () => {
    const next = fakeNewPin('admin');
    const result = await runPrompt([`${DEFAULT_ADMIN_PIN}\r`, `${next}\r`, `${next}\r`, 'n\r'], (io) =>
      readPinPlan(fakeCardInfo(), noSettings, io),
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
    const result = await runPrompt(
      [`${currentAdminPin}\r`, `${admin}\r`, `${admin}\r`, `${user}\r`, `${user}\r`],
      (io) => readPinPlan(fakeCardInfo(), kdfSettings, io),
    );
    const plan = successOf(result);
    expect(plan.newAdminPin?.toString()).toBe(admin);
    expect(plan.newUserPin?.toString()).toBe(user);
    expect(result.screen).not.toContain('Set a new admin PIN?');
    expect(result.screen).not.toContain('Set a new user PIN?');
  });
});

describe('readPinPlan admin PIN checks', () => {
  it('refuses a blocked admin PIN before any prompt', async () => {
    const result = await runPrompt([], (io) => readPinPlan(fakeCardInfo({ adminPinTriesLeft: 0 }), noSettings, io));
    expect(asError(failureOf(result)).message).toBe(
      'The admin PIN is blocked; the card can only be reset (outside this tool)',
    );
    expect(result.screen).toBe(`${EMOJI.tries} Admin PIN tries left: 0\n`);
  });

  it('asks for "yes" on the last admin PIN try and aborts on anything else', async () => {
    const result = await runPrompt(['\r'], (io) => readPinPlan(fakeCardInfo({ adminPinTriesLeft: 1 }), noSettings, io));
    expect(asError(failureOf(result)).message).toBe('PIN entry aborted by user');
    expect(result.screen).toContain('Only 1 admin PIN try left');
  });

  it.each([0, 7])(
    'refuses a typed admin PIN of %d bytes, without showing it, zeroes it, and asks for it again',
    async (length) => {
      const short = fakePassphrase(length);
      const { value: result, buffers } = await withAllocations(() =>
        runPrompt([`${short}\r`, '\u0003'], (io) => readPinPlan(fakeCardInfo(), noSettings, io)),
      );
      expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
      expect(result.screen).toContain(`${EMOJI.unavailable} ${ADMIN_PIN_LENGTH_MESSAGE}\n`);
      expect(result.screen.split(ADMIN_PIN_PROMPT).length - 1).toBe(2);
      expect(result.screen).not.toContain('Set a new user PIN?');
      expect(allZeroed(buffers)).toBe(true);
    },
  );

  it('cancels on Ctrl+C at the admin PIN prompt', async () => {
    const result = await runPrompt(['\u0003'], (io) => readPinPlan(fakeCardInfo(), noSettings, io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});

describe('readPinPlan zeroing on failure', () => {
  it('zeroes the admin PIN when the new admin PIN question is cancelled', async () => {
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${currentAdminPin}\r`, '\u0003'], (io) => readPinPlan(fakeCardInfo(), noSettings, io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(allZeroed(buffers)).toBe(true);
  });

  it('zeroes the admin PIN when a new PIN is refused', async () => {
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${DEFAULT_ADMIN_PIN}\r`, `${DEFAULT_ADMIN_PIN}\r`, `${DEFAULT_ADMIN_PIN}\r`, '\u0003'], (io) =>
        readPinPlan(fakeCardInfo(), noSettings, io),
      ),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('The new admin PIN must not be the factory default');
    expect(allZeroed(buffers)).toBe(true);
  });

  it('zeroes the admin PIN and the new admin PIN when the user PIN step is cancelled', async () => {
    const admin = fakeNewPin('admin');
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${currentAdminPin}\r`, `${admin}\r`, `${admin}\r`, '\u0003'], (io) =>
        readPinPlan(fakeCardInfo(), kdfSettings, io),
      ),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(allZeroed(buffers)).toBe(true);
  });
});

describe('askPassphrase', () => {
  it('explains, and returns undefined on the default answer', async () => {
    const result = await runPrompt(['\r'], (io) => askPassphrase(io));
    expect(successOf(result)).toBeUndefined();
    expect(result.screen).toContain('never stored, not even on the card');
    expect(result.screen).toContain('Keep it apart from the paper');
    expect(result.screen).toContain('Add a passphrase? (y/N): ');
  });

  it('returns the passphrase typed twice and zeroes the rest', async () => {
    const passphrase = fakePassphrase();
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt(['y\r', `${passphrase}\r`, `${passphrase}\r`], (io) => askPassphrase(io)),
    );
    const bytes = successOf(result);
    expect(bytes?.toString()).toBe(passphrase);
    expect(result.screen).not.toContain(passphrase);
    expect(buffers.filter((buffer) => buffer.some((byte) => byte !== 0))).toEqual(bytes === undefined ? [] : [bytes]);
  });

  it('rejects a mismatch and zeroes everything', async () => {
    const passphrase = fakePassphrase(faker.number.int({ min: 1, max: 255 }));
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt(['y\r', `${passphrase}\r`, `${passphrase}x\r`, '\u0003'], (io) => askPassphrase(io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('The two entries do not match');
    expect(allZeroed(buffers)).toBe(true);
  });

  it('refuses a byte outside printable ASCII (0x80) and zeroes everything', async () => {
    const bad = Buffer.from([...Buffer.from(fakePassphrase(3)), 0x80, 0x0d]);
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt(['y\r', bad, bad, '\u0003'], (io) => askPassphrase(io)),
    );
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('printable ASCII');
    expect(allZeroed(buffers)).toBe(true);
  });

  it('refuses an empty passphrase', async () => {
    const result = await runPrompt(['y\r', '\r', '\r', '\u0003'], (io) => askPassphrase(io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
    expect(result.screen).toContain('The passphrase must be 1 to 256 bytes');
  });

  it('accepts 256 bytes and refuses 257', async () => {
    const longest = fakePassphrase(256);
    const accepted = await runPrompt(['y\r', `${longest}\r`, `${longest}\r`], (io) => askPassphrase(io));
    expect(successOf(accepted)?.length).toBe(256);
    const refused = await runPrompt(['y\r', `${fakePassphrase(257)}\r`, '\u0003'], (io) => askPassphrase(io));
    expect(failureOf(refused)).toBeInstanceOf(InputCancelledError);
    expect(refused.screen).toContain('Passphrase is longer than 256 bytes');
  });

  it('cancels on Ctrl+C at the passphrase prompt', async () => {
    const result = await runPrompt(['y\r', '\u0003'], (io) => askPassphrase(io));
    expect(failureOf(result)).toBeInstanceOf(InputCancelledError);
  });
});
