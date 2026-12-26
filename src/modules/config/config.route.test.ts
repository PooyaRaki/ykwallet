import { fakeFlag } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { idleGuards } from '#src/testing/idle-guards.ts';
import { fakeConfig, boundConfig } from '#src/testing/fake-config.ts';
import { createConfigRoute } from '#src/modules/config/config.route.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { createConfigCommandsModule } from '#src/modules/config/config.module.ts';

describe('createConfigRoute', () => {
  const module = createConfigCommandsModule({ stdout: new FakeOutput(), config: boundConfig(fakeConfig()) });
  const route = createConfigRoute(module, idleGuards().card);

  it('creates the config group with api-key only', () => {
    expect(route.kind).toBe('group');
    expect(route.names).toStrictEqual(['config']);
    expect(route.summary).toBe(CONFIG_COMMAND_MESSAGES.summary);
    expect(route.children.map((child) => [child.names, child.summary])).toStrictEqual([
      [['api-key'], CONFIG_COMMAND_MESSAGES.apiKeySummary],
    ]);
  });

  it('checks the arguments of the command, refusing an unknown flag', () => {
    for (const child of route.children) {
      if (child.kind !== 'command') {
        throw new TypeError('Expected a command');
      }
      expect(() => child.check([fakeFlag()])).toThrow();
      expect(() => child.check([])).not.toThrow();
    }
  });
});
