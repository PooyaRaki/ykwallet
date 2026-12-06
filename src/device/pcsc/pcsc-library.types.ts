import type { ArgumentType } from 'node:ffi';
import type { PcscAbi, FfiIntegerType } from '#src/device/pcsc/pcsc.types.ts';

/** A value passed to a native function: an integer, a C string, or a buffer whose address is passed. */
export type FfiArgument = number | bigint | string | Buffer;

/** A native function as `node:ffi` wraps it; it returns the C `LONG` status code. */
export type FfiFunction = (...args: FfiArgument[]) => number | bigint;

/** The C signature of a PC/SC function. */
export interface FfiSignature {
  readonly arguments: readonly ArgumentType[];
  readonly return: FfiIntegerType;
}

/** The parts of a loaded `node:ffi` library the binding uses. */
export interface FfiLibrary {
  /** Wraps an exported function. */
  readonly getFunction: (name: string, signature: FfiSignature) => FfiFunction;
  /** Gives the address of an exported variable. */
  readonly getSymbol: (name: string) => bigint;
}

/** A loaded PC/SC library, with what it takes to call it. */
export interface PcscBinding {
  /** The platform's layout. */
  readonly abi: PcscAbi;
  /** The loaded library. */
  readonly lib: FfiLibrary;
  /** Gives the address of a buffer; the buffer must stay referenced while the address is in use. */
  readonly getRawPointer: (source: Buffer) => bigint;
}
