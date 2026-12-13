import { expect, describe, test as it } from 'vitest';
import { isFlagRoute } from '#src/core/router/flag-route.ts';
import { fakeFlag, fakeWord, fakeCommandRoute } from '#src/testing/faker.ts';

describe('isFlagRoute', () => {
  it('is true for a route reached only by flags', () => {
    expect(isFlagRoute(fakeCommandRoute({ names: [`-${fakeWord().charAt(0)}`, fakeFlag()] }))).toBe(true);
  });

  it('is false for a route reached by a command word', () => {
    expect(isFlagRoute(fakeCommandRoute({ names: [fakeWord()] }))).toBe(false);
  });
});
