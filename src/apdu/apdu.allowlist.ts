import { readByte } from '../utils/bytes.ts';
import { toPaddedHex } from '../utils/hex.ts';
import { ALLOWED_COMMAND_HEADERS, CLA } from './apdu.constants.ts';

/** Offsets of the header bytes in an encoded command APDU. */
const HEADER_OFFSET = { CLA: 0, INS: 1, P1: 2, P2: 3 } as const;

/**
 * Formats a byte as two upper-case hex digits.
 *
 * @param value - Byte value.
 * @returns The formatted byte, e.g. `0A`.
 */
function formatByte(value: number): string {
  return toPaddedHex(value, 1).toUpperCase();
}

/**
 * Refuses any encoded command APDU whose header is not on the allowlist.
 *
 * @param apdu - Encoded command APDU about to be transmitted.
 * @throws If the CLA is not `00` or the (INS, P1, P2) triple is not allowed; the message names the header.
 */
export function assertAllowedApdu(apdu: Buffer): void {
  const cla = readByte(apdu, HEADER_OFFSET.CLA);
  const ins = readByte(apdu, HEADER_OFFSET.INS);
  const p1 = readByte(apdu, HEADER_OFFSET.P1);
  const p2 = readByte(apdu, HEADER_OFFSET.P2);
  const isAllowed =
    cla === CLA &&
    ALLOWED_COMMAND_HEADERS.some(
      ([allowedIns, allowedP1, allowedP2]) => ins === allowedIns && p1 === allowedP1 && p2 === allowedP2,
    );
  if (!isAllowed) {
    throw new Error(
      `APDU not allowed: CLA=${formatByte(cla)} INS=${formatByte(ins)} P1=${formatByte(p1)} P2=${formatByte(p2)}`,
    );
  }
}
