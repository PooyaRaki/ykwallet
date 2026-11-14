import { describe, expect, test as it } from 'bun:test';
import type { ApduResponse } from '../types/apdu.types.ts';
import { ApduStatusError, createStatusError, hasMoreData, isSuccess, parseApduResponse } from './apdu.response.ts';

function response(sw1: number, sw2: number): ApduResponse {
  return { data: Buffer.alloc(0), sw1, sw2 };
}

describe('parseApduResponse', () => {
  it('splits data and status word', () => {
    const parsed = parseApduResponse(Buffer.from([1, 2, 0x90, 0x00]));
    expect(parsed.data).toEqual(Buffer.from([1, 2]));
    expect([parsed.sw1, parsed.sw2]).toEqual([0x90, 0x00]);
  });

  it('accepts a status-word-only response', () => {
    expect(parseApduResponse(Buffer.from([0x61, 0x10])).data.length).toBe(0);
  });

  it('throws on a response shorter than a status word', () => {
    expect(() => parseApduResponse(Buffer.from([0x90]))).toThrow('Truncated');
    expect(() => parseApduResponse(Buffer.alloc(0))).toThrow('Truncated');
  });
});

describe('status predicates', () => {
  it('isSuccess', () => {
    expect(isSuccess(response(0x90, 0x00))).toBe(true);
    expect(isSuccess(response(0x69, 0x82))).toBe(false);
  });

  it('hasMoreData', () => {
    expect(hasMoreData(response(0x61, 0x05))).toBe(true);
    expect(hasMoreData(response(0x90, 0x00))).toBe(false);
  });
});

describe('createStatusError', () => {
  it('formats the status word', () => {
    expect(createStatusError('SELECT', response(0x6a, 0x82)).message).toBe('SELECT failed (SW=6A82)');
  });

  it('reports remaining PIN tries on 63Cx', () => {
    expect(createStatusError('VERIFY', response(0x63, 0xc2)).message).toBe(
      'VERIFY failed (SW=63C2: wrong PIN, 2 tries left)',
    );
  });

  it('returns an ApduStatusError carrying the status word', () => {
    const error = createStatusError('GET DATA', response(0x6a, 0x88));
    expect(error).toBeInstanceOf(ApduStatusError);
    expect(error.statusWord).toBe(0x6a_88);
  });

  it('does not treat other 63xx statuses as a retry counter', () => {
    expect(createStatusError('VERIFY', response(0x63, 0x00)).message).toBe('VERIFY failed (SW=6300)');
  });
});
