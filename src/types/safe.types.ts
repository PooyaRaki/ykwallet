import type { Hex } from 'viem';
import type { Transmit } from './apdu.types.ts';
import type { KdfParameters } from './card.types.ts';

/**
 * Receives progress notifications from the signing step.
 * Keeps user-facing output out of the signing logic.
 */
export interface SigningObserver {
  /** Called right before the card waits for a touch to confirm the signature. */
  readonly onAwaitingTouch: () => void;
}

/** What is about to be signed. Task 4 extends this with the decoded transaction. */
export interface SigningRequest {
  /** The 32-byte safeTxHash to sign. */
  readonly hash: Hex;
}

/** Inputs for signing a Safe transaction hash in an open, already checked card session. */
export interface SignSafeTxHashRequest {
  /** Sends APDUs to the connected card (OpenPGP already selected). */
  readonly transmit: Transmit;
  /** The 32-byte safeTxHash to sign. */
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
