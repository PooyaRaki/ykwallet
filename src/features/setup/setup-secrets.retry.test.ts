import { asError } from '#src/testing/as-error.ts';
import { expect, describe, test as it } from 'vitest';
import { EMOJI } from '#src/terminal/style.constants.ts';
import { visiblePrompt } from '#src/testing/screen-text.ts';
import { fakeCardInfo } from '#src/testing/fake-card-info.ts';
import { fakeNewPin, fakePassphrase } from '#src/testing/faker.ts';
import type { SettingsPlan } from '#src/features/setup/setup.types.ts';
import { ADMIN_PIN_LENGTH_MESSAGE } from '#src/features/setup/setup.constants.ts';
import { readPinPlan, askPassphrase } from '#src/features/setup/setup-secrets.ts';
import { allZeroed, failureOf, runPrompt, successOf, withAllocations } from '#src/testing/prompt-run.ts';

const noSettings: SettingsPlan = { enableKdf: false, setTouchFixed: false, setPinOnce: false };

describe('readPinPlan retries', () => {
  it('reads the admin PIN again after one of the wrong length', async () => {
    const adminPin = fakeNewPin('admin');
    const result = await runPrompt([`${fakePassphrase(7)}\r`, '\r', `${adminPin}\r`, 'n\r', 'n\r'], (io) =>
      readPinPlan(fakeCardInfo(), noSettings, io),
    );
    expect(successOf(result).adminPin.toString()).toBe(adminPin);
    expect(result.screen).toContain(
      `${EMOJI.unavailable} ${ADMIN_PIN_LENGTH_MESSAGE}\n${visiblePrompt('Try again? (Y/n): ')}`,
    );
  });

  it('gives up after three admin PINs of the wrong length, and zeroes them all', async () => {
    const short = [fakePassphrase(7), fakePassphrase(7), fakePassphrase(7)];
    const { value: result, buffers } = await withAllocations(() =>
      runPrompt([`${short[0]}\r`, '\r', `${short[1]}\r`, '\r', `${short[2]}\r`], (io) =>
        readPinPlan(fakeCardInfo(), noSettings, io),
      ),
    );
    expect(asError(failureOf(result)).message).toBe(`Gave up after 3 failed attempts: ${ADMIN_PIN_LENGTH_MESSAGE}`);
    expect(allZeroed(buffers)).toBe(true);
  });

  it('reads both new admin PIN entries again after a mismatch', async () => {
    const adminPin = fakeNewPin('admin');
    const next = fakeNewPin('admin');
    const answers = [`${adminPin}\r`, '\r', `${next}\r`, `${next}x\r`, '\r', `${next}\r`, `${next}\r`, 'n\r'];
    const result = await runPrompt(answers, (io) => readPinPlan(fakeCardInfo(), noSettings, io));
    expect(successOf(result).newAdminPin?.toString()).toBe(next);
    expect(result.screen).toContain(
      `${EMOJI.unavailable} The two entries do not match\n${visiblePrompt('Try again? (Y/n): ')}`,
    );
    expect(result.screen).not.toContain(next);
  });
});

describe('askPassphrase retries', () => {
  it('reads the passphrase again after a mismatch', async () => {
    const passphrase = fakePassphrase(32);
    const answers = ['y\r', `${passphrase}\r`, `${passphrase}x\r`, 'y\r', `${passphrase}\r`, `${passphrase}\r`];
    const result = await runPrompt(answers, (io) => askPassphrase(io));
    expect(successOf(result)?.toString()).toBe(passphrase);
  });
});
