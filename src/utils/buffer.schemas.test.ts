import { describe, expect, test as it } from 'bun:test';
import { bufferOfLength, bufferSchema } from './buffer.schemas.ts';

describe('bufferSchema', () => {
  it('accepts only Buffers', () => {
    expect(bufferSchema.safeParse(Buffer.alloc(1)).success).toBe(true);
    expect(bufferSchema.safeParse(new Uint8Array(1)).success).toBe(false);
    expect(bufferSchema.safeParse('x').success).toBe(false);
  });
});

describe('bufferOfLength', () => {
  it('enforces the exact length', () => {
    const schema = bufferOfLength(3);
    expect(schema.safeParse(Buffer.alloc(3)).success).toBe(true);
    expect(schema.safeParse(Buffer.alloc(2)).success).toBe(false);
    expect(schema.safeParse(Buffer.alloc(4)).success).toBe(false);
  });
});
