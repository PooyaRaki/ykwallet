import { faker } from '@faker-js/faker';
import { fakeFlag } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { ConfigModule } from '#src/core/config/config.types.ts';
import type { FakeConfig } from '#src/testing/fake-services.types.ts';
import type { PromptContext } from '#src/core/terminal/terminal.types.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { createConfigCommandsModule } from '#src/modules/config/config.module.ts';

/** A configuration in a fake home, and the card behind it. */
interface ConfigFixture {
  readonly files: FakeConfig;
  readonly config: ConfigModule<PromptContext>;
}

/** How one command ended: its exit code, stdout, and the terminal screen (its stderr). */
interface ConfigRun {
  readonly exitCode: number;
  readonly stdout: string;
  readonly screen: string;
}

/**
 * Builds the configuration module over no file yet.
 *
 * @returns {ConfigFixture} The files with their card, and the module.
 */
function configFixture(): ConfigFixture {
  const files = fakeConfig();
  return { files, config: fakeConfigModule(files) };
}

/**
 * Runs `ykwallet config api-key` on a terminal.
 *
 * @param {ConfigFixture} fixture - The configuration and the card.
 * @param {readonly string[]} args - The arguments after its name.
 * @param {readonly string[]} [typed] - The answers typed at its prompts, in order.
 *
 * @returns {Promise<ConfigRun>} How it ended.
 */
async function runConfig(
  fixture: ConfigFixture,
  args: readonly string[],
  typed?: readonly string[],
): Promise<ConfigRun> {
  const terminal = new FakeTerminal();
  const answers: readonly string[] = typed ?? [];
  for (const keys of answers) {
    terminal.willType(keys);
  }
  const stdout = new FakeOutput();
  const deps = { terminal, stdout, stderr: terminal.screen, signals: new FakeSignals(), config: fixture.config };
  const exitCode = await createConfigCommandsModule(deps).apiKey.run(args);
  return { exitCode, stdout: stdout.text, screen: terminal.screen.text };
}

describe('ykwallet config', () => {
  it('config api-key stores a key typed hidden', async () => {
    const fixture = configFixture();
    const apiKey = faker.string.alphanumeric({ length: { min: 16, max: 64 } });
    const run = await runConfig(fixture, [], [`${apiKey}\r`]);
    expect(run.exitCode).toBe(0);
    expect(run.screen).toContain(CONFIG_COMMAND_MESSAGES.apiKeyPrompt);
    expect(run.screen).not.toContain(apiKey);
    expect(run.stdout).toBe(`${CONFIG_COMMAND_MESSAGES.apiKeySaved}\n`);
    expect((await fixture.config.load()).apiKey).toBe(apiKey);
  });

  it('config api-key refuses an unknown flag, before the card', async () => {
    const fixture = configFixture();
    const run = await runConfig(fixture, [fakeFlag()]);
    expect(run.exitCode).toBe(1);
    expect(fixture.files.store.opens).toBe(0);
  });

  it('config api-key refuses a word after it', async () => {
    const fixture = configFixture();
    const run = await runConfig(fixture, [faker.word.noun()]);
    expect(run.exitCode).toBe(1);
    expect(run.screen).toContain(CONFIG_COMMAND_MESSAGES.noArguments(''));
    expect(fixture.files.store.opens).toBe(0);
  });
});
