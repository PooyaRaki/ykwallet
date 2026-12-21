import type { NpmModuleDependencies } from '#src/core/npm/npm.types.ts';
import type { ProgramRequest } from '#src/shared/process/process.types.ts';
import { NPM_PROGRAM, PACKAGE_NAME, WINDOWS_PLATFORM, INSTALL_ARGUMENTS } from '#src/core/npm/npm.constants.ts';

/**
 * Lists npm's arguments to install a version of this package globally.
 *
 * @param {string} version - The exact version.
 *
 * @returns {string[]} The arguments.
 */
export function installArguments(version: string): string[] {
  return [...INSTALL_ARGUMENTS, `${PACKAGE_NAME}@${version}`];
}

/**
 * Writes an npm command as one line.
 *
 * @param {readonly string[]} args - npm's arguments, none of which needs quoting.
 *
 * @returns {string} The command line.
 */
export function npmCommandLine(args: readonly string[]): string {
  return [NPM_PROGRAM, ...args].join(' ');
}

/**
 * Builds the request that runs npm in the home directory. On Windows it goes through a shell as one line, since npm is
 * a `.cmd` file there: the arguments must be trusted.
 *
 * @param {readonly string[]} args - npm's arguments, none of which needs quoting.
 * @param {ProgramRequest['output']} output - What happens to npm's output.
 * @param {NpmModuleDependencies} deps - The operating system and the home directory.
 *
 * @returns {ProgramRequest} The request.
 */
export function npmRequest(
  args: readonly string[],
  output: ProgramRequest['output'],
  deps: NpmModuleDependencies,
): ProgramRequest {
  const program =
    deps.platform === WINDOWS_PLATFORM
      ? { command: npmCommandLine(args), args: [], shell: true }
      : { command: NPM_PROGRAM, args, shell: false };
  return { ...program, cwd: deps.homeDirectory, output };
}
