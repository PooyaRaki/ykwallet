// The startup file of a shell: which one it reads, and the line that loads the completion script from it.
import { join } from 'node:path';
import { shellQuote } from '#src/shared/text/shell-quote.ts';
import { readOptionalText } from '#src/shared/files/read-optional-text.ts';
import type { Shell, CompletionModuleDependencies } from '#src/modules/completion/completion.types.ts';
import {
  SHELL,
  MACOS_PLATFORM,
  BASH_LOGIN_FILES,
  ZSH_STARTUP_FILE,
  BASH_STARTUP_FILE,
} from '#src/modules/completion/completion.constants.ts';

/**
 * Finds the file a bash login shell reads: the first one that exists. Creating an earlier one would hide it.
 *
 * @param {CompletionModuleDependencies} deps - The home directory, and reads the files.
 *
 * @returns {Promise<string>} The file; the first candidate when none exists.
 * @throws {Error} If a file exists but cannot be read.
 */
async function bashLoginFile(deps: CompletionModuleDependencies): Promise<string> {
  for (const name of BASH_LOGIN_FILES) {
    const path = join(deps.homeDirectory, name);
    if ((await readOptionalText(deps.readText, path)) !== undefined) {
      return path;
    }
  }
  return join(deps.homeDirectory, BASH_LOGIN_FILES[0]);
}

/**
 * Finds the startup file a shell reads in a new terminal.
 *
 * @param {Shell} shell - The shell.
 * @param {string | undefined} zshFolder - The folder of zsh's startup files, when it is not the home directory.
 * @param {CompletionModuleDependencies} deps - The operating system and the home directory, and reads the files.
 *
 * @returns {Promise<string>} The file, which may not exist.
 * @throws {Error} If a file exists but cannot be read.
 */
export async function startupFileOf(
  shell: Shell,
  zshFolder: string | undefined,
  deps: CompletionModuleDependencies,
): Promise<string> {
  if (shell === SHELL.ZSH) {
    return join(zshFolder ?? deps.homeDirectory, ZSH_STARTUP_FILE);
  }
  return deps.platform === MACOS_PLATFORM ? await bashLoginFile(deps) : join(deps.homeDirectory, BASH_STARTUP_FILE);
}

/**
 * Writes the line that loads a completion script. It does nothing once the script is gone, so an uninstall leaves no
 * error behind. In zsh it first starts the completion system when nothing before it did; bash also reads `.profile`
 * files that `sh` shares, so there the line works only in bash.
 *
 * @param {Shell} shell - The shell that reads the line.
 * @param {string} script - The completion script.
 *
 * @returns {string} The line, without its newline.
 */
export function startupLine(shell: Shell, script: string): string {
  const path = shellQuote(script);
  const load =
    shell === SHELL.ZSH
      ? `if [ -r ${path} ]; then (( $+functions[compdef] )) || { autoload -Uz compinit && compinit -i; }; . ${path}; fi`
      : `if [ -n "$BASH_VERSION" ] && [ -r ${path} ]; then . ${path}; fi`;
  return `${load} # ykwallet completion`;
}
