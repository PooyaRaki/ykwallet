import { loaderOf } from '#src/testing/loader-of.ts';
import { expect, describe, test as it } from 'vitest';
import { errorLine } from '#src/testing/screen-text.ts';
import { FakeOutput } from '#src/testing/fake-output.ts';
import type { HelpModule } from '#src/modules/help/help.types.ts';
import { createHelpRoute } from '#src/modules/help/help.route.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import { createHelpModule } from '#src/modules/help/help.module.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import type { RouteEntry, CommandRoute } from '#src/core/router/router.types.ts';
import { fakeWord, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

/** The help module with its outputs, over a route list a test may replace. */
interface HelpRun {
  /** Where the help goes. */
  readonly stdout: FakeOutput;
  /** Where an error goes. */
  readonly stderr: FakeOutput;
  /** The route list the module describes; a test may replace it after the module is built. */
  routes: readonly RouteEntry[];
}

/**
 * Builds the help module over a route list that can change after it is built.
 *
 * @param {readonly RouteEntry[]} routes - The routes it describes at first.
 *
 * @returns {{ run: HelpRun; route: CommandRoute; help: HelpModule }} The outputs and list, the help route and its module.
 */
function helpRun(routes: readonly RouteEntry[]): { run: HelpRun; route: CommandRoute; help: HelpModule } {
  const run: HelpRun = { stdout: new FakeOutput(), stderr: new FakeOutput(), routes };
  const help = createHelpModule({
    stdout: run.stdout,
    stderr: run.stderr,
    routes: (): readonly RouteEntry[] => run.routes,
  });
  return { run, route: createHelpRoute(loaderOf(help)), help };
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
    const names = ['-h', '--help'];
    run.routes = [group, { names, aliases: [], isHelp: true, load: loaderOf(route) }];
    expect(await route.run([])).toBe(0);
    expect(run.stdout.text).toBe(
      `${HELP_MESSAGES.overview(
        [],
        [{ name: group.names[0] ?? '', summary: group.summary }],
        [{ names, summary: route.summary }],
      )}\n`,
    );
  });

  it('builds its route with no help text, and takes no arguments', () => {
    const { route, help } = helpRun([]);
    expect(route.summary).toBe(HELP_MESSAGES.summary);
    expect(route.help).toBeUndefined();
    expect(() => help.check([])).not.toThrow();
    expect(() => help.check([fakeWord()])).toThrow(ROUTER_MESSAGES.helpAlone('--help', []));
  });
});
