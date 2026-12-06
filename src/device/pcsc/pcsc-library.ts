import process from 'node:process';
import type * as Ffi from 'node:ffi';
import { PCSC_MESSAGES } from '#src/device/pcsc/pcsc.messages.ts';
import type { PcscBinding } from '#src/device/pcsc/pcsc-library.types.ts';
import type {
  PcscNative,
  PcscResult,
  ConnectedCard,
  ReaderStateQuery,
  ReaderStateUpdate,
} from '#src/device/pcsc/pcsc.types.ts';
import {
  readDword,
  readHandle,
  writeDword,
  integerWidth,
  toFfiInteger,
  toStatusCode,
  readEventState,
  parseReaderList,
  encodeReaderStates,
} from '#src/device/pcsc/pcsc-abi.ts';
import {
  SCARD_E_TIMEOUT,
  SCARD_S_SUCCESS,
  SCARD_PROTOCOL_T0,
  SCARD_PROTOCOL_T1,
  FFI_WARNING_PREFIX,
  SCARD_SCOPE_SYSTEM,
  SCARD_STATE_CHANGED,
  SCARD_STATE_UNAWARE,
  MAX_READER_LIST_BYTES,
  SCARD_E_NO_READERS_AVAILABLE,
} from '#src/device/pcsc/pcsc.constants.ts';

/** The `SCARD_IO_REQUEST` symbols the libraries export, by protocol. */
const PCI_SYMBOLS: ReadonlyMap<number, string> = new Map([
  [SCARD_PROTOCOL_T0, 'g_rgSCardT0Pci'],
  [SCARD_PROTOCOL_T1, 'g_rgSCardT1Pci'],
]);

/**
 * Tells whether a warning is the one Node prints when `node:ffi` loads.
 *
 * @param {string | Error} warning - The first argument of `process.emitWarning`.
 *
 * @returns {boolean} True for the FFI experimental warning only.
 */
function isFfiWarning(warning: string | Error): boolean {
  return (typeof warning === 'string' ? warning : warning.message).startsWith(FFI_WARNING_PREFIX);
}

/**
 * Builds the result of a call that returns a value on success.
 *
 * @param {number} code - The status code the call returned.
 * @param {() => T} read - Reads the value; called only on success.
 *
 * @returns {PcscResult<T>} The value, or the failing code.
 */
function resultOf<T>(code: number, read: () => T): PcscResult<T> {
  return code === SCARD_S_SUCCESS ? { ok: true, value: read() } : { ok: false, code };
}

/**
 * Converts a context or card handle for a call.
 *
 * @param {PcscBinding} binding - The loaded library.
 * @param {bigint} handle - The handle.
 *
 * @returns {number | bigint} The handle as the library's handle type takes it.
 */
function handleArgument(binding: PcscBinding, handle: bigint): number | bigint {
  return toFfiInteger(binding.abi.handleType, handle);
}

/**
 * Converts a `DWORD` for a call.
 *
 * @param {PcscBinding} binding - The loaded library.
 * @param {number} value - The value, from 0 to 2³² − 1.
 *
 * @returns {number | bigint} The value as the library's `DWORD` takes it.
 */
function dwordArgument(binding: PcscBinding, value: number): number | bigint {
  return toFfiInteger(binding.abi.dwordType, value);
}

/**
 * Binds `SCardEstablishContext` with the system scope.
 *
 * @param {PcscBinding} binding - The loaded library.
 *
 * @returns {PcscNative['establishContext']} The call.
 */
function bindEstablishContext(binding: PcscBinding): PcscNative['establishContext'] {
  const { abi } = binding;
  const call = binding.lib.getFunction(abi.functionNames.establishContext, {
    arguments: [abi.dwordType, 'pointer', 'pointer', 'buffer'],
    return: abi.longType,
  });
  return function establishContext(): PcscResult<bigint> {
    const out = Buffer.alloc(integerWidth(abi.handleType));
    const code = toStatusCode(call(dwordArgument(binding, SCARD_SCOPE_SYSTEM), 0n, 0n, out));
    return resultOf(code, () => readHandle(abi, out));
  };
}

/**
 * Binds `SCardReleaseContext`.
 *
 * @param {PcscBinding} binding - The loaded library.
 *
 * @returns {PcscNative['releaseContext']} The call.
 */
function bindReleaseContext(binding: PcscBinding): PcscNative['releaseContext'] {
  const { abi } = binding;
  const call = binding.lib.getFunction(abi.functionNames.releaseContext, {
    arguments: [abi.handleType],
    return: abi.longType,
  });
  return function releaseContext(context: bigint): number {
    return toStatusCode(call(handleArgument(binding, context)));
  };
}

/**
 * Binds `SCardListReaders` over every reader group.
 *
 * @param {PcscBinding} binding - The loaded library.
 *
 * @returns {PcscNative['listReaders']} The call.
 */
function bindListReaders(binding: PcscBinding): PcscNative['listReaders'] {
  const { abi } = binding;
  const call = binding.lib.getFunction(abi.functionNames.listReaders, {
    arguments: [abi.handleType, 'pointer', 'buffer', 'buffer'],
    return: abi.longType,
  });
  return function listReaders(context: bigint): PcscResult<string[]> {
    const list = Buffer.alloc(MAX_READER_LIST_BYTES);
    const length = writeDword(abi, MAX_READER_LIST_BYTES);
    const code = toStatusCode(call(handleArgument(binding, context), 0n, list, length));
    if (code === SCARD_E_NO_READERS_AVAILABLE) {
      return { ok: true, value: [] };
    }
    return resultOf(code, () => parseReaderList(list, readDword(abi, length)));
  };
}

/**
 * Binds `SCardGetStatusChange` with a timeout of 0, so it never waits.
 *
 * @param {PcscBinding} binding - The loaded library.
 *
 * @returns {PcscNative['getStatusChange']} The call.
 */
function bindGetStatusChange(binding: PcscBinding): PcscNative['getStatusChange'] {
  const { abi } = binding;
  const call = binding.lib.getFunction(abi.functionNames.getStatusChange, {
    arguments: [abi.handleType, abi.dwordType, 'buffer', abi.dwordType],
    return: abi.longType,
  });
  return function getStatusChange(
    context: bigint,
    readers: readonly ReaderStateQuery[],
  ): PcscResult<ReaderStateUpdate[]> {
    if (readers.length === 0) {
      return { ok: true, value: [] };
    }
    // Each name buffer stays referenced by `named` until the call returns: the states hold raw pointers into them.
    const named = readers.map((reader) => ({ reader, name: Buffer.from(`${reader.name}\0`) }));
    const states = encodeReaderStates(
      abi,
      named.map((entry) => ({
        namePointer: binding.getRawPointer(entry.name),
        currentState: entry.reader.currentState,
      })),
    );
    const code = toStatusCode(
      call(handleArgument(binding, context), dwordArgument(binding, 0), states, dwordArgument(binding, named.length)),
    );
    if (code === SCARD_E_TIMEOUT) {
      return { ok: true, value: [] };
    }
    return resultOf(code, () =>
      named
        .map((entry, index) => ({ entry, eventState: readEventState(abi, states, index) }))
        .filter(
          ({ entry, eventState }) =>
            (eventState & SCARD_STATE_CHANGED) !== 0 || entry.reader.currentState === SCARD_STATE_UNAWARE,
        )
        .map(({ entry, eventState }) => ({ name: entry.reader.name, eventState })),
    );
  };
}

/**
 * Binds `SCardConnect`, offering T=0 and T=1 as the addon did.
 *
 * @param {PcscBinding} binding - The loaded library.
 *
 * @returns {PcscNative['connect']} The call.
 */
function bindConnect(binding: PcscBinding): PcscNative['connect'] {
  const { abi } = binding;
  const call = binding.lib.getFunction(abi.functionNames.connect, {
    arguments: [abi.handleType, 'string', abi.dwordType, abi.dwordType, 'buffer', 'buffer'],
    return: abi.longType,
  });
  return function connect(context: bigint, reader: string, shareMode: number): PcscResult<ConnectedCard> {
    const cardOut = Buffer.alloc(integerWidth(abi.handleType));
    const protocolOut = writeDword(abi, 0);
    const protocols = dwordArgument(binding, SCARD_PROTOCOL_T0 | SCARD_PROTOCOL_T1);
    const code = toStatusCode(
      call(
        handleArgument(binding, context),
        reader,
        dwordArgument(binding, shareMode),
        protocols,
        cardOut,
        protocolOut,
      ),
    );
    return resultOf(code, () => ({ handle: readHandle(abi, cardOut), protocol: readDword(abi, protocolOut) }));
  };
}

/**
 * Binds `SCardTransmit` with the library's own protocol control structure for the card's protocol.
 *
 * @param {PcscBinding} binding - The loaded library.
 *
 * @returns {PcscNative['transmit']} The call; it zeroes its copy of the command on every path.
 * @throws {Error} If the library does not export the `SCARD_IO_REQUEST` symbols.
 */
function bindTransmit(binding: PcscBinding): PcscNative['transmit'] {
  const { abi } = binding;
  const call = binding.lib.getFunction(abi.functionNames.transmit, {
    arguments: [abi.handleType, 'pointer', 'buffer', abi.dwordType, 'pointer', 'buffer', 'buffer'],
    return: abi.longType,
  });
  const pci = new Map([...PCI_SYMBOLS].map(([protocol, symbol]) => [protocol, binding.lib.getSymbol(symbol)]));
  return function transmit(card: ConnectedCard, command: Uint8Array, responseLength: number): PcscResult<Uint8Array> {
    const send = Buffer.from(command);
    const response = Buffer.alloc(responseLength);
    const length = writeDword(abi, responseLength);
    try {
      const code = toStatusCode(
        call(
          handleArgument(binding, card.handle),
          pci.get(card.protocol) ?? 0n,
          send,
          dwordArgument(binding, send.length),
          0n,
          response,
          length,
        ),
      );
      return resultOf(code, () => Uint8Array.from(response.subarray(0, readDword(abi, length))));
    } finally {
      send.fill(0);
    }
  };
}

/**
 * Binds `SCardDisconnect`.
 *
 * @param {PcscBinding} binding - The loaded library.
 *
 * @returns {PcscNative['disconnect']} The call.
 */
function bindDisconnect(binding: PcscBinding): PcscNative['disconnect'] {
  const { abi } = binding;
  const call = binding.lib.getFunction(abi.functionNames.disconnect, {
    arguments: [abi.handleType, abi.dwordType],
    return: abi.longType,
  });
  return function disconnect(handle: bigint, disposition: number): number {
    return toStatusCode(call(handleArgument(binding, handle), dwordArgument(binding, disposition)));
  };
}

/**
 * Binds the PC/SC calls this tool makes on a loaded library.
 *
 * @param {PcscBinding} binding - The library, its platform's layout, and how to take a buffer's address.
 *
 * @returns {PcscNative} The bound calls, each blocking until the library returns.
 * @throws {Error} If the library lacks one of the functions or the `SCARD_IO_REQUEST` symbols.
 */
export function bindPcscNative(binding: PcscBinding): PcscNative {
  return {
    establishContext: bindEstablishContext(binding),
    releaseContext: bindReleaseContext(binding),
    listReaders: bindListReaders(binding),
    getStatusChange: bindGetStatusChange(binding),
    connect: bindConnect(binding),
    transmit: bindTransmit(binding),
    disconnect: bindDisconnect(binding),
  };
}

/**
 * Runs an action with the FFI experimental warning dropped; every other warning passes through. `process.emitWarning`
 * is restored afterwards, also when the action throws.
 *
 * @param {() => Promise<T>} action - The action, typically the import of `node:ffi`.
 *
 * @returns {Promise<T>} What the action resolves to.
 */
export async function withoutFfiWarning<T>(action: () => Promise<T>): Promise<T> {
  const original = process.emitWarning;
  process.emitWarning = function emitWarning(warning: string | Error, ...rest: unknown[]): void {
    if (!isFfiWarning(warning)) {
      Reflect.apply(original, process, [warning, ...rest]);
    }
  };
  try {
    return await action();
  } finally {
    process.emitWarning = original;
  }
}

/**
 * Imports `node:ffi` without printing its experimental warning.
 *
 * @returns {Promise<typeof Ffi>} The module.
 */
export function importFfiQuietly(): Promise<typeof Ffi> {
  return withoutFfiWarning(() => import('node:ffi'));
}

/**
 * Loads the system PC/SC library and binds the calls this tool makes.
 *
 * @param {PcscBinding['abi']} abi - The platform's layout, from `selectAbi`.
 *
 * @returns {Promise<PcscNative>} The bound calls, each blocking until the library returns.
 * @throws {Error} If the library cannot be loaded (the message says what to install), or lacks a function.
 */
export async function loadPcscNative(abi: PcscBinding['abi']): Promise<PcscNative> {
  const ffi = await importFfiQuietly();
  let lib: Ffi.DynamicLibrary;
  try {
    lib = new ffi.DynamicLibrary(abi.libraryPath);
  } catch (error) {
    throw new Error(PCSC_MESSAGES.libraryMissing(abi.platform), { cause: error });
  }
  return bindPcscNative({ abi, lib, getRawPointer: ffi.getRawPointer });
}
