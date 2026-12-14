import { expect, describe, test as it } from 'vitest';
import { isStillPending } from '#src/testing/is-still-pending.ts';
import { neverSettles } from '#src/shared/async/never-settles.ts';

describe('neverSettles', () => {
  it('stays pending', async () => {
    expect(await isStillPending(neverSettles())).toBe(true);
  });
});
