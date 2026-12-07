import type { Hex } from 'viem';
import type { Transmit } from '#src/protocol/apdu/apdu.types.ts';
import type { KdfParameters } from '#src/protocol/openpgp/card.types.ts';
import type { PcscFactory, ReaderTiming } from '#src/device/yubikey.types.ts';
import type { TextOutput, TerminalInput, ProcessSignals } from '#src/terminal/terminal.types.ts';

/** Everything the commands need from the outside world. */
export interface CliDependencies {
  /** Command-line arguments after the script name. */
  readonly args: readonly string[];
  /** Interactive terminal input (key choice, confirmation, PIN); held in raw mode for the whole command. */
  readonly terminal: TerminalInput;
  /** Prompts, progress, warnings and errors. */
  readonly stderr: TextOutput;
  /** Only the command's result (the signature, the address). */
  readonly stdout: TextOutput;
  /** Signal handling, so a signal during the card session still resets the card. */
  readonly signals: ProcessSignals;
  /** Creates the PC/SC context. */
  readonly createPcscContext: PcscFactory;
  /** Reader wait timings (defaults to the production values). */
  readonly timing?: ReaderTiming;
}

/**
 * How the card policy treats firmware older than 5.7.0 (EUCLEAK): `refuse` it, refuse it naming the
 * `--i-accept-old-firmware` override (`overridable`), or `accept` it once the override was given.
 */
export type OldFirmwareRule = 'refuse' | 'overridable' | 'accept';

/**
 * Receives progress notifications from the signing step.
 * Keeps user-facing output out of the signing logic.
 */
export interface SigningObserver {
  /** Called right before the card waits for a touch to confirm the signature. */
  readonly onAwaitingTouch: () => void;
}

/** Inputs for signing a 32-byte hash in an open, already checked card session. */
export interface CardSigningRequest {
  /** Sends APDUs to the connected card (OpenPGP already selected). */
  readonly transmit: Transmit;
  /** The 32-byte hash to sign. */
  readonly hash: Hex;
  /** Address of the chosen key; the signature must recover to it. */
  readonly signer: Hex;
  /** KDF configured on the card. */
  readonly kdf: KdfParameters;
  /**
   * Reads the user PIN (PW1).
   *
   * @returns The PIN bytes; ownership passes to the signer, which zeroes them after VERIFY.
   */
  readonly readPin: () => Promise<Buffer>;
  /** Receives progress notifications. */
  readonly observer: SigningObserver;
}
