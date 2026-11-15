import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'bun:test';
import { seedKeyOf, fakeSetupPlan } from '#src/testing/fake-setup-plan.ts';

describe('seedKeyOf', () => {
  it('gives the key of a seed plan', () => {
    const plan = fakeSetupPlan(fakeBytes(8));
    expect(plan.keySource.origin).toBe('seed');
    expect(seedKeyOf(plan).publicKey).toHaveLength(65);
  });

  it('refuses a plan that generates its key on the card', () => {
    const plan = fakeSetupPlan(fakeBytes(8), { keySource: { origin: 'card' } });
    expect(() => seedKeyOf(plan)).toThrow('generates its key on the card');
  });
});
