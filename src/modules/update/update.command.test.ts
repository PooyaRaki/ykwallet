import { join } from 'node:path';
import { faker } from '@faker-js/faker';
import { FakeHttp } from '#src/testing/fake-http.ts';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { vi, expect, describe, test as it } from 'vitest';
import { FakeSignals } from '#src/testing/fake-signals.ts';
import type { NpmModule } from '#src/core/npm/npm.types.ts';
import { FakePrograms } from '#src/testing/fake-programs.ts';
import { FakeTerminal } from '#src/testing/fake-terminal.ts';
import { NPM_MESSAGES } from '#src/core/npm/npm.messages.ts';
import { createNpmModule } from '#src/core/npm/npm.module.ts';
import { formatVersion } from '#src/shared/version/version.ts';
import type { Release } from '#src/modules/update/update.types.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { UpdateModule } from '#src/modules/update/update.types.ts';
import { createUpdateRoute } from '#src/modules/update/update.route.ts';
import { UPDATE_MESSAGES } from '#src/modules/update/update.messages.ts';
import type { ProgramResult } from '#src/shared/process/process.types.ts';
import { createUpdateModule } from '#src/modules/update/update.module.ts';
import { TERMINAL_MESSAGES } from '#src/core/terminal/terminal.messages.ts';
import { fakeRelease, fakeRegistryAnswer } from '#src/testing/fake-release.ts';
import { fakeFlag, fakeWord, fakeVersion, fakeGlobalRoot } from '#src/testing/faker.ts';

/** Seven days, in milliseconds. */
const WEEK_MS: number = 7 * 24 * 60 * 60 * 1000;

/** A version older than any `fakeVersion`, and one newer. */
const OLDER = '0.1.0';
const NEWER = '10.0.0';

/** What a run of the command starts from; every field has a default that leads to an update. */
interface UpdateSetup {
  /** The arguments after `update`. */
  readonly args?: readonly string[];
  /** The latest release on npm. */
  readonly release?: Release;
  /** The installed version. */
  readonly installed?: string;
  /** What the user types at the question; nothing is scripted by default. */
  readonly typed?: string;
  readonly terminal?: FakeTerminal;
  /** Milliseconds since the release. */
  readonly ageMs?: number;
  /** The running Node.js. */
  readonly nodeVersion?: string;
  /** Whether the running copy sits in npm's global folder. */
  readonly isGlobal?: boolean;
  /** How `npm install` ends. */
  readonly install?: ProgramResult;
  /** The `package.json` found after the install; the latest release's by default. */
  readonly manifestAfter?: string;
}

/** What a run did. */
interface UpdateRun {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly release: Release;
  /** The arguments of each program run, in order. */
  readonly programs: readonly (readonly string[])[];
  readonly http: FakeHttp;
  readonly terminal: FakeTerminal;
}

/**
 * Builds the real npm module over fake programs.
 *
 * @param {FakePrograms} programs - Answers what npm runs.
 *
 * @returns {NpmModule} The module, on Linux, with no links to resolve.
 */
function npmOver(programs: FakePrograms): NpmModule {
  return createNpmModule({
    runProgram: programs.run,
    platform: 'linux',
    homeDirectory: faker.system.directoryPath(),
    realPath: (path: string): Promise<string> => Promise.resolve(path),
  });
}

/**
 * Scripts npm: it names its global folder, then installs.
 *
 * @param {string} root - The global folder.
 * @param {ProgramResult} [install] - How the install ends (default: well).
 *
 * @returns {FakePrograms} The programs.
 */
function npmPrograms(root: string, install?: ProgramResult): FakePrograms {
  return new FakePrograms([{ exitCode: 0, stdout: `${root}\n` }, install ?? { exitCode: 0, stdout: '' }]);
}

/**
 * A terminal whose user answers the question.
 *
 * @param {string} [typed] - The keys; nothing is typed when left out.
 *
 * @returns {FakeTerminal} The terminal.
 */
function typingTerminal(typed?: string): FakeTerminal {
  const terminal = new FakeTerminal();
  return typed === undefined ? terminal : terminal.willType(typed);
}

/**
 * Runs `ykwallet update` with fakes, over the real npm module; the terminal's screen is stderr.
 *
 * @param {UpdateSetup} [setup] - What to start from.
 *
 * @returns {Promise<UpdateRun>} The exit code, both outputs, and what was requested and run.
 */
async function runUpdate(setup: UpdateSetup = {}): Promise<UpdateRun> {
  const { release = fakeRelease(), ageMs = WEEK_MS } = setup;
  const terminal = setup.terminal ?? typingTerminal(setup.typed);
  const root = fakeGlobalRoot();
  const packageFolder = setup.isGlobal === false ? fakeGlobalRoot() : join(root, 'ykwallet');
  const programs = npmPrograms(root, setup.install);
  const http = new FakeHttp([{ status: 200, body: fakeRegistryAnswer(release) }]);
  const stdout = new FakeOutput();
  const update = createUpdateModule({
    terminal,
    stdout,
    stderr: terminal.screen,
    signals: new FakeSignals(),
    http: http.fetch,
    npm: npmOver(programs),
    now: (): number => release.publishedAt + ageMs,
    nodeVersion: setup.nodeVersion ?? formatVersion(release.minimumNode),
    packageJson: { version: setup.installed ?? OLDER },
    packageFolder,
    readText: (path: string): Promise<string> =>
      path === join(packageFolder, 'package.json')
        ? Promise.resolve(setup.manifestAfter ?? JSON.stringify({ version: release.version }))
        : Promise.reject(new Error(`ENOENT: ${path}`)),
  });
  const exitCode = await update.run(setup.args ?? []);
  return {
    exitCode,
    stdout: stdout.text,
    stderr: terminal.screen.text,
    release,
    programs: programs.requests.map((request) => request.args),
    http,
    terminal,
  };
}

/**
 * The commands a run gave npm.
 *
 * @param {UpdateRun} run - The run.
 *
 * @returns {(string | undefined)[]} The first argument of each: `root` or `install`.
 */
function npmCommands(run: UpdateRun): (string | undefined)[] {
  return run.programs.map(([command]) => command);
}

describe('update command', () => {
  it('shows the release, installs exactly it after a yes, and reports the update', async () => {
    const run = await runUpdate({ typed: 'y\r', ageMs: WEEK_MS + 2 * 24 * 60 * 60 * 1000 });
    const { version } = run.release;
    expect(run.exitCode).toBe(0);
    expect(run.stdout).toBe(`${UPDATE_MESSAGES.updated(OLDER, version)}\n`);
    expect(run.stderr).toContain(`Installed: ${OLDER}\nLatest:    ${version} (published 9 days ago)\n`);
    expect(run.stderr).toContain(`https://github.com/PooyaRaki/ykwallet/releases/tag/v${version}\n`);
    expect(run.stderr).toContain('https://github.com/PooyaRaki/ykwallet/blob/main/docs/verify.md');
    expect(npmCommands(run)).toStrictEqual(['root', 'install']);
    expect(run.programs[1]).toContain(`ykwallet@${version}`);
  });

  it('gives the terminal back before npm installs', async () => {
    const run = await runUpdate({ typed: 'y\r' });
    expect(run.terminal.rawModes).toStrictEqual([true, false]);
  });

  it.each(['n\r', '\r'])('installs nothing for the answer %j', async (typed) => {
    const run = await runUpdate({ typed });
    expect(run).toMatchObject({ exitCode: 1, stdout: '' });
    expect(run.stderr).toEndWith(errorLine(UPDATE_MESSAGES.aborted));
    expect(npmCommands(run)).toStrictEqual(['root']);
  });

  it('exits 130 for Ctrl+C at the question', async () => {
    const run = await runUpdate({ typed: '\u0003' });
    expect(run).toMatchObject({ exitCode: 130, stdout: '' });
    expect(npmCommands(run)).toStrictEqual(['root']);
  });
});

describe('update command without an update', () => {
  it('says the installed version is the latest, without npm or a terminal', async () => {
    const release = fakeRelease();
    const run = await runUpdate({ release, installed: release.version, terminal: new FakeTerminal(false) });
    expect(run).toMatchObject({ exitCode: 0, stderr: '', programs: [] });
    expect(run.stdout).toBe(`${UPDATE_MESSAGES.upToDate(release.version)}\n`);
  });

  it('never offers an older release', async () => {
    const run = await runUpdate({ installed: NEWER });
    expect(run).toMatchObject({ exitCode: 0, programs: [], stdout: `${UPDATE_MESSAGES.upToDate(NEWER)}\n` });
  });
});

describe('update command warnings and refusals', () => {
  it('warns about a release less than 7 days old, and not about one exactly that old', async () => {
    const fresh = await runUpdate({ typed: 'n\r', ageMs: WEEK_MS - 1 });
    expect(fresh.stderr).toContain(UPDATE_MESSAGES.freshRelease);
    const settled = await runUpdate({ typed: 'n\r', ageMs: WEEK_MS });
    expect(settled.stderr).not.toContain(UPDATE_MESSAGES.freshRelease);
  });

  it('warns about a release dated in the future, by a wrong clock', async () => {
    const run = await runUpdate({ typed: 'n\r', ageMs: -WEEK_MS });
    expect(run.stderr).toContain('(published 0 days ago)');
    expect(run.stderr).toContain(UPDATE_MESSAGES.freshRelease);
  });

  it('refuses a copy that npm did not install globally, naming the command to run', async () => {
    const run = await runUpdate({ isGlobal: false });
    const command = `npm install --global --ignore-scripts --registry=https://registry.npmjs.org ykwallet@${run.release.version}`;
    expect(run).toMatchObject({ exitCode: 1, stdout: '', stderr: errorLine(UPDATE_MESSAGES.notGlobal(command)) });
    expect(npmCommands(run)).toStrictEqual(['root']);
  });

  it('refuses a release that needs a newer Node.js, before anything else, also for a copy npm does not manage', async () => {
    const run = await runUpdate({ nodeVersion: OLDER, isGlobal: false });
    const { version, minimumNode } = run.release;
    const message = UPDATE_MESSAGES.needsNewerNode(version, formatVersion(minimumNode), OLDER);
    expect(run).toMatchObject({ exitCode: 1, stdout: '', stderr: errorLine(message) });
    expect(npmCommands(run)).toStrictEqual([]);
  });

  it('installs nothing when stdin is not a terminal', async () => {
    const run = await runUpdate({ terminal: new FakeTerminal(false) });
    expect(run).toMatchObject({ exitCode: 1, stdout: '' });
    expect(run.stderr).toEndWith(errorLine(TERMINAL_MESSAGES.notTty));
    expect(npmCommands(run)).toStrictEqual(['root']);
  });

  it('refuses a positional and an unknown flag without a request', async () => {
    const positional = await runUpdate({ args: [fakeWord()] });
    expect(positional.stderr).toBe(errorLine(UPDATE_MESSAGES.noArguments(UPDATE_MESSAGES.usage)));
    const flag = fakeFlag();
    const unknown = await runUpdate({ args: [flag] });
    expect(unknown.stderr).toBe(errorLine(ROUTER_MESSAGES.unknownOption(flag, ['update'])));
    expect([...positional.http.requests, ...unknown.http.requests]).toStrictEqual([]);
  });
});

describe('update command failures of npm', () => {
  it('reports a failed install with the command to run', async () => {
    const run = await runUpdate({ typed: 'y\r', install: { exitCode: 1, stdout: '' } });
    const command = `npm install --global --ignore-scripts --registry=https://registry.npmjs.org ykwallet@${run.release.version}`;
    expect(run).toMatchObject({ exitCode: 1, stdout: '' });
    expect(run.stderr).toEndWith(errorLine(NPM_MESSAGES.installFailed(command)));
  });

  it.each([JSON.stringify({ version: OLDER }), '{}', ''])(
    'does not report an update when package.json holds %j afterwards',
    async (manifestAfter) => {
      const run = await runUpdate({ typed: 'y\r', manifestAfter });
      expect(run).toMatchObject({ exitCode: 1, stdout: '' });
      expect(run.stderr).toEndWith(errorLine(UPDATE_MESSAGES.notInstalled(run.release.version)));
    },
  );
});

describe('update route', () => {
  it('shows its texts without loading the command, then runs it with its arguments', async () => {
    const [exitCode, args] = [faker.number.int({ min: 0, max: 255 }), [fakeWord()]];
    const run = vi.fn<UpdateModule['run']>(() => Promise.resolve(exitCode));
    const load = vi.fn<() => Promise<UpdateModule>>(() => Promise.resolve({ run }));
    const route = createUpdateRoute(load);

    expect(route).toMatchObject({ kind: 'command', summary: UPDATE_MESSAGES.summary, help: UPDATE_MESSAGES.help });
    expect(load).not.toHaveBeenCalled();
    expect(await route.run(args)).toBe(exitCode);
    expect(run).toHaveBeenCalledExactlyOnceWith(args);
  });

  it('refuses an argument before it asks npm anything', async () => {
    const stderr = new FakeOutput();
    const http = new FakeHttp([]);
    const { run } = createUpdateModule({
      terminal: new FakeTerminal(),
      stdout: new FakeOutput(),
      stderr,
      signals: new FakeSignals(),
      http: http.fetch,
      npm: npmOver(new FakePrograms()),
      now: Date.now,
      nodeVersion: formatVersion(fakeVersion()),
      packageJson: { version: OLDER },
      packageFolder: fakeGlobalRoot(),
      readText: (): Promise<string> => Promise.resolve(''),
    });
    expect(await run([fakeWord()])).toBe(1);
    expect(stderr.text).toBe(errorLine(UPDATE_MESSAGES.noArguments(UPDATE_MESSAGES.usage)));
    expect(http.requests).toStrictEqual([]);
  });
});
