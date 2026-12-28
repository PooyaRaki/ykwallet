import { faker } from '@faker-js/faker';
import { fakeBytes } from '#src/testing/faker.ts';
import { hexBytes } from '#src/testing/hex-bytes.ts';
import { expect, describe, test as it } from 'vitest';
import type { AllowedCommand } from '#src/core/apdu/apdu.types.ts';
import { assertAllowedApdu } from '#src/core/apdu/apdu-allowlist.ts';
import {
  READ_COMMANDS,
  SIGN_COMMANDS,
  SETUP_COMMANDS,
  PIN_RESET_COMMANDS,
  CONFIG_KEY_COMMANDS,
  BITCOIN_SIGN_COMMANDS,
} from '#src/core/apdu/apdu.constants.ts';

describe('assertAllowedApdu', () => {
  it('accepts an allowed header with any body', () => {
    const body = fakeBytes(faker.number.int({ min: 1, max: 0xff }));
    const apdu = Buffer.concat([hexBytes('00 2A 9E 9A'), Buffer.from([body.length]), body, hexBytes('00')]);
    expect(() => assertAllowedApdu(apdu, SIGN_COMMANDS)).not.toThrow();
  });

  it('rejects an allowed triple under a non-zero CLA', () => {
    expect(() => assertAllowedApdu(hexBytes('80 CA 00 4F 00'), SIGN_COMMANDS)).toThrow('CLA=80 INS=CA P1=00 P2=4F');
  });

  it('rejects a truncated header', () => {
    expect(() => assertAllowedApdu(hexBytes('00 CA 00'), SIGN_COMMANDS)).toThrow('Truncated');
  });

  it.each([
    ['SELECT of the OpenPGP AID', '00 A4 04 00 06 D2 76 00 01 24 01'],
    ['SELECT of the OpenPGP AID with Le', '00 A4 04 00 06 D2 76 00 01 24 01 00'],
    ['READ PUBLIC KEY of the signature key', '00 47 81 00 02 B6 00 00'],
  ])('accepts %s', (_name, apdu) => {
    expect(() => assertAllowedApdu(hexBytes(apdu), SIGN_COMMANDS)).not.toThrow();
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
    expect(() => assertAllowedApdu(hexBytes(apdu), SIGN_COMMANDS)).toThrow(`${named} (command data not allowed)`);
  });
});

/**
 * Builds a command APDU for an allowlist entry: its header, then its fixed data or a random body.
 *
 * @param {AllowedCommand} entry - The allowlist entry.
 *
 * @returns {Buffer} A well-formed APDU the entry accepts.
 */
function apduFor(entry: AllowedCommand): Buffer {
  const header = Buffer.from([0x00, entry.ins, entry.p1, entry.p2]);
  const data = entry.data === undefined ? fakeBytes(faker.number.int({ min: 1, max: 0x20 })) : Buffer.from(entry.data);
  return Buffer.concat([header, Buffer.from([data.length]), data]);
}

/**
 * Tells whether an allowlist contains the same (INS, P1, P2) triple as `entry`.
 *
 * @param {readonly AllowedCommand[]} list - The allowlist to search.
 * @param {AllowedCommand} entry - The entry to look for.
 *
 * @returns {boolean} `true` when the triple is listed.
 */
function hasTriple(list: readonly AllowedCommand[], entry: AllowedCommand): boolean {
  return list.some((other) => other.ins === entry.ins && other.p1 === entry.p1 && other.p2 === entry.p2);
}

describe('per-session allowlists', () => {
  it.each(READ_COMMANDS.map((entry) => [`INS=${entry.ins} P2=${entry.p2}`, entry] as const))(
    'READ command %s is in the sign, bitcoin sign and setup lists',
    (_name, entry) => {
      expect(SIGN_COMMANDS).toContain(entry);
      expect(BITCOIN_SIGN_COMMANDS).toContain(entry);
      expect(SETUP_COMMANDS).toContain(entry);
    },
  );

  it.each(
    SETUP_COMMANDS.filter((entry) => !hasTriple(SIGN_COMMANDS, entry)).map(
      (entry) => [`INS=${entry.ins} P1=${entry.p1} P2=${entry.p2}`, entry] as const,
    ),
  )('sign refuses the setup-only command %s', (_name, entry) => {
    expect(() => assertAllowedApdu(apduFor(entry), SIGN_COMMANDS)).toThrow('APDU not allowed');
  });

  it('setup refuses PSO:CDS', () => {
    expect(() => assertAllowedApdu(hexBytes('00 2A 9E 9A'), SETUP_COMMANDS)).toThrow('APDU not allowed');
  });

  it.each([
    ['VERIFY PW1', '00 20 00 81'],
    ['TERMINATE DF', '00 E6 00 00'],
    ['ACTIVATE FILE', '00 44 00 00'],
  ])('setup allows %s, for the card reset', (_name, header) => {
    expect(() => assertAllowedApdu(hexBytes(header), SETUP_COMMANDS)).not.toThrow();
  });

  it.each([
    ['TERMINATE DF', '00 E6 00 00'],
    ['ACTIVATE FILE', '00 44 00 00'],
  ])('sign refuses %s', (_name, header) => {
    expect(() => assertAllowedApdu(hexBytes(header), SIGN_COMMANDS)).toThrow('APDU not allowed');
  });
});

describe('the allowlist that unblocks the user PIN', () => {
  it('adds only the admin PIN check and the new user PIN to the read-only list', () => {
    const added = PIN_RESET_COMMANDS.filter((entry) => !READ_COMMANDS.includes(entry));
    expect(added).toStrictEqual([
      { ins: 0x20, p1: 0x00, p2: 0x83 },
      { ins: 0x2c, p1: 0x02, p2: 0x81 },
    ]);
  });
});

describe('per-session allowlists for key generation', () => {
  it('setup allows GENERATE for the signature key', () => {
    expect(() => assertAllowedApdu(hexBytes('00 47 80 00 02 B6 00 00'), SETUP_COMMANDS)).not.toThrow();
  });

  it('setup allows GENERATE for the authentication key', () => {
    expect(() => assertAllowedApdu(hexBytes('00 47 80 00 02 A4 00 00'), SETUP_COMMANDS)).not.toThrow();
  });

  it('setup refuses GENERATE for the decryption key', () => {
    expect(() => assertAllowedApdu(hexBytes('00 47 80 00 02 B8 00 00'), SETUP_COMMANDS)).toThrow(
      'command data not allowed',
    );
  });

  it.each([
    ['attributes', 'C3'],
    ['fingerprint', 'C9'],
    ['generation time', 'D0'],
    ['touch policy', 'D8'],
  ])('setup allows PUT DATA of the authentication key %s', (_name, tag) => {
    expect(() => assertAllowedApdu(hexBytes(`00 DA 00 ${tag} 01 00`), SETUP_COMMANDS)).not.toThrow();
  });

  it('sign refuses GENERATE', () => {
    expect(() => assertAllowedApdu(hexBytes('00 47 80 00 02 B6 00 00'), SIGN_COMMANDS)).toThrow('APDU not allowed');
  });
});

describe('bitcoin sign allowlist', () => {
  it.each([
    ['VERIFY PW1 in mode 82', '00 20 00 82'],
    ['INTERNAL AUTHENTICATE', '00 88 00 00'],
    ['GET DATA of the authentication touch policy', '00 CA 00 D8 00'],
    ['READ PUBLIC KEY of the authentication key', '00 47 81 00 02 A4 00 00'],
  ])('allows %s', (_name, apdu) => {
    expect(() => assertAllowedApdu(hexBytes(apdu), BITCOIN_SIGN_COMMANDS)).not.toThrow();
  });

  it.each([
    ['PSO:CDS', '00 2A 9E 9A'],
    ['VERIFY PW1 for signing (81)', '00 20 00 81'],
    ['VERIFY PW3', '00 20 00 83'],
    ['PUT DATA', '00 DA 00 D8'],
    ['GENERATE', '00 47 80 00'],
  ])('refuses %s', (_name, header) => {
    expect(() => assertAllowedApdu(hexBytes(header), BITCOIN_SIGN_COMMANDS)).toThrow('APDU not allowed');
  });

  it('the read list allows the authentication public key read and refuses its generation', () => {
    expect(() => assertAllowedApdu(hexBytes('00 47 81 00 02 A4 00 00'), READ_COMMANDS)).not.toThrow();
    expect(() => assertAllowedApdu(hexBytes('00 47 80 00 02 A4 00 00'), READ_COMMANDS)).toThrow('APDU not allowed');
  });

  it.each(
    SETUP_COMMANDS.filter((entry) => !hasTriple(READ_COMMANDS, entry)).map(
      (entry) => [`INS=${entry.ins} P1=${entry.p1} P2=${entry.p2}`, entry] as const,
    ),
  )('bitcoin sign refuses the setup-only command %s', (_name, entry) => {
    expect(() => assertAllowedApdu(apduFor(entry), BITCOIN_SIGN_COMMANDS)).toThrow('APDU not allowed');
  });

  it.each([
    ['VERIFY PW1 in mode 82', '00 20 00 82'],
    ['INTERNAL AUTHENTICATE', '00 88 00 00'],
  ])('setup refuses %s: it cannot sign with the bitcoin key', (_name, header) => {
    expect(() => assertAllowedApdu(hexBytes(header), SETUP_COMMANDS)).toThrow('APDU not allowed');
  });

  it('sign refuses INTERNAL AUTHENTICATE', () => {
    expect(() => assertAllowedApdu(hexBytes('00 88 00 00'), SIGN_COMMANDS)).toThrow('APDU not allowed');
  });
});

describe('config key allowlist', () => {
  it.each([
    ['VERIFY PW1 in mode 82', '00 20 00 82'],
    ['GET DATA of DO 0103', '00 CA 01 03 00'],
    ['PUT DATA of DO 0103', '00 DA 01 03'],
  ])('the config key session allows %s', (_name, header) => {
    expect(() => assertAllowedApdu(hexBytes(header), CONFIG_KEY_COMMANDS)).not.toThrow();
  });

  it.each([
    ['PSO:CDS', '00 2A 9E 9A'],
    ['VERIFY PW1 for signing', '00 20 00 81'],
    ['PUT DATA of DO 0101', '00 DA 01 01'],
    ['PUT DATA of DO 0104', '00 DA 01 04'],
    ['VERIFY PW3', '00 20 00 83'],
  ])('the config key session refuses %s', (_name, header) => {
    expect(() => assertAllowedApdu(hexBytes(header), CONFIG_KEY_COMMANDS)).toThrow('APDU not allowed');
  });

  it.each([
    ['sign', SIGN_COMMANDS],
    ['setup', SETUP_COMMANDS],
    ['bitcoin sign', BITCOIN_SIGN_COMMANDS],
  ])('%s cannot touch DO 0103', (_name, allowlist) => {
    expect(() => assertAllowedApdu(hexBytes('00 CA 01 03 00'), allowlist)).toThrow('APDU not allowed');
    expect(() => assertAllowedApdu(hexBytes('00 DA 01 03'), allowlist)).toThrow('APDU not allowed');
  });
});
