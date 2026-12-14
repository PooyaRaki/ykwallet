import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { expect, describe, test as it } from 'vitest';
import { PackedReader } from '#src/modules/safe/sign/safe/packed-reader.ts';
import { SAFE_MESSAGES } from '#src/modules/safe/sign/safe/safe.messages.ts';

describe('PackedReader', () => {
  it('takes bytes front to back until the payload is consumed', () => {
    const bytes = fakeBytes(faker.number.int({ min: 2, max: 64 }));
    const split = faker.number.int({ min: 1, max: bytes.length - 1 });
    const reader = new PackedReader(bytes);

    expect(reader.take(split)).toStrictEqual(bytes.subarray(0, split));
    expect(reader.hasMore()).toBe(true);
    expect(reader.take(BigInt(bytes.length - split))).toStrictEqual(bytes.subarray(split));
    expect(reader.hasMore()).toBe(false);
  });

  it('refuses a read past the end without moving', () => {
    const bytes = fakeBytes(faker.number.int({ min: 1, max: 64 }));
    const reader = new PackedReader(bytes);

    expect(() => reader.take(bytes.length + 1)).toThrow(SAFE_MESSAGES.malformedMultiSend);
    expect(reader.take(bytes.length)).toStrictEqual(bytes);
  });
});
