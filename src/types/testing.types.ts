import type { Transmit } from '#src/types/apdu.types.ts';
import type { FakeTerminal } from '#src/testing/fake-terminal.ts';
import type { FakeContext } from '#src/testing/fake-context.ts';
import type { FakeSignals } from '#src/testing/fake-signals.ts';
import type { Address, Hex } from 'viem';

/** The transaction JSON, as JSON values. */
export type TransactionJson = Record<string, unknown>;

/** An inner MultiSend transaction, as packed by the test fixtures. */
export interface PackableTransaction {
  readonly operation: number;
  readonly to: Address;
  readonly value: bigint;
  readonly data: Hex;
}

/** Settings of a fake card. */
export interface FakeCardOptions {
  /** The 32-byte private key; random by default. */
  readonly privateKey?: Buffer;
  /** Serial, 8 upper-case hex digits; random by default. */
  readonly serial?: string;
  /** Firmware version bytes (GET VERSION response), hex. */
  readonly firmware?: string;
  /** UIF (touch policy) response, hex. */
  readonly uif?: string;
  /** PW status response, hex. */
  readonly pwStatus?: string;
  /** The 20-byte signature key fingerprint (first part of DO C5); random by default, all zero means an empty slot. */
  readonly fingerprint?: Buffer;
  /** Remaining admin PIN tries in the default PW status; 3 by default. */
  readonly adminPinTries?: number;
  /** VERIFY response, hex. */
  readonly verifyResponse?: string;
  /** Awaited before answering PSO:CDS (simulates the touch wait); a rejection fails the command. */
  readonly beforeSign?: () => Promise<void>;
}

/** A fake OpenPGP card. */
export interface FakeCard {
  readonly transmit: Transmit;
  /** APDU headers (CLA INS P1 P2, upper-case hex) received, in order. */
  readonly headers: string[];
  /** The data field of every VERIFY APDU, copied at the time it was received. */
  readonly verifiedPins: Buffer[];
  /** Address of the card's signature key. */
  readonly address: Hex;
  /** Serial the card reports. */
  readonly serial: string;
}

/** Behaviour of a fake reader. */
export interface FakeReaderOptions {
  /** Card behind the reader. */
  readonly card?: FakeCard;
  /** Error returned by connect (e.g. a sharing violation). */
  readonly connectError?: Error;
  /** Error returned by disconnect. */
  readonly disconnectError?: Error;
}

/** Result of one CLI run. */
export interface Run {
  readonly exitCode: number;
  readonly stdout: string;
  readonly stderr: string;
  readonly terminal: FakeTerminal;
  readonly contexts: FakeContext[];
  readonly signals: FakeSignals;
}

/** Fakes a test wants to control itself. */
export interface RunFakes {
  readonly signals?: FakeSignals;
  readonly terminal?: FakeTerminal;
}

/** Records the APDUs passed to transmit: the live buffer and a copy taken at transmit time. */
export interface Recorded {
  readonly transmit: Transmit;
  readonly live: Buffer[];
  readonly copies: Buffer[];
}
