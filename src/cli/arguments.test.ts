import { describe, expect, test as it } from 'bun:test';
import { getAddress } from 'viem';
import { parseCliArguments } from './arguments.ts';

const file = 'safe-tx.json';
const checksummed = getAddress(`0x${'ab'.repeat(20)}`);
/** The checksummed address with its first lower-case letter upper-cased, which breaks the checksum. */
const badChecksum = checksummed.replace(/[a-f]/u, (letter) => letter.toUpperCase());
const usage = 'Usage: bun sign <safe-tx.json> [--signer 0x<address>] [--i-accept-insecure-card]';

describe('parseCliArguments', () => {
  it('reads the transaction file path with no options', () => {
    expect(parseCliArguments([file])).toEqual({ transactionFile: file, signer: undefined, acceptInsecureCard: false });
  });

  it('reads --signer (checksummed or lower case) and the insecure-card override', () => {
    expect(parseCliArguments([file, '--signer', checksummed, '--i-accept-insecure-card'])).toEqual({
      transactionFile: file,
      signer: checksummed,
      acceptInsecureCard: true,
    });
    expect(parseCliArguments([`--signer=${checksummed.toLowerCase()}`, file]).signer).toBe(checksummed);
  });

  it('rejects a signer with a bad checksum or that is not an address', () => {
    expect(() => parseCliArguments([file, '--signer', badChecksum])).toThrow('Invalid --signer');
    expect(() => parseCliArguments([file, '--signer', '0x1234'])).toThrow('Invalid --signer');
  });

  it.each([
    ['no argument', []],
    ['an empty path', ['']],
    ['two arguments', [file, file]],
    ['an unknown option', [file, '--force']],
    ['a value for a boolean option', [file, '--i-accept-insecure-card=yes']],
    ['a missing option value', [file, '--signer']],
  ])('rejects %s, showing the usage', (_name, args) => {
    expect(() => parseCliArguments(args)).toThrow(usage);
  });
});
