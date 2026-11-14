import { describe, expect, test as it } from 'bun:test';
import { createExitOnSignal, createSignalGuard, handOverSignals } from './signal-guard.ts';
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
    ['SIGHUP', 129],
  ])('on %s, awaits close and exits with %d', async (signal, code) => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose();
    const release = createSignalGuard(signals, 1000)(close);
    expect(signals.handlerCount()).toBe(3);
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

describe('createExitOnSignal', () => {
  it.each([
    ['SIGINT', 130],
    ['SIGTERM', 143],
    ['SIGHUP', 129],
  ])('once installed, exits with %d on %s; install and remove are idempotent', async (signal, code) => {
    const signals = new FakeSignals();
    const handlers = createExitOnSignal(signals);
    expect(signals.handlerCount()).toBe(0);
    handlers.install();
    handlers.install();
    expect(signals.handlerCount()).toBe(3);
    signals.emit(signal);
    expect(await signals.exited).toBe(code);
    handlers.remove();
    handlers.remove();
    expect(signals.handlerCount()).toBe(0);
  });
});

describe('handOverSignals', () => {
  it('removes the interactive handlers while the session guard is installed and restores them after', () => {
    const signals = new FakeSignals();
    const interactive = createExitOnSignal(signals);
    interactive.install();
    const counts: number[] = [];
    const guard = handOverSignals(interactive, (close) => {
      counts.push(signals.handlerCount());
      const release = createSignalGuard(signals, 1000)(close);
      counts.push(signals.handlerCount());
      return release;
    });
    const release = guard(() => Promise.resolve());
    counts.push(signals.handlerCount());
    release();
    counts.push(signals.handlerCount());
    signals.emit('SIGTERM');
    expect(counts).toEqual([0, 3, 3, 3]);
    expect(signals.exitCodes).toEqual([143]);
    interactive.remove();
    expect(signals.handlerCount()).toBe(0);
  });

  it('reinstalls the interactive handlers when installing the session guard throws', () => {
    const signals = new FakeSignals();
    const interactive = createExitOnSignal(signals);
    interactive.install();
    const guard = handOverSignals(interactive, () => {
      throw new Error('guard failed');
    });
    expect(() => guard(() => Promise.resolve())).toThrow('guard failed');
    expect(signals.handlerCount()).toBe(3);
    signals.emit('SIGINT');
    expect(signals.exitCodes).toEqual([130]);
  });
});
