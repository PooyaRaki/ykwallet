import type { Hex } from 'viem';
import type { Transmit } from './apdu.types.ts';

/**
 * Receives progress notifications from the signing flow.
 * Keeps user-facing output out of the signing logic.
 */
export interface SigningObserver {
  /**
   * Called once the signer address has been read from the card.
   *
   * @param signer - Address of the YubiKey's signature key.
   * @param hash - The safeTxHash about to be signed.
   */
  readonly onSignerResolved: (signer: Hex, hash: Hex) => void;
  /** Called right before the card waits for a touch to confirm the signature. */
  readonly onAwaitingTouch: () => void;
}

/** Inputs for signing a Safe transaction hash with a YubiKey. */
export interface SignSafeTxHashRequest {
  /** Sends APDUs to the connected card. */
  readonly transmit: Transmit;
  /** The 32-byte safeTxHash to sign. */
  readonly hash: Hex;
  /** OpenPGP user PIN (PW1). */
  readonly pin: string;
  /** Receives progress notifications. */
  readonly observer: SigningObserver;
}
