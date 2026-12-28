import { fakeFlag } from '#src/testing/faker.ts';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { idleGuards } from '#src/testing/idle-guards.ts';
import { createConfigRoute } from '#src/modules/config/config.route.ts';
import { namesAndSummaries } from '#src/testing/names-and-summaries.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { createConfigCommandsModule } from '#src/modules/config/config.module.ts';

describe('createConfigRoute', () => {
  const module = createConfigCommandsModule({ stdout: new FakeOutput() });
  const guards = idleGuards();
  const route = createConfigRoute(loaderOf(module), loaderOf(guards.card), loaderOf(guards.blockedPin));

  it('creates the config group with api-key and unblock-pin', async () => {
    expect(route.kind).toBe('group');
    expect(route.summary).toBe(CONFIG_COMMAND_MESSAGES.summary);
    expect(await namesAndSummaries(route.children)).toStrictEqual([
      [['api-key'], CONFIG_COMMAND_MESSAGES.apiKeySummary],
      [['unblock-pin'], CONFIG_COMMAND_MESSAGES.unblockPinSummary],
    ]);
  });

  it.each(['apiKey', 'unblockPin'] as const)('checks the arguments of %s, refusing an unknown flag', (command) => {
    expect(() => module[command].check([fakeFlag()])).toThrow();
    expect(() => module[command].check([])).not.toThrow();
  });
});
