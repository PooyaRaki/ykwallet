import { describe, expect, test as it } from 'bun:test';
import { findDuplicateKey } from './json-keys.ts';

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
