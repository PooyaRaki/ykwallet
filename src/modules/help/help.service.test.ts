import { expect, describe, test as it } from 'vitest';
import { describeRoute } from '#src/modules/help/help.service.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { fakeFlag, fakeWord, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

/** Any mention of the affiliation statement, which never appears in help. */
const AFFILIATION = /affiliated/iu;

/**
 * The help route as the help module builds it: reached by `-h` and `--help`, with no help text of its own.
 *
 * @returns {CommandRoute} The route.
 */
function helpRoute(): CommandRoute {
  const { kind, summary, check, run } = fakeCommandRoute();
  return { kind, names: ['-h', '--help'], summary, check, run };
}

describe('describeRoute', () => {
  it('describes the top level: commands from the command routes, options from every flag route', () => {
    const help = helpRoute();
    const version = fakeCommandRoute({ names: [`-${fakeWord().charAt(0)}`, fakeFlag()] });
    const command = fakeCommandRoute();
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const routes = [command, group, help, version];
    expect(describeRoute(routes, [])).toBe(
      HELP_MESSAGES.overview(
        [],
        [
          { name: command.names[0] ?? '', summary: command.summary },
          { name: group.names[0] ?? '', summary: group.summary },
        ],
        [
          { names: help.names, summary: help.summary },
          { names: version.names, summary: version.summary },
        ],
      ),
    );
  });

  it('describes a group with only the help option', () => {
    const help = helpRoute();
    const child = fakeCommandRoute();
    const group = fakeGroupRoute([child]);
    const version = fakeCommandRoute({ names: [fakeFlag()] });
    const [name = ''] = group.names;
    expect(describeRoute([group, help, version], [name])).toBe(
      HELP_MESSAGES.overview(
        [name],
        [{ name: child.names[0] ?? '', summary: child.summary }],
        [{ names: help.names, summary: help.summary }],
      ),
    );
  });

  it('returns the help of a command in a group', () => {
    const child = fakeCommandRoute();
    const group = fakeGroupRoute([child]);
    expect(describeRoute([group, helpRoute()], [group.names[0] ?? '', child.names[0] ?? ''])).toBe(child.help);
  });
});

describe('describeRoute refusals', () => {
  it('refuses an unknown word at the level it was typed', () => {
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const [name = ''] = group.names;
    const word = fakeWord();
    expect(() => describeRoute([group, helpRoute()], [name, word])).toThrow(
      ROUTER_MESSAGES.unknownCommand(word, [name]),
    );
  });

  it('refuses words after a command', () => {
    const child = fakeCommandRoute();
    const group = fakeGroupRoute([child]);
    const path = [group.names[0] ?? '', child.names[0] ?? ''];
    const word = fakeWord();
    expect(() => describeRoute([group, helpRoute()], [...path, word])).toThrow(
      ROUTER_MESSAGES.unknownCommand(word, path),
    );
  });

  it('refuses a route that has no help of its own', () => {
    const help = helpRoute();
    expect(() => describeRoute([help], ['--help'])).toThrow(ROUTER_MESSAGES.unknownOption('--help', []));
  });

  it('never mentions affiliation', () => {
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const routes = [group, helpRoute()];
    expect(describeRoute(routes, [])).not.toMatch(AFFILIATION);
    expect(describeRoute(routes, [group.names[0] ?? ''])).not.toMatch(AFFILIATION);
  });
});

describe('HELP_MESSAGES.overview', () => {
  // Pins the exact layout, so the words in it are fixed rather than generated.
  it('lays out the usage, the commands, the options and the hint, aligned', () => {
    expect(
      HELP_MESSAGES.overview(
        ['safe'],
        [
          { name: 'sign', summary: 'Sign' },
          { name: 'fetch', summary: 'Fetch' },
        ],
        [{ names: ['-h', '--help'], summary: 'Show this help' }],
      ),
    ).toBe(
      [
        'Usage: ykwallet safe <command> [options]',
        '',
        'Commands:',
        '  sign    Sign',
        '  fetch   Fetch',
        '',
        'Options:',
        '  -h, --help   Show this help',
        '',
        'Run ykwallet safe <command> --help for the help of one command.',
      ].join('\n'),
    );
  });
});
