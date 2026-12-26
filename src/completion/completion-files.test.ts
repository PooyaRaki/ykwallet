import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, describe, test as it } from 'vitest';
import { fakeP2wpkhAddress } from '#src/testing/faker-bitcoin.ts';
import { suggestedWords } from '#src/testing/shell-completion.ts';
import { spawnProgram } from '#src/shared/process/spawn-program.ts';
import { completionFiles } from '#src/completion/completion-files.ts';
import { SHELL } from '#src/modules/completion/completion.constants.ts';
import { completionRoutes } from '#src/completion/completion-routes.ts';
import type { Shell } from '#src/modules/completion/completion.types.ts';
import type { Route, RouteEntry } from '#src/core/router/router.types.ts';
import { rm, mkdtemp, readdir, symlink, writeFile } from 'node:fs/promises';
import { fakeFlag, fakeHash, fakeUint, fakeWord, fakeChainId } from '#src/testing/faker.ts';

/** The flags at the start of a line under "Options" in a help text, up to the first one's value or summary. */
const HELP_FLAG_LINE = /^ {2}-[^\n ]+(?: --[a-z-]+)?/gmu;

/** One flag, in either spelling. */
const FLAG = /--?[a-z][a-z-]*/giu;

/** Syntax and commands bash 3.2 lacks. */
const NEWER_BASH = /(?:declare|local) -[An]|mapfile|readarray|compopt/u;

/** Completes `ykwallet safe f` in an interactive zsh with the folder `$1` on its `fpath`, and shows the line. */
const ZSH_SESSION = `zmodload zsh/zpty
zpty -b shell zsh -f -i
zpty -w shell "PS1= RPS1= fpath=($1 \\$fpath) PATH=$1:\\$PATH; autoload -Uz compinit; compinit -D -u; print rea''dy"
zpty -r -m shell line '*ready*'
zpty -w -n shell $'ykwallet safe f\\t'
zpty -r -m shell line '*fetch*'
print -r -- "$line"
zpty -d shell`;

/**
 * Finds the shipped script of a shell.
 *
 * @param {Shell} shell - The shell.
 *
 * @returns {Promise<string>} The script of the real commands.
 */
async function shippedScript(shell: Shell): Promise<string> {
  return (await completionFiles()).find((file) => file.shell === shell)?.source ?? '';
}

/**
 * Lists every command of a route tree with the flags its help shows.
 *
 * @param {readonly RouteEntry[]} routes - The routes of one level.
 * @param {readonly string[]} [path] - The path of that level; the top when left out.
 *
 * @returns {Promise<{ path: readonly string[]; flags: string[] }[]>} Each command reached by a word, with every spelling of
 * its flags.
 */
async function commandFlags(
  routes: readonly RouteEntry[],
  path: readonly string[] = [],
): Promise<{ path: readonly string[]; flags: string[] }[]> {
  const commands = await Promise.all(
    routes.map(async ({ names, load }) => {
      const route: Route = await load();
      const [name = ''] = names;
      if (route.kind === 'group') {
        return await commandFlags(route.children, [...path, name]);
      }
      const lines = (route.help ?? '').match(HELP_FLAG_LINE) ?? [];
      const flags = lines.flatMap((line) => line.match(FLAG) ?? []);
      return name.startsWith('-') ? [] : [{ path: [...path, name], flags }];
    }),
  );
  return commands.flat();
}

describe.each(Object.values(SHELL))('shipped completion in %s', (shell) => {
  it.each<{ line: readonly string[]; expected: readonly string[] }>([
    { line: [''], expected: ['setup', 'config', 'update', 'completion', 'address', 'safe', 'btc'] },
    { line: ['-'], expected: ['-h', '--help', '-v', '--version'] },
    { line: ['config', ''], expected: ['api-key', 'unblock-pin'] },
    { line: ['safe', ''], expected: ['fetch', 'sign', 'push'] },
    { line: ['safe', '-'], expected: ['-h', '--help'] },
    { line: ['completion', 'install', 'zsh', '-'], expected: ['-h', '--help'] },
    { line: ['safe', 'fetch', '--chain-id', '-'], expected: ['-h', '--help'] },
    { line: ['completion', 'install', ''], expected: ['zsh', 'bash'] },
    { line: ['btc', 'send', fakeP2wpkhAddress('mainnet'), ''], expected: ['max'] },
    { line: ['btc', 'send', '--fee-rate', fakeUint(), fakeP2wpkhAddress('mainnet'), ''], expected: ['max'] },
  ])('suggests the words that fit after $line', async ({ line, expected }) => {
    expect(await suggestedWords(shell, await shippedScript(shell), ['ykwallet', ...line])).toStrictEqual(expected);
  });

  it.each<{ line: readonly string[] }>([
    { line: [fakeWord(), ''] },
    { line: ['--version', ''] },
    { line: ['safe', fakeWord(), ''] },
    { line: ['completion', 'install', 'zsh', ''] },
    { line: ['completion', 'install', '-h', ''] },
    { line: ['safe', 'sign', '--help', '-'] },
    { line: ['safe', 'sign', fakeFlag(), '-'] },
    { line: ['safe', 'fetch', ''] },
    { line: ['safe', 'fetch', '--chain-id', ''] },
    { line: ['safe', 'fetch', '--chain-id', '=', '-'] },
    { line: ['btc', 'send', ''] },
  ])('suggests nothing after $line', async ({ line }) => {
    expect(await suggestedWords(shell, await shippedScript(shell), ['ykwallet', ...line])).toStrictEqual([]);
  });

  it('suggests every flag the help of a command lists', async () => {
    const commands = await commandFlags(completionRoutes());
    for (const { path, flags } of commands) {
      const words = await suggestedWords(shell, await shippedScript(shell), ['ykwallet', ...path, '-']);
      expect(new Set(words), path.join(' ')).toStrictEqual(new Set(flags));
    }
  });

  it('never suggests a flag twice, and still suggests help after arguments', async () => {
    const chainId = String(fakeChainId());
    const left = ['--signer', '--i-accept-old-firmware', '-h', '--help'];
    // Bash hands over `--chain-id=1` as three words.
    for (const typed of [['--chain-id', chainId], [`--chain-id=${chainId}`], ['--chain-id', '=', chainId]]) {
      const line = ['ykwallet', 'safe', 'sign', ...typed, '-'];
      expect(await suggestedWords(shell, await shippedScript(shell), line)).toStrictEqual(left);
    }
  });

  it('reads a flag after a flag left without its value, as the command does', async () => {
    const line = ['ykwallet', 'safe', 'sign', '--signer', '--chain-id', String(fakeChainId()), '-'];
    expect(await suggestedWords(shell, await shippedScript(shell), line)).toStrictEqual([
      '--i-accept-old-firmware',
      '-h',
      '--help',
    ]);
  });

  it('looks only at the words before the cursor', async () => {
    const line = ['ykwallet', 'safe', '', fakeHash()];
    expect(await suggestedWords(shell, await shippedScript(shell), line, 3)).toStrictEqual(['fetch', 'sign', 'push']);
  });
});

describe('shipped completion file', () => {
  it('sits where each shell looks for it', async () => {
    expect((await completionFiles()).map((file) => file.name)).toStrictEqual([
      'share/zsh/site-functions/_ykwallet',
      'share/bash-completion/completions/ykwallet',
    ]);
  });

  it('suggests in bash only the words that start as typed', async () => {
    const words = await suggestedWords(SHELL.BASH, await shippedScript(SHELL.BASH), ['ykwallet', 'safe', 's']);
    expect(words).toStrictEqual(['sign']);
  });

  it('reads in bash only the part of a word before the cursor', async () => {
    const words = await suggestedWords(SHELL.BASH, await shippedScript(SHELL.BASH), ['ykwallet', 's|afe']);
    expect(words).toStrictEqual(['setup', 'safe']);
  });

  it('suggests nothing in bash right after the = of a flag', async () => {
    const line = ['ykwallet', 'safe', 'fetch', '--chain-id', '='];
    expect(await suggestedWords(SHELL.BASH, await shippedScript(SHELL.BASH), line)).toStrictEqual([]);
  });

  it('uses nothing newer than bash 3.2, which macOS ships', async () => {
    expect(await shippedScript(SHELL.BASH)).not.toMatch(NEWER_BASH);
  });

  it('completes on the first Tab in zsh through a link on fpath, without starting ykwallet', async () => {
    const folder = await mkdtemp(join(tmpdir(), 'ykwallet-'));
    await writeFile(join(folder, 'shipped'), await shippedScript(SHELL.ZSH));
    await symlink('shipped', join(folder, '_ykwallet'));
    await writeFile(join(folder, 'ykwallet'), `#!/bin/sh\ntouch '${join(folder, 'started')}'\n`, { mode: 0o755 });
    const args = ['-f', '-c', ZSH_SESSION, 'zsh', folder];
    const { stdout } = await spawnProgram({ command: 'zsh', args, shell: false, cwd: folder, output: 'capture' });
    const files = await readdir(folder);
    await rm(folder, { recursive: true });
    expect(stdout).toContain('ykwallet safe fetch');
    expect(files).not.toContain('started');
  }, 20_000);
});

describe('completionRoutes', () => {
  it('holds commands that cannot run: only their names and texts are read', async () => {
    const [setup] = completionRoutes();
    const route = await setup?.load();
    if (route?.kind !== 'command') {
      throw new Error('The first route is a command');
    }
    await expect(route.run([])).rejects.toThrow(TypeError);
  });
});
