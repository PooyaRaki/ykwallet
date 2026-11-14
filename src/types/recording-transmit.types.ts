import type { Transmit } from '#src/types/apdu.types.ts';

/** Records the APDUs passed to transmit: the live buffer and a copy taken at transmit time. */
export interface Recorded {
  readonly transmit: Transmit;
  readonly live: Buffer[];
  readonly copies: Buffer[];
}
