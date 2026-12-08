import type { Hex } from 'viem';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { Version } from '#src/shared/version/version.types.ts';
import type { PwStatus, TouchPolicy, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';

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
  /** Called right before the card waits for a touch to confirm the signature; keeps the output out of signing. */
  readonly onAwaitingTouch: () => void;
}

/**
 * How the card policy treats firmware older than 5.7.0 (EUCLEAK): `refuse` it, refuse it naming the
 * `--i-accept-old-firmware` override (`overridable`), or `accept` it once the override was given.
 */
export type OldFirmwareRule = 'refuse' | 'overridable' | 'accept';
