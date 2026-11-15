import process from 'node:process';
import { fakeByte } from '#src/testing/faker.ts';
import { spyOn, expect, describe, test as it } from 'bun:test';
import { createProcessSignals } from '#src/terminal/process-signals.ts';
import type { TerminationSignal } from '#src/terminal/terminal.types.ts';
import { EXIT_CODE_BY_SIGNAL } from '#src/terminal/terminal.constants.ts';

const handledSignals: TerminationSignal[] = [...EXIT_CODE_BY_SIGNAL.keys()];

describe('createProcessSignals', () => {
  it.each(handledSignals)('installs and removes a %s listener on the real process', (signal) => {
    const signals = createProcessSignals();
    const listener = (): void => undefined;
    signals.on(signal, listener);
    try {
      expect(process.listeners(signal)).toContain(listener);
    } finally {
      signals.removeListener(signal, listener);
    }
    expect(process.listeners(signal)).not.toContain(listener);
  });

  it('exits the real process with the given code', () => {
    const code = fakeByte();
    const exit = spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('process.exit called');
    });
    try {
      expect(() => createProcessSignals().exit(code)).toThrow('process.exit called');
      expect(exit).toHaveBeenCalledWith(code);
    } finally {
      exit.mockRestore();
    }
  });

  it.each(handledSignals)('raises %s on its own pid', (signal) => {
    const kill = spyOn(process, 'kill').mockImplementation(() => true);
    try {
      createProcessSignals().raise(signal);
      expect(kill).toHaveBeenCalledWith(process.pid, signal);
    } finally {
      kill.mockRestore();
    }
  });
});
