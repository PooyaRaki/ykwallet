import type { PcscAbi, PcscFunction, PcscPlatform } from '#src/device/pcsc/pcsc.types.ts';

/** The exported names on Linux and macOS. */
const PLAIN_NAMES: Readonly<Record<PcscFunction, string>> = {
  establishContext: 'SCardEstablishContext',
  releaseContext: 'SCardReleaseContext',
  listReaders: 'SCardListReaders',
  getStatusChange: 'SCardGetStatusChange',
  connect: 'SCardConnect',
  transmit: 'SCardTransmit',
  disconnect: 'SCardDisconnect',
};

/**
 * The PC/SC ABI of each 64-bit platform.
 *
 * - linux: pcsc-lite `wintypes.h` makes `DWORD` an `unsigned long` and `LONG` a `long` (8 bytes on LP64);
 *   `pcsclite.h` makes `SCARDCONTEXT` and `SCARDHANDLE` a `LONG`. `SCARD_READERSTATE` is naturally aligned:
 *   two pointers, three `DWORD`s, then `rgbAtr[MAX_ATR_SIZE = 33]`, padded from 73 to 80 bytes.
 * - darwin: the `__APPLE__` branch of `wintypes.h` makes `DWORD` a `uint32_t` and `LONG` an `int32_t`, so the
 *   handles are 4 bytes; `pcsclite.h` wraps `SCARD_READERSTATE` in `#pragma pack(1)`: 8 + 8 + 4 × 3 + 33 = 61 bytes.
 * - win32: `DWORD` and `LONG` are 4 bytes, `SCARDCONTEXT` and `SCARDHANDLE` are `ULONG_PTR` (8 bytes, `basetsd.h`),
 *   and `SCARD_READERSTATEA` in `winscard.h` ends in `rgbAtr[36]`: 8 + 8 + 4 × 3 + 36 = 64 bytes, already aligned.
 */
export const PCSC_ABIS: Readonly<Record<PcscPlatform, PcscAbi>> = {
  linux: {
    platform: 'linux',
    libraryPath: 'libpcsclite.so.1',
    dwordType: 'uint64',
    handleType: 'int64',
    longType: 'int64',
    readerState: {
      size: 80,
      currentStateOffset: 16,
      eventStateOffset: 24,
      atrLengthOffset: 32,
      atrOffset: 40,
      atrCapacity: 33,
    },
    functionNames: PLAIN_NAMES,
  },
  darwin: {
    platform: 'darwin',
    libraryPath: '/System/Library/Frameworks/PCSC.framework/PCSC',
    dwordType: 'uint32',
    handleType: 'int32',
    longType: 'int32',
    readerState: {
      size: 61,
      currentStateOffset: 16,
      eventStateOffset: 20,
      atrLengthOffset: 24,
      atrOffset: 28,
      atrCapacity: 33,
    },
    functionNames: PLAIN_NAMES,
  },
  win32: {
    platform: 'win32',
    libraryPath: 'winscard.dll',
    dwordType: 'uint32',
    handleType: 'uint64',
    longType: 'int32',
    readerState: {
      size: 64,
      currentStateOffset: 16,
      eventStateOffset: 20,
      atrLengthOffset: 24,
      atrOffset: 28,
      atrCapacity: 36,
    },
    functionNames: {
      ...PLAIN_NAMES,
      listReaders: 'SCardListReadersA',
      getStatusChange: 'SCardGetStatusChangeA',
      connect: 'SCardConnectA',
    },
  },
};

/** The CPU architectures with a PC/SC ABI in {@link PCSC_ABIS}. */
export const PCSC_ARCHITECTURES: readonly string[] = ['x64', 'arm64'];

/** Every PC/SC function this tool calls. */
export const PCSC_FUNCTIONS: readonly PcscFunction[] = [
  'establishContext',
  'releaseContext',
  'listReaders',
  'getStatusChange',
  'connect',
  'transmit',
  'disconnect',
];
