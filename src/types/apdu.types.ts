/**
 * Sends a raw APDU to the card.
 *
 * @param apdu - Encoded command APDU.
 * @returns The raw response: data followed by the two status word bytes (SW1 SW2).
 */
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
