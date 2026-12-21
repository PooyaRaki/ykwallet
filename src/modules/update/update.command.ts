import { runCommand } from '#src/core/terminal/command-runner.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { updateToLatest } from '#src/modules/update/update.service.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import { updateArgumentsSchema } from '#src/modules/update/update.schemas.ts';
import type { UpdateModuleDependencies } from '#src/modules/update/update.types.ts';
import { UPDATE_PATH, UPDATE_OPTIONS } from '#src/modules/update/update.constants.ts';

/**
 * Validates the arguments of `ykwallet update`: there must be none.
 *
 * @param {readonly string[]} args - The arguments after `update`.
 *
 * @throws {Error} For any positional or option.
 */
export function checkUpdateArguments(args: readonly string[]): void {
  parseArguments(updateArgumentsSchema, readArguments(args, UPDATE_OPTIONS, UPDATE_PATH));
}

/**
 * The `ykwallet update` command: refuses any argument, runs {@link updateToLatest}, and prints how it ended to stdout.
 * The release, the question, npm's output and errors go to stderr.
 *
 * @param {readonly string[]} args - The arguments after `update`.
 * @param {UpdateModuleDependencies} deps - What the update needs.
 *
 * @returns {Promise<number>} The exit code: 0 when updated or up to date, 1 on any error or refusal, 130 if the user
 * cancelled.
 */
export async function runUpdateCommand(args: readonly string[], deps: UpdateModuleDependencies): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    checkUpdateArguments(args);
    const { installed, current } = await updateToLatest(deps);
    const outcome =
      installed === current ? UPDATE_MESSAGES.upToDate(installed) : UPDATE_MESSAGES.updated(installed, current);
    deps.stdout.write(`${outcome}\n`);
  });
}
