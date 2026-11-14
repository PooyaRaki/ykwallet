import { describe, expect, test as it } from 'bun:test';
import { apduCommandSchema, byteSchema, rawApduResponseSchema } from './apdu.schemas.ts';

const valid = { ins: 1, params: [0, 0] as [number, number], data: Buffer.alloc(0), description: 'X' };

describe('byteSchema', () => {
  it('accepts 0..255 only', () => {
    expect(byteSchema.safeParse(0).success).toBe(true);
    expect(byteSchema.safeParse(255).success).toBe(true);
    expect(byteSchema.safeParse(256).success).toBe(false);
    expect(byteSchema.safeParse(-1).success).toBe(false);
    expect(byteSchema.safeParse(1.5).success).toBe(false);
  });
});

describe('apduCommandSchema', () => {
  it('accepts a valid command', () => {
    expect(apduCommandSchema.safeParse(valid).success).toBe(true);
  });

  it('rejects data over 255 bytes', () => {
    expect(apduCommandSchema.safeParse({ ...valid, data: Buffer.alloc(256) }).success).toBe(false);
    expect(apduCommandSchema.safeParse({ ...valid, data: Buffer.alloc(255) }).success).toBe(true);
  });

  it('rejects an empty description and non-buffer data', () => {
    expect(apduCommandSchema.safeParse({ ...valid, description: '' }).success).toBe(false);
    expect(apduCommandSchema.safeParse({ ...valid, data: [1] }).success).toBe(false);
  });
});

describe('rawApduResponseSchema', () => {
  it('enforces 2..258 bytes', () => {
    expect(rawApduResponseSchema.safeParse(Buffer.alloc(1)).success).toBe(false);
    expect(rawApduResponseSchema.safeParse(Buffer.alloc(2)).success).toBe(true);
    expect(rawApduResponseSchema.safeParse(Buffer.alloc(258)).success).toBe(true);
    expect(rawApduResponseSchema.safeParse(Buffer.alloc(259)).success).toBe(false);
  });
});
