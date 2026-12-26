import { faker } from '@faker-js/faker';
import { vi, expect, describe, test as it } from 'vitest';
import type { Loader } from '#src/shared/async/async.types.ts';
import { unknownWord } from '#src/core/router/unknown-word.ts';
import { resolveRoute } from '#src/core/router/resolve-route.ts';
import type { CommandRoute } from '#src/core/router/router.types.ts';
import { fakeFlag, fakeWord, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

/**
 * A few random words, as arguments left after a command.
 *
 * @returns {string[]} Zero to three words.
 */
function fakeWords(): string[] {
  return faker.helpers.multiple(fakeWord, { count: { min: 0, max: 3 } });
}

describe('resolveRoute', () => {
  it('returns no route for no words', async () => {
    expect(await resolveRoute([fakeCommandRoute()], [])).toStrictEqual({
      kind: 'found',
      route: undefined,
      path: [],
      rest: [],
    });
  });

  it('stops at a command and leaves the rest', async () => {
    const command = fakeCommandRoute();
    const [name = ''] = command.names;
    const rest = fakeWords();
    expect(await resolveRoute([command], [name, ...rest])).toStrictEqual({
      kind: 'found',
      route: command,
      path: [name],
      rest,
    });
  });

  it('descends into a group', async () => {
    const command = fakeCommandRoute();
    const group = fakeGroupRoute([command]);
    const [groupName = ''] = group.names;
    const [commandName = ''] = command.names;
    const rest = fakeWords();
    expect(await resolveRoute([group], [groupName, commandName, ...rest])).toStrictEqual({
      kind: 'found',
      route: command,
      path: [groupName, commandName],
      rest,
    });
  });

  it('returns a group with nothing after it', async () => {
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const [name = ''] = group.names;
    expect(await resolveRoute([group], [name])).toStrictEqual({ kind: 'found', route: group, path: [name], rest: [] });
  });

  it('matches any of a route’s names', async () => {
    const names = [fakeFlag(), fakeFlag()];
    const command = fakeCommandRoute({ names });
    const [, second = ''] = names;
    expect(await resolveRoute([command], [second])).toStrictEqual({
      kind: 'found',
      route: command,
      path: [second],
      rest: [],
    });
  });

  it('reports an unknown word with the path of the level it was typed at', async () => {
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const [name = ''] = group.names;
    const word = fakeWord();
    expect(await resolveRoute([group], [name, word])).toStrictEqual({ kind: 'unknown', word, path: [name] });
    expect(await resolveRoute([group], ['--foo'])).toStrictEqual({ kind: 'unknown', word: '--foo', path: [] });
  });

  it('loads only the routes the words reach', async () => {
    const reached = fakeCommandRoute();
    const load = vi.fn<Loader<CommandRoute>>();
    const sibling = { ...fakeCommandRoute(), load };
    const other = { ...fakeCommandRoute(), load };
    const group = fakeGroupRoute([sibling, reached]);
    const path = [group.names[0] ?? '', reached.names[0] ?? ''];
    expect(await resolveRoute([other, group], path)).toMatchObject({ kind: 'found', path });
    expect(load).not.toHaveBeenCalled();
  });
});

describe('unknownWord', () => {
  it('names an option and points to the help of its level', () => {
    expect(unknownWord('--foo', ['safe']).message).toBe('Unknown option "--foo". Run ykwallet safe --help.');
  });

  it('names a command and points to the top help', () => {
    expect(unknownWord('foo', []).message).toBe('Unknown command "foo". Run ykwallet --help.');
  });
});
