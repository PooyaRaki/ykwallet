import { describe, expect, test as it } from 'bun:test';
import { faker } from '@faker-js/faker';
import { installSignalHandlers } from '#src/cli/signal-guard.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';

/**
 * Builds a close function that records its calls.
 *
 * @param {() => Promise<void>} [outcome] - What each close returns (resolves at once by default).
 *
 * @returns {{ close: () => Promise<void>; calls: string[] }} The close function and its call log.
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

const exitCodes = [
  ['SIGINT', 130],
  ['SIGTERM', 143],
  ['SIGHUP', 129],
] as const;

describe('installSignalHandlers outside a card session', () => {
  it.each(exitCodes)('on %s, runs beforeExit and exits with %d', async (signal, code) => {
    const signals = new FakeSignals();
    const calls: string[] = [];
    installSignalHandlers(signals, () => calls.push('beforeExit'));
    expect(signals.handlerCount()).toBe(3);
    signals.emit(signal);
    expect(await signals.exited).toBe(code);
    expect(calls).toEqual(['beforeExit']);
  });

  it('removes every handler', () => {
    const signals = new FakeSignals();
    installSignalHandlers(signals, () => undefined).remove();
    expect(signals.handlerCount()).toBe(0);
  });
});

describe('installSignalHandlers inside a card session', () => {
  it.each(exitCodes)('on %s, closes the session, then exits with %d', async (signal, code) => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose();
    installSignalHandlers(signals, () => calls.push('beforeExit'), 1000).guardSession(close);
    signals.emit(signal);
    expect(await signals.exited).toBe(code);
    expect(calls).toEqual(['close', 'beforeExit']);
  });

  it('exits even when close fails', async () => {
    const signals = new FakeSignals();
    const { close } = recordingClose(() => Promise.reject(new Error(faker.lorem.sentence())));
    installSignalHandlers(signals, () => undefined, 1000).guardSession(close);
    signals.emit('SIGINT');
    expect(await signals.exited).toBe(130);
  });

  it('exits after the timeout when close hangs', async () => {
    const signals = new FakeSignals();
    const { close } = recordingClose(() => new Promise<void>(() => undefined));
    installSignalHandlers(signals, () => undefined, 10).guardSession(close);
    signals.emit('SIGTERM');
    expect(await signals.exited).toBe(143);
  });

  it('exits immediately on a second signal while closing', async () => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose(() => new Promise<void>(() => undefined));
    installSignalHandlers(signals, () => undefined, 1000).guardSession(close);
    signals.emit('SIGTERM');
    signals.emit('SIGINT');
    expect(await signals.exited).toBe(130);
    expect(signals.exitCodes).toEqual([130]);
    expect(calls).toEqual(['close']);
  });

  it('exits at once again after the session is released', async () => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose();
    const release = installSignalHandlers(signals, () => undefined, 1000).guardSession(close);
    release();
    signals.emit('SIGHUP');
    expect(await signals.exited).toBe(129);
    expect(calls).toEqual([]);
  });
});
