import { PCSC_MESSAGES } from '#src/device/pcsc/pcsc.messages.ts';
import { PCSC_ABIS, PCSC_ARCHITECTURES } from '#src/device/pcsc/pcsc-abi.constants.ts';
import type { PcscAbi, FfiIntegerType, ReaderStateEntry } from '#src/device/pcsc/pcsc.types.ts';
import { INT32_BYTES, INT64_BYTES, STATUS_CODE_BITS } from '#src/device/pcsc/pcsc.constants.ts';

/**
 * Writes an unsigned integer at the width of a type.
 *
 * @param {Buffer} buffer - The buffer to write into.
 * @param {FfiIntegerType} type - The C type of the field.
 * @param {number} value - An unsigned value that fits the type.
 * @param {number} offset - Where the field starts, in bytes.
 */
function writeUnsigned(buffer: Buffer, type: FfiIntegerType, value: number, offset: number): void {
  if (type.endsWith('32')) {
    buffer.writeUInt32LE(value, offset);
  } else {
    buffer.writeBigUInt64LE(BigInt(value), offset);
  }
}

/**
 * Reads an unsigned integer at the width of a type; a 64-bit value keeps only its low 32 bits.
 *
 * @param {Buffer} buffer - The buffer to read from.
 * @param {FfiIntegerType} type - The C type of the field.
 * @param {number} offset - Where the field starts, in bytes.
 *
 * @returns {number} The value, from 0 to 2³² − 1.
 */
function readUnsigned32(buffer: Buffer, type: FfiIntegerType, offset: number): number {
  return type.endsWith('32') ? buffer.readUInt32LE(offset) : toStatusCode(buffer.readBigUInt64LE(offset));
}

/**
 * Picks the PC/SC ABI of the running system.
 *
 * @param {string} platform - `process.platform`.
 * @param {string} arch - `process.arch`.
 *
 * @returns {PcscAbi} The matching row of {@link PCSC_ABIS}.
 * @throws {Error} If the platform or the CPU architecture is not supported.
 */
export function selectAbi(platform: string, arch: string): PcscAbi {
  if (PCSC_ARCHITECTURES.includes(arch) && (platform === 'linux' || platform === 'darwin' || platform === 'win32')) {
    return PCSC_ABIS[platform];
  }
  throw new Error(PCSC_MESSAGES.unsupportedPlatform(platform, arch));
}

/**
 * Builds the `SCARD_READERSTATE` array of a `SCardGetStatusChange` call.
 *
 * @param {PcscAbi} abi - The platform's layout.
 * @param {readonly ReaderStateEntry[]} entries - One entry per reader, in call order.
 *
 * @returns {Buffer} A new zero-filled buffer of `entries.length * abi.readerState.size` bytes, with each entry's name
 *   pointer and current state written; the C side fills in the rest.
 */
export function encodeReaderStates(abi: PcscAbi, entries: readonly ReaderStateEntry[]): Buffer {
  const { size, currentStateOffset } = abi.readerState;
  const states = Buffer.alloc(entries.length * size);
  entries.forEach((entry, index) => {
    states.writeBigUInt64LE(entry.namePointer, index * size);
    writeUnsigned(states, abi.dwordType, entry.currentState, index * size + currentStateOffset);
  });
  return states;
}

/**
 * Reads `dwEventState` of one entry of a `SCARD_READERSTATE` array after `SCardGetStatusChange` filled it.
 *
 * @param {PcscAbi} abi - The platform's layout.
 * @param {Buffer} states - The array {@link encodeReaderStates} built.
 * @param {number} index - The entry, from 0.
 *
 * @returns {number} Its event state, from 0 to 2³² − 1.
 */
export function readEventState(abi: PcscAbi, states: Buffer, index: number): number {
  const { size, eventStateOffset } = abi.readerState;
  return readUnsigned32(states, abi.dwordType, index * size + eventStateOffset);
}

/**
 * Reads a `DWORD` out-parameter.
 *
 * @param {PcscAbi} abi - The platform's layout.
 * @param {Buffer} buffer - The out-parameter, at least one `DWORD` long.
 *
 * @returns {number} The value; PC/SC never puts more than 32 bits in it.
 */
export function readDword(abi: PcscAbi, buffer: Buffer): number {
  return readUnsigned32(buffer, abi.dwordType, 0);
}

/**
 * Builds a `DWORD` in/out parameter.
 *
 * @param {PcscAbi} abi - The platform's layout.
 * @param {number} value - Its initial value, from 0 to 2³² − 1.
 *
 * @returns {Buffer} A new buffer one `DWORD` long.
 */
export function writeDword(abi: PcscAbi, value: number): Buffer {
  const buffer = Buffer.alloc(integerWidth(abi.dwordType));
  writeUnsigned(buffer, abi.dwordType, value, 0);
  return buffer;
}

/**
 * The size of an integer type.
 *
 * @param {FfiIntegerType} type - The C type.
 *
 * @returns {number} 4 or 8 bytes.
 */
export function integerWidth(type: FfiIntegerType): number {
  return type.endsWith('32') ? INT32_BYTES : INT64_BYTES;
}

/**
 * Converts an integer to what `node:ffi` takes for a type: a number for 32-bit types, a bigint for 64-bit ones.
 *
 * @param {FfiIntegerType} type - The C type of the argument.
 * @param {number | bigint} value - A value that fits the type.
 *
 * @returns {number | bigint} The value in the form `node:ffi` expects.
 */
export function toFfiInteger(type: FfiIntegerType, value: number | bigint): number | bigint {
  return type.endsWith('32') ? Number(value) : BigInt(value);
}

/**
 * Reads an `SCARDCONTEXT` or `SCARDHANDLE` out-parameter, with the signedness `node:ffi` expects back.
 *
 * @param {PcscAbi} abi - The platform's layout.
 * @param {Buffer} buffer - The out-parameter, at least one handle long.
 *
 * @returns {bigint} The handle.
 */
export function readHandle(abi: PcscAbi, buffer: Buffer): bigint {
  switch (abi.handleType) {
    case 'int32':
      return BigInt(buffer.readInt32LE(0));
    case 'uint32':
      return BigInt(buffer.readUInt32LE(0));
    case 'int64':
      return buffer.readBigInt64LE(0);
    default:
      return buffer.readBigUInt64LE(0);
  }
}

/**
 * Normalises a PC/SC return code: a `LONG` is 64-bit and sign-extended on Linux, 32-bit elsewhere.
 *
 * @param {number | bigint} raw - The value the function returned.
 *
 * @returns {number} Its low 32 bits, unsigned (e.g. `0x8010001D`).
 */
export function toStatusCode(raw: number | bigint): number {
  return Number(BigInt.asUintN(STATUS_CODE_BITS, BigInt(raw)));
}

/**
 * Splits the multi-string `SCardListReaders` returns: names separated by NUL, ended by an extra NUL.
 *
 * @param {Buffer} buffer - The buffer the call filled.
 * @param {number} length - The length it reported, in bytes, every NUL included.
 *
 * @returns {string[]} The reader names, in order; empty when there are none.
 */
export function parseReaderList(buffer: Buffer, length: number): string[] {
  return buffer
    .subarray(0, length)
    .toString('utf8')
    .split('\0')
    .filter((name) => name !== '');
}
