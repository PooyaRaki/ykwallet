import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { fakeWord } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { rm, mkdtemp, writeFile } from 'node:fs/promises';
import { spawnProgram } from '#src/shared/process/spawn-program.ts';
import { startupLine } from '#src/modules/completion/startup-file.ts';
import type { Shell } from '#src/modules/completion/completion.types.ts';

/** The options that keep each shell from reading the startup files of whoever runs the tests. */
const NO_STARTUP_FILES: Readonly<Record<Shell, string>> = { zsh: '-f', bash: '--norc' };

/**
 * Runs the startup line for a script in the real shell, then a command.
 *
 * @param {Shell} shell - The shell, which must be installed.
 * @param {string} folder - The folder the shell starts in.
 * @param {string} script - The completion script the line names.
 * @param {string} command - What to run after the line.
 *
 * @returns {Promise<string>} What was printed, errors included.
 */
async function runLine(shell: Shell, folder: string, script: string, command: string): Promise<string> {
  const args = [NO_STARTUP_FILES[shell], '-c', `exec 2>&1\n${startupLine(shell, script)}\n${command}`];
  const { stdout } = await spawnProgram({ command: shell, args, shell: false, cwd: folder, output: 'capture' });
  return stdout;
}

describe.each<Shell>(['zsh', 'bash'])('startupLine in %s', (shell) => {
  it('loads the script, from a folder with a space and a quote in its name', async () => {
    const folder = await mkdtemp(join(tmpdir(), "yk wallet's-"));
    const word = fakeWord();
    await writeFile(join(folder, 'script'), `loaded=${word}\n`);
    const output = await runLine(shell, folder, join(folder, 'script'), 'echo "$loaded"');
    await rm(folder, { recursive: true });
    expect(output).toBe(`${word}\n`);
  });

  it('does nothing, without an error, once the script is gone', async () => {
    const word = fakeWord();
    expect(await runLine(shell, tmpdir(), join(tmpdir(), fakeWord()), `echo ${word}`)).toBe(`${word}\n`);
  });
});

describe('startupLine in zsh', () => {
  it('starts the completion system only when nothing before it did', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'ykwallet-'));
    const script = join(folder, 'script');
    await writeFile(script, 'compdef _files ykwallet\n');
    const args = [
      '-f',
      '-c',
      `HOME=$1 ZDOTDIR=$1\n${startupLine('zsh', script)}\necho "$_comps[ykwallet]"`,
      'zsh',
      folder,
    ];
    const { stdout } = await spawnProgram({ command: 'zsh', args, shell: false, cwd: folder, output: 'capture' });
    await rm(folder, { recursive: true });
    expect(stdout).toBe('_files\n');
  });
});

describe('startupLine in bash', () => {
  it('loads nothing in another shell that reads the same file', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'ykwallet-'));
    const script = join(folder, 'script');
    await writeFile(script, `echo ${fakeWord()}\n`);
    const args = ['-f', '-c', startupLine('bash', script)];
    const { stdout } = await spawnProgram({ command: 'zsh', args, shell: false, cwd: folder, output: 'capture' });
    await rm(folder, { recursive: true });
    expect(stdout).toBe('');
  });
});
