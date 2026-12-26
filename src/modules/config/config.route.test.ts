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
  const route = createConfigRoute(loaderOf(module), loaderOf(idleGuards().card));

  it('creates the config group with api-key only', async () => {
    expect(route.kind).toBe('group');
    expect(route.summary).toBe(CONFIG_COMMAND_MESSAGES.summary);
    expect(await namesAndSummaries(route.children)).toStrictEqual([
      [['api-key'], CONFIG_COMMAND_MESSAGES.apiKeySummary],
    ]);
  });

  it('checks the arguments of the command, refusing an unknown flag', () => {
    expect(() => module.apiKey.check([fakeFlag()])).toThrow();
    expect(() => module.apiKey.check([])).not.toThrow();
  });
});
