import process from 'node:process';
import { fakeByte } from '#src/testing/faker.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { createProcessSignals } from '#src/core/terminal/process-signals.ts';
import type { TerminationSignal } from '#src/core/terminal/terminal.types.ts';
import { EXIT_CODE_BY_SIGNAL } from '#src/core/terminal/terminal.constants.ts';

const handledSignals: TerminationSignal[] = [...EXIT_CODE_BY_SIGNAL.keys()];

describe('createProcessSignals', () => {
  it.each(handledSignals)('installs and removes a %s listener on the real process', (signal) => {
    const signals = createProcessSignals();
    /** A listener that does nothing: only its presence on the process is checked. */
    function listener(): void {
      // Nothing to do.
    }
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
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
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
    const kill = vi.spyOn(process, 'kill').mockImplementation(() => true);
    try {
      createProcessSignals().raise(signal);
      expect(kill).toHaveBeenCalledWith(process.pid, signal);
    } finally {
      kill.mockRestore();
    }
  });
});
