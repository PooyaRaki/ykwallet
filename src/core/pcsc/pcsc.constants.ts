import type { PcscAbi, PcscFunction, PcscPlatform } from '#src/core/pcsc/pcsc.types.ts';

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

// PC/SC status codes, flags and timings. The values are the same in pcsc-lite's `pcsclite.h`, macOS PCSC.framework
// and Windows `winscard.h`.

/** The call succeeded. */
export const SCARD_S_SUCCESS = 0;
/** The call was cancelled. */
export const SCARD_E_CANCELLED = 0x80_10_00_02;
/** The reader name is not known. */
export const SCARD_E_UNKNOWN_READER = 0x80_10_00_09;
/** The timeout expired with no change. */
export const SCARD_E_TIMEOUT = 0x80_10_00_0a;
/** Another application holds the card. */
export const SCARD_E_SHARING_VIOLATION = 0x80_10_00_0b;
/** The reader is gone. */
export const SCARD_E_READER_UNAVAILABLE = 0x80_10_00_17;
/** The PC/SC service is not running. */
export const SCARD_E_NO_SERVICE = 0x80_10_00_1d;
/** The PC/SC service stopped. */
export const SCARD_E_SERVICE_STOPPED = 0x80_10_00_1e;
/** No reader is plugged in. */
export const SCARD_E_NO_READERS_AVAILABLE = 0x80_10_00_2e;
/** The card was removed. */
export const SCARD_W_REMOVED_CARD = 0x80_10_00_69;
/** Access to the service was denied (polkit on Linux). */
export const SCARD_W_SECURITY_VIOLATION = 0x80_10_00_6a;

/** Context scope: the system's readers. */
export const SCARD_SCOPE_SYSTEM = 2;
/** Share mode: no other application may use the card. */
export const SCARD_SHARE_EXCLUSIVE = 1;
/** Protocol T=0. */
export const SCARD_PROTOCOL_T0 = 1;
/** Protocol T=1. */
export const SCARD_PROTOCOL_T1 = 2;
/** Disposition: leave the card as it is. */
export const SCARD_LEAVE_CARD = 0;
/** Disposition: reset the card. */
export const SCARD_RESET_CARD = 1;

/** Reader state: the caller does not know the state yet. */
export const SCARD_STATE_UNAWARE = 0;
/** Reader state: it differs from the one the caller passed. */
export const SCARD_STATE_CHANGED = 0x2;
/** Reader state: no card. */
export const SCARD_STATE_EMPTY = 0x10;
/** Reader state: a card is in the reader. */
export const SCARD_STATE_PRESENT = 0x20;
/** The bits of `dwEventState` that hold state flags; the bits above count events. */
export const SCARD_STATE_MASK = 0xff_ff;

/** The names of the status codes an error message can show, by code. */
export const SCARD_CODE_NAMES: ReadonlyMap<number, string> = new Map([
  [SCARD_E_CANCELLED, 'SCARD_E_CANCELLED'],
  [SCARD_E_UNKNOWN_READER, 'SCARD_E_UNKNOWN_READER'],
  [SCARD_E_TIMEOUT, 'SCARD_E_TIMEOUT'],
  [SCARD_E_SHARING_VIOLATION, 'SCARD_E_SHARING_VIOLATION'],
  [SCARD_E_READER_UNAVAILABLE, 'SCARD_E_READER_UNAVAILABLE'],
  [SCARD_E_NO_READERS_AVAILABLE, 'SCARD_E_NO_READERS_AVAILABLE'],
  [SCARD_W_REMOVED_CARD, 'SCARD_W_REMOVED_CARD'],
]);

/** The prefix of the warning Node prints when `node:ffi` loads. */
export const FFI_WARNING_PREFIX = 'FFI is an experimental feature';

/** The width of a PC/SC status code, in bits, whatever the width of `LONG`. */
export const STATUS_CODE_BITS = 32;

/** Bytes in a 32-bit integer. */
export const INT32_BYTES = 4;
/** Bytes in a 64-bit integer. */
export const INT64_BYTES = 8;
/** Hex digits in a status code shown as hex. */
export const STATUS_CODE_HEX_DIGITS = 8;

/** The longest command or response a worker message may carry, in bytes. */
export const MAX_APDU_BYTES = 65_536;
/** The largest reader state a status message may carry: the state flags, without the event counter. */
export const MAX_READER_STATE = 0xff_ff;

/** How long the worker sleeps between polls when no request wakes it, in milliseconds. */
export const POLL_INTERVAL_MS = 100;
/** The largest response a card transmit accepts, in bytes. */
export const MAX_RESPONSE_BYTES = 4096;
/** The largest reader list accepted from `SCardListReaders`, in bytes. */
export const MAX_READER_LIST_BYTES = 65_536;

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

/** The `SCARD_IO_REQUEST` symbols the libraries export, by protocol. */
export const PCI_SYMBOLS: ReadonlyMap<number, string> = new Map([
  [SCARD_PROTOCOL_T0, 'g_rgSCardT0Pci'],
  [SCARD_PROTOCOL_T1, 'g_rgSCardT1Pci'],
]);
