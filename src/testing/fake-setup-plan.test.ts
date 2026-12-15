import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { seedKeysOf, fakeSetupPlan } from '#src/testing/fake-setup-plan.ts';

describe('seedKeysOf', () => {
  it('gives the key of a seed plan', () => {
    const plan = fakeSetupPlan(fakeBytes(8));
    expect(plan.keySource.origin).toBe('seed');
    expect(seedKeysOf(plan).ethereum.publicKey).toHaveLength(65);
    expect(seedKeysOf(plan).bitcoin.publicKey).toHaveLength(65);
  });

  it('refuses a plan that generates its key on the card', () => {
    const plan = fakeSetupPlan(fakeBytes(8), { keySource: { origin: 'card' } });
    expect(() => seedKeysOf(plan)).toThrow('generates its key on the card');
  });
});
