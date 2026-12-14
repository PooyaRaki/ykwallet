import { findHelpRoute } from '#src/cli/help-route.ts';
import { refuseWrongMode } from '#src/cli/mode-guard.ts';
import type { CliDependencies } from '#src/cli/cli.types.ts';
import { unknownWord } from '#src/core/router/unknown-word.ts';
import { resolveRoute } from '#src/core/router/resolve-route.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { reportFailure } from '#src/core/terminal/report-failure.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';

/**
 * Routes words that hold no help flag: an unknown word is refused, nothing or a group alone gets its help, and a
 * command runs with the words after its path, unless it runs in the other mode only.
 *
 * @param {CliDependencies} deps - The words, stderr, the routes and the configuration.
 * @param {CommandRoute} help - The help route.
 *
 * @returns {Promise<number>} The command's exit code, help's, or 1 for an unknown word or the wrong mode.
 */
async function routeWords(deps: CliDependencies, help: CommandRoute): Promise<number> {
  const match = resolveRoute(deps.routes, deps.args);
  if (match.kind === 'unknown') {
    return reportFailure(unknownWord(match.word, match.path), deps.stderr);
  }
  if (match.route === undefined || match.route.kind === 'group') {
    return await help.run(match.path);
  }
  return (await refuseWrongMode(deps, match.route, match.path, match.rest)) ?? (await match.route.run(match.rest));
}

/**
 * Refuses a help flag typed among a command's arguments: the arguments are checked first, so a wrong one is reported
 * as itself, and only valid ones get the "help alone" refusal.
 *
 * @param {CliDependencies} deps - Stderr, for the refusal.
 * @param {CommandRoute} command - The command the words reach.
 * @param {readonly string[]} rest - The command's arguments, without the help flag.
 * @param {Error} alone - The "help alone" refusal.
 *
 * @returns {number} Always 1.
 */
function refuseHelpAmongArguments(
  deps: CliDependencies,
  command: CommandRoute,
  rest: readonly string[],
  alone: Error,
): number {
  try {
    command.check(rest);
  } catch (error) {
    return reportFailure(error, deps.stderr);
  }
  return reportFailure(alone, deps.stderr);
}

/**
 * Routes words that hold a help flag. Help runs only when the flag is the last word, given once, straight after a
 * valid path. Every other word is checked as if the help flag were not there, so a wrong word before or after it is
 * reported as itself (a command checks its own arguments); only words that are all valid get the "help alone" refusal.
 *
 * @param {CliDependencies} deps - The words, stderr and the routes.
 * @param {CommandRoute} help - The help route.
 * @param {number} first - The index of the first help flag in the words.
 *
 * @returns {Promise<number>} Help's exit code, or 1 for any refusal.
 */
async function routeHelp(deps: CliDependencies, help: CommandRoute, first: number): Promise<number> {
  const words = deps.args.filter((arg) => !help.names.includes(arg));
  const match = resolveRoute(deps.routes, words);
  if (match.kind === 'unknown') {
    return reportFailure(unknownWord(match.word, match.path), deps.stderr);
  }
  const alone = new Error(ROUTER_MESSAGES.helpAlone(deps.args[first] ?? '', match.path));
  if (match.route?.kind === 'command' && match.rest.length > 0) {
    return refuseHelpAmongArguments(deps, match.route, match.rest, alone);
  }
  if (match.rest.length > 0 || words.length !== deps.args.length - 1 || first !== deps.args.length - 1) {
    return reportFailure(alone, deps.stderr);
  }
  return await help.run(match.path);
}

/**
 * Routes the `ykwallet` command line down the route tree. Every word is checked: an unknown command or option is one
 * `Error:` line naming it and pointing to the `--help` of its level, and a help flag never hides a bad word.
 *
 * @param {CliDependencies} deps - The words after the script name, stderr, the top-level routes and the configuration.
 *
 * @returns {Promise<number>} The exit code: the command's own, help's, or 1 for a refusal.
 * @throws {Error} If the routes hold no help route.
 */
export async function runCli(deps: CliDependencies): Promise<number> {
  const help = findHelpRoute(deps.routes);
  const first = deps.args.findIndex((arg) => help.names.includes(arg));
  return first === -1 ? await routeWords(deps, help) : await routeHelp(deps, help, first);
}
