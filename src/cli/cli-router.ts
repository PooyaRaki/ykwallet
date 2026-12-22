import { findHelpRoute } from '#src/cli/help-route.ts';
import { refuseWrongMode } from '#src/cli/mode-guard.ts';
import type { CliDependencies } from '#src/cli/cli.types.ts';
import { unknownWord } from '#src/core/router/unknown-word.ts';
import { resolveRoute } from '#src/core/router/resolve-route.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { reportFailure } from '#src/core/terminal/report-failure.ts';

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
 * Routes words that hold a help flag, wherever it is: shows the help of the command or group the other words reach. That
 * command's arguments are neither checked nor run, so help also answers a line that is wrong or unfinished.
 *
 * @param {CliDependencies} deps - The routes, and stderr for the refusal.
 * @param {CommandRoute} help - The help route.
 * @param {readonly string[]} words - The typed words without the help flags.
 *
 * @returns {Promise<number>} Help's exit code, or 1 for a word that names no command.
 */
async function routeHelp(deps: CliDependencies, help: CommandRoute, words: readonly string[]): Promise<number> {
  const match = resolveRoute(deps.routes, words);
  if (match.kind === 'unknown') {
    return reportFailure(unknownWord(match.word, match.path), deps.stderr);
  }
  return await help.run(match.path);
}

/**
 * Routes the `ykwallet` command line down the route tree. An unknown command or option is one `Error:` line naming it
 * and pointing to the `--help` of its level. A help flag works anywhere in the line, whatever else was typed.
 *
 * @param {CliDependencies} deps - The words after the script name, stderr, the top-level routes and the configuration.
 *
 * @returns {Promise<number>} The exit code: the command's own, help's, or 1 for a refusal.
 * @throws {Error} If the routes hold no help route.
 */
export async function runCli(deps: CliDependencies): Promise<number> {
  const help = findHelpRoute(deps.routes);
  const flags = new Set([...help.names, ...(help.aliases ?? [])]);
  const words = deps.args.filter((arg) => !flags.has(arg));
  return words.length === deps.args.length ? await routeWords(deps, help) : await routeHelp(deps, help, words);
}
