import { describe, expect, test as it } from 'bun:test';
import { assertAllowedApdu } from './apdu.allowlist.ts';

function hex(value: string): Buffer {
  return Buffer.from(value.replaceAll(' ', ''), 'hex');
}

describe('assertAllowedApdu', () => {
  it('accepts an allowed header with any body', () => {
    expect(() => assertAllowedApdu(hex('00 2A 9E 9A 02 AA BB 00'))).not.toThrow();
  });

  it('rejects an allowed triple under a non-zero CLA', () => {
    expect(() => assertAllowedApdu(hex('80 CA 00 4F 00'))).toThrow('CLA=80 INS=CA P1=00 P2=4F');
  });

  it('rejects a truncated header', () => {
    expect(() => assertAllowedApdu(hex('00 CA 00'))).toThrow('Truncated');
  });
});
