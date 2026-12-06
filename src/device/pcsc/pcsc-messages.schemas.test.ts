import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeBytes, fakeReaderName } from '#src/testing/faker.ts';
import { MAX_APDU_BYTES } from '#src/device/pcsc/pcsc.constants.ts';
import { pcscRequestSchema, pcscWorkerMessageSchema } from '#src/device/pcsc/pcsc-messages.schemas.ts';

/**
 * A random request id.
 *
 * @returns {number} A positive integer.
 */
function fakeId(): number {
  return faker.number.int({ min: 1, max: Number.MAX_SAFE_INTEGER });
}

/**
 * Random bytes in a fresh `ArrayBuffer`, as a transferred message carries them.
 *
 * @param {number} length - How many bytes.
 *
 * @returns {ArrayBuffer} The bytes.
 */
function fakeArrayBuffer(length: number): ArrayBuffer {
  return Uint8Array.from(fakeBytes(length)).buffer;
}

describe('pcscRequestSchema', () => {
  it.each([
    { type: 'connect', id: fakeId(), reader: fakeReaderName(), shareMode: faker.number.int({ max: 3 }) },
    {
      type: 'transmit',
      id: fakeId(),
      reader: fakeReaderName(),
      command: fakeArrayBuffer(faker.number.int({ min: 4, max: 300 })),
      responseLength: faker.number.int({ min: 2, max: 65_538 }),
    },
    { type: 'disconnect', id: fakeId(), reader: fakeReaderName(), disposition: faker.number.int({ max: 3 }) },
    { type: 'unwatch', reader: fakeReaderName() },
    { type: 'shutdown' },
  ])('accepts a well-formed request (%#)', (request) => {
    expect(pcscRequestSchema.parse(request)).toEqual(request);
  });

  it.each([0, -1, Number.NaN, 1.5])('refuses the id %d', (id) => {
    expect(pcscRequestSchema.safeParse({ type: 'connect', id, reader: fakeReaderName(), shareMode: 1 }).success).toBe(
      false,
    );
  });

  it('refuses an unknown type and a missing id', () => {
    expect(pcscRequestSchema.safeParse({ type: faker.lorem.word() }).success).toBe(false);
    expect(pcscRequestSchema.safeParse({ type: 'connect', reader: fakeReaderName(), shareMode: 1 }).success).toBe(
      false,
    );
  });

  it('refuses a command longer than the longest APDU', () => {
    const request = {
      type: 'transmit',
      id: fakeId(),
      reader: fakeReaderName(),
      command: new ArrayBuffer(MAX_APDU_BYTES + 1),
      responseLength: 2,
    };
    expect(pcscRequestSchema.safeParse(request).success).toBe(false);
  });

  it('refuses a command that is not an ArrayBuffer', () => {
    const request = { type: 'transmit', id: fakeId(), reader: fakeReaderName(), command: [1], responseLength: 2 };
    expect(pcscRequestSchema.safeParse(request).success).toBe(false);
  });
});

describe('pcscWorkerMessageSchema', () => {
  it.each([
    { type: 'reader', name: fakeReaderName() },
    { type: 'status', reader: fakeReaderName(), state: faker.number.int({ max: 0xff_ff }) },
    { type: 'end', reader: fakeReaderName() },
    { type: 'error', reader: fakeReaderName(), message: faker.lorem.sentence() },
    { type: 'error', message: faker.lorem.sentence() },
    { type: 'connected', id: fakeId(), protocol: faker.helpers.arrayElement([1, 2]) },
    { type: 'transmitted', id: fakeId(), response: fakeArrayBuffer(faker.number.int({ min: 2, max: 300 })) },
    { type: 'disconnected', id: fakeId() },
    { type: 'failed', id: fakeId(), message: faker.lorem.sentence() },
  ])('accepts a well-formed message (%#)', (message) => {
    expect(pcscWorkerMessageSchema.parse(message)).toEqual(message);
  });

  it('refuses a response that is a string', () => {
    const message = { type: 'transmitted', id: fakeId(), response: faker.string.hexadecimal() };
    expect(pcscWorkerMessageSchema.safeParse(message).success).toBe(false);
  });

  it('refuses a state above 16 bits', () => {
    const message = { type: 'status', reader: fakeReaderName(), state: 0x1_00_00 };
    expect(pcscWorkerMessageSchema.safeParse(message).success).toBe(false);
  });

  it('refuses a message without a type', () => {
    expect(pcscWorkerMessageSchema.safeParse({ id: fakeId() }).success).toBe(false);
    expect(pcscWorkerMessageSchema.safeParse(faker.lorem.word()).success).toBe(false);
  });
});
