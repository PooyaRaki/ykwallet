/** Touch policy of the signature key, from the UIF data object (DO D6). */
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
  /** Remaining tries of the admin PIN, PW3 (PW status byte 6); 0 means the admin PIN is blocked. */
  readonly adminPinTriesLeft: number;
}
