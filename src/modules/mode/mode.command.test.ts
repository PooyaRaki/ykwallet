import { faker } from '@faker-js/faker';
import { fakeFlag } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { fakeServiceUrl } from '#src/testing/faker.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { MODE_PATH } from '#src/modules/mode/mode.constants.ts';
import { EMOJI } from '#src/core/terminal/terminal.constants.ts';
import { createModeRoute } from '#src/modules/mode/mode.route.ts';
import { MODE_MESSAGES } from '#src/modules/mode/mode.messages.ts';
import { runModeCommand } from '#src/modules/mode/mode.command.ts';
import { createModeModule } from '#src/modules/mode/mode.module.ts';
import { CONFIG_MESSAGES } from '#src/core/config/config.messages.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { DEFAULT_CONFIG_FILE } from '#src/core/config/config.constants.ts';
import type { FakeConfigOptions } from '#src/testing/fake-services.types.ts';

/**
 * Runs `ykwallet mode` on a fake configuration.
 *
 * @param {readonly string[]} args - The arguments after `mode`.
 * @param {FakeConfigOptions} [options] - The configuration file (default: none).
 *
 * @returns {Promise<{ exitCode: number; stdout: string; stderr: string; configPath: string; saved: unknown }>} The
 * exit code, the outputs, the configuration path and the file as saved (`undefined` while there is none).
 */
async function runMode(
  args: readonly string[],
  options?: FakeConfigOptions,
): Promise<{ exitCode: number; stdout: string; stderr: string; configPath: string; saved: unknown }> {
  const stdout = new FakeOutput();
  const stderr = new FakeOutput();
  const { sources, configPath, text } = fakeConfig(options);
  const exitCode = await runModeCommand(args, { stdout, stderr, config: createConfigModule(sources) });
  const written = text();
  const saved: unknown = written === undefined ? undefined : JSON.parse(written);
  return { exitCode, stdout: stdout.text, stderr: stderr.text, configPath, saved };
}

describe('runModeCommand', () => {
  it('shows offline without a configuration file, and writes none', async () => {
    const { exitCode, stdout, stderr, saved } = await runMode([]);
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${MODE_MESSAGES.offline}\n`);
    expect(stderr).toBe('');
    expect(saved).toBeUndefined();
  });

  it('shows the mode of the configuration file', async () => {
    const { stdout } = await runMode([], { config: { mode: 'online' } });
    expect(stdout).toBe(`${MODE_MESSAGES.online}\n`);
  });

  it('switches to online, keeping the services, and says where it saved it', async () => {
    const queueService = fakeServiceUrl();
    const { exitCode, stdout, stderr, configPath, saved } = await runMode(['online'], { config: { queueService } });
    expect(exitCode).toBe(0);
    expect(stdout).toBe(`${MODE_MESSAGES.online}\n`);
    expect(stderr).toBe(`${EMOJI.write} ${MODE_MESSAGES.saved(configPath)}\n`);
    expect(saved).toStrictEqual({ mode: 'online', txServices: {}, queueService, bitcoin: DEFAULT_CONFIG_FILE.bitcoin });
  });

  it('switches back to offline', async () => {
    const { stdout, saved } = await runMode(['offline'], { config: { mode: 'online' } });
    expect(stdout).toBe(`${MODE_MESSAGES.offline}\n`);
    expect(saved).toStrictEqual({ mode: 'offline', txServices: {}, bitcoin: DEFAULT_CONFIG_FILE.bitcoin });
  });
});

describe('createModeModule', () => {
  it('checks the arguments of ykwallet mode, and runs it', async () => {
    const stdout = new FakeOutput();
    const { sources } = fakeConfig();
    const mode = createModeRoute(
      createModeModule({ stdout, stderr: new FakeOutput(), config: createConfigModule(sources) }),
    );
    expect(mode.names).toStrictEqual(['mode']);
    expect(() => mode.check(['online'])).not.toThrow();
    expect(() => mode.check(['online', 'offline'])).toThrow(MODE_MESSAGES.oneMode(MODE_MESSAGES.usage));
    expect(await mode.run([])).toBe(0);
    expect(stdout.text).toBe(`${MODE_MESSAGES.offline}\n`);
  });
});

describe('runModeCommand refusals', () => {
  it.each(['Online', faker.lorem.word()])('refuses the mode %s', async (mode) => {
    const { exitCode, stderr, saved } = await runMode([mode]);
    expect(exitCode).toBe(1);
    expect(stderr).toBe(errorLine(`Invalid mode: ✖ ${CONFIG_MESSAGES.modeFormat}`));
    expect(saved).toBeUndefined();
  });

  it('refuses two modes with the usage line', async () => {
    expect((await runMode(['online', 'offline'])).stderr).toBe(errorLine(MODE_MESSAGES.oneMode(MODE_MESSAGES.usage)));
  });

  it('refuses an option, pointing to the help of mode', async () => {
    const flag = fakeFlag();
    expect((await runMode([flag])).stderr).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, MODE_PATH)));
  });

  it('refuses to switch when the configuration file is invalid', async () => {
    const { exitCode, stderr } = await runMode(['online'], { config: { mode: 'sometimes' } });
    expect(exitCode).toBe(1);
    expect(stderr).toContain(CONFIG_MESSAGES.modeFormat);
  });
});
