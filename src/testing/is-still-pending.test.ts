import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { isStillPending } from '#src/testing/is-still-pending.ts';
import { neverSettles } from '#src/shared/async/never-settles.ts';

describe('isStillPending', () => {
  it('is true for a promise that never settles', async () => {
    expect(await isStillPending(neverSettles())).toBe(true);
  });

  it('is false for a resolved promise', async () => {
    expect(await isStillPending(Promise.resolve(faker.lorem.word()))).toBe(false);
  });

  it('is false for a rejected promise', async () => {
    expect(await isStillPending(Promise.reject(new Error(faker.lorem.sentence())))).toBe(false);
  });
});
