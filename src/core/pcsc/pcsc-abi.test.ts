import { faker } from '@faker-js/faker';
import { expect, describe, test as it } from 'vitest';
import { fakeReaderNames } from '#src/testing/faker.ts';
import { PCSC_ABIS } from '#src/core/pcsc/pcsc.constants.ts';
import type { PcscAbi, FfiIntegerType } from '#src/core/pcsc/pcsc.types.ts';
import {
  readDword,
  selectAbi,
  readHandle,
  writeDword,
  integerWidth,
  toFfiInteger,
  toStatusCode,
  readEventState,
  parseReaderList,
  encodeReaderStates,
} from '#src/core/pcsc/pcsc-abi.ts';

/** Pointer of the pinned vectors: every byte differs, so a wrong byte order shows. */
const PINNED_POINTER = 0x1122334455667788n;

/** The pinned pointer as it sits in memory (little-endian). */
const PINNED_POINTER_HEX = '8877665544332211';

/**
 * The bytes of one `SCARD_READERSTATE` holding the pinned pointer and a state of `0x20`, as each platform's header
 * lays it out: pointer, `pvUserData`, `dwCurrentState`, then zeros up to the end of the struct.
 */
const PINNED_ENCODING: Readonly<Record<PcscAbi['platform'], string>> = {
  linux: `${PINNED_POINTER_HEX}${'00'.repeat(8)}2000000000000000${'00'.repeat(56)}`,
  darwin: `${PINNED_POINTER_HEX}${'00'.repeat(8)}20000000${'00'.repeat(41)}`,
  win32: `${PINNED_POINTER_HEX}${'00'.repeat(8)}20000000${'00'.repeat(44)}`,
};

/**
 * A random value that fits an integer type.
 *
 * @param {FfiIntegerType} type - An FFI integer type.
 *
 * @returns {bigint} A value inside the type's range.
 */
function fakeValueOf(type: FfiIntegerType): bigint {
  const bits = BigInt(integerWidth(type) * 8);
  return type.startsWith('u')
    ? faker.number.bigInt({ min: 0n, max: 2n ** bits - 1n })
    : faker.number.bigInt({ min: -(2n ** (bits - 1n)), max: 2n ** (bits - 1n) - 1n });
}

/**
 * Writes a value the way the C side would, at the type's width and signedness.
 *
 * @param {FfiIntegerType} type - An FFI integer type.
 * @param {bigint} value - A value inside the type's range.
 *
 * @returns {Buffer} The little-endian bytes.
 */
function encodeAs(type: FfiIntegerType, value: bigint): Buffer {
  const buffer = Buffer.alloc(integerWidth(type));
  if (type === 'int32') {
    buffer.writeInt32LE(Number(value));
  } else if (type === 'uint32') {
    buffer.writeUInt32LE(Number(value));
  } else if (type === 'int64') {
    buffer.writeBigInt64LE(value);
  } else {
    buffer.writeBigUInt64LE(value);
  }
  return buffer;
}

describe('selectAbi', () => {
  it.each(['linux', 'darwin', 'win32'] as const)('picks the %s row on x64 and arm64', (platform) => {
    expect(selectAbi(platform, 'x64')).toBe(PCSC_ABIS[platform]);
    expect(selectAbi(platform, 'arm64')).toBe(PCSC_ABIS[platform]);
  });

  it.each([
    ['freebsd', 'x64'],
    ['linux', 'ia32'],
    ['win32', 'arm'],
  ])('refuses %s on %s, naming both', (platform, arch) => {
    expect(() => selectAbi(platform, arch)).toThrow(platform);
    expect(() => selectAbi(platform, arch)).toThrow(arch);
  });
});

describe.each(Object.values(PCSC_ABIS))('the $platform layout', (abi) => {
  it('encodes each entry as the header lays it out', () => {
    const entries = [0, 1].map(() => ({
      namePointer: faker.number.bigInt({ min: 1n, max: 2n ** 64n - 1n }),
      currentState: faker.number.int({ min: 0, max: 0xff_ff }),
    }));
    const encoded = encodeReaderStates(abi, entries);
    const expected = Buffer.alloc(2 * abi.readerState.size);
    for (const [index, entry] of entries.entries()) {
      const start = index * abi.readerState.size;
      expected.writeBigUInt64LE(entry.namePointer, start);
      encodeAs(abi.dwordType, BigInt(entry.currentState)).copy(expected, start + abi.readerState.currentStateOffset);
    }
    expect(encoded.equals(expected)).toBe(true);
  });

  it('matches the pinned header vector', () => {
    const encoded = encodeReaderStates(abi, [{ namePointer: PINNED_POINTER, currentState: 0x20 }]);
    expect(encoded.toString('hex')).toBe(PINNED_ENCODING[abi.platform]);
  });

  it('decodes the event state of each entry', () => {
    const events = [0, 1, 2].map(() => faker.number.int({ min: 0, max: 0xff_ff_ff_ff }));
    const states = Buffer.alloc(events.length * abi.readerState.size);
    for (const [index, event] of events.entries()) {
      encodeAs(abi.dwordType, BigInt(event)).copy(
        states,
        index * abi.readerState.size + abi.readerState.eventStateOffset,
      );
    }
    expect(events.map((_event, index) => readEventState(abi, states, index))).toStrictEqual(events);
  });

  it('decodes the pinned event state', () => {
    const states = Buffer.alloc(abi.readerState.size);
    states.writeUInt8(0x22, abi.readerState.eventStateOffset);
    expect(readEventState(abi, states, 0)).toBe(0x22);
  });

  it('reads a DWORD at its width', () => {
    const value = faker.number.int({ min: 0, max: 0xff_ff_ff_ff });
    expect(readDword(abi, encodeAs(abi.dwordType, BigInt(value)))).toBe(value);
  });

  it('writes a DWORD at its width', () => {
    const value = faker.number.int({ min: 0, max: 0xff_ff_ff_ff });
    expect(writeDword(abi, value).equals(encodeAs(abi.dwordType, BigInt(value)))).toBe(true);
  });

  it('reads a handle at its width and signedness', () => {
    const value = fakeValueOf(abi.handleType);
    expect(readHandle(abi, encodeAs(abi.handleType, value))).toBe(value);
  });
});

describe('readHandle with an unsigned 32-bit handle type', () => {
  it('reads the handle unsigned', () => {
    const value = faker.number.int({ min: 0x80_00_00_00, max: 0xff_ff_ff_ff });
    const buffer = Buffer.alloc(4);
    buffer.writeUInt32LE(value);
    expect(readHandle({ ...PCSC_ABIS.darwin, handleType: 'uint32' }, buffer)).toBe(BigInt(value));
  });
});

describe('toStatusCode', () => {
  it('keeps the low 32 bits of a sign-extended 64-bit code', () => {
    expect(toStatusCode(-2146435069n)).toBe(0x80_10_00_03);
  });

  it('reads a negative 32-bit code as unsigned', () => {
    expect(toStatusCode(-2_146_435_069)).toBe(0x80_10_00_03);
  });

  it('keeps an unsigned code and zero as they are', () => {
    expect(toStatusCode(0x80_10_00_03)).toBe(0x80_10_00_03);
    expect(toStatusCode(0)).toBe(0);
  });
});

describe('integerWidth', () => {
  it.each([
    ['int32', 4],
    ['uint32', 4],
    ['int64', 8],
    ['uint64', 8],
  ] as const)('gives %s %d bytes', (type, width) => {
    expect(integerWidth(type)).toBe(width);
  });
});

describe('toFfiInteger', () => {
  it.each(['int32', 'uint32'] as const)('passes a %s as a number', (type) => {
    const value = faker.number.int({ min: 0, max: 0x7f_ff_ff_ff });
    expect(toFfiInteger(type, BigInt(value))).toBe(value);
  });

  it.each(['int64', 'uint64'] as const)('passes a %s as a bigint', (type) => {
    const value = faker.number.int({ min: 0, max: 0x7f_ff_ff_ff });
    expect(toFfiInteger(type, value)).toBe(BigInt(value));
  });
});

describe('parseReaderList', () => {
  it('splits a multi-string into reader names', () => {
    const names = fakeReaderNames(faker.number.int({ min: 1, max: 4 }));
    const text = `${names.join('\0')}\0\0`;
    const buffer = Buffer.concat([Buffer.from(text), Buffer.alloc(faker.number.int({ min: 0, max: 8 }), 0xff)]);
    expect(parseReaderList(buffer, Buffer.byteLength(text))).toStrictEqual(names);
  });

  it('returns no names for an empty list or a zero length', () => {
    expect(parseReaderList(Buffer.from('\0'), 1)).toStrictEqual([]);
    expect(parseReaderList(Buffer.alloc(0), 0)).toStrictEqual([]);
  });
});
