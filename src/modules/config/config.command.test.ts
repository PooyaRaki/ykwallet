import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { fakeCard } from '#src/testing/fake-card.ts';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import type { Run } from '#src/testing/testing.types.ts';
import { FakeReader } from '#src/testing/fake-reader.ts';
import { cardReader } from '#src/testing/card-reader.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { runGuarded } from '#src/testing/guarded-run.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { CARD_MESSAGES } from '#src/core/card/card.messages.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
import { createConfigRoute } from '#src/modules/config/config.route.ts';
import { FakeConfigKeySlot } from '#src/testing/fake-config-key-slot.ts';
import { YUBIKEY_MESSAGES } from '#src/core/yubikey/yubikey.messages.ts';
import { fakePin, fakeFlag, fakeReaderName } from '#src/testing/faker.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { createConfigCommandsModule } from '#src/modules/config/config.module.ts';
import type { GuardedApp, GuardedRunSetup } from '#src/testing/run-fakes.types.ts';

/**
 * Builds the `config` group as the app does.
 *
 * @param {GuardedApp} app - The guards and stdout.
 *
 * @returns {GroupRoute} The group, its commands guarded.
 */
function configRoute({ guards, stdout }: GuardedApp): GroupRoute {
  const module = createConfigCommandsModule({ stdout });
  return createConfigRoute(loaderOf(module), loaderOf(guards.card), loaderOf(guards.blockedPin));
}

/**
 * Runs `ykwallet config api-key`.
 *
 * @param {readonly string[]} args - The arguments after its name.
 * @param {GuardedRunSetup} setup - The readers, the keystrokes and the fakes.
 *
 * @returns {Promise<Run>} How it ended.
 */
async function runApiKey(args: readonly string[], setup: GuardedRunSetup): Promise<Run> {
  return await runGuarded(configRoute, ['config', 'api-key', ...args], setup);
}

/**
 * A key as a Safe service gives it.
 *
 * @returns {string} 16 to 64 letters and digits.
 */
function typedApiKey(): string {
  return faker.string.alphanumeric({ length: { min: 16, max: 64 } });
}

describe('ykwallet config api-key', () => {
  it('stores a key typed hidden, after one PIN, on the card used', async () => {
    const [apiKey, card, files] = [typedApiKey(), fakeCard(), fakeConfig()];
    const { exitCode, stdout, stderr } = await runApiKey([], {
      readerSets: [[new FakeReader(fakeReaderName(), { card })]],
      typed: ['y\r', `${fakePin()}\r`, `${apiKey}\r`],
      fakes: { configSources: files.sources },
    });
    expect({ exitCode, stdout }).toStrictEqual({ exitCode: 0, stdout: `${CONFIG_COMMAND_MESSAGES.apiKeySaved}\n` });
    expect(stderr.split(YUBIKEY_MESSAGES.pinPrompt)).toHaveLength(2);
    expect(stderr.split(YUBIKEY_MESSAGES.pinPrompt)[1]).toContain(CONFIG_COMMAND_MESSAGES.apiKeyPrompt);
    expect(stderr).not.toContain(apiKey);
    const slot = new FakeConfigKeySlot({ serial: card.serial }, card.configKeyDo());
    expect((await createConfigModule(files.sources, fakeBytes).load(slot)).apiKey).toBe(apiKey);
  });

  it('offers to start over on a card that was reset, and stores the key on yes', async () => {
    const [apiKey, card] = [typedApiKey(), fakeCard()];
    const files = fakeConfig({ serial: card.serial, config: {} });
    const { exitCode, stderr } = await runApiKey([], {
      readerSets: [[new FakeReader(fakeReaderName(), { card })]],
      typed: ['y\r', `${fakePin()}\r`, `${apiKey}\r`, 'y\r'],
      fakes: { configSources: files.sources },
    });
    expect(exitCode).toBe(0);
    expect(stderr).toContain(YUBIKEY_MESSAGES.configStartOver);
    const slot = new FakeConfigKeySlot({ serial: card.serial }, card.configKeyDo());
    expect((await createConfigModule(files.sources, fakeBytes).load(slot)).apiKey).toBe(apiKey);
  });

  it('never asks for the key when the PIN is refused', async () => {
    const pins = [`${fakePin()}\r`, `${fakePin()}\r`, 'yes\r', `${fakePin()}\r`];
    const run = await runApiKey([], { readerSets: [[cardReader({ wrongPins: 3 })]], typed: ['y\r', ...pins] });
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toEndWith(errorLine(CARD_MESSAGES.pinBlocked));
    expect(run.stderr).not.toContain(CONFIG_COMMAND_MESSAGES.apiKeyPrompt);
  });

  it('is refused without a terminal, before any card', async () => {
    const fakes = { terminal: new FakeTerminal(false) };
    const run = await runApiKey([], { readerSets: [[cardReader()]], fakes });
    expect(run.exitCode).toBe(1);
    expect(run.contexts).toStrictEqual([]);
  });

  it('refuses an unknown flag, before any card', async () => {
    const run = await runApiKey([fakeFlag()], { readerSets: [[cardReader()]] });
    expect(run.exitCode).toBe(1);
    expect(run.contexts).toStrictEqual([]);
  });

  it('refuses a word after it, before any card', async () => {
    const run = await runApiKey([faker.word.noun()], { readerSets: [[cardReader()]] });
    expect(run.exitCode).toBe(1);
    expect(run.stderr).toContain(CONFIG_COMMAND_MESSAGES.noArguments(''));
    expect(run.contexts).toStrictEqual([]);
  });
});
