import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'bun:test';
import { findDuplicateKey } from '#src/shared/validation/json-keys.ts';

/**
 * Distinct random keys.
 *
 * @param {number} count - How many keys.
 *
 * @returns {string[]} The keys.
 */
function keys(count: number): string[] {
  return faker.helpers.uniqueArray(() => faker.lorem.word(), count);
}

describe('findDuplicateKey', () => {
  it.each([
    ['{}'],
    ['[]'],
    ['"a"'],
    ['{"a":1,"b":[1,2,{"a":3}],"c":{"a":{"a":null}}}'],
    ['[{"a":1},{"a":2}]'],
    ['{"a":"},{\\"a\\":1","b":true}'],
    ['{"a":"\\\\","b":false}'],
    [' { "a" : -1.5e+3 , "b" : [ ] , "c" : { } } '],
  ])('finds none in %s', (text) => {
    expect(findDuplicateKey(text)).toBeUndefined();
  });

  it('finds none in a random object with distinct keys, nested objects reusing them', () => {
    const names = keys(faker.number.int({ min: 1, max: 8 }));
    const value = Object.fromEntries(names.map((name) => [name, Object.fromEntries(names.map((inner) => [inner, 1]))]));
    expect(findDuplicateKey(JSON.stringify(value))).toBeUndefined();
  });

  it('finds a random key repeated in a random object', () => {
    const names = keys(faker.number.int({ min: 1, max: 8 }));
    const duplicate = faker.helpers.arrayElement(names);
    const members = [...names, duplicate].map((name) => `${JSON.stringify(name)}:${faker.number.int()}`);
    expect(findDuplicateKey(`{${members.join(',')}}`)).toBe(duplicate);
  });

  it.each([
    ['{"a":1,"a":2}', 'a'],
    ['{"x":{"b":1,"c":2,"b":3}}', 'b'],
    ['[1,{"b":[{}],"b":2}]', 'b'],
    ['{"a":[1,{"z":1}],"a":2}', 'a'],
    ['{"to":1,"t\\u006f":2}', 'to'],
    ['{"\\"":1,"\\u0022":2}', '"'],
    ['{"a":{"k":1},"b":{"k":2},"b":3}', 'b'],
  ])('finds the duplicate in %s', (text, key) => {
    expect(findDuplicateKey(text)).toBe(key);
  });
});
