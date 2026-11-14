import { describe, expect, test as it } from 'bun:test';
import { type Hex, getAddress } from 'viem';
import { parseCliArguments } from './arguments.ts';

const hash: Hex = `0x${'ab'.repeat(32)}`;
const checksummed = getAddress(`0x${'ab'.repeat(20)}`);
/** The checksummed address with its first lower-case letter upper-cased, which breaks the checksum. */
const badChecksum = checksummed.replace(/[a-f]/u, (letter) => letter.toUpperCase());
const usage = 'Usage: bun sign 0x<64-hex-char safeTxHash> [--signer 0x<address>] [--i-accept-insecure-card]';

describe('parseCliArguments', () => {
  it('reads the hash with no options', () => {
    expect(parseCliArguments([hash])).toEqual({ hash, signer: undefined, acceptInsecureCard: false });
  });

  it('reads --signer (checksummed or lower case) and the insecure-card override', () => {
    expect(parseCliArguments([hash, '--signer', checksummed, '--i-accept-insecure-card'])).toEqual({
      hash,
      signer: checksummed,
      acceptInsecureCard: true,
    });
    expect(parseCliArguments([`--signer=${checksummed.toLowerCase()}`, hash]).signer).toBe(checksummed);
  });

  it('rejects a signer with a bad checksum or that is not an address', () => {
    expect(() => parseCliArguments([hash, '--signer', badChecksum])).toThrow('Invalid --signer');
    expect(() => parseCliArguments([hash, '--signer', '0x1234'])).toThrow('Invalid --signer');
  });

  it('rejects a malformed hash', () => {
    expect(() => parseCliArguments(['0x1234'])).toThrow('Invalid safeTxHash');
  });

  it.each([
    ['no argument', []],
    ['two arguments', [hash, hash]],
    ['an unknown option', [hash, '--force']],
    ['a value for a boolean option', [hash, '--i-accept-insecure-card=yes']],
    ['a missing option value', [hash, '--signer']],
  ])('rejects %s, showing the usage', (_name, args) => {
    expect(() => parseCliArguments(args)).toThrow(usage);
  });
});
