import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import { createHelpRoute } from '#src/modules/help/help.route.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import { createHelpModule } from '#src/modules/help/help.module.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { Route, CommandRoute } from '#src/core/router/router.types.ts';
import { fakeWord, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

/** The help module with its outputs, over a route list a test may replace. */
interface HelpRun {
  /** Where the help goes. */
  readonly stdout: FakeOutput;
  /** Where an error goes. */
  readonly stderr: FakeOutput;
  /** The route list the module describes; a test may replace it after the module is built. */
  routes: readonly Route[];
}

/**
 * Builds the help module over a route list that can change after it is built.
 *
 * @param {readonly Route[]} routes - The routes it describes at first.
 *
 * @returns {{ run: HelpRun; route: CommandRoute }} The outputs and list, and the help route.
 */
function helpRun(routes: readonly Route[]): { run: HelpRun; route: CommandRoute } {
  const run: HelpRun = { stdout: new FakeOutput(), stderr: new FakeOutput(), routes };
  const help = createHelpModule({ stdout: run.stdout, stderr: run.stderr, routes: (): readonly Route[] => run.routes });
  return { run, route: createHelpRoute(help) };
}

describe('help command', () => {
  it('prints the help of a command and returns 0', async () => {
    const command = fakeCommandRoute();
    const { run, route } = helpRun([command]);
    expect(await route.run([command.names[0] ?? ''])).toBe(0);
    expect(run.stdout.text).toBe(`${command.help}\n`);
    expect(run.stderr.text).toBe('');
  });

  it('reports one Error: line and returns 1 for an unknown path', async () => {
    const word = fakeWord();
    const { run, route } = helpRun([fakeCommandRoute()]);
    expect(await route.run([word])).toBe(1);
    expect(run.stderr.text).toBe(errorLine(ROUTER_MESSAGES.unknownCommand(word, [])));
    expect(run.stdout.text).toBe('');
  });

  it('reads the routes when it runs, not when it is built', async () => {
    const { run, route } = helpRun([]);
    const group = fakeGroupRoute([fakeCommandRoute()]);
    run.routes = [group, route];
    expect(await route.run([])).toBe(0);
    expect(run.stdout.text).toBe(
      `${HELP_MESSAGES.overview(
        [],
        [{ name: group.names[0] ?? '', summary: group.summary }],
        [{ names: route.names, summary: route.summary }],
      )}\n`,
    );
  });

  it('builds its route from -h and --help, with no help text, and takes no arguments', () => {
    const { route } = helpRun([]);
    expect(route.names).toStrictEqual(['-h', '--help']);
    expect(route.summary).toBe(HELP_MESSAGES.summary);
    expect(route.help).toBeUndefined();
    expect(() => route.check([])).not.toThrow();
    expect(() => route.check([fakeWord()])).toThrow(ROUTER_MESSAGES.helpAlone('--help', []));
  });
});
