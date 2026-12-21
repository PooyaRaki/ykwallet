import { spawnProgram } from '#src/shared/process/spawn-program.ts';
import { SHELL } from '#src/modules/completion/completion.constants.ts';
import type { Shell } from '#src/modules/completion/completion.types.ts';

/**
 * Loads the script given as `$1` in zsh, completes the words after `$2` with the cursor on word `$2`, and prints what
 * the script hands to `_describe`, one `word:summary` per line.
 */
const ZSH_HARNESS = `exec 2>&1
compdef() { : }
_describe() { print -rl -- "\${(@P)@[-1]}" }
eval "$1"
CURRENT=$2
shift 2
words=("$@") PREFIX="\${words[CURRENT]}"
_ykwallet
true`;

/**
 * Does the same in bash with `set -u`, and prints the words the script leaves in `COMPREPLY`. A `|` in the word under
 * the cursor marks where the cursor is; without one it is at the end of that word.
 */
const BASH_HARNESS = `exec 2>&1
eval "$1"
COMP_CWORD=$(($2 - 1))
shift 2
COMP_WORDS=("$@")
word="\${COMP_WORDS[COMP_CWORD]}"
COMP_LINE="\${COMP_WORDS[*]:0:COMP_CWORD} \${word%%|*}"
COMP_POINT=\${#COMP_LINE}
COMP_WORDS[COMP_CWORD]="\${word/|/}"
COMP_LINE="\${COMP_WORDS[*]}"
set -u
_ykwallet
[ "\${#COMPREPLY[@]}" -eq 0 ] || printf '%s\\n' "\${COMPREPLY[@]}"`;

/**
 * Completes a line in the real shell, without its interactive display.
 *
 * @param {Shell} shell - The shell, which must be installed.
 * @param {string} script - The completion script under test.
 * @param {readonly string[]} line - The words of the line, `ykwallet` first, split as that shell splits them; the word
 * under the cursor may be empty.
 * @param {number} [cursor] - The word under the cursor, counted from 1; the last one when left out.
 *
 * @returns {Promise<string[]>} The suggestions (in zsh each with `:` and its summary), and any error the shell printed.
 */
export async function suggestions(
  shell: Shell,
  script: string,
  line: readonly string[],
  cursor?: number,
): Promise<string[]> {
  const options = shell === SHELL.ZSH ? ['-f', '-c', ZSH_HARNESS] : ['--norc', '--noprofile', '-c', BASH_HARNESS];
  const { stdout } = await spawnProgram({
    command: shell,
    args: [...options, shell, script, String(cursor ?? line.length), ...line],
    shell: false,
    cwd: import.meta.dirname,
    output: 'capture',
  });
  return stdout.split('\n').filter((text) => text !== '');
}

/**
 * Completes a line in the real shell and keeps only the words suggested.
 *
 * @param {Shell} shell - The shell, which must be installed.
 * @param {string} script - The completion script under test.
 * @param {readonly string[]} line - The words of the line, as {@link suggestions} takes them.
 * @param {number} [cursor] - The word under the cursor, counted from 1; the last one when left out.
 *
 * @returns {Promise<string[]>} The words, without their summaries.
 */
export async function suggestedWords(
  shell: Shell,
  script: string,
  line: readonly string[],
  cursor?: number,
): Promise<string[]> {
  return (await suggestions(shell, script, line, cursor)).map((text) => text.split(':', 1).join(''));
}
