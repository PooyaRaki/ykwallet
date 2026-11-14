import { describe, expect, test as it } from 'bun:test';
import { faker } from '@faker-js/faker';
import { asError } from '#src/testing/as-error.ts';

describe('asError', () => {
  it('returns an Error unchanged', () => {
    const error = new Error(faker.lorem.sentence());
    expect(asError(error)).toBe(error);
  });

  it('refuses anything else', () => {
    const value = faker.lorem.word();
    expect(() => asError(value)).toThrow(`Expected an Error, got ${value}`);
  });
});
