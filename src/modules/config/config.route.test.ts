import { fakeFlag } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { createConfigRoute } from '#src/modules/config/config.route.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';
import { CONFIG_COMMAND_MESSAGES } from '#src/modules/config/config.messages.ts';
import { createConfigCommandsModule } from '#src/modules/config/config.module.ts';

describe('createConfigRoute', () => {
  const module = createConfigCommandsModule({
    terminal: new FakeTerminal(),
    stdout: new FakeOutput(),
    stderr: new FakeOutput(),
    signals: new FakeSignals(),
    config: fakeConfigModule(fakeConfig().sources),
  });
  const route = createConfigRoute(module);

  it('creates the config group with encrypt, decrypt and api-key, in that order, in either mode', () => {
    expect(route.kind).toBe('group');
    expect(route.names).toStrictEqual(['config']);
    expect(route.summary).toBe(CONFIG_COMMAND_MESSAGES.summary);
    expect(route.children.map((child) => [child.names, child.summary, 'mode' in child])).toStrictEqual([
      [['encrypt'], CONFIG_COMMAND_MESSAGES.encryptSummary, false],
      [['decrypt'], CONFIG_COMMAND_MESSAGES.decryptSummary, false],
      [['api-key'], CONFIG_COMMAND_MESSAGES.apiKeySummary, false],
    ]);
  });

  it('checks the arguments of each command, refusing an unknown flag', () => {
    for (const child of route.children) {
      if (child.kind !== 'command') {
        throw new TypeError('Expected a command');
      }
      expect(() => child.check([fakeFlag()])).toThrow();
      expect(() => child.check([])).not.toThrow();
    }
  });
});
