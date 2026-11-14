import type { Hex } from 'viem';
import type { Transmit } from './apdu.types.ts';
import type { CardInfo, FirmwareVersion } from './card.types.ts';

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

/** The subset of a `@pokusew/pcsclite` card reader this tool uses. */
export interface PcscReader {
  /** Reader name, e.g. `Yubico YubiKey OTP+FIDO+CCID 00 00`. */
  readonly name: string;
  readonly SCARD_SHARE_EXCLUSIVE: number;
  readonly SCARD_STATE_PRESENT: number;
  readonly SCARD_RESET_CARD: number;
  readonly connect: (
    // biome-ignore lint/style/useNamingConvention: option name is defined by @pokusew/pcsclite.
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

/** The subset of a `@pokusew/pcsclite` context this tool uses. */
export interface PcscContext {
  readonly on: {
    (event: 'reader', listener: (reader: PcscReader) => void): unknown;
    (event: 'error', listener: (error: Error) => void): unknown;
  };
  readonly removeListener: (event: 'reader', listener: (reader: PcscReader) => void) => unknown;
  readonly close: () => void;
}

/** Creates a PC/SC context (the real one is `@pokusew/pcsclite`; tests inject fakes). */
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

/** A YubiKey found during discovery. */
export type DiscoveredYubiKey =
  | {
      readonly available: true;
      readonly readerName: string;
      /** Card serial, 8 upper-case hex digits. */
      readonly serial: string;
      readonly firmwareVersion: FirmwareVersion;
      /** Address of the signature key. */
      readonly address: Hex;
    }
  | {
      readonly available: false;
      readonly readerName: string;
      /** One-line reason the reader could not be used. */
      readonly reason: string;
    };

/** A discovered YubiKey that can be used for signing. */
export type AvailableYubiKey = Extract<DiscoveredYubiKey, { available: true }>;
