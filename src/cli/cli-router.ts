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
 * Routes words that hold a help flag: shows the help of the command or group typed before it. That command's arguments
 * are neither checked nor run, so help also answers a line that is wrong or unfinished. The flag ends the line: any word
 * after it is refused.
 *
 * @param {CliDependencies} deps - The words, stderr and the routes.
 * @param {CommandRoute} help - The help route.
 * @param {number} first - The index of the first help flag in the words.
 *
 * @returns {Promise<number>} Help's exit code, or 1 for an unknown command before the flag or any word after it.
 */
async function routeHelp(deps: CliDependencies, help: CommandRoute, first: number): Promise<number> {
  const match = resolveRoute(deps.routes, deps.args.slice(0, first));
  if (match.kind === 'unknown') {
    return reportFailure(unknownWord(match.word, match.path), deps.stderr);
  }
  if (first < deps.args.length - 1) {
    return reportFailure(new Error(ROUTER_MESSAGES.helpAlone(deps.args[first] ?? '', match.path)), deps.stderr);
  }
  return await help.run(match.path);
}

/**
 * Routes the `ykwallet` command line down the route tree. An unknown command or option is one `Error:` line naming it
 * and pointing to the `--help` of its level. A help flag may end any line, whatever arguments a command was given.
 *
 * @param {CliDependencies} deps - The words after the script name, stderr, the top-level routes and the configuration.
 *
 * @returns {Promise<number>} The exit code: the command's own, help's, or 1 for a refusal.
 * @throws {Error} If the routes hold no help route.
 */
export async function runCli(deps: CliDependencies): Promise<number> {
  const help = findHelpRoute(deps.routes);
  const flags = new Set([...help.names, ...(help.aliases ?? [])]);
  const first = deps.args.findIndex((arg) => flags.has(arg));
  return first === -1 ? await routeWords(deps, help) : await routeHelp(deps, help, first);
}
