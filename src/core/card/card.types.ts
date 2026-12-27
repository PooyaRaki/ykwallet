import type { Hex } from 'viem';
import type { Transmit } from '#src/core/apdu/apdu.types.ts';
import type { Version } from '#src/shared/version/version.types.ts';
import type { PwStatus, TouchPolicy, PinReference, KdfParameters } from '#src/core/openpgp/openpgp.types.ts';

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
  /** Touch policy of the authentication key (the Bitcoin key). */
  readonly authenticationTouchPolicy: TouchPolicy;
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

/** What tells a card from others whatever kind of key it holds: enough for a command that uses no key. */
export interface AnyKeyIdentity {
  /** Read-only card facts (serial, firmware, policy-relevant settings, KDF). */
  readonly info: CardInfo;
  /** The signature key's public key or, for a key that is not secp256k1, its fingerprint, in hex; `undefined` if empty. */
  readonly keyId: string | undefined;
}

/** What identifies the Bitcoin key on a card: its card info and the public key of its authentication slot. */
export interface BitcoinKeyIdentity {
  /** Read-only card facts (serial, firmware, policy-relevant settings, KDF). */
  readonly info: CardInfo;
  /** The authentication key's public key, 33 bytes compressed. */
  readonly publicKey: Buffer;
}

/** The Bitcoin key of a card, when it may be used, or why it may not. */
export type BitcoinKeyStatus =
  /** The authentication key's public key, 33 bytes compressed. */
  | { readonly available: true; readonly publicKey: Buffer }
  /** One line for the user: the slot is empty, holds another kind of key, or breaks the card policy. */
  | { readonly available: false; readonly reason: string };

/** The Ethereum key of a card, or why there is none. */
export type EthereumKeyStatus =
  /** Ethereum address derived from the signature key. */
  | { readonly available: true; readonly address: Hex }
  /** One line for the user: the slot is empty, or holds another kind of key. */
  | { readonly available: false; readonly reason: string };

/** What identifies both keys of a card, of which it has at least one. */
export interface AddressIdentity {
  /** Read-only card facts (serial, firmware, policy-relevant settings, KDF). */
  readonly info: CardInfo;
  readonly ethereumKey: EthereumKeyStatus;
  readonly bitcoinKey: BitcoinKeyStatus;
}

/** How unlocking a card asks for a PIN, the user PIN (PW1) or the admin PIN (PW3), again after each wrong one. */
export interface PinEntry {
  /** Which PIN is asked for: its tries are the ones counted down. */
  readonly reference: PinReference;
  /** Tries of that PIN the card reported before the first entry. */
  readonly triesLeft: number;
  /** The error once that PIN has no try left. */
  readonly blockedMessage: string;
  /**
   * Reads the PIN once.
   *
   * @param triesLeft - Tries the card has left now.
   * @returns The PIN bytes; ownership passes to `verifyTypedPin`, which zeroes them after VERIFY.
   */
  readonly readPin: (triesLeft: number) => Promise<Buffer>;
  /** Called after each PIN the card refuses, before it is asked again or the signing gives up. */
  readonly onWrongPin: () => void;
}

/** Inputs for signing digests with the authentication key in a checked card session whose user PIN is verified. */
export interface AuthenticationSigningRequest {
  /** Sends APDUs to the connected card (OpenPGP already selected). */
  readonly transmit: Transmit;
  /** The 32-byte digests to sign, in order; each takes one touch. */
  readonly digests: readonly Buffer[];
  /** The authentication key's public key (33 or 65 bytes); every signature must verify against it. */
  readonly publicKey: Buffer;
  /** Called right before the card waits for the touch of digest `index` (from 1) of `total`. */
  readonly onAwaitingTouch: (index: number, total: number) => void;
}

/** Inputs for signing a 32-byte hash in a checked card session whose user PIN is verified. */
export interface CardSigningRequest {
  /** Sends APDUs to the connected card (OpenPGP already selected). */
  readonly transmit: Transmit;
  /** The 32-byte hash to sign. */
  readonly hash: Hex;
  /** Address of the chosen key; the signature must recover to it. */
  readonly signer: Hex;
  /** Called right before the card waits for a touch to confirm the signature; keeps the output out of signing. */
  readonly onAwaitingTouch: () => void;
}

/**
 * How the card policy treats firmware older than 5.7.0 (EUCLEAK): `refuse` it, refuse it naming the
 * `--i-accept-old-firmware` override (`overridable`), or `accept` it once the override was given.
 */
export type OldFirmwareRule = 'refuse' | 'overridable' | 'accept';

/** What the authentication slot holds, read before setup replaces it. */
export type AuthenticationKey =
  | { readonly kind: 'empty' }
  /** A secp256k1 key: a Bitcoin key, uncompressed (65 bytes). */
  | { readonly kind: 'bitcoin'; readonly publicKey: Buffer }
  /** Any other key, such as an RSA or Ed25519 key kept for SSH or GPG. */
  | { readonly kind: 'other' };

/** What a new PIN of one kind must satisfy, and how it is prompted. */
export interface NewPinRules {
  /** Shortest accepted length in bytes. */
  readonly minLength: number;
  /** Longest accepted length in bytes. */
  readonly maxLength: number;
  /** The factory PIN, which is refused. */
  readonly defaultPin: string;
}
