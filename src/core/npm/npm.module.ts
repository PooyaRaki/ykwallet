import { join, relative } from 'node:path';
import { NPM_MESSAGES } from '#src/core/npm/npm.messages.ts';
import { RELEASE_PATTERN } from '#src/shared/version/version.constants.ts';
import type { NpmModule, NpmModuleDependencies } from '#src/core/npm/npm.types.ts';
import { PACKAGE_NAME, GLOBAL_ROOT_ARGUMENTS } from '#src/core/npm/npm.constants.ts';
import { npmRequest, npmCommandLine, installArguments } from '#src/core/npm/npm-command.ts';

/**
 * Tells whether a package folder is this package's own folder among npm's global packages. The folder of the global
 * packages may be a link; the package's folder may not, so a clone added with `npm link` does not count.
 *
 * @param {string} packageFolder - The folder of the running copy, with its links resolved.
 * @param {NpmModuleDependencies} deps - Runs npm and resolves links.
 *
 * @returns {Promise<boolean>} `false` also when npm names a folder that does not exist.
 * @throws {Error} If npm cannot be started, fails, or names no folder.
 */
async function isGlobalInstall(packageFolder: string, deps: NpmModuleDependencies): Promise<boolean> {
  const { exitCode, stdout } = await deps.runProgram(npmRequest(GLOBAL_ROOT_ARGUMENTS, 'capture', deps));
  const root = stdout.trim();
  if (exitCode !== 0 || root === '') {
    throw new Error(NPM_MESSAGES.noGlobalFolder);
  }
  try {
    // `relative` compares as the system does: without regard to case on Windows.
    return relative(join(await deps.realPath(root), PACKAGE_NAME), packageFolder) === '';
  } catch {
    return false;
  }
}

/**
 * Installs a version of this package globally, with npm's output on stderr.
 *
 * @param {string} version - The version, untrusted: it becomes part of a command line.
 * @param {NpmModuleDependencies} deps - Runs npm.
 *
 * @throws {Error} If the version is not `major.minor.patch`, npm cannot be started, or npm fails.
 */
async function installGlobal(version: string, deps: NpmModuleDependencies): Promise<void> {
  if (!RELEASE_PATTERN.test(version)) {
    throw new Error(NPM_MESSAGES.invalidVersion);
  }
  const args = installArguments(version);
  const { exitCode } = await deps.runProgram(npmRequest(args, 'show', deps));
  if (exitCode !== 0) {
    throw new Error(NPM_MESSAGES.installFailed(npmCommandLine(args)));
  }
}

/**
 * Builds the npm module, which manages this package's global install.
 *
 * @param {NpmModuleDependencies} deps - Runs programs and resolves links; the operating system and the home directory.
 *
 * @returns {NpmModule} The global install's functions.
 */
export function createNpmModule(deps: NpmModuleDependencies): NpmModule {
  return {
    isGlobalInstall: (packageFolder: string): Promise<boolean> => isGlobalInstall(packageFolder, deps),
    installGlobal: (version: string): Promise<void> => installGlobal(version, deps),
    installCommand: (version: string): string => npmCommandLine(installArguments(version)),
  };
}
