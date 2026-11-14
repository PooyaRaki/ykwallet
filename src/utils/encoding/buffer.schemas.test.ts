import { describe, expect, test as it } from 'bun:test';
import { faker } from '@faker-js/faker';
import { bufferOfLength, bufferSchema } from '#src/utils/encoding/buffer.schemas.ts';
import { fakeBytes } from '#src/testing/faker.ts';

describe('bufferSchema', () => {
  it('accepts only Buffers', () => {
    const length = faker.number.int({ min: 0, max: 32 });
    expect(bufferSchema.safeParse(fakeBytes(length)).success).toBe(true);
    expect(bufferSchema.safeParse(new Uint8Array(length)).success).toBe(false);
    expect(bufferSchema.safeParse(faker.lorem.word()).success).toBe(false);
  });
});

describe('bufferOfLength', () => {
  it('enforces the exact length', () => {
    const length = faker.number.int({ min: 1, max: 64 });
    const schema = bufferOfLength(length);
    expect(schema.safeParse(fakeBytes(length)).success).toBe(true);
    expect(schema.safeParse(fakeBytes(length - 1)).success).toBe(false);
    expect(schema.safeParse(fakeBytes(length + 1)).success).toBe(false);
  });
});
