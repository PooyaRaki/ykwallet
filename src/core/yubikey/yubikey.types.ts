import type { Hex } from 'viem';
import type { Transmit, AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import type { PromptIo, SessionGuard } from '#src/core/terminal/terminal.types.ts';
import type { CardInfo, KeyIdentity, FirmwareVersion } from '#src/core/card/card.types.ts';
import type { PcscReader, PcscFactory, PcscReaderStatus } from '#src/core/pcsc/pcsc-context.types.ts';

/** An open, exclusive connection to the smart card inside a YubiKey. */
export interface YubiKeyConnection {
  /** Name of the PC/SC reader the card sits in. */
  readonly readerName: string;
  /** Sends a raw APDU to the card. */
  readonly transmit: Transmit;
  /**
   * Disconnects with SCARD_RESET_CARD (dropping any PIN verification) and releases the PC/SC context.
   * Idempotent: later calls return the same promise.
   *
   * @returns A promise that settles once both are done; it rejects if the disconnect failed.
   */
  readonly close: () => Promise<void>;
}

/** How long to wait for readers. */
export interface ReaderTiming {
  /** How long to wait for the first matching reader with a card. */
  readonly timeoutMs: number;
  /** After the first card shows up, how long to keep collecting further readers. */
  readonly settleMs: number;
}

/** Outcome of probing one reader during discovery. */
export type ReaderProbeResult<T> =
  | {
      readonly readerName: string;
      readonly available: true;
      readonly value: T;
    }
  | {
      readonly readerName: string;
      readonly available: false;
      /** One-line reason the reader could not be used (busy, card error, …). */
      readonly reason: string;
    };

/** A YubiKey that was read during discovery; `address` is `undefined` when its signature slot is empty. */
export interface SelectableYubiKey {
  readonly available: true;
  readonly readerName: string;
  /** Card serial, 8 upper-case hex digits. */
  readonly serial: string;
  readonly firmwareVersion: FirmwareVersion;
  /** Address of the signature key, or `undefined` if the signature slot is empty. */
  readonly address: Hex | undefined;
}

/** A discovered YubiKey that can be used for signing: its signature slot holds a key. */
export type AvailableYubiKey = SelectableYubiKey & { readonly address: Hex };

/** A YubiKey found during discovery: a card that was read, or a reader that could not be used. */
export type DiscoveredYubiKey<K extends SelectableYubiKey = AvailableYubiKey> =
  | K
  | {
      readonly available: false;
      readonly readerName: string;
      /** One-line reason the reader could not be used. */
      readonly reason: string;
      /** `true` when the card was read but the caller's {@link CardCheck} refused it (the card policy). */
      readonly refused?: true;
    };

/**
 * Decides during discovery whether a card that was read may be offered at all.
 *
 * @param info - What the card reported.
 * @returns The one-line reason the card is refused, or `undefined` to offer it.
 */
export type CardCheck = (info: CardInfo) => string | undefined;

/** What to wait for. */
export interface ReaderWait {
  /** Which readers count. */
  readonly accept: (reader: PcscReader) => boolean;
  /** Timeout and settle delay. */
  readonly timing: ReaderTiming;
  /** Error message on timeout. */
  readonly notFoundMessage: string;
}

/** How to open a signing session. */
export interface SessionOptions extends SessionAccess {
  /** Creates the PC/SC context. */
  readonly createContext: PcscFactory;
  /** Reader chosen during discovery. */
  readonly readerName: string;
  /** Reader wait timings. */
  readonly timing: ReaderTiming;
}

/** What to do on the events of a watched reader. */
export interface ReaderEvents {
  /** A status change. */
  readonly onStatus: (reader: PcscReader, status: PcscReaderStatus) => void;
  /** The reader was unplugged. */
  readonly onEnd: (reader: PcscReader) => unknown;
  /** A PC/SC error on the reader. */
  readonly onError: (error: Error) => void;
}

/**
 * How the card policy treats firmware older than 5.7.0 (EUCLEAK): `refuse` it, refuse it naming the
 * `--i-accept-old-firmware` override (`overridable`), or `accept` it once the override was given.
 */
export type OldFirmwareRule = 'refuse' | 'overridable' | 'accept';

/** What the YubiKey module is built from: the way to reach PC/SC, and how long to wait for readers. */
export interface YubiKeyModuleDependencies {
  /** Creates the PC/SC context (the FFI worker in production, a fake in tests). */
  readonly createPcscContext: PcscFactory;
  /** Reader wait timings. */
  readonly timing: ReaderTiming;
}

/** How a command may use a card session: what it may send, and what guards the session. */
export interface SessionAccess {
  /** The only commands the session may send. */
  readonly allowlist: readonly AllowedCommand[];
  /** Installed for the lifetime of the session (signal handlers). */
  readonly guard: SessionGuard;
}

/** Work to run with the card in an open session. */
export type SessionWork<T> = (transmit: Transmit) => Promise<T>;

/** Work to run in a session whose card was checked to be the selected key. */
export type VerifiedSessionWork<T> = (transmit: Transmit, identity: KeyIdentity) => Promise<T>;

/** A hash to sign after the PIN prompt, with the touch notice, in a session whose card is verified. */
export interface PinSigningRequest {
  /** Sends APDUs to the connected card. */
  readonly transmit: Transmit;
  /** What the verified card reports: its PIN tries, KDF and address. */
  readonly identity: KeyIdentity;
  /** The 32-byte hash to sign. */
  readonly hash: Hex;
  /** The terminal for the PIN prompt and the stream for the notices. */
  readonly io: PromptIo;
}

/** The YubiKey module: finds, chooses and opens YubiKeys, bound once to its PC/SC dependencies. */
export interface YubiKeyModule {
  /** Discovers the connected YubiKeys and applies the card policy to each (see `discoverCompliantYubiKeys`). */
  readonly discoverCompliant: (oldFirmware: OldFirmwareRule) => Promise<DiscoveredYubiKey[]>;
  /** Discovers the connected YubiKeys for setup, empty slots included. */
  readonly discoverSetupCandidates: () => Promise<DiscoveredYubiKey<SelectableYubiKey>[]>;
  /** Chooses one key: the `signer` match, or the user's pick. */
  readonly select: <K extends SelectableYubiKey>(
    keys: readonly DiscoveredYubiKey<K>[],
    signer: Hex | undefined,
    io: PromptIo,
  ) => Promise<K>;
  /** Runs `work` in one exclusive session to the key, closed with a card reset. */
  readonly withSession: <T>(key: SelectableYubiKey, access: SessionAccess, work: SessionWork<T>) => Promise<T>;
  /** As `withSession`, after checking the card is still the selected key. */
  readonly withVerifiedSession: <T>(
    key: AvailableYubiKey,
    access: SessionAccess,
    work: VerifiedSessionWork<T>,
  ) => Promise<T>;
  /** Reads and verifies the user PIN, then signs the hash once the user touches the key. */
  readonly signWithPin: (request: PinSigningRequest) => Promise<Hex>;
}
