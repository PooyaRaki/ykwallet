/** Sends a raw APDU to the card. */
export type Transmit = (apdu: Buffer) => Promise<Buffer>;

/** One allowlist entry: a command header, and optionally the only command data allowed with it. */
export interface AllowedCommand {
  readonly ins: number;
  readonly p1: number;
  readonly p2: number;
  /** When set, the command data field must be exactly these bytes (an Le byte may follow). */
  readonly data?: readonly number[];
}

/** A short-form (ISO 7816) APDU command. */
export interface ApduCommand {
  /** Instruction byte. */
  readonly ins: number;
  /** Parameter bytes P1 and P2. */
  readonly params: readonly [p1: number, p2: number];
  /** Command data field. */
  readonly data: Buffer;
  /** Human-readable name used in error messages. */
  readonly description: string;
  /** When true, an Le byte (0x00) is appended to request response data. */
  readonly expectResponse?: boolean;
  /** When true, the encoded APDU is zeroed after transmit (use for commands carrying the PIN or a PIN verifier). */
  readonly sensitive?: boolean;
}

/** A card response split into its data field and status word. */
export interface ApduResponse {
  /** Response data field (without the status word). */
  readonly data: Buffer;
  /** First status word byte. */
  readonly sw1: number;
  /** Second status word byte. */
  readonly sw2: number;
}

/** What an {@link ApduStatusError} is created with: the status word, and the error that caused it, if any. */
export interface ApduStatusErrorOptions extends ErrorOptions {
  /** The status word, SW1 ‖ SW2, as a 16-bit integer. */
  readonly statusWord: number;
}

/** A decoded BER-TLV length field. */
export interface BerLength {
  /** Number of bytes in the value. */
  readonly valueLength: number;
  /** Offset at which the value starts. */
  readonly valueOffset: number;
}

/** A decoded BER-TLV tag field. */
export interface BerTag {
  /** The tag bytes as one big-endian number, e.g. 0x5F52. */
  readonly tag: number;
  /** Offset at which the length field starts. */
  readonly lengthOffset: number;
}

/** A single decoded BER-TLV element. */
export interface TlvElement {
  /** The tag bytes as one big-endian number: 0x73 for a one-byte tag, 0x5F52 for a two-byte one. */
  readonly tag: number;
  /** Value bytes. */
  readonly value: Buffer;
  /** Offset just past the end of this element. */
  readonly endOffset: number;
}
