import { CLI_MESSAGES } from '#src/cli/cli.messages.ts';
import type { CliDependencies } from '#src/cli/cli.types.ts';
import { EXIT_CODE } from '#src/core/terminal/terminal.constants.ts';
import { reportFailure } from '#src/core/terminal/report-failure.ts';
import type { CliCommand, TextOutput } from '#src/core/terminal/terminal.types.ts';
import { HELP_FLAGS, HELP_COMMAND, VERSION_FLAGS } from '#src/cli/cli.constants.ts';

/**
 * Prints help or the version on stdout.
 *
 * @param {TextOutput} stdout - Where the text goes.
 * @param {string} text - The text, without its final newline.
 *
 * @returns {number} 0: printing help is a success.
 */
function print(stdout: TextOutput, text: string): number {
  stdout.write(`${text}\n`);
  return EXIT_CODE.SUCCESS;
}

/**
 * Refuses an argument that names no command, with one `Error:` line on stderr.
 *
 * @param {TextOutput} stderr - Where the error goes.
 * @param {string} name - The argument, as typed.
 *
 * @returns {number} 1.
 */
function refuseCommand(stderr: TextOutput, name: string): number {
  return reportFailure(new Error(CLI_MESSAGES.unknownCommand(name)), stderr);
}

/**
 * Finds a command by the name the user typed.
 *
 * @param {readonly CliCommand[]} commands - The known commands.
 * @param {string} name - The typed name.
 *
 * @returns {CliCommand | undefined} The command, or `undefined` when no command has that name.
 */
function findCommand(commands: readonly CliCommand[], name: string): CliCommand | undefined {
  return commands.find((command) => command.name === name);
}

/**
 * Answers `ykwallet help [name]`: the overview without a name, that command's help with one.
 *
 * @param {CliDependencies} deps - The arguments, the outputs and the commands.
 * @param {string | undefined} name - The command name after `help`, if any.
 *
 * @returns {number} 0 for help, 1 for an unknown name.
 */
function answerHelp(deps: CliDependencies, name: string | undefined): number {
  if (name === undefined) {
    return print(deps.stdout, CLI_MESSAGES.overview(deps.commands));
  }
  const command = findCommand(deps.commands, name);
  return command === undefined ? refuseCommand(deps.stderr, name) : print(deps.stdout, command.help);
}

/**
 * Routes the `ykwallet` command line: help, the version, or one subcommand. Help and the version go to stdout; an
 * unknown command, or an option where the command belongs, is one `Error:` line on stderr. A `-h` or `--help`
 * anywhere after a command name prints that command's help instead of running it, so the commands never see it.
 *
 * @param {CliDependencies} deps - The arguments, the version, the outputs and the commands.
 *
 * @returns {Promise<number>} The exit code: the command's own, 0 for help and the version, 1 for an unknown command.
 */
export async function runCli(deps: CliDependencies): Promise<number> {
  const [first, ...rest] = deps.args;
  if (first === undefined || HELP_FLAGS.has(first)) {
    return answerHelp(deps, undefined);
  }
  if (first === HELP_COMMAND) {
    const [name] = rest;
    return answerHelp(deps, name === undefined || HELP_FLAGS.has(name) ? undefined : name);
  }
  if (VERSION_FLAGS.has(first)) {
    return print(deps.stdout, deps.version);
  }
  const command = findCommand(deps.commands, first);
  if (command === undefined) {
    return refuseCommand(deps.stderr, first);
  }
  if (rest.some((arg) => HELP_FLAGS.has(arg))) {
    return print(deps.stdout, command.help);
  }
  return await command.run(rest);
}
