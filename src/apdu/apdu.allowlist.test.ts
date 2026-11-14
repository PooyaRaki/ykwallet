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

  it.each([
    ['SELECT of the OpenPGP AID', '00 A4 04 00 06 D2 76 00 01 24 01'],
    ['SELECT of the OpenPGP AID with Le', '00 A4 04 00 06 D2 76 00 01 24 01 00'],
    ['READ PUBLIC KEY of the signature key', '00 47 81 00 02 B6 00 00'],
  ])('accepts %s', (_name, apdu) => {
    expect(() => assertAllowedApdu(hex(apdu))).not.toThrow();
  });

  it.each([
    ['SELECT of another AID', '00 A4 04 00 05 A0 00 00 03 08', 'INS=A4 P1=04 P2=00'],
    ['SELECT of a longer AID', '00 A4 04 00 07 D2 76 00 01 24 01 02', 'INS=A4 P1=04 P2=00'],
    ['SELECT without data', '00 A4 04 00', 'INS=A4 P1=04 P2=00'],
    ['SELECT with Le only', '00 A4 04 00 00', 'INS=A4 P1=04 P2=00'],
    ['READ PUBLIC KEY of the decryption key', '00 47 81 00 02 B8 00 00', 'INS=47 P1=81 P2=00'],
    ['READ PUBLIC KEY with a short Lc', '00 47 81 00 01 B6 00 00', 'INS=47 P1=81 P2=00'],
    ['READ PUBLIC KEY with a truncated body', '00 47 81 00 03 B6 00', 'INS=47 P1=81 P2=00'],
  ])('rejects %s', (_name, apdu, named) => {
    expect(() => assertAllowedApdu(hex(apdu))).toThrow(`${named} (command data not allowed)`);
  });
});
