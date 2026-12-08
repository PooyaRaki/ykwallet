import { expect, describe, test as it } from 'vitest';
import { transactionJson } from '#src/testing/safe-tx-fixture.ts';
import type { SafeTxFixture } from '#src/testing/testing.types.ts';
import { parseCliArguments } from '#src/modules/sign/sign.command.ts';
import { fakeAddress, fakeSafeTxFixture } from '#src/testing/faker.ts';

const fixture: SafeTxFixture = fakeSafeTxFixture();

const json = JSON.stringify(transactionJson(fixture));
const checksummed = fakeAddress();
/** The checksummed address with its first lower-case letter upper-cased, which breaks the checksum. */
const badChecksum = checksummed.replace(/[a-f]/u, (letter) => letter.toUpperCase());
const usage = "Usage: yksafe sign '<safe-tx-json>' [--signer 0x<address>] [--i-accept-old-firmware]";

describe('parseCliArguments', () => {
  it('reads the transaction JSON with no options', () => {
    expect(parseCliArguments([json])).toEqual({ transactionJson: json, signer: undefined, acceptOldFirmware: false });
  });

  it('reads --signer (checksummed or lower case) and the old-firmware override', () => {
    expect(parseCliArguments([json, '--signer', checksummed, '--i-accept-old-firmware'])).toEqual({
      transactionJson: json,
      signer: checksummed,
      acceptOldFirmware: true,
    });
    expect(parseCliArguments([`--signer=${checksummed.toLowerCase()}`, json]).signer).toBe(checksummed);
  });

  it('rejects a signer with a bad checksum or that is not an address', () => {
    expect(() => parseCliArguments([json, '--signer', badChecksum])).toThrow('Invalid --signer');
    expect(() => parseCliArguments([json, '--signer', '0x1234'])).toThrow('Invalid --signer');
  });

  it.each([
    ['no argument', []],
    ['an empty argument', ['']],
    ['two arguments', [json, json]],
    ['an unknown option', [json, '--force']],
    ['a value for a boolean option', [json, '--i-accept-old-firmware=yes']],
    ['a missing option value', [json, '--signer']],
  ])('rejects %s, showing the usage', (_name, args) => {
    expect(() => parseCliArguments(args)).toThrow(usage);
  });
});
