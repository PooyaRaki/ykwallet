import type { Route } from '#src/core/router/router.types.ts';
import { completionLevels } from '#src/completion/completion-levels.ts';
import type { Shell, CompletionLevel } from '#src/completion/completion.types.ts';
import { SHELL, ZSH_ADAPTER, BASH_ADAPTER, SUGGEST_FUNCTION } from '#src/completion/completion.constants.ts';

/**
 * Quotes a text so the shell reads it as written and never runs any of it.
 *
 * @param {string} text - The text.
 *
 * @returns {string} The text in single quotes.
 */
function quote(text: string): string {
  // A single quote cannot be escaped inside single quotes: end them, add an escaped quote, and start them again.
  const escaped = text.replaceAll("'", String.raw`'\''`);
  return `'${escaped}'`;
}

/**
 * Writes a shell array.
 *
 * @param {readonly string[]} items - Its elements.
 *
 * @returns {string} The elements quoted, in parentheses.
 */
function arrayOf(items: readonly string[]): string {
  return `(${items.map(quote).join(' ')})`;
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
  return `    ${quote(pathText(level))})
      children=${arrayOf(level.commands.map(({ word, summary }) => `${word}:${summary}`))}
      flags=${arrayOf(level.options.map(({ flag, summary }) => `${flag}:${summary}`))}
      valued=${quote(` ${valued.join('')}`)}
      plain=${quote(` ${plain.join('')}`)}
      alone=${arrayOf(level.alone.map(({ word, summary }) => `${word}:${summary}`))}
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
    const place = quote(`${pathText(level)}/${position}`);
    return words.length === 0 ? [] : [`    ${place}) suggestions=${arrayOf(words)} ;;`];
  });
}

/**
 * Generates the completion script of a shell from the route tree. The script never starts ykwallet.
 *
 * @param {Shell} shell - The shell.
 * @param {readonly Route[]} routes - The top-level routes.
 *
 * @returns {string} The script, with a final newline.
 */
export function completionScript(shell: Shell, routes: readonly Route[]): string {
  const levels = completionLevels(routes);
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
