import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import type { NpmModule } from '#src/core/npm/npm.types.ts';
import { FakePrograms } from '#src/testing/fake-programs.ts';
import { NPM_MESSAGES } from '#src/core/npm/npm.messages.ts';
import { createNpmModule } from '#src/core/npm/npm.module.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import { fakeVersion, fakeGlobalRoot } from '#src/testing/faker.ts';
import type { ProgramResult } from '#src/shared/process/process.types.ts';

/** The npm module over a fake program runner. */
interface NpmRun {
  /** The module. */
  readonly npm: NpmModule;
  /** What it ran. */
  readonly programs: FakePrograms;
  /** The home directory it was given. */
  readonly homeDirectory: string;
}

/**
 * Builds the npm module with fakes.
 *
 * @param {Partial<ProgramResult>} result - How the only program run ends; exit code 0 and no output by default.
 * @param {string} [platform] - The operating system, as `process.platform` names it (default: Linux).
 * @param {(path: string) => Promise<string>} [realPath] - Resolves links; the path itself by default.
 *
 * @returns {NpmRun} The module and what it ran.
 */
function npmRun(
  result: Partial<ProgramResult>,
  platform = 'linux',
  realPath: (path: string) => Promise<string> = (path: string): Promise<string> => Promise.resolve(path),
): NpmRun {
  const programs = new FakePrograms([{ exitCode: 0, stdout: '', ...result }]);
  const homeDirectory = faker.system.directoryPath();
  return {
    npm: createNpmModule({ runProgram: programs.run, platform, homeDirectory, realPath }),
    programs,
    homeDirectory,
  };
}

/**
 * The arguments npm must get to install a version.
 *
 * @param {string} version - The version.
 *
 * @returns {string[]} The arguments.
 */
function installArguments(version: string): string[] {
  return ['install', '--global', '--ignore-scripts', '--registry=https://registry.npmjs.org', `ykwallet@${version}`];
}

describe('installGlobal', () => {
  it.each(['linux', 'darwin'])('installs exactly the version from the npm registry on %s', async (platform) => {
    const { npm, programs, homeDirectory } = npmRun({}, platform);
    const version = formatVersion(fakeVersion());
    await npm.installGlobal(version);
    expect(programs.requests).toStrictEqual([
      { command: 'npm', args: installArguments(version), shell: false, cwd: homeDirectory, output: 'show' },
    ]);
  });

  it('runs npm through a shell on Windows, as one command line', async () => {
    const { npm, programs, homeDirectory } = npmRun({}, 'win32');
    const version = formatVersion(fakeVersion());
    await npm.installGlobal(version);
    expect(programs.requests).toStrictEqual([
      {
        command: ['npm', ...installArguments(version)].join(' '),
        args: [],
        shell: true,
        cwd: homeDirectory,
        output: 'show',
      },
    ]);
  });

  it('names the command to run by hand when npm fails', async () => {
    const { npm } = npmRun({ exitCode: faker.number.int({ min: 1, max: 255 }) });
    const version = formatVersion(fakeVersion());
    const command = ['npm', ...installArguments(version)].join(' ');
    expect(npm.installCommand(version)).toBe(command);
    await expect(npm.installGlobal(version)).rejects.toThrow(NPM_MESSAGES.installFailed(command));
  });

  it.each(['1.2.3 & calc', '1.2.3-beta.1', 'latest', ''])(
    'refuses the version %j and runs nothing',
    async (version) => {
      const { npm, programs } = npmRun({}, 'win32');
      await expect(npm.installGlobal(version)).rejects.toThrow(NPM_MESSAGES.invalidVersion);
      expect(programs.requests).toStrictEqual([]);
    },
  );
});

describe('isGlobalInstall', () => {
  it('accepts the package folder inside the global folder npm names', async () => {
    const root = fakeGlobalRoot();
    const { npm, programs, homeDirectory } = npmRun({ stdout: `${root}\n` });
    expect(await npm.isGlobalInstall(join(root, 'ykwallet'))).toBe(true);
    expect(programs.requests).toStrictEqual([
      { command: 'npm', args: ['root', '--global'], shell: false, cwd: homeDirectory, output: 'capture' },
    ]);
  });

  it('follows a link to the global folder', async () => {
    const root = fakeGlobalRoot();
    const { npm } = npmRun({ stdout: fakeGlobalRoot() }, 'linux', () => Promise.resolve(root));
    expect(await npm.isGlobalInstall(join(root, 'ykwallet'))).toBe(true);
  });

  it('refuses a clone linked into the global folder, without following that link', async () => {
    const root = fakeGlobalRoot();
    const clone = join(faker.system.directoryPath(), 'ykwallet');
    const { npm } = npmRun({ stdout: root }, 'linux', (path) =>
      Promise.resolve(path === join(root, 'ykwallet') ? clone : path),
    );
    expect(await npm.isGlobalInstall(clone)).toBe(false);
  });

  it('refuses the global folder of another npm', async () => {
    const { npm } = npmRun({ stdout: fakeGlobalRoot() });
    expect(await npm.isGlobalInstall(join(fakeGlobalRoot(), 'ykwallet'))).toBe(false);
  });

  it('says npm does not work when it fails or names no folder', async () => {
    const root = fakeGlobalRoot();
    const folder = join(root, 'ykwallet');
    for (const result of [{ exitCode: 1, stdout: root }, { stdout: '\n' }]) {
      await expect(npmRun(result).npm.isGlobalInstall(folder)).rejects.toThrow(NPM_MESSAGES.noGlobalFolder);
    }
  });

  it('refuses when the global folder does not exist', async () => {
    const root = fakeGlobalRoot();
    const folder = join(root, 'ykwallet');
    const missing = npmRun({ stdout: root }, 'linux', () => Promise.reject(new Error(faker.lorem.sentence())));
    expect(await missing.npm.isGlobalInstall(folder)).toBe(false);
  });
});
