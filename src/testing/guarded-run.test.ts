import { expect, describe, test as it } from 'vitest';
import { runGuarded } from '#src/testing/guarded-run.ts';
import type { GroupRoute } from '#src/core/router/router.types.ts';
import { fakeWord, fakeGroupRoute, fakeCommandRoute } from '#src/testing/faker.ts';

describe('runGuarded', () => {
  it('throws when the words reach a group instead of a command', async () => {
    const group = fakeGroupRoute([fakeCommandRoute()]);
    const word = fakeWord();
    const run = runGuarded((): GroupRoute => group, [word], { readerSets: [] });
    await expect(run).rejects.toThrow(new TypeError(`Not a command: ${word}`));
  });
});
