/** Touch policy of the signature key, from the UIF data object (DO D6). */
export type TouchPolicy = 'off' | 'on' | 'fixed' | 'cached' | 'cached-fixed' | 'unknown';

/** Yubico firmware version (major.minor.patch). */
export interface FirmwareVersion {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
}

/** Hash algorithm of the OpenPGP iterated-salted S2K. */
export type KdfHashAlgorithm = 'sha256' | 'sha512';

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
    };

/** What this tool uses from the PW status bytes (DO C4). */
export interface PwStatus {
  /** True if one PIN verification allows several signatures (PW status byte 0 is 01). */
  readonly pinValidForMultipleSignatures: boolean;
  /** Remaining tries of the user PIN, PW1 (PW status byte 4); 0 means the PIN is blocked. */
  readonly pinTriesLeft: number;
}

/** Read-only facts about an OpenPGP card, used for key selection and the card policy. */
export interface CardInfo {
  /** Card serial number from the AID, as 8 upper-case hex digits. */
  readonly serial: string;
  /** Firmware version reported by Yubico GET VERSION. */
  readonly firmwareVersion: FirmwareVersion;
  /** Touch policy of the signature key. */
  readonly signatureTouchPolicy: TouchPolicy;
  /** True if one PIN verification allows several signatures (PW status byte 0 is 01). */
  readonly pinValidForMultipleSignatures: boolean;
  /** Remaining tries of the user PIN, PW1 (PW status byte 4); 0 means the PIN is blocked. */
  readonly pinTriesLeft: number;
  /** PIN key derivation configured on the card. */
  readonly kdf: KdfParameters;
}
