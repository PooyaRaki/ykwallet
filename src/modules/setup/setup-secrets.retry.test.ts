import { expect, describe, test as it } from 'vitest';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { runPrompt, successOf } from '#src/testing/prompt-run.ts';
import { fakeNewPin, fakePassphrase } from '#src/testing/faker.ts';
import type { SettingsPlan } from '#src/modules/setup/setup.types.ts';
import { readPinPlan, askPassphrase } from '#src/modules/setup/setup-secrets.ts';

const noSettings: SettingsPlan = { enableKdf: false, setTouchFixed: false, setPinOnce: false };

describe('readPinPlan retries', () => {
  it('reads both new admin PIN entries again after a mismatch', async () => {
    const next = fakeNewPin('admin');
    const other = `${next.slice(0, -1)}${next.endsWith('x') ? 'y' : 'x'}`;
    const answers = ['\r', `${next}\r`, `${other}\r`, `${next}\r`, `${next}\r`, 'n\r'];
    const result = await runPrompt(answers, (io) => readPinPlan(Buffer.from(fakeNewPin('admin')), noSettings, io));
    expect(successOf(result).newAdminPin?.toString()).toBe(next);
    expect(result.screen).toContain(`${EMOJI.unavailable} The two entries do not match\n`);
    expect(result.screen).not.toContain(next);
  });
});

describe('askPassphrase retries', () => {
  it('reads the passphrase again after a mismatch', async () => {
    const passphrase = fakePassphrase(32);
    const answers = [`${passphrase}\r`, `${passphrase}x\r`, `${passphrase}\r`, `${passphrase}\r`];
    const result = await runPrompt(answers, (io) => askPassphrase('seed', io));
    expect(successOf(result).toString()).toBe(passphrase);
  });
});
