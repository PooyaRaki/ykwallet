import { faker } from '@faker-js/faker';
import { loaderOf } from '#src/testing/loader-of.ts';
import { guardRoute } from '#src/core/router/guard-route.ts';
import type { Loader } from '#src/shared/async/async.types.ts';
import { fakeWord, fakeCommandRoute } from '#src/testing/faker.ts';
import { vi, expect, describe, test as it, expectTypeOf } from 'vitest';
import type { Route, RouteGuard, GuardedRoute, ContextCommand } from '#src/core/router/router.types.ts';

/**
 * A route whose command needs a random word from its guard, with every optional field filled in.
 *
 * @param {ContextCommand<string>} command - The command it loads.
 *
 * @returns {GuardedRoute<string>} The route.
 */
function fakeGuardedRoute(command: ContextCommand<string>): GuardedRoute<string> {
  const { kind, summary, help } = fakeCommandRoute();
  return {
    kind,
    summary,
    help: help ?? '',
    options: [{ flag: `--${fakeWord()}`, doesTakeValue: false, summary: faker.lorem.sentence() }],
    words: [[fakeWord()]],
    load: loaderOf(command),
  };
}

/**
 * A command that does nothing.
 *
 * @returns {ContextCommand<string>} The command.
 */
function idleCommand(): ContextCommand<string> {
  return { check: (): void => undefined, run: (): Promise<void> => Promise.resolve() };
}

describe('guardRoute', () => {
  it('hands the arguments and the command to the guard, and returns its exit code', async () => {
    const exitCode = faker.number.int({ min: 0, max: 255 });
    const guard = { run: vi.fn<RouteGuard<string>['run']>(() => Promise.resolve(exitCode)) };
    const command = idleCommand();
    const args = [fakeWord(), fakeWord()];

    expect(await guardRoute(loaderOf(guard), fakeGuardedRoute(command)).run(args)).toBe(exitCode);
    expect(guard.run).toHaveBeenCalledExactlyOnceWith(args, command);
  });

  it('loads neither the guard nor the command before it runs', async () => {
    const loadGuard = vi.fn<Loader<RouteGuard<string>>>(loaderOf({ run: () => Promise.resolve(0) }));
    const load = vi.fn<Loader<ContextCommand<string>>>(loaderOf(idleCommand()));
    const route = guardRoute(loadGuard, { ...fakeGuardedRoute(idleCommand()), load });
    expect([loadGuard.mock.calls, load.mock.calls]).toStrictEqual([[], []]);

    await route.run([]);
    expect([loadGuard.mock.calls, load.mock.calls]).toStrictEqual([[[]], [[]]]);
  });

  it('never starts the guard when the command cannot be loaded', async () => {
    const failure = new Error(faker.lorem.sentence());
    const guard = { run: vi.fn<RouteGuard<string>['run']>(() => Promise.resolve(0)) };
    const load = vi.fn<Loader<ContextCommand<string>>>(() => Promise.reject(failure));

    await expect(guardRoute(loaderOf(guard), { ...fakeGuardedRoute(idleCommand()), load }).run([])).rejects.toBe(
      failure,
    );
    expect(guard.run).not.toHaveBeenCalled();
  });

  it('marks the route as guarded and keeps everything else', () => {
    const route = fakeGuardedRoute(idleCommand());
    const { run: _run, isGuarded, ...rest } = guardRoute(loaderOf({ run: () => Promise.resolve(0) }), route);
    const { load: _load, ...described } = route;

    expect(isGuarded).toBe(true);
    expect(rest).toStrictEqual(described);
  });

  it('gives a type the route tree accepts, which a route without its guard is not', () => {
    expectTypeOf<GuardedRoute<string>>().not.toExtend<Route>();
    expectTypeOf(guardRoute<string>).returns.toExtend<Route>();
  });
});
