import type { Hex } from 'viem';
import type { Version } from '#src/shared/version/version.types.ts';
import type { Transmit, AllowedCommand } from '#src/protocol/apdu/apdu.types.ts';
import type { PwStatus, TouchPolicy, KdfParameters } from '#src/protocol/openpgp/card.types.ts';

/** Yubico firmware version (major.minor.patch). */
export type FirmwareVersion = Version;

/** Read-only facts about a YubiKey OpenPGP card, used for key selection and the card policy. */
export interface CardInfo extends PwStatus {
  /** Card serial number from the AID, as 8 upper-case hex digits. */
  readonly serial: string;
  /** Firmware version reported by Yubico GET VERSION. */
  readonly firmwareVersion: FirmwareVersion;
  /** Touch policy of the signature key. */
  readonly signatureTouchPolicy: TouchPolicy;
  /** PIN key derivation configured on the card. */
  readonly kdf: KdfParameters;
}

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

/**
 * Installed right after a session opens and released once it is closed (e.g. signal handlers).
 *
 * @param close - Closes the session (idempotent).
 * @returns A function that uninstalls the guard.
 */
export type SessionGuard = (close: () => Promise<void>) => () => void;

/** Status reported by a PC/SC reader. */
export interface PcscReaderStatus {
  /** SCARD_STATE_* bit flags. */
  readonly state: number;
}

/** A PC/SC card reader, as the PC/SC worker adapter (`src/device/pcsc/`) exposes it. */
export interface PcscReader {
  /** Reader name, e.g. `Yubico YubiKey OTP+FIDO+CCID 00 00`. */
  readonly name: string;
  readonly SCARD_SHARE_EXCLUSIVE: number;
  readonly SCARD_STATE_PRESENT: number;
  readonly SCARD_RESET_CARD: number;
  readonly connect: (
    options: { share_mode: number },
    callback: (error: Error | null, protocol: number) => void,
  ) => void;
  readonly disconnect: (disposition: number, callback: (error: Error | null) => void) => void;
  readonly transmit: (
    data: Buffer,
    responseLength: number,
    protocol: number,
    callback: (error: Error | null, data: Buffer) => void,
  ) => void;
  /** Stops watching the reader's status; until then its watcher keeps the process alive. */
  readonly close: () => void;
  readonly on: {
    (event: 'status', listener: (status: PcscReaderStatus) => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
    (event: 'end', listener: () => void): unknown;
  };
  readonly removeListener: {
    (event: 'status', listener: (status: PcscReaderStatus) => void): unknown;
    (event: 'end', listener: () => void): unknown;
  };
}

/** A PC/SC context, as the PC/SC worker adapter (`src/device/pcsc/`) exposes it. */
export interface PcscContext {
  readonly on: {
    (event: 'reader', listener: (reader: PcscReader) => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
  };
  readonly removeListener: (event: 'reader', listener: (reader: PcscReader) => void) => unknown;
  /** The readers announced and not unplugged since, by name; each one watches its status until closed. */
  readonly readers: Readonly<Record<string, PcscReader>>;
  /** Stops watching for readers; the readers keep watching their status until each is closed. */
  readonly close: () => void;
}

/** Creates a PC/SC context (the real one is `createFfiPcscContext`; tests inject fakes). */
export type PcscFactory = () => PcscContext;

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

/** What identifies the signing key on a card: its card info and the address of its signature key. */
export interface KeyIdentity {
  /** Read-only card facts (serial, firmware, policy-relevant settings, KDF). */
  readonly info: CardInfo;
  /** Ethereum address derived from the signature key. */
  readonly address: Hex;
}

/** What setup lists for a card: its identity, and the signer address if the signature slot holds a key. */
export interface SlotIdentity {
  /** Read-only card facts (serial, firmware, policy-relevant settings, KDF). */
  readonly info: CardInfo;
  /** Ethereum address derived from the signature key, or `undefined` if the signature slot is empty. */
  readonly address: Hex | undefined;
}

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
export interface SessionOptions {
  /** Creates the PC/SC context. */
  readonly createContext: PcscFactory;
  /** Reader chosen during discovery. */
  readonly readerName: string;
  /** Reader wait timings. */
  readonly timing: ReaderTiming;
  /** The only commands the session may send. */
  readonly allowlist: readonly AllowedCommand[];
  /** Installed for the lifetime of the session (signal handlers). */
  readonly guard: SessionGuard;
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
