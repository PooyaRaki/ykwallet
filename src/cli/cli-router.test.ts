import { faker } from '@faker-js/faker';
import { runCli } from '#src/cli/cli-router.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { fakeConfig } from '#src/testing/fake-config.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { createConfigModule } from '#src/core/config/config.module.ts';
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
 * @param {string} helpFlag - Its long flag; its short flag is random.
 *
 * @returns {RecordingRoute} The route and what it recorded.
 */
function recordingHelp(helpFlag: string): RecordingRoute {
  const { kind, summary, check } = recording().route;
  const runs: (readonly string[])[] = [];
  const route: CommandRoute = {
    kind,
    names: [`-${fakeWord().charAt(0)}`, helpFlag],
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
  const code = await runCli({ args, stderr, routes: routes.routes, config: createConfigModule(fakeConfig().sources) });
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

describe('runCli help refusals', () => {
  it('reports the command’s own error for a bad argument before a help flag', async () => {
    const message = faker.lorem.sentence();
    const routes = tree({
      check: (): void => {
        throw new Error(message);
      },
    });
    const outcome = await routeOver(routes, [routes.group, nameOf(routes.child), fakeFlag(), routes.helpFlag]);
    expect(outcome).toStrictEqual({ code: 1, stderr: errorLine(message) });
    expect(routes.help.runs).toStrictEqual([]);
    expect(routes.child.runs).toStrictEqual([]);
  });

  it('refuses valid arguments before a help flag', async () => {
    const routes = tree();
    const path = [routes.group, nameOf(routes.child)];
    const outcome = await routeOver(routes, [...path, fakeWord(), routes.helpFlag]);
    expect(outcome).toStrictEqual({ code: 1, stderr: errorLine(ROUTER_MESSAGES.helpAlone(routes.helpFlag, path)) });
    expect(routes.help.runs).toStrictEqual([]);
    expect(routes.child.runs).toStrictEqual([]);
  });

  it('refuses a help flag that is not last, or given twice', async () => {
    const routes = tree();
    expect(await routeOver(routes, [routes.helpFlag, routes.group])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.helpAlone(routes.helpFlag, [routes.group])),
    });
    expect(await routeOver(routes, [routes.group, routes.helpFlag, routes.helpFlag])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.helpAlone(routes.helpFlag, [routes.group])),
    });
    expect(routes.help.runs).toStrictEqual([]);
  });
});

describe('runCli words after a help flag', () => {
  it('reports the command’s own error for a bad argument after a help flag', async () => {
    const message = faker.lorem.sentence();
    const routes = tree({
      check: (): void => {
        throw new Error(message);
      },
    });
    const outcome = await routeOver(routes, [routes.group, nameOf(routes.child), routes.helpFlag, fakeFlag()]);
    expect(outcome).toStrictEqual({ code: 1, stderr: errorLine(message) });
    expect(routes.help.runs).toStrictEqual([]);
    expect(routes.child.runs).toStrictEqual([]);
  });

  it('reports an unknown word typed after a help flag as itself', async () => {
    const routes = tree();
    const word = fakeWord();
    expect(await routeOver(routes, [routes.helpFlag, word])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownCommand(word, [])),
    });
    expect(routes.help.runs).toStrictEqual([]);
  });

  it('refuses an unknown option inside a group even with a help flag', async () => {
    const routes = tree();
    expect(await routeOver(routes, [routes.group, '--foo', routes.helpFlag])).toStrictEqual({
      code: 1,
      stderr: errorLine(ROUTER_MESSAGES.unknownOption('--foo', [routes.group])),
    });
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
