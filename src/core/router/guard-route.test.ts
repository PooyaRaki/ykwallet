import { faker } from '@faker-js/faker';
import { guardRoute } from '#src/core/router/guard-route.ts';
import { fakeWord, fakeCommandRoute } from '#src/testing/faker.ts';
import { vi, expect, describe, test as it, expectTypeOf } from 'vitest';
import type { Route, RouteGuard, GuardedRoute } from '#src/core/router/router.types.ts';

/**
 * A route that needs a random word from its guard, with every optional field filled in.
 *
 * @returns {GuardedRoute<string>} The route; running it does nothing.
 */
function fakeGuardedRoute(): GuardedRoute<string> {
  const { kind, names, summary, help } = fakeCommandRoute();
  return {
    kind,
    names,
    summary,
    help: help ?? '',
    options: [{ flag: `--${fakeWord()}`, doesTakeValue: false, summary: faker.lorem.sentence() }],
    words: [[fakeWord()]],
    check: (): void => undefined,
    run: (): Promise<void> => Promise.resolve(),
  };
}

describe('guardRoute', () => {
  it('hands the arguments and the command to the guard, and returns its exit code', async () => {
    const exitCode = faker.number.int({ min: 0, max: 255 });
    const guard = { run: vi.fn<RouteGuard<string>['run']>(() => Promise.resolve(exitCode)) };
    const route = fakeGuardedRoute();
    const args = [fakeWord(), fakeWord()];

    expect(await guardRoute(guard, route).run(args)).toBe(exitCode);
    expect(guard.run).toHaveBeenCalledExactlyOnceWith(args, route);
  });

  it('marks the route as guarded and keeps everything else', () => {
    const route = fakeGuardedRoute();
    const { run: _run, isGuarded, ...rest } = guardRoute({ run: () => Promise.resolve(0) }, route);
    const { run: _guarded, ...described } = route;

    expect(isGuarded).toBe(true);
    expect(rest).toStrictEqual(described);
  });

  it('gives a type the route tree accepts, which a route without its guard is not', () => {
    expectTypeOf<GuardedRoute<string>>().not.toExtend<Route>();
    expectTypeOf(guardRoute<string>).returns.toExtend<Route>();
  });
});
