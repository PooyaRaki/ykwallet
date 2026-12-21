// The flow of `ykwallet completion install`: the shell, its script, its startup file, the question. No stdout here.
import { join } from 'node:path';
import { toPrintable } from '#src/shared/text/printable.ts';
import { parseWith } from '#src/shared/validation/validation.ts';
import { isAnsweredYes } from '#src/core/terminal/yes-no-prompt.ts';
import { withRawTerminal } from '#src/core/terminal/command-runner.ts';
import { readOptionalText } from '#src/shared/files/read-optional-text.ts';
import { startupLine, startupFileOf } from '#src/modules/completion/startup-file.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';
import { shellEnvironmentSchema } from '#src/modules/completion/completion.schemas.ts';
import { BUILD_FOLDER, COMPLETION_FILE, WINDOWS_PLATFORM } from '#src/modules/completion/completion.constants.ts';
import type {
  Shell,
  ShellEnvironment,
  CompletionInstallResult,
  CompletionModuleDependencies,
} from '#src/modules/completion/completion.types.ts';

/**
 * Finds the completion script of a shell in the running copy.
 *
 * @param {Shell} shell - The shell.
 * @param {CompletionModuleDependencies} deps - This copy's folder, and reads the file.
 *
 * @returns {Promise<string>} The script's path.
 * @throws {Error} `noScript` when this copy has none, or if it cannot be read.
 */
async function scriptOf(shell: Shell, deps: CompletionModuleDependencies): Promise<string> {
  const path = join(deps.packageFolder, BUILD_FOLDER, COMPLETION_FILE[shell]);
  if ((await readOptionalText(deps.readText, path)) === undefined) {
    throw new Error(COMPLETION_MESSAGES.noScript(toPrintable(path)));
  }
  return path;
}

/**
 * Shows the line and asks to add it; the default is No.
 *
 * @param {string} startupFile - The file it goes into.
 * @param {string} line - The line.
 * @param {CompletionModuleDependencies} deps - The terminal, stderr and the signals.
 *
 * @throws {Error} `aborted` on any answer but `y`, or if stdin is not a terminal.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D.
 */
async function confirmChange(startupFile: string, line: string, deps: CompletionModuleDependencies): Promise<void> {
  deps.stderr.write(`${COMPLETION_MESSAGES.plan(toPrintable(startupFile), toPrintable(line))}\n`);
  const isConfirmed = await withRawTerminal(deps, ({ terminal }) =>
    isAnsweredYes(COMPLETION_MESSAGES.question, false, { terminal, stderr: deps.stderr }),
  );
  if (!isConfirmed) {
    throw new Error(COMPLETION_MESSAGES.aborted);
  }
}

/**
 * Picks the shell to set up: the one named, or else the user's own.
 *
 * @param {Shell | undefined} requested - The shell the user named.
 * @param {ShellEnvironment} environment - The shell `SHELL` names.
 * @param {string} platform - The operating system.
 *
 * @returns {Shell} The shell.
 * @throws {Error} `notOnWindows`, or `unknownShell` when neither names zsh or bash.
 */
function pickShell(requested: Shell | undefined, environment: ShellEnvironment, platform: string): Shell {
  if (platform === WINDOWS_PLATFORM) {
    throw new Error(COMPLETION_MESSAGES.notOnWindows);
  }
  const shell = requested ?? environment.shell;
  if (shell === undefined) {
    throw new Error(COMPLETION_MESSAGES.unknownShell);
  }
  return shell;
}

/**
 * Adds a line at the end of a startup file. The file is only ever added to, never rewritten, so nothing in it can be
 * lost.
 *
 * @param {string} startupFile - The file, created when there is none.
 * @param {string} content - What it holds now; empty when there is none.
 * @param {string} line - The line.
 * @param {CompletionModuleDependencies} deps - Adds to the file.
 *
 * @throws {Error} If the file cannot be written.
 */
async function addLine(
  startupFile: string,
  content: string,
  line: string,
  deps: CompletionModuleDependencies,
): Promise<void> {
  const separator = content === '' || content.endsWith('\n') ? '' : '\n';
  await deps.appendText(startupFile, `${separator}${line}\n`);
}

/**
 * Sets up Tab completion: finds the shell, its script and its startup file, then adds the line that loads the script.
 *
 * @param {Shell | undefined} requested - The shell the user named; their own shell when left out.
 * @param {CompletionModuleDependencies} deps - The streams and signals, the environment, the operating system, the home
 * directory, this copy's folder and the files.
 *
 * @returns {Promise<CompletionInstallResult>} The shell, its startup file, and whether it was already set up.
 * @throws {Error} On Windows, for an unknown shell, without a script, on any answer but `y`, or if a file cannot be
 * read or written.
 * @throws {InputCancelledError} On Ctrl+C or Ctrl+D at the question.
 */
export async function installCompletion(
  requested: Shell | undefined,
  deps: CompletionModuleDependencies,
): Promise<CompletionInstallResult> {
  const environment = parseWith(shellEnvironmentSchema, deps.environment, COMPLETION_MESSAGES.environmentContext);
  const shell = pickShell(requested, environment, deps.platform);
  const line = startupLine(shell, await scriptOf(shell, deps));
  const startupFile = await startupFileOf(shell, environment.zshFolder, deps);
  const content = (await readOptionalText(deps.readText, startupFile)) ?? '';
  if (content.split('\n').includes(line)) {
    return { shell, startupFile, wasInstalled: true };
  }
  await confirmChange(startupFile, line, deps);
  await addLine(startupFile, content, line, deps);
  return { shell, startupFile, wasInstalled: false };
}
