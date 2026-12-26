import { shellQuote } from '#src/shared/text/shell-quote.ts';
import type { RouteEntry } from '#src/core/router/router.types.ts';
import { SHELL } from '#src/modules/completion/completion.constants.ts';
import { completionLevels } from '#src/completion/completion-levels.ts';
import type { Shell } from '#src/modules/completion/completion.types.ts';
import type { CompletionLevel } from '#src/completion/completion.types.ts';
import { ZSH_ADAPTER, BASH_ADAPTER, SUGGEST_FUNCTION } from '#src/completion/completion.constants.ts';

/**
 * Writes a shell array.
 *
 * @param {readonly string[]} items - Its elements.
 *
 * @returns {string} The elements quoted, in parentheses.
 */
function arrayOf(items: readonly string[]): string {
  return `(${items.map(shellQuote).join(' ')})`;
}

/**
 * Writes the path of a level as the scripts build it: each word after a space.
 *
 * @param {CompletionLevel} level - The level.
 *
 * @returns {string} The path; empty for the top.
 */
function pathText(level: CompletionLevel): string {
  return level.path.map((word) => ` ${word}`).join('');
}

/**
 * Writes the branch of `_ykwallet_level` that says what may follow one path.
 *
 * @param {CompletionLevel} level - The level.
 *
 * @returns {string} The branch.
 */
function levelBranch(level: CompletionLevel): string {
  const valued = level.options.filter((option) => option.doesTakeValue).map((option) => `${option.flag} `);
  const plain = level.options.filter((option) => !option.doesTakeValue).map((option) => `${option.flag} `);
  return `    ${shellQuote(pathText(level))})
      children=${arrayOf(level.commands.map(({ word, summary }) => `${word}:${summary}`))}
      flags=${arrayOf(level.options.map(({ flag, summary }) => `${flag}:${summary}`))}
      valued=${shellQuote(` ${valued.join('')}`)}
      plain=${shellQuote(` ${plain.join('')}`)}
      general=${arrayOf(level.general.map(({ word, summary }) => `${word}:${summary}`))}
      ;;`;
}

/**
 * Writes the branches of `_ykwallet_words` for one command: the fixed words of each of its positionals.
 *
 * @param {CompletionLevel} level - The level.
 *
 * @returns {string[]} One branch for each positional that has fixed words.
 */
function wordBranches(level: CompletionLevel): string[] {
  return level.words.flatMap((words, position) => {
    const place = shellQuote(`${pathText(level)}/${position}`);
    return words.length === 0 ? [] : [`    ${place}) suggestions=${arrayOf(words)} ;;`];
  });
}

/**
 * Generates the completion script of a shell from the route tree. The script never starts ykwallet.
 *
 * @param {Shell} shell - The shell.
 * @param {readonly RouteEntry[]} routes - The top-level routes.
 *
 * @returns {Promise<string>} The script, with a final newline.
 */
export async function completionScript(shell: Shell, routes: readonly RouteEntry[]): Promise<string> {
  const levels = await completionLevels(routes);
  // zsh loads a completion from `fpath` only when its first line names the command.
  const header = shell === SHELL.ZSH ? '#compdef ykwallet\n' : '';
  return `${header}# Tab completion of ykwallet for ${shell}, generated from its commands by the build.

# Sets what may follow the path $1; fails for a path that names nothing.
_ykwallet_level() {
  case "$1" in
${levels.map(levelBranch).join('\n')}
    *) return 1 ;;
  esac
}

# Suggests the fixed words of a positional, given as path/position.
_ykwallet_words() {
  case "$1" in
${levels.flatMap(wordBranches).join('\n')}
  esac
}

${SUGGEST_FUNCTION}

${shell === SHELL.ZSH ? ZSH_ADAPTER : BASH_ADAPTER}
`;
}
