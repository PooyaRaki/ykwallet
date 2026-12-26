import { expect, describe, test as it } from 'vitest';
import { fakeWord, fakeCommandRoute } from '#src/testing/faker.ts';

describe('fakeCommandRoute', () => {
  it('is its own entry, and accepts any arguments and resolves the same exit code on every run', async () => {
    const route = fakeCommandRoute();
    const args = [fakeWord()];
    expect(await route.load()).toBe(route);
    expect(await route.run(args)).toBe(await route.run([]));
  });
});
