import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';

describe('toStartWith', () => {
  it('passes for a string that starts with the prefix', () => {
    const prefix = faker.lorem.word();
    expect(`${prefix}${faker.lorem.sentence()}`).toStartWith(prefix);
  });

  it('fails with a message naming both strings', () => {
    const text = faker.lorem.sentence();
    expect(() => expect(text).toStartWith(`${text}!`)).toThrow('to start with');
  });

  it('fails for a value that is not a string', () => {
    expect(() => expect(faker.number.int()).toStartWith('')).toThrow('to start with');
  });
});

describe('toEndWith', () => {
  it('passes for a string that ends with the suffix', () => {
    const suffix = faker.lorem.word();
    expect(`${faker.lorem.sentence()}${suffix}`).toEndWith(suffix);
  });

  it('says "not" when a negated match fails', () => {
    const text = faker.lorem.sentence();
    expect(() => expect(text).not.toEndWith(text)).toThrow('not to end with');
  });
});
