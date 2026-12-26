import { expect, describe, test as it } from 'vitest';
import { describeRoute } from '#src/modules/help/help.service.ts';
import { HELP_MESSAGES } from '#src/modules/help/help.messages.ts';
import { ROUTER_MESSAGES } from '#src/core/router/router.messages.ts';
import { fakeFlag, fakeWord, fakeHelpRoute, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

/** Any mention of the affiliation statement, which never appears in help. */
const AFFILIATION = /affiliated/iu;

describe('describeRoute', () => {
  it('describes the top level: commands from the command routes, options from every flag route', async () => {
    const help = fakeHelpRoute();
    const version = fakeCommandRoute({ names: [`-${fakeWord().charAt(0)}`, fakeFlag()] });
    const command = fakeCommandRoute();
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const routes = [command, group, help, version];
    expect(await describeRoute(routes, [])).toBe(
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

  it('describes a group with only the help option', async () => {
    const help = fakeHelpRoute();
    const child = fakeCommandRoute();
    const group = fakeGroupRoute([child]);
    const version = fakeCommandRoute({ names: [fakeFlag()] });
    const [name = ''] = group.names;
    expect(await describeRoute([group, help, version], [name])).toBe(
      HELP_MESSAGES.overview(
        [name],
        [{ name: child.names[0] ?? '', summary: child.summary }],
        [{ names: help.names, summary: help.summary }],
      ),
    );
  });

  it('returns the help of a command in a group', async () => {
    const child = fakeCommandRoute();
    const group = fakeGroupRoute([child]);
    expect(await describeRoute([group, fakeHelpRoute()], [group.names[0] ?? '', child.names[0] ?? ''])).toBe(
      child.help,
    );
  });
});

describe('describeRoute refusals', () => {
  it('refuses an unknown word at the level it was typed', async () => {
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const [name = ''] = group.names;
    const word = fakeWord();
    await expect(describeRoute([group, fakeHelpRoute()], [name, word])).rejects.toThrow(
      ROUTER_MESSAGES.unknownCommand(word, [name]),
    );
  });

  it('refuses words after a command', async () => {
    const child = fakeCommandRoute();
    const group = fakeGroupRoute([child]);
    const path = [group.names[0] ?? '', child.names[0] ?? ''];
    const word = fakeWord();
    await expect(describeRoute([group, fakeHelpRoute()], [...path, word])).rejects.toThrow(
      ROUTER_MESSAGES.unknownCommand(word, path),
    );
  });

  it('refuses a route that has no help of its own', async () => {
    const help = fakeHelpRoute({ names: ['--help'] });
    await expect(describeRoute([help], ['--help'])).rejects.toThrow(ROUTER_MESSAGES.unknownOption('--help', []));
  });

  it('never mentions affiliation', async () => {
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const routes = [group, fakeHelpRoute()];
    expect(await describeRoute(routes, [])).not.toMatch(AFFILIATION);
    expect(await describeRoute(routes, [group.names[0] ?? ''])).not.toMatch(AFFILIATION);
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
