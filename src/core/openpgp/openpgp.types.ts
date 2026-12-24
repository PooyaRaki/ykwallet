/** Touch policy of a key slot, from its UIF data object (D6 for the signature key, D8 for authentication). */
export type TouchPolicy = 'off' | 'on' | 'fixed' | 'cached' | 'cached-fixed' | 'unknown';

/** Hash algorithm of the OpenPGP iterated-salted S2K. */
export type KdfHashAlgorithm = 'sha256' | 'sha512';

/** Which PIN a KDF applies to: the user PIN (PW1) or the admin PIN (PW3). */
export type PinReference = 'user' | 'admin';

/** PIN key derivation configured on the card (KDF-DO F9). */
export type KdfParameters =
  | {
      /** KDF is off: the PIN is sent to the card as is. */
      readonly kind: 'none';
    }
  | {
      /** OpenPGP iterated and salted S2K (RFC 4880 §3.7.1.3). */
      readonly kind: 'iterated-salted-s2k';
      /** Hash applied to the salted PIN. */
      readonly hashAlgorithm: KdfHashAlgorithm;
      /** Number of octets of `salt ‖ PIN` to hash. */
      readonly iterationCount: number;
      /** 8-byte salt for PW1. */
      readonly pw1Salt: Buffer;
      /** 8-byte salt for PW3 (the admin PIN), or `undefined` if the KDF-DO has none (tag 86). */
      readonly pw3Salt: Buffer | undefined;
    };

/** The KDF a setup writes to the card. */
export interface KdfDoSetup {
  /** The parameters, as `parseKdfDo` would read them back. */
  readonly kdf: KdfParameters;
  /** The TLV bytes to PUT DATA into DO F9. */
  readonly encoded: Buffer;
}

/** What this tool uses from the PW status bytes (DO C4). */
export interface PwStatus {
  /** True if one PIN verification allows several signatures (PW status byte 0 is 01). */
  readonly pinValidForMultipleSignatures: boolean;
  /** Remaining tries of the user PIN, PW1 (PW status byte 4); 0 means the PIN is blocked. */
  readonly pinTriesLeft: number;
  /** Remaining tries of the Resetting Code (PW status byte 5), which can set a new user PIN; 0 when there is none. */
  readonly resettingCodeTriesLeft: number;
  /** Remaining tries of the admin PIN, PW3 (PW status byte 6); 0 means the admin PIN is blocked. */
  readonly adminPinTriesLeft: number;
}

/** The OpenPGP key slots ykwallet uses: signature (the Ethereum key) and authentication (the Bitcoin key). */
export type KeySlot = 'signature' | 'authentication';

/** Where a key slot lives on the card: its control reference template and its data objects. */
export interface KeySlotTags {
  /** Control reference template naming the slot in GENERATE and key import (`B6 00`, `A4 00`). */
  readonly crt: Buffer;
  /** Data object of the slot's algorithm attributes. */
  readonly attributes: number;
  /** Data object of the slot's key fingerprint. */
  readonly fingerprint: number;
  /** Data object of the slot's key generation time. */
  readonly generationTime: number;
  /** Data object of the slot's user interaction flag (touch policy). */
  readonly uif: number;
  /** Offset of the slot's fingerprint inside DO C5 (signature, decryption, authentication). */
  readonly fingerprintOffset: number;
}
