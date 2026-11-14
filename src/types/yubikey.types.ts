import type { Transmit } from './apdu.types.ts';

/** An open connection to the smart card inside a YubiKey. */
export interface YubiKeyConnection {
  /** Sends a raw APDU to the card. */
  readonly transmit: Transmit;
  /** Disconnects from the card and releases the PC/SC context. */
  readonly close: () => void;
}
