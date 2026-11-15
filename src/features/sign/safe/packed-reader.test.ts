import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'bun:test';
import { MALFORMED } from '#src/features/sign/safe/safe.constants.ts';
import { PackedReader } from '#src/features/sign/safe/packed-reader.ts';

describe('PackedReader', () => {
  it('takes bytes front to back until the payload is consumed', () => {
    const bytes = fakeBytes(faker.number.int({ min: 2, max: 64 }));
    const split = faker.number.int({ min: 1, max: bytes.length - 1 });
    const reader = new PackedReader(bytes);

    expect(reader.take(split)).toEqual(bytes.subarray(0, split));
    expect(reader.hasMore()).toBe(true);
    expect(reader.take(BigInt(bytes.length - split))).toEqual(bytes.subarray(split));
    expect(reader.hasMore()).toBe(false);
  });

  it('refuses a read past the end without moving', () => {
    const bytes = fakeBytes(faker.number.int({ min: 1, max: 64 }));
    const reader = new PackedReader(bytes);

    expect(() => reader.take(bytes.length + 1)).toThrow(MALFORMED);
    expect(reader.take(bytes.length)).toEqual(bytes);
  });
});
