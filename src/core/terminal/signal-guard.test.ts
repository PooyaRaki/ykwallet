import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { isStillPending } from '#src/testing/is-still-pending.ts';
import { neverSettles } from '#src/shared/async/never-settles.ts';
import { installSignalHandlers } from '#src/core/terminal/signal-guard.ts';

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
    close: (): Promise<void> => {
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

/**
 * Installs the signal handlers over a recording session, and holds signals back while work runs that ends on demand.
 *
 * @param {FakeSignals} signals - The fake process signals.
 *
 * @returns {{ calls: string[]; finish: () => void; work: Promise<void> }} The log of the work, the close and the
 * before-exit callback; the function that ends the work; and the work's promise as `deferWhile` returned it.
 */
function deferringSession(signals: FakeSignals): { calls: string[]; finish: () => void; work: Promise<void> } {
  const { close, calls } = recordingClose();
  const handlers = installSignalHandlers(
    signals,
    () => {
      calls.push('beforeExit');
    },
    1000,
  );
  handlers.guardSession(close);
  const { promise, resolve } = Promise.withResolvers<void>();
  const work = handlers.deferWhile(() =>
    promise.then(() => {
      calls.push('work done');
    }),
  );
  return { calls, finish: resolve, work };
}

describe('installSignalHandlers outside a card session', () => {
  it.each(exitCodes)('on %s, runs beforeExit and exits with %d', async (signal, code) => {
    const signals = new FakeSignals();
    const calls: string[] = [];
    installSignalHandlers(signals, () => {
      calls.push('beforeExit');
    });
    expect(signals.handlerCount()).toBe(3);
    signals.emit(signal);
    expect(await signals.exited).toBe(code);
    expect(calls).toStrictEqual(['beforeExit']);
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
    installSignalHandlers(
      signals,
      () => {
        calls.push('beforeExit');
      },
      1000,
    ).guardSession(close);
    signals.emit(signal);
    expect(await signals.exited).toBe(code);
    expect(calls).toStrictEqual(['close', 'beforeExit']);
  });
});

describe('installSignalHandlers when closing the session fails', () => {
  it('exits even when close fails', async () => {
    const signals = new FakeSignals();
    const { close } = recordingClose(() => Promise.reject(new Error(faker.lorem.sentence())));
    installSignalHandlers(signals, () => undefined, 1000).guardSession(close);
    signals.emit('SIGINT');
    expect(await signals.exited).toBe(130);
  });

  it('exits even when close throws before returning a promise', async () => {
    const signals = new FakeSignals();
    const message = faker.lorem.sentence();
    const { close } = recordingClose((): Promise<void> => {
      throw new Error(message);
    });
    installSignalHandlers(signals, () => undefined, 1000).guardSession(close);
    signals.emit('SIGINT');
    expect(await signals.exited).toBe(130);
  });

  it('exits after the timeout when close hangs', async () => {
    const signals = new FakeSignals();
    const { close } = recordingClose(() => neverSettles<void>());
    installSignalHandlers(signals, () => undefined, 10).guardSession(close);
    signals.emit('SIGTERM');
    expect(await signals.exited).toBe(143);
  });
});

describe('installSignalHandlers with signals while closing', () => {
  it('exits immediately on a second signal while closing', async () => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose(() => neverSettles<void>());
    installSignalHandlers(signals, () => undefined, 1000).guardSession(close);
    signals.emit('SIGTERM');
    signals.emit('SIGINT');
    expect(await signals.exited).toBe(130);
    expect(signals.exitCodes).toStrictEqual([130]);
    expect(calls).toStrictEqual(['close']);
  });

  it('exits at once again after the session is released', async () => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose();
    const release = installSignalHandlers(signals, () => undefined, 1000).guardSession(close);
    release();
    signals.emit('SIGHUP');
    expect(await signals.exited).toBe(129);
    expect(calls).toStrictEqual([]);
  });
});

describe('installSignalHandlers when beforeExit throws (the terminal is gone)', () => {
  it('still exits with the signal code', async () => {
    const signals = new FakeSignals();
    installSignalHandlers(signals, () => {
      throw new Error(faker.lorem.sentence());
    });
    signals.emit('SIGHUP');
    expect(await signals.exited).toBe(129);
  });

  it('closes the card session first, then exits', async () => {
    const signals = new FakeSignals();
    const { close, calls } = recordingClose();
    installSignalHandlers(
      signals,
      () => {
        throw new Error(faker.lorem.sentence());
      },
      1000,
    ).guardSession(close);
    signals.emit('SIGHUP');
    expect(await signals.exited).toBe(129);
    expect(calls).toStrictEqual(['close']);
  });
});

describe('installSignalHandlers deferWhile with a signal', () => {
  it('holds a signal until the work resolves, then closes the session and exits', async () => {
    const signals = new FakeSignals();
    const { calls, finish, work } = deferringSession(signals);
    signals.raise('SIGTERM');
    await Promise.resolve();
    expect(signals.exitCodes).toStrictEqual([]);
    expect(calls).toStrictEqual([]);
    finish();
    expect(await signals.exited).toBe(143);
    expect(calls).toStrictEqual(['work done', 'close', 'beforeExit']);
    expect(await isStillPending(work)).toBe(true);
  });

  it('remembers only the first signal', async () => {
    const signals = new FakeSignals();
    const handlers = installSignalHandlers(signals, () => undefined, 1000);
    const { promise, resolve } = Promise.withResolvers<void>();
    const work = handlers.deferWhile(() => promise);
    signals.raise('SIGHUP');
    signals.raise('SIGINT');
    resolve();
    expect(await signals.exited).toBe(129);
    expect(signals.exitCodes).toStrictEqual([129]);
    expect(await isStillPending(work)).toBe(true);
  });

  it('still exits with the signal code when the work rejects', async () => {
    const signals = new FakeSignals();
    const handlers = installSignalHandlers(signals, () => undefined, 1000);
    const { promise, reject } = Promise.withResolvers<void>();
    const work = handlers.deferWhile(() => promise);
    signals.raise('SIGINT');
    reject(new Error(faker.lorem.sentence()));
    expect(await signals.exited).toBe(130);
    expect(await isStillPending(work)).toBe(true);
  });
});

describe('installSignalHandlers after deferWhile', () => {
  it('handles signals immediately again after the work settles', async () => {
    const signals = new FakeSignals();
    const handlers = installSignalHandlers(signals, () => undefined, 1000);
    await handlers.deferWhile(() => Promise.resolve());
    signals.raise('SIGHUP');
    expect(await signals.exited).toBe(129);
  });
});

describe('installSignalHandlers deferWhile without a signal', () => {
  it('returns the value of the work and does not exit when no signal arrives', async () => {
    const signals = new FakeSignals();
    const handlers = installSignalHandlers(signals, () => undefined, 1000);
    const value = faker.string.alphanumeric(8);
    expect(await handlers.deferWhile(() => Promise.resolve(value))).toBe(value);
    expect(signals.exitCodes).toStrictEqual([]);
  });

  it('rethrows the error of the work when no signal arrives', async () => {
    const signals = new FakeSignals();
    const handlers = installSignalHandlers(signals, () => undefined, 1000);
    const message = faker.lorem.sentence();
    await expect(handlers.deferWhile(() => Promise.reject(new Error(message)))).rejects.toThrow(message);
  });
});
