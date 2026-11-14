import { readByte } from '../utils/bytes.ts';
import { toPaddedHex } from '../utils/hex.ts';
import { ALLOWED_COMMANDS, CLA } from './apdu.constants.ts';
import type { AllowedCommand } from '../types/apdu.types.ts';

/** Offsets of the header bytes in an encoded command APDU. */
const HEADER_OFFSET = { CLA: 0, INS: 1, P1: 2, P2: 3, LC: 4 } as const;

/** Bytes before the command data of a short APDU with data: header and Lc. */
const DATA_OFFSET = HEADER_OFFSET.LC + 1;

/** Length of the Le byte that may follow the command data. */
const LE_LENGTH = 1;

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
 * Checks that the command data of a short APDU is exactly `expected`: Lc equals its length, the data follows, and at
 * most an Le byte comes after it.
 *
 * @param apdu - Encoded command APDU.
 * @param expected - The only data allowed.
 * @returns True if the data field is exactly `expected`.
 */
function hasExactData(apdu: Buffer, expected: readonly number[]): boolean {
  const dataEnd = DATA_OFFSET + expected.length;
  return (
    (apdu.length === dataEnd || apdu.length === dataEnd + LE_LENGTH) &&
    apdu.at(HEADER_OFFSET.LC) === expected.length &&
    apdu.subarray(DATA_OFFSET, dataEnd).equals(Buffer.from(expected))
  );
}

/**
 * Refuses any encoded command APDU that is not on the allowlist: the CLA must be `00`, the (INS, P1, P2) triple must
 * be listed, and where the entry fixes the command data (SELECT, READ PUBLIC KEY) the data must match exactly.
 *
 * @param apdu - Encoded command APDU about to be transmitted.
 * @throws If the APDU is not allowed; the message names the header, and says when only the command data is wrong.
 */
export function assertAllowedApdu(apdu: Buffer): void {
  const cla = readByte(apdu, HEADER_OFFSET.CLA);
  const ins = readByte(apdu, HEADER_OFFSET.INS);
  const p1 = readByte(apdu, HEADER_OFFSET.P1);
  const p2 = readByte(apdu, HEADER_OFFSET.P2);
  const header = `CLA=${formatByte(cla)} INS=${formatByte(ins)} P1=${formatByte(p1)} P2=${formatByte(p2)}`;
  const entry: AllowedCommand | undefined =
    cla === CLA
      ? ALLOWED_COMMANDS.find((allowed) => allowed.ins === ins && allowed.p1 === p1 && allowed.p2 === p2)
      : undefined;
  if (entry === undefined) {
    throw new Error(`APDU not allowed: ${header}`);
  }
  if (entry.data !== undefined && !hasExactData(apdu, entry.data)) {
    throw new Error(`APDU not allowed: ${header} (command data not allowed)`);
  }
}
