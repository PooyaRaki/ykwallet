import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { fakeConfigFiles } from '#src/testing/fake-config.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { startupLine } from '#src/modules/completion/startup-file.ts';
import { namesAndSummaries } from '#src/testing/names-and-summaries.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { COMPLETION_FILE } from '#src/modules/completion/completion.constants.ts';
import { createCompletionRoute } from '#src/modules/completion/completion.route.ts';
import { COMPLETION_MESSAGES } from '#src/modules/completion/completion.messages.ts';
import { createCompletionModule } from '#src/modules/completion/completion.module.ts';
import { fakeFlag, fakeWord, fakeGlobalRoot, fakeAbsoluteFolder } from '#src/testing/faker.ts';
import type { Shell, CompletionModuleDependencies } from '#src/modules/completion/completion.types.ts';

/** What a run of the command starts from. */
interface InstallSetup {
  /** The arguments after `completion install`. */
  readonly args?: readonly string[];
  /** The `SHELL` variable; zsh by default. */
  readonly shell?: string | undefined;
  /** The `ZDOTDIR` variable. */
  readonly zshFolder?: string;
  /** The operating system; Linux by default. */
  readonly platform?: string;
  /** The startup files that exist, by name inside the home directory. */
  readonly startupFiles?: Readonly<Record<string, string>>;
  /** Whether this copy holds the completion scripts; it does by default. */
  readonly isBuilt?: boolean;
  /** Whether `.zshrc` already holds the line, between other lines; it does not by default. */
  readonly isInstalled?: boolean;
  /** The terminal; by default one whose user types `y`. */
  readonly terminal?: FakeTerminal;
}

/** What a run did. */
interface InstallRun {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly home: string;
  /** The line for a shell, with this copy's script. */
  readonly line: (shell: Shell) => string;
  /** The files after the run, by path. */
  readonly files: ReadonlyMap<string, string>;
  /** The paths of the files that changed. */
  readonly changed: readonly string[];
}

/**
 * The line that loads a copy's completion script.
 *
 * @param {string} packageFolder - The folder of the copy.
 * @param {Shell} shell - The shell.
 *
 * @returns {string} The line.
 */
function lineOf(packageFolder: string, shell: Shell): string {
  return startupLine(shell, join(packageFolder, 'dist', COMPLETION_FILE[shell]));
}

/**
 * Lays out the files a run starts from.
 *
 * @param {InstallSetup} setup - Which files exist.
 * @param {string} home - The home directory.
 * @param {string} packageFolder - The folder of the running copy.
 *
 * @returns {Map<string, string>} The files, by path.
 */
function filesOf(setup: InstallSetup, home: string, packageFolder: string): Map<string, string> {
  const scripts = setup.isBuilt === false ? [] : Object.values(COMPLETION_FILE);
  const startupFiles = Object.entries(setup.startupFiles ?? {});
  const installed = [faker.lorem.sentence(), lineOf(packageFolder, 'zsh'), faker.lorem.sentence()].join('\n');
  return new Map([
    ...scripts.map((file): [string, string] => [join(packageFolder, 'dist', file), faker.lorem.sentence()]),
    ...startupFiles.map(([name, text]): [string, string] => [join(home, name), text]),
    ...(setup.isInstalled === true ? [[join(home, '.zshrc'), installed] as const] : []),
  ]);
}

/**
 * Builds the module's file functions over files in memory.
 *
 * @param {Map<string, string>} files - The files, by path; added text lands here.
 *
 * @returns {Pick<CompletionModuleDependencies, 'readText' | 'appendText'>} Reads and adds to the files.
 */
function fileFunctions(files: Map<string, string>): Pick<CompletionModuleDependencies, 'readText' | 'appendText'> {
  return {
    readText: fakeConfigFiles(files).readText,
    appendText: (path: string, text: string): Promise<void> => {
      files.set(path, `${files.get(path) ?? ''}${text}`);
      return Promise.resolve();
    },
  };
}

/**
 * Runs `ykwallet completion install` over files in memory; the terminal's screen is stderr.
 *
 * @param {InstallSetup} [setup] - What to start from.
 *
 * @returns {Promise<InstallRun>} The exit code, both outputs and the files.
 */
async function runInstall(setup: InstallSetup = {}): Promise<InstallRun> {
  const home = fakeAbsoluteFolder();
  const packageFolder = join(fakeGlobalRoot(), 'ykwallet');
  const files = filesOf(setup, home, packageFolder);
  const before = new Map(files);
  const terminal = setup.terminal ?? new FakeTerminal().willType('y\r');
  const stdout = new FakeOutput();
  const { run } = createCompletionModule({
    terminal,
    stdout,
    stderr: terminal.screen,
    signals: new FakeSignals(),
    environment: { SHELL: 'shell' in setup ? setup.shell : '/bin/zsh', ZDOTDIR: setup.zshFolder },
    homeDirectory: home,
    platform: setup.platform ?? 'linux',
    packageFolder,
    ...fileFunctions(files),
  });
  const exitCode = await run(setup.args ?? []);
  return {
    exitCode,
    stdout: stdout.text,
    stderr: terminal.screen.text,
    home,
    line: (shell: Shell): string => lineOf(packageFolder, shell),
    files,
    changed: [...files.keys()].filter((path) => files.get(path) !== before.get(path)),
  };
}

describe('completion install command', () => {
  it('shows the line, and after a yes adds it at the end of the startup file', async () => {
    const before = `${faker.lorem.sentence()}\n`;
    const run = await runInstall({ startupFiles: { '.zshrc': before } });
    const startupFile = join(run.home, '.zshrc');
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${COMPLETION_MESSAGES.installed('zsh', startupFile)}\n`);
    expect(run.stderr).toStartWith(COMPLETION_MESSAGES.plan(startupFile, run.line('zsh')));
    expect(run.files.get(startupFile)).toBe(`${before}${run.line('zsh')}\n`);
  });

  it('starts a new line after a file without a final newline', async () => {
    const before = faker.lorem.sentence();
    const run = await runInstall({ startupFiles: { '.zshrc': before } });
    expect(run.files.get(join(run.home, '.zshrc'))).toBe(`${before}\n${run.line('zsh')}\n`);
  });

  it('changes nothing, and asks nothing, once the line is there', async () => {
    const run = await runInstall({ isInstalled: true, terminal: new FakeTerminal(false) });
    const startupFile = join(run.home, '.zshrc');
    expect(run).toMatchObject({ exitCode: 0, stderr: '', changed: [] });
    expect(run.stdout).toBe(`${COMPLETION_MESSAGES.alreadyInstalled('zsh', startupFile)}\n`);
  });

  it.each(['n\r', '\r'])('changes nothing for the answer %j', async (typed) => {
    const run = await runInstall({ terminal: new FakeTerminal().willType(typed) });
    expect(run).toMatchObject({ exitCode: 1, stdout: '', changed: [] });
    expect(run.stderr).toEndWith(errorLine(COMPLETION_MESSAGES.aborted));
  });

  it('exits 130 for Ctrl+C at the question', async () => {
    const run = await runInstall({ terminal: new FakeTerminal().willType('\u0003') });
    expect(run).toMatchObject({ exitCode: 130, stdout: '', changed: [] });
  });

  it('changes nothing when stdin is not a terminal', async () => {
    const run = await runInstall({ terminal: new FakeTerminal(false) });
    expect(run).toMatchObject({ exitCode: 1, stdout: '', changed: [] });
    expect(run.stderr).toEndWith(errorLine(TERMINAL_MESSAGES.notTty));
  });
});

describe('completion install startup file', () => {
  it.each([
    { platform: 'linux', existing: ['.bash_profile'], expected: '.bashrc' },
    { platform: 'darwin', existing: [], expected: '.bash_profile' },
    { platform: 'darwin', existing: ['.profile', '.bashrc'], expected: '.profile' },
    { platform: 'darwin', existing: ['.profile', '.bash_login'], expected: '.bash_login' },
    { platform: 'darwin', existing: ['.profile', '.bash_profile'], expected: '.bash_profile' },
  ])('is $expected for bash on $platform with $existing', async ({ platform, existing, expected }) => {
    const startupFiles = Object.fromEntries(existing.map((name) => [name, '']));
    const run = await runInstall({ shell: '/opt/homebrew/bin/bash', platform, startupFiles });
    expect(run.changed).toStrictEqual([join(run.home, expected)]);
    expect(run.files.get(join(run.home, expected))).toBe(`${run.line('bash')}\n`);
  });

  it('follows an absolute ZDOTDIR, and ignores a relative one', async () => {
    const zshFolder = fakeAbsoluteFolder();
    expect((await runInstall({ zshFolder })).changed).toStrictEqual([join(zshFolder, '.zshrc')]);
    const relative = await runInstall({ zshFolder: fakeWord() });
    expect(relative.changed).toStrictEqual([join(relative.home, '.zshrc')]);
  });

  it('is the one of the shell named, whatever SHELL says', async () => {
    const run = await runInstall({ args: ['bash'], shell: undefined });
    expect(run.changed).toStrictEqual([join(run.home, '.bashrc')]);
  });
});

describe('completion install refusals', () => {
  it.each([undefined, '', '/usr/bin/fish'])('names the supported shells when SHELL is %j', async (shell) => {
    const run = await runInstall({ shell });
    expect(run).toMatchObject({ exitCode: 1, changed: [], stderr: errorLine(COMPLETION_MESSAGES.unknownShell) });
  });

  it('refuses Windows', async () => {
    const run = await runInstall({ platform: 'win32' });
    expect(run).toMatchObject({ exitCode: 1, changed: [], stderr: errorLine(COMPLETION_MESSAGES.notOnWindows) });
  });

  it('refuses a clone that was not built', async () => {
    const run = await runInstall({ isBuilt: false });
    expect(run).toMatchObject({ exitCode: 1, changed: [] });
    expect(run.stderr).toContain('yarn build');
  });

  it('refuses another shell, a second one and an unknown flag', async () => {
    const another = await runInstall({ args: [fakeWord()] });
    expect(another.stderr).toContain(COMPLETION_MESSAGES.shellFormat);
    const second = await runInstall({ args: ['zsh', 'bash'] });
    expect(second.stderr).toBe(errorLine(COMPLETION_MESSAGES.oneShell(COMPLETION_MESSAGES.usage)));
    const flag = fakeFlag();
    const unknown = await runInstall({ args: [flag] });
    expect(unknown.stderr).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, ['completion', 'install'])));
    expect([another, second, unknown].flatMap(({ changed }) => changed)).toStrictEqual([]);
  });
});

describe('completion route', () => {
  it('is the group completion with the command install, which checks its arguments without running', async () => {
    const module = createCompletionModule({
      terminal: new FakeTerminal(),
      stdout: new FakeOutput(),
      stderr: new FakeOutput(),
      signals: new FakeSignals(),
      environment: {},
      homeDirectory: fakeAbsoluteFolder(),
      platform: 'linux',
      packageFolder: fakeGlobalRoot(),
      ...fileFunctions(new Map()),
    });
    const route = createCompletionRoute(loaderOf(module));
    expect(route).toMatchObject({ kind: 'group', summary: COMPLETION_MESSAGES.summary });
    expect(await namesAndSummaries(route.children)).toStrictEqual([[['install'], COMPLETION_MESSAGES.installSummary]]);
    expect(() => module.check(['zsh'])).not.toThrow();
    expect(() => module.check([fakeWord()])).toThrow(COMPLETION_MESSAGES.shellFormat);
  });
});
