import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeByte, fakeBytes } from '#src/testing/faker.ts';
import type { ApduResponse } from '#src/core/apdu/apdu.types.ts';
import {
  isSuccess,
  hasMoreData,
  ApduStatusError,
  createStatusError,
  parseApduResponse,
} from '#src/core/apdu/apdu-response.ts';

/**
 * Builds a response with random data and the given status word.
 *
 * @param {number} sw1 - First status word byte.
 * @param {number} sw2 - Second status word byte.
 *
 * @returns {ApduResponse} The response.
 */
function response(sw1: number, sw2: number): ApduResponse {
  return { data: fakeBytes(faker.number.int({ min: 0, max: 16 })), sw1, sw2 };
}

/** A random command name for error messages. */
const command = faker.lorem.word().toUpperCase();

describe('parseApduResponse', () => {
  it('splits data and status word', () => {
    const data = fakeBytes(faker.number.int({ min: 1, max: 64 }));
    const [sw1, sw2] = [fakeByte(), fakeByte()];
    const parsed = parseApduResponse(Buffer.concat([data, Buffer.from([sw1, sw2])]));
    expect(parsed.data).toStrictEqual(data);
    expect([parsed.sw1, parsed.sw2]).toStrictEqual([sw1, sw2]);
  });

  it('accepts a status-word-only response', () => {
    expect(parseApduResponse(fakeBytes(2)).data).toHaveLength(0);
  });

  it('throws on a response shorter than a status word', () => {
    expect(() => parseApduResponse(fakeBytes(1))).toThrow('Truncated');
    expect(() => parseApduResponse(Buffer.alloc(0))).toThrow('Truncated');
  });
});

describe('status predicates', () => {
  it('isSuccess', () => {
    expect(isSuccess(response(0x90, 0x00))).toBe(true);
    expect(isSuccess(response(0x69, 0x82))).toBe(false);
  });

  it('hasMoreData', () => {
    expect(hasMoreData(response(0x61, fakeByte()))).toBe(true);
    expect(hasMoreData(response(0x90, 0x00))).toBe(false);
  });
});

describe('createStatusError', () => {
  it('formats the status word', () => {
    expect(createStatusError(command, response(0x6a, 0x82)).message).toBe(`${command} failed (SW=6A82)`);
  });

  it('reports remaining PIN tries on 63Cx', () => {
    const tries = faker.number.int({ min: 0, max: 0x0f });
    expect(createStatusError(command, response(0x63, 0xc0 | tries)).message).toBe(
      `${command} failed (SW=63C${tries.toString(16).toUpperCase()}: wrong PIN, ${tries} tries left)`,
    );
  });

  it('returns an ApduStatusError carrying the status word', () => {
    const error = createStatusError(command, response(0x6a, 0x88));
    expect(error).toBeInstanceOf(ApduStatusError);
    expect(error.statusWord).toBe(0x6a_88);
  });

  it('does not treat other 63xx statuses as a retry counter', () => {
    expect(createStatusError(command, response(0x63, 0x00)).message).toBe(`${command} failed (SW=6300)`);
  });
});
