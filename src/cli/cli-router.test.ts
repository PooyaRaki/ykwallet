import { faker } from '@faker-js/faker';
import { runCli } from '#src/cli/cli-router.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { fakeConfig, fakeConfigModule } from '#src/testing/fake-config.ts';
import type { Route, CommandRoute } from '#src/core/router/router.types.ts';
import { fakeFlag, fakeWord, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

/** A route that records the arguments of each run and resolves a fixed exit code. */
interface RecordingRoute {
  /** The route. */
  readonly route: CommandRoute;
  /** The arguments of each run, in order. */
  readonly runs: (readonly string[])[];
  /** What every run resolves. */
  readonly exitCode: number;
}

/**
 * Builds a recording command route.
 *
 * @param {Partial<CommandRoute>} [overrides] - Fields to replace, such as `names`, `help` or `check`.
 *
 * @returns {RecordingRoute} The route, its runs and its exit code.
 */
function recording(overrides: Partial<CommandRoute> = {}): RecordingRoute {
  const runs: (readonly string[])[] = [];
  const exitCode = faker.number.int({ min: 0, max: 255 });
  const route = fakeCommandRoute({
    ...overrides,
    run: (args: readonly string[]): Promise<number> => {
      runs.push(args);
      return Promise.resolve(exitCode);
    },
  });
  return { route, runs, exitCode };
}

/** A tree with random names: a help flag route, a version flag route, a command and a group holding a command. */
interface Tree {
  /** The help route: random flags, no help text. */
  readonly help: RecordingRoute;
  /** A help flag, as typed. */
  readonly helpFlag: string;
  /** The version route: random flags. */
  readonly version: RecordingRoute;
  /** A top-level command. */
  readonly command: RecordingRoute;
  /** The command inside the group. */
  readonly child: RecordingRoute;
  /** The group's name. */
  readonly group: string;
  /** The top-level routes. */
  readonly routes: readonly Route[];
}

/**
 * Builds a help route that records the paths it is asked about and answers 0.
 *
 * @param {string} helpFlag - Its long flag; its short flag and its alias are random.
 *
 * @returns {RecordingRoute} The route and what it recorded.
 */
function recordingHelp(helpFlag: string): RecordingRoute {
  const { kind, summary, check } = recording().route;
  const runs: (readonly string[])[] = [];
  const route: CommandRoute = {
    kind,
    names: [`-${fakeWord().charAt(0)}`, helpFlag],
    aliases: [fakeFlag()],
    summary,
    check,
    run: (args: readonly string[]): Promise<number> => {
      runs.push(args);
      return Promise.resolve(0);
    },
  };
  return { route, runs, exitCode: 0 };
}

/**
 * Builds a tree with random names, so nothing in the router can rely on a hard-coded flag.
 *
 * @param {Partial<CommandRoute>} [childOverrides] - Fields to replace in the group's command.
 *
 * @returns {Tree} The tree.
 */
function tree(childOverrides: Partial<CommandRoute> = {}): Tree {
  const helpFlag = fakeFlag();
  const help = recordingHelp(helpFlag);
  const version = recording({ names: [fakeFlag()] });
  const command = recording();
  const child = recording(childOverrides);
  const group = fakeGroupRoute([child.route]);
  const [groupName = ''] = group.names;
  return {
    help,
    helpFlag,
    version,
    command,
    child,
    group: groupName,
    routes: [command.route, group, help.route, version.route],
  };
}

/**
 * The first name of a route.
 *
 * @param {RecordingRoute} recorded - The route.
 *
 * @returns {string} Its first name.
 */
function nameOf(recorded: RecordingRoute): string {
  return recorded.route.names[0] ?? '';
}

/**
 * Runs the router over a tree.
 *
 * @param {Tree} routes - The tree.
 * @param {readonly string[]} args - The words typed after `ykwallet`.
 *
 * @returns {Promise<{ code: number; stderr: string }>} The exit code and what went to stderr.
 */
async function routeOver(routes: Tree, args: readonly string[]): Promise<{ code: number; stderr: string }> {
  const stderr = new FakeOutput();
  const code = await runCli({ args, stderr, routes: routes.routes, config: fakeConfigModule(fakeConfig()) });
  return { code, stderr: stderr.text };
}

describe('runCli help', () => {
  it('runs help with no path for no words, or a help flag alone', async () => {
    const routes = tree();
    await routeOver(routes, []);
    await routeOver(routes, [routes.helpFlag]);
    await routeOver(routes, [routes.help.route.names[0] ?? '']);
    expect(routes.help.runs).toStrictEqual([[], [], []]);
  });

  it('runs help with the group’s path for a group alone, or followed by a help flag', async () => {
    const routes = tree();
    await routeOver(routes, [routes.group]);
    await routeOver(routes, [routes.group, routes.helpFlag]);
    expect(routes.help.runs).toStrictEqual([[routes.group], [routes.group]]);
  });

  it('runs help with the command’s path for a help flag right after it, without running the command', async () => {
    const routes = tree();
    const path = [routes.group, nameOf(routes.child)];
    expect((await routeOver(routes, [...path, routes.helpFlag])).code).toBe(0);
    expect(routes.help.runs).toStrictEqual([path]);
    expect(routes.child.runs).toStrictEqual([]);
  });
});

describe('runCli help among arguments', () => {
  it('shows the command’s help after any arguments, without checking them or running the command', async () => {
    const routes = tree({
      check: (): void => {
        throw new Error(faker.lorem.sentence());
      },
    });
    const path = [routes.group, nameOf(routes.child)];
    for (const typed of [[fakeWord()], [fakeFlag()], [fakeFlag(), fakeWord(), fakeWord()]]) {
      expect(await routeOver(routes, [...path, ...typed, routes.helpFlag])).toStrictEqual({ code: 0, stderr: '' });
    }
    expect(routes.help.runs).toStrictEqual([path, path, path]);
    expect(routes.child.runs).toStrictEqual([]);
  });

  it('shows the command’s help wherever the help flag is, even given twice', async () => {
    const routes = tree();
    const { helpFlag, group } = routes;
    const child = nameOf(routes.child);
    const lines = [
      [group, child, helpFlag, fakeWord()],
      [group, child, fakeFlag(), helpFlag, fakeWord()],
      [group, child, helpFlag, helpFlag],
      [group, helpFlag, child],
      [helpFlag, group, child],
    ];
    for (const line of lines) {
      expect(await routeOver(routes, line)).toStrictEqual({ code: 0, stderr: '' });
    }
    expect(routes.help.runs).toStrictEqual(lines.map(() => [group, child]));
    expect(routes.child.runs).toStrictEqual([]);
  });

  it('takes an alias of the help flag as the flag itself', async () => {
    const routes = tree();
    const path = [routes.group, nameOf(routes.child)];
    const [alias = ''] = routes.help.route.aliases ?? [];
    expect(await routeOver(routes, [...path, fakeWord(), alias])).toStrictEqual({ code: 0, stderr: '' });
    expect(routes.help.runs).toStrictEqual([path]);
  });
});

describe('runCli help refusals', () => {
  it('refuses a word that names no command, before or after a help flag, since there is no help to show', async () => {
    const routes = tree();
    const word = fakeWord();
    const flag = fakeFlag();
    expect(await routeOver(routes, [word, routes.helpFlag])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownCommand(word, [])),
    });
    expect(await routeOver(routes, [routes.helpFlag, word])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownCommand(word, [])),
    });
    expect(await routeOver(routes, [routes.group, flag, routes.helpFlag])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownOption(flag, [routes.group])),
    });
    expect(routes.help.runs).toStrictEqual([]);
  });
});

describe('runCli commands', () => {
  it('runs version for each of its names', async () => {
    const routes = tree();
    for (const name of routes.version.route.names) {
      expect((await routeOver(routes, [name])).code).toBe(routes.version.exitCode);
    }
    expect(routes.version.runs).toStrictEqual(routes.version.route.names.map(() => []));
  });

  it('runs a command in a group with the words left over and returns its exit code', async () => {
    const routes = tree();
    const rest = faker.helpers.multiple(fakeWord, { count: { min: 0, max: 3 } });
    expect(await routeOver(routes, [routes.group, nameOf(routes.child), ...rest])).toStrictEqual({
      code: routes.child.exitCode,
      stderr: '',
    });
    expect(routes.child.runs).toStrictEqual([rest]);
  });

  it('refuses an unknown command and an unknown option at the top, with the top hint', async () => {
    const routes = tree();
    const word = fakeWord();
    expect(await routeOver(routes, [word])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownCommand(word, [])),
    });
    expect(await routeOver(routes, ['--signer'])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownOption('--signer', [])),
    });
  });

  it('refuses the version flag inside a group', async () => {
    const routes = tree();
    const [flag = ''] = routes.version.route.names;
    expect(await routeOver(routes, [routes.group, flag])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownOption(flag, [routes.group])),
    });
  });
});
