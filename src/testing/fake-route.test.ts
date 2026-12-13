import { expect, describe, test as it } from 'vitest';
import { fakeWord, fakeCommandRoute } from '#src/testing/faker.ts';

describe('fakeCommandRoute', () => {
  it('accepts any arguments and resolves the same exit code on every run', async () => {
    const route = fakeCommandRoute();
    const args = [fakeWord()];
    expect(() => route.check(args)).not.toThrow();
    expect(await route.run(args)).toBe(await route.run([]));
  });
});
