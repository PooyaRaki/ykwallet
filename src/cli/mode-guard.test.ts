import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { refuseWrongMode } from '#src/cli/mode-guard.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { fakeWord, fakeSerial, fakeCommandRoute } from '#src/testing/faker.ts';
import type { ConnectivityMode } from '#src/shared/connectivity/connectivity.types.ts';
import { fakeConfig, fakeConfigModule, fakeEncryptedConfig } from '#src/testing/fake-config.ts';

/**
 * Runs the mode guard over a command.
 *
 * @param {CommandRoute} command - The command the words reach.
 * @param {unknown} [config] - The configuration file's content; no file when left out.
 *
 * @returns {Promise<{ refused: number | undefined; stderr: string; path: readonly string[] }>} What the guard
 * resolved, what went to stderr, and the random path it was given.
 */
async function guard(
  command: CommandRoute,
  config?: unknown,
): Promise<{ refused: number | undefined; stderr: string; path: readonly string[] }> {
  const stderr = new FakeOutput();
  const path = faker.helpers.multiple(fakeWord, { count: { min: 1, max: 2 } });
  const deps = { args: [], stderr, routes: [], config: fakeConfigModule(fakeConfig({ config }).sources) };
  const refused = await refuseWrongMode(deps, command, path, []);
  return { refused, stderr: stderr.text, path };
}

describe('refuseWrongMode', () => {
  it('lets a command without a mode run, without reading the configuration', async () => {
    expect(await guard(fakeCommandRoute(), { mode: faker.lorem.word() })).toMatchObject({
      refused: undefined,
      stderr: '',
    });
  });

  it.each(['offline', 'online'] as const)('lets a %s command run in its own mode', async (mode: ConnectivityMode) => {
    expect(await guard(fakeCommandRoute({ mode }), { mode })).toMatchObject({ refused: undefined, stderr: '' });
  });

  it('refuses an online command offline, naming it and the command that goes online', async () => {
    const { refused, stderr, path } = await guard(fakeCommandRoute({ mode: 'online' }));
    expect([refused, stderr]).toStrictEqual([1, errorLine(CLI_MESSAGES.onlineOnly(path))]);
  });

  it('refuses an offline command online, naming it and the command that goes offline', async () => {
    const { refused, stderr, path } = await guard(fakeCommandRoute({ mode: 'offline' }), { mode: 'online' });
    expect([refused, stderr]).toStrictEqual([1, errorLine(CLI_MESSAGES.offlineOnly(path))]);
  });
});

describe('refuseWrongMode errors', () => {
  it('reports a wrong argument as itself before the mode', async () => {
    const message = faker.lorem.sentence();
    const command = fakeCommandRoute({
      mode: 'online',
      check: (): void => {
        throw new Error(message);
      },
    });
    expect(await guard(command)).toMatchObject({ refused: 1, stderr: errorLine(message) });
  });

  it('reports an invalid configuration', async () => {
    const { refused, stderr } = await guard(fakeCommandRoute({ mode: 'offline' }), { mode: faker.lorem.word() });
    expect(refused).toBe(1);
    expect(stderr).toContain(CONFIG_MESSAGES.modeFormat);
  });
});

describe('refuseWrongMode on an encrypted configuration', () => {
  it('lets an offline command run without its card, so a lost card does not block setup', async () => {
    const config = await fakeEncryptedConfig(fakeSerial());
    const stderr = new FakeOutput();
    const deps = { args: [], stderr, routes: [], config: fakeConfigModule(config.sources) };
    expect(await refuseWrongMode(deps, fakeCommandRoute({ mode: 'offline' }), [fakeWord()], [])).toBeUndefined();
    expect(stderr.text).toBe('');
  });
});
