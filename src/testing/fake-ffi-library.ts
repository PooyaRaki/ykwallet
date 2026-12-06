import { faker } from '@faker-js/faker';
import { integerWidth } from '#src/device/pcsc/pcsc-abi.ts';
import { PCSC_FUNCTIONS } from '#src/device/pcsc/pcsc-abi.constants.ts';
import type { PcscAbi, PcscFunction, FfiIntegerType } from '#src/device/pcsc/pcsc.types.ts';
import type { FfiLibrary, FfiArgument, FfiFunction, FfiSignature } from '#src/device/pcsc/pcsc-library.types.ts';
import {
  SCARD_E_TIMEOUT,
  SCARD_S_SUCCESS,
  SCARD_PROTOCOL_T1,
  SCARD_STATE_EMPTY,
  SCARD_STATE_CHANGED,
  SCARD_STATE_PRESENT,
  SCARD_STATE_UNAWARE,
  SCARD_E_NO_READERS_AVAILABLE,
} from '#src/device/pcsc/pcsc.constants.ts';

/** The addresses the fake hands out for exported symbols. */
const SYMBOL_ADDRESSES: ReadonlyMap<string, bigint> = new Map([
  ['g_rgSCardT0Pci', 0x1000n],
  ['g_rgSCardT1Pci', 0x2000n],
]);

/** The NUL that ends a C string. */
const TRAILING_NUL = /\0$/u;

/**
 * Writes an integer at the width and signedness of a C type.
 *
 * @param {Buffer} buffer - The out-parameter.
 * @param {FfiIntegerType} type - The C type.
 * @param {bigint} value - A value that fits the type.
 * @param {number} [offset] - Where to write (default 0).
 */
function writeInteger(buffer: Buffer, type: FfiIntegerType, value: bigint, offset?: number): void {
  const at = offset ?? 0;
  if (type === 'int32') {
    buffer.writeInt32LE(Number(value), at);
  } else if (type === 'uint32') {
    buffer.writeUInt32LE(Number(value), at);
  } else if (type === 'int64') {
    buffer.writeBigInt64LE(value, at);
  } else {
    buffer.writeBigUInt64LE(value, at);
  }
}

/**
 * Reads an unsigned integer at the width of a C type.
 *
 * @param {Buffer} buffer - The buffer.
 * @param {FfiIntegerType} type - The C type.
 * @param {number} offset - Where to read.
 *
 * @returns {number} The value.
 */
function readInteger(buffer: Buffer, type: FfiIntegerType, offset: number): number {
  return integerWidth(type) === 4 ? buffer.readUInt32LE(offset) : Number(buffer.readBigUInt64LE(offset));
}

/**
 * Checks that an argument has the JavaScript type `node:ffi` takes for its C type.
 *
 * @param {FfiArgument} argument - The argument passed.
 * @param {string} type - Its declared `node:ffi` type.
 *
 * @returns {boolean} True when they match.
 */
function matches(argument: FfiArgument, type: string): boolean {
  if (type === 'buffer') {
    return Buffer.isBuffer(argument);
  }
  if (type === 'string') {
    return typeof argument === 'string';
  }
  if (type === 'pointer' || type.endsWith('64')) {
    return typeof argument === 'bigint';
  }
  return typeof argument === 'number';
}

/**
 * Narrows an argument the fake knows to be an integer.
 *
 * @param {FfiArgument | undefined} argument - The argument.
 *
 * @returns {bigint} The integer.
 * @throws {Error} If it is not one.
 */
function integerArgument(argument: FfiArgument | undefined): bigint {
  if (typeof argument !== 'number' && typeof argument !== 'bigint') {
    throw new Error('expected an integer argument');
  }
  return BigInt(argument);
}

/**
 * Narrows an argument the fake knows to be a buffer.
 *
 * @param {FfiArgument | undefined} argument - The argument.
 *
 * @returns {Buffer} The buffer.
 * @throws {Error} If it is not one.
 */
function bufferArgument(argument: FfiArgument | undefined): Buffer {
  if (!Buffer.isBuffer(argument)) {
    throw new Error('expected a buffer argument');
  }
  return argument;
}

/**
 * A fake PC/SC library that behaves like the C one for a given ABI: it checks every argument against the declared
 * signature, writes out-parameters in the ABI's layout, and returns `LONG` codes sign-extended to its width.
 */
export class FakeFfiLibrary implements FfiLibrary {
  /** The context handle `SCardEstablishContext` writes. */
  readonly context: bigint;
  /** The card handle `SCardConnect` writes. */
  readonly card: bigint;
  /** The reader names and share modes `SCardConnect` got. */
  readonly connects: { reader: string; shareMode: number; protocols: number }[] = [];
  /** The `SCardTransmit` calls: the PCI address and the send buffer as passed (to check it is zeroed later). */
  readonly transmits: { pci: bigint; send: Buffer; sent: Buffer; handle: bigint }[] = [];
  /** The `SCardDisconnect` calls. */
  readonly disconnects: { handle: bigint; disposition: number }[] = [];
  /** The handles `SCardReleaseContext` got. */
  readonly released: bigint[] = [];
  /** The timeouts `SCardGetStatusChange` got. */
  readonly timeouts: number[] = [];
  /** What the card answers. */
  reply: Buffer = Buffer.alloc(0);
  private readonly abi: PcscAbi;
  private readonly symbols: ReadonlyMap<string, bigint> = SYMBOL_ADDRESSES;
  private readonly states = new Map<string, number>();
  private readonly pointers = new Map<bigint, Buffer>();
  private readonly failures = new Map<PcscFunction, number>();

  /**
   * Creates a library with no reader plugged in.
   *
   * @param {PcscAbi} abi - The layout to behave like.
   */
  constructor(abi: PcscAbi) {
    this.abi = abi;
    const signed = abi.handleType.startsWith('int');
    const bits = BigInt(integerWidth(abi.handleType) * 8 - (signed ? 1 : 0));
    this.context = faker.number.bigInt({ min: 1n, max: 2n ** bits - 1n });
    this.card = faker.number.bigInt({ min: 1n, max: 2n ** bits - 1n });
  }

  /**
   * Gives a stable fake address for a buffer, so `SCardGetStatusChange` can read the reader names back.
   *
   * @param {Buffer} source - The buffer.
   *
   * @returns {bigint} Its fake address.
   */
  readonly getRawPointer = (source: Buffer): bigint => {
    const address = BigInt(this.pointers.size + 1) * 0x1_0000n;
    this.pointers.set(address, source);
    return address;
  };

  /**
   * Plugs in a reader.
   *
   * @param {string} name - The reader name.
   * @param {boolean} present - Whether a card is in it.
   */
  plugReader(name: string, present: boolean): void {
    this.states.set(name, present ? SCARD_STATE_PRESENT : SCARD_STATE_EMPTY);
  }

  /**
   * Makes the next call of a function return a code.
   *
   * @param {PcscFunction} call - The function.
   * @param {number} code - The status code, unsigned 32-bit.
   */
  failNext(call: PcscFunction, code: number): void {
    this.failures.set(call, code);
  }

  /**
   * Gives the address of an exported variable.
   *
   * @param {string} name - The symbol.
   *
   * @returns {bigint} Its fake address.
   * @throws {Error} For a symbol the library does not export.
   */
  getSymbol(name: string): bigint {
    const address = this.symbols.get(name);
    if (address === undefined) {
      throw new Error(`no symbol ${name}`);
    }
    return address;
  }

  /**
   * Wraps one exported function; every call checks its arguments against the signature.
   *
   * @param {string} name - The exported name.
   * @param {FfiSignature} signature - The declared C signature.
   *
   * @returns {FfiFunction} The function.
   * @throws {Error} For a name the ABI does not export, or a return type other than the ABI's `LONG`.
   */
  getFunction(name: string, signature: FfiSignature): FfiFunction {
    const call = PCSC_FUNCTIONS.find((key) => this.abi.functionNames[key] === name);
    if (call === undefined || signature.return !== this.abi.longType) {
      throw new Error(`unexpected function ${name}`);
    }
    return (...args: FfiArgument[]): number | bigint => {
      if (
        args.length !== signature.arguments.length ||
        args.some((arg, i) => !matches(arg, signature.arguments[i] ?? ''))
      ) {
        throw new Error(`${name}: arguments do not match the signature`);
      }
      const failure = this.failures.get(call);
      this.failures.delete(call);
      return this.toLong(failure ?? this.run(call, args));
    };
  }

  /**
   * Converts a status code to the `LONG` the C function returns.
   *
   * @param {number} code - The status code, unsigned 32-bit.
   *
   * @returns {number | bigint} The code sign-extended to the ABI's `LONG`.
   */
  private toLong(code: number): number | bigint {
    const signed = BigInt.asIntN(32, BigInt(code));
    return integerWidth(this.abi.longType) === 4 ? Number(signed) : signed;
  }

  /**
   * Runs one function.
   *
   * @param {PcscFunction} call - The function.
   * @param {FfiArgument[]} args - Its arguments, already checked.
   *
   * @returns {number} The status code.
   */
  private run(call: PcscFunction, args: FfiArgument[]): number {
    const handle = integerArgument(args[0]);
    switch (call) {
      case 'establishContext':
        writeInteger(bufferArgument(args[3]), this.abi.handleType, this.context);
        return SCARD_S_SUCCESS;
      case 'releaseContext':
        this.released.push(handle);
        return SCARD_S_SUCCESS;
      case 'listReaders':
        return this.listReaders(bufferArgument(args[2]), bufferArgument(args[3]));
      case 'getStatusChange':
        this.timeouts.push(Number(args[1]));
        return this.statusChange(bufferArgument(args[2]), Number(args[3]));
      case 'connect':
        this.connects.push({ reader: String(args[1]), shareMode: Number(args[2]), protocols: Number(args[3]) });
        writeInteger(bufferArgument(args[4]), this.abi.handleType, this.card);
        writeInteger(bufferArgument(args[5]), this.abi.dwordType, BigInt(SCARD_PROTOCOL_T1));
        return SCARD_S_SUCCESS;
      case 'transmit':
        return this.transmit(handle, args);
      default:
        this.disconnects.push({ handle, disposition: Number(args[1]) });
        return SCARD_S_SUCCESS;
    }
  }

  /**
   * Writes the reader multi-string and its length.
   *
   * @param {Buffer} list - The output buffer.
   * @param {Buffer} length - The in/out length `DWORD`.
   *
   * @returns {number} The status code.
   */
  private listReaders(list: Buffer, length: Buffer): number {
    if (this.states.size === 0) {
      return SCARD_E_NO_READERS_AVAILABLE;
    }
    const text = `${[...this.states.keys()].join('\0')}\0\0`;
    list.write(text);
    writeInteger(length, this.abi.dwordType, BigInt(Buffer.byteLength(text)));
    return SCARD_S_SUCCESS;
  }

  /**
   * Fills in the event state of each entry. A reader queried as unaware gets its state without `CHANGED`, as some
   * libraries do; a reader whose state differs gets it with `CHANGED`.
   *
   * @param {Buffer} states - The `SCARD_READERSTATE` array.
   * @param {number} count - How many entries it holds.
   *
   * @returns {number} `SCARD_E_TIMEOUT` when nothing changed, else success.
   */
  private statusChange(states: Buffer, count: number): number {
    const { size, currentStateOffset, eventStateOffset } = this.abi.readerState;
    let changed = false;
    for (let index = 0; index < count; index += 1) {
      const name =
        this.pointers
          .get(states.readBigUInt64LE(index * size))
          ?.toString()
          .replace(TRAILING_NUL, '') ?? '';
      const current = readInteger(states, this.abi.dwordType, index * size + currentStateOffset);
      const state = this.states.get(name) ?? SCARD_STATE_EMPTY;
      const differs = current !== SCARD_STATE_UNAWARE && state !== (current & ~SCARD_STATE_CHANGED);
      changed ||= differs || current === SCARD_STATE_UNAWARE;
      const event = differs ? state | SCARD_STATE_CHANGED : state;
      writeInteger(states, this.abi.dwordType, BigInt(event), index * size + eventStateOffset);
    }
    return changed ? SCARD_S_SUCCESS : SCARD_E_TIMEOUT;
  }

  /**
   * Records a transmit and writes {@link reply}.
   *
   * @param {bigint} handle - The card handle.
   * @param {FfiArgument[]} args - The arguments of `SCardTransmit`.
   *
   * @returns {number} The status code.
   */
  private transmit(handle: bigint, args: FfiArgument[]): number {
    const send = bufferArgument(args[2]);
    this.transmits.push({ pci: integerArgument(args[1]), send, sent: Buffer.from(send), handle });
    this.reply.copy(bufferArgument(args[5]));
    writeInteger(bufferArgument(args[6]), this.abi.dwordType, BigInt(this.reply.length));
    return SCARD_S_SUCCESS;
  }
}
