import { describe, expect, test as it } from 'bun:test';
import { createSignalGuard } from './signal-guard.ts';
import { FakeSignals } from '../testing/fake-signals.ts';

/**
 * Builds a close function that records its calls.
 *
 * @param outcome - What close returns.
 * @returns The close function and its call log.
 */
function recordingClose(outcome: () => Promise<void> = () => Promise.resolve()): {
  close: () => Promise<void>;
  calls: string[];
} {
  const calls: string[] = [];
  return {
    calls,
    close: () => {
      calls.push('close');
      return outcome();
    },
  };
}

describe('createSignalGuard', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
  ])('on %s, awaits close and exits with %d', async (signal, code) => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose();
    const release = createSignalGuard(signals, 1000)(close);
    expect(signals.handlerCount()).toBe(2);
    signals.emit(signal);
    expect(await signals.exited).toBe(code);
    expect(calls).toEqual(['close']);
    release();
    expect(signals.handlerCount()).toBe(0);
  });

  it('exits even when close fails', async () => {
    const signals = new FakeSignals();
    const { close } = recordingClose(() => Promise.reject(new Error('reset failed')));
    createSignalGuard(signals, 1000)(close);
    signals.emit('SIGINT');
    expect(await signals.exited).toBe(130);
  });

  it('exits after the timeout when close hangs', async () => {
    const signals = new FakeSignals();
    const { close } = recordingClose(() => new Promise<void>(() => undefined));
    createSignalGuard(signals, 10)(close);
    signals.emit('SIGTERM');
    expect(await signals.exited).toBe(143);
  });

  it('exits immediately on a second signal while closing', async () => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose(() => new Promise<void>(() => undefined));
    createSignalGuard(signals, 1000)(close);
    signals.emit('SIGTERM');
    signals.emit('SIGINT');
    expect(await signals.exited).toBe(130);
    expect(signals.exitCodes).toEqual([130]);
    expect(calls).toEqual(['close']);
  });
});
