import { readByte } from '#src/shared/encoding/bytes.ts';
import { toPaddedHex } from '#src/shared/encoding/hex.ts';
import { APDU_MESSAGES } from '#src/core/apdu/apdu.messages.ts';
import type { AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import { CLA, LE_LENGTH, DATA_OFFSET, HEADER_OFFSET } from '#src/core/apdu/apdu.constants.ts';

/**
 * Formats a byte as two upper-case hex digits.
 *
 * @param {number} value - The byte to format (0–255).
 *
 * @returns {string} The formatted byte, e.g. `0A`.
 */
function formatByte(value: number): string {
  return toPaddedHex(value, 1).toUpperCase();
}

/**
 * Checks that the command data of a short APDU is exactly `expected`: Lc equals its length, the data follows, and at
 * most an Le byte comes after it.
 *
 * @param {Buffer} apdu - The encoded command APDU.
 * @param {readonly number[]} expected - The only command data the allowlist entry accepts.
 *
 * @returns {boolean} `true` when the data field matches exactly.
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
 * be in `allowlist`, and where the entries fix the command data (SELECT, READ PUBLIC KEY, GENERATE) the data must match
 * one of them exactly.
 *
 * @param {Buffer} apdu - The encoded command APDU, checked before it is transmitted.
 * @param {readonly AllowedCommand[]} allowlist - The commands this session may send.
 *
 * @throws {Error} If the APDU is not allowed; the message names the header, and says when only the command data is wrong.
 */
export function assertAllowedApdu(apdu: Buffer, allowlist: readonly AllowedCommand[]): void {
  const cla = readByte(apdu, HEADER_OFFSET.CLA);
  const ins = readByte(apdu, HEADER_OFFSET.INS);
  const p1 = readByte(apdu, HEADER_OFFSET.P1);
  const p2 = readByte(apdu, HEADER_OFFSET.P2);
  const header = `CLA=${formatByte(cla)} INS=${formatByte(ins)} P1=${formatByte(p1)} P2=${formatByte(p2)}`;
  const entries: readonly AllowedCommand[] =
    cla === CLA ? allowlist.filter((allowed) => allowed.ins === ins && allowed.p1 === p1 && allowed.p2 === p2) : [];
  if (entries.length === 0) {
    throw new Error(APDU_MESSAGES.notAllowed(header));
  }
  if (entries.every((entry) => entry.data !== undefined && !hasExactData(apdu, entry.data))) {
    throw new Error(APDU_MESSAGES.dataNotAllowed(header));
  }
}
