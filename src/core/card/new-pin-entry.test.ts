import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { readNewPin } from '#src/core/card/new-pin-entry.ts';
import { fakeNewPin, fakePassphrase } from '#src/testing/faker.ts';
import { InputCancelledError } from '#src/core/terminal/input-cancelled-error.ts';
import { DEFAULT_USER_PIN, DEFAULT_ADMIN_PIN } from '#src/core/openpgp/openpgp.constants.ts';
import { failureOf, runPrompt, successOf, areAllZeroed, withAllocations } from '#src/testing/prompt-run.ts';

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
