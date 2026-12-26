import { faker } from '@faker-js/faker';
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { createCliModule } from '#src/cli/cli.module.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { formatVersion } from '#src/shared/version/version.ts';
import type { LazyRoute, CommandRoute } from '#src/core/router/router.types.ts';
import { fakeWord, fakeVersion, fakeHelpRoute, fakePackageJson, fakeCommandRoute } from '#src/testing/faker.ts';

/**
 * A command route that records the arguments of each run.
 *
 * @param {(readonly string[])[]} runs - Gets the arguments of each run.
 * @param {number} exitCode - What every run resolves.
 *
 * @returns {CommandRoute & LazyRoute<CommandRoute>} The route.
 */
function recordingRoute(runs: (readonly string[])[], exitCode: number): CommandRoute & LazyRoute<CommandRoute> {
  return fakeCommandRoute({
    run: (args: readonly string[]): Promise<number> => {
      runs.push(args);
      return Promise.resolve(exitCode);
    },
  });
}

describe('createCliModule', () => {
  it('routes to a command on a supported Node.js and resolves its exit code', async () => {
    const node = fakeVersion();
    const runs: (readonly string[])[] = [];
    const exitCode = faker.number.int({ min: 0, max: 255 });
    const command = recordingRoute(runs, exitCode);
    const args = faker.helpers.multiple(fakeWord, { count: { min: 0, max: 3 } });
    const cli = createCliModule({
      packageJson: fakePackageJson(node),
      nodeVersion: formatVersion(node),
      stderr: new FakeOutput(),
      routes: [command, fakeHelpRoute()],
      cleanUp: (): void => undefined,
    });
    expect(await cli.run([command.names[0] ?? '', ...args])).toBe(exitCode);
    expect(runs).toStrictEqual([args]);
  });

  it('refuses a Node.js older than engines.node before routing anything', async () => {
    const current = fakeVersion();
    const minimum = { ...current, major: current.major + 1 };
    const runs: (readonly string[])[] = [];
    const stderr = new FakeOutput();
    const command = recordingRoute(runs, 0);
    const cli = createCliModule({
      packageJson: fakePackageJson(minimum),
      nodeVersion: formatVersion(current),
      stderr,
      routes: [command, fakeHelpRoute()],
      cleanUp: (): void => undefined,
    });
    expect(await cli.run([command.names[0] ?? ''])).toBe(1);
    expect(stderr.text).toBe(errorLine(CLI_MESSAGES.nodeTooOld(formatVersion(current), formatVersion(minimum))));
    expect(runs).toStrictEqual([]);
  });

  it('cleans up once the command ends, also when it fails', async () => {
    const node = fakeVersion();
    const failure = new Error(faker.lorem.sentence());
    const cleanUp = vi.fn<() => void>();
    const command = fakeCommandRoute({
      run: (): Promise<number> => {
        expect(cleanUp).not.toHaveBeenCalled();
        return Promise.reject(failure);
      },
    });
    const cli = createCliModule({
      packageJson: fakePackageJson(node),
      nodeVersion: formatVersion(node),
      stderr: new FakeOutput(),
      routes: [command, fakeHelpRoute()],
      cleanUp,
    });
    await expect(cli.run([command.names[0] ?? ''])).rejects.toBe(failure);
    expect(cleanUp).toHaveBeenCalledTimes(1);
  });

  it('throws when it is built without a help route', () => {
    const node = fakeVersion();
    const deps = {
      packageJson: fakePackageJson(node),
      nodeVersion: formatVersion(node),
      stderr: new FakeOutput(),
      cleanUp: (): void => undefined,
    };
    expect(() => createCliModule({ ...deps, routes: [fakeCommandRoute()] })).toThrow();
  });
});
