import { toPrintable } from '#src/shared/text/printable.ts';
import { runCommand } from '#src/core/terminal/command-runner.ts';
import { readArguments } from '#src/core/router/read-arguments.ts';
import { parseArguments } from '#src/core/router/parse-arguments.ts';
import { installCompletion } from '#src/modules/completion/completion.service.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';
import { completionInstallArgumentsSchema } from '#src/modules/completion/completion.schemas.ts';
import type { Shell, CompletionModuleDependencies } from '#src/modules/completion/completion.types.ts';
import { COMPLETION_INSTALL_PATH, COMPLETION_INSTALL_OPTIONS } from '#src/modules/completion/completion.constants.ts';

/**
 * Parses the arguments of `ykwallet completion install`: nothing, or one shell.
 *
 * @param {readonly string[]} args - The arguments after `completion install`.
 *
 * @returns {Shell | undefined} The shell to set up, or `undefined` for the user's own.
 * @throws {Error} If the arguments are malformed.
 */
export function parseCompletionInstallArguments(args: readonly string[]): Shell | undefined {
  return parseArguments(
    completionInstallArgumentsSchema,
    readArguments(args, COMPLETION_INSTALL_OPTIONS, COMPLETION_INSTALL_PATH),
  );
}

/**
 * The `ykwallet completion install` command: runs {@link installCompletion} and prints how it ended to stdout. The
 * line to add, the question and errors go to stderr.
 *
 * @param {readonly string[]} args - The arguments after `completion install`.
 * @param {CompletionModuleDependencies} deps - What the setup needs.
 *
 * @returns {Promise<number>} The exit code: 0 when set up, now or before, 1 on any error or refusal, 130 if the user
 * cancelled.
 */
export async function runCompletionInstallCommand(
  args: readonly string[],
  deps: CompletionModuleDependencies,
): Promise<number> {
  return await runCommand(deps.stderr, async () => {
    const { shell, startupFile, wasInstalled } = await installCompletion(parseCompletionInstallArguments(args), deps);
    const outcome = wasInstalled ? COMPLETION_MESSAGES.alreadyInstalled : COMPLETION_MESSAGES.installed;
    deps.stdout.write(`${outcome(shell, toPrintable(startupFile))}\n`);
  });
}
