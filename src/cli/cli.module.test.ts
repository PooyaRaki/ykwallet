import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { createCliModule } from '#src/cli/cli.module.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import type { CliCommand } from '#src/core/terminal/terminal.types.ts';
import { fakeVersion, fakePackageJson } from '#src/testing/faker.ts';

/**
 * A `sign` command that records each run and answers a fixed exit code.
 *
 * @param {(readonly string[])[]} runs - Receives the arguments of each run.
 * @param {number} exitCode - What every run resolves.
 *
 * @returns {CliCommand} The command.
 */
function recordingCommand(runs: (readonly string[])[], exitCode: number): CliCommand {
  return {
    name: 'sign',
    summary: faker.lorem.sentence(),
    help: faker.lorem.paragraph(),
    run: (args: readonly string[]): Promise<number> => {
      runs.push(args);
      return Promise.resolve(exitCode);
    },
  };
}

describe('createCliModule', () => {
  it('routes to a command on a supported Node.js and resolves its exit code', async () => {
    const node = fakeVersion();
    const runs: (readonly string[])[] = [];
    const exitCode = faker.number.int({ min: 0, max: 255 });
    const args = faker.helpers.multiple(() => faker.string.alpha(8), { count: { min: 0, max: 3 } });
    const cli = createCliModule({
      packageJson: fakePackageJson(node),
      nodeVersion: formatVersion(node),
      stdout: new FakeOutput(),
      stderr: new FakeOutput(),
      commands: [recordingCommand(runs, exitCode)],
    });
    expect(await cli.run(['sign', ...args])).toBe(exitCode);
    expect(runs).toEqual([args]);
  });

  it('prints the package version', async () => {
    const node = fakeVersion();
    const packageJson = fakePackageJson(node);
    const stdout = new FakeOutput();
    const cli = createCliModule({
      packageJson,
      nodeVersion: formatVersion(node),
      stdout,
      stderr: new FakeOutput(),
      commands: [],
    });
    expect(await cli.run(['--version'])).toBe(0);
    expect(stdout.text).toBe(`${packageJson.version}\n`);
  });

  it('refuses a Node.js older than engines.node before routing anything', async () => {
    const current = fakeVersion();
    const minimum = { ...current, major: current.major + 1 };
    const runs: (readonly string[])[] = [];
    const stderr = new FakeOutput();
    const cli = createCliModule({
      packageJson: fakePackageJson(minimum),
      nodeVersion: formatVersion(current),
      stdout: new FakeOutput(),
      stderr,
      commands: [recordingCommand(runs, 0)],
    });
    expect(await cli.run(['sign'])).toBe(1);
    expect(stderr.text).toBe(errorLine(CLI_MESSAGES.nodeTooOld(formatVersion(current), formatVersion(minimum))));
    expect(runs).toEqual([]);
  });

  it('refuses a package.json without a version when it is built', () => {
    const node = fakeVersion();
    const { engines } = fakePackageJson(node);
    const deps = { nodeVersion: formatVersion(node), stdout: new FakeOutput(), stderr: new FakeOutput(), commands: [] };
    expect(() => createCliModule({ ...deps, packageJson: { engines } })).toThrow();
  });
});
