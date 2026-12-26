// Apart from the command, which loads this file and zod with it only when there are words to check.
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { VERSION_OPTIONS } from '#src/modules/version/version.constants.ts';
import { versionArgumentsSchema } from '#src/modules/version/version.schemas.ts';

/**
 * Validates the arguments of `ykwallet --version`: there must be none.
 *
 * @param {readonly string[]} args - The arguments after the flag.
 *
 * @throws {Error} For any positional or flag.
 */
export function checkVersionArguments(args: readonly string[]): void {
  parseArguments(versionArgumentsSchema, readArguments(args, VERSION_OPTIONS, []));
}
